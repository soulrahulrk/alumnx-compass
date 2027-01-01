"""Use real browser storage and stub only the chat response. No model or portal calls."""
from email.parser import BytesParser
from email.policy import default
import json
import sys
import time
import uuid
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv)>1 else "http://localhost:3217"

def reply(route):
    request = route.request
    header = "Content-Type: " + request.headers["content-type"] + "\r\n\r\n"
    form = BytesParser(policy=default).parsebytes(header.encode() + request.post_data_buffer)
    data = json.loads(next(p for p in form.iter_parts() if p.get_param("name", header="content-disposition")=="data").get_content())
    term = data["q"].split()[1] if data["q"].startswith("Find ") else data.get("previous","unknown")
    job = dict(title=term+" Developer",company="Sample",location="Remote",match=[],missing=[],score=None,url="https://alumnx.com/jobs/example")
    route.fulfill(json=dict(id=str(uuid.uuid4()),chat=data["chat"],query=term,category="Job search",
                            time=int(time.time()*1000),stages=[],cost=0,ms=10,gap=False,count=1,
                            mood=None,mode="Alumnx Jobs",answer="Found "+term,jobs=[job],sources=[]))

def send(t, question):
    count=t.locator("article").count()
    t.get_by_label("Message",exact=True).fill(question)
    t.get_by_role("button", name="Send",exact=True).click()
    t.locator("article").nth(count).wait_for()

def new(t):
    t.get_by_text("New chat",exact=True).click()

def older(t):
    send(t,"Find React jobs")
    new(t)
    send(t,"Find Python jobs")
    t.locator("nav").get_by_text("Find React jobs",exact=True).click()
    t.reload(wait_until="networkidle")
    assert t.locator(".copy").inner_text()=="Found React","Reload changed the selected conversation"

def filters(t):
    send(t,"Find React jobs")
    send(t,"Find Python jobs")
    old=t.locator("article").first.get_by_text("Remote only",exact=True)
    if old.count():
        old.click()
        t.locator("article").nth(2).wait_for()
        assert t.locator(".copy").last.inner_text()=="Found React","Old React filter ran a Python search"
    assert t.locator("article").nth(1).get_by_text("Remote only",exact=True).is_visible()

def two_tabs(t):
    other=t.context.new_page()
    other.goto(URL,wait_until="networkidle")
    send(t,"Find React jobs")
    send(other,"Find Python jobs")
    t.reload(wait_until="networkidle")
    assert t.locator("nav .thread").count()==2,"A second tab overwrote a saved chat"
    t.on("dialog",lambda dialog:dialog.accept())
    t.locator("nav .thread").filter(has_text="Find React jobs").get_by_title("Delete chat").click()
    send(other,"Find Data jobs")
    t.reload(wait_until="networkidle")
    assert t.locator("nav .thread").count()==1,"A deleted chat returned"

def throttled_chat(t):
    t.route("**/api/chat", lambda route: route.fulfill(status=429, content_type="text/plain", body="Too Many Requests"))
    draft = "Find React jobs"
    field = t.get_by_label("Message", exact=True)
    field.fill(draft)
    t.get_by_role("button", name="Send", exact=True).click()
    t.get_by_text("Too many requests. Please try again in a minute.").wait_for()
    assert field.input_value() == draft
    assert t.locator("article").count() == 0
    t.unroute("**/api/chat")
    send(t, draft)

def offline_vote(t):
    send(t,"Find React jobs")
    t.route("**/api/admin", lambda route: route.abort())
    t.get_by_role("button",name="Happy",exact=True).click()
    t.locator('footer [role="alert"]').wait_for()
    t.reload(wait_until="networkidle")
    assert t.locator('[aria-label="Happy"][aria-pressed="true"]').count()==1,"A network failure lost the local vote"

def quick_votes(t):
    send(t,"Find React jobs")
    def save(route):
        route.fulfill(json={"saved":True})
    t.route("**/api/admin",save)
    t.get_by_role("button",name="Happy",exact=True).click()
    t.get_by_role("button",name="Not happy",exact=True).click()
    t.locator('[aria-label="Not happy"][aria-pressed="true"]').wait_for()
    t.get_by_text("Insights",exact=True).click()
    assert "Negative ratings" in t.locator(".review").inner_text()
    assert "1 of 1 responses rated" in t.locator(".summary").inner_text()

def attachment(t):
    upload=t.locator("input[type=file]")
    upload.set_input_files({"name":"sample.pdf","mimeType":"application/pdf","buffer":b"example"})
    assert not t.get_by_role("button",name="Explore programs",exact=False).count(), "An unrelated shortcut could send an attachment"
    upload.set_input_files({"name":"bad.txt","mimeType":"text/plain","buffer":b"invalid"})
    assert not t.locator(".attachment").count(), "A rejected replacement kept the earlier document"
    assert t.get_by_role("button",name="Send",exact=True).is_disabled()
    assert t.locator("footer").get_by_role("alert").is_visible()

def mobile_menu(t):
    t.set_viewport_size({"width":320,"height":660})
    send(t,"Find AI jobs")
    t.keyboard.press("Tab")
    assert t.evaluate("document.activeElement.getBoundingClientRect().x>=0"), "Keyboard focused the hidden menu"
    menu=t.get_by_role("button",name="Open menu")
    menu.click()
    t.keyboard.press("Escape")
    assert not t.locator("aside.open").count()
    menu.click()
    t.get_by_placeholder("Search chats").fill("never-found")
    assert "No chats" in t.locator("nav").inner_text()

def composer(t):
    send(t,"Find AI Engineer jobs")
    assert t.get_by_label("Message",exact=True).evaluate("el=>document.activeElement===el"),"Lost keyboard focus after reply"
    t.get_by_placeholder("Search chats").fill("never-found")
    assert "No chats" in t.locator("nav").inner_text()
    new(t)
    assert t.get_by_placeholder("Search chats").input_value()==""

def lock_while_refreshing(t):
    # Simulate a delayed team response, without using a real credential.
    inflight=[]
    t.route("**/api/admin",lambda route: route.fulfill(json=[]))
    t.get_by_text("Insights",exact=True).click()
    t.get_by_role("button",name="Team insights").click()
    t.get_by_label("Admin password").fill("test-only")
    t.get_by_role("button",name="Unlock").click()
    t.get_by_text("Lock",exact=True).wait_for()
    t.route("**/api/admin",lambda route:inflight.append(route))
    with t.expect_request("**/api/admin"):
        t.get_by_text("Refresh",exact=True).click()
    t.get_by_text("Lock",exact=True).click()
    inflight.pop().fulfill(json=[])
    t.wait_for_load_state("networkidle")
    t.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    assert t.get_by_role("button",name="Team insights").is_visible(),"An old response reopened locked team data"
    assert not t.get_by_label("Admin password").is_visible()

if __name__=="__main__":
    failures=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True)
        for check in (older,filters,two_tabs,offline_vote,quick_votes,attachment,mobile_menu,composer,lock_while_refreshing,throttled_chat):
            ctx=browser.new_context()
            ctx.route("**/api/chat",reply)
            t=ctx.new_page()
            t.set_default_timeout(10000)
            t.goto(URL,wait_until="networkidle")
            try:
                check(t)
                print("PASS",check.__name__)
            except AssertionError as err:
                print("FAIL",check.__name__,err)
                failures.append(check.__name__)
            finally:
                ctx.close()
        browser.close()
    if failures:sys.exit(1)
