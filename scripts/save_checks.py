"""Run against your own configured deployment. Uses only the fictional sample."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

site = (sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:3279").rstrip("/")
api = site + "/api/saves"

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    first = browser.new_context(viewport={"width":360, "height":760})
    other = browser.new_page()
    t = first.new_page()
    def request(page, url=api, method="GET", send_header=True):
        return page.evaluate("""async ([url,method,send])=>{
          const r=await fetch(url,{method,headers:send?{'x-compass-save':'1'}:{}});
          if(r.headers.get('content-type')?.includes('octet-stream'))
            return Array.from(new Uint8Array(await r.arrayBuffer()));
          return method==='GET'&&r.ok ? r.json() : r.status;
        }""",[url,method,send_header])
    errors = []
    t.on("pageerror", lambda e: errors.append(str(e)))
    t.set_default_timeout(65000)
    try:
        t.goto(site, wait_until="networkidle")
        t.get_by_text("Attach sample PDF", exact=True).click()
        notice = t.locator("#resume-notice")
        notice.wait_for()
        assert "7 days" in notice.inner_text()
        assert not t.locator("footer input[type=checkbox]").count()
        assert request(t)==[]
        t.get_by_role("button", name="Remove upload").click()
        assert request(t)==[]
        t.get_by_text("Attach sample PDF", exact=True).click()
        notice.wait_for()
        for width in [320,390,1120,360]:
            t.set_viewport_size({"width":width,"height":760})
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert notice.bounding_box()["height"] <= 110
        t.get_by_label("Message",exact=True).press("Enter")
        assert t.locator(".send").evaluate("el=>document.activeElement===el")
        assert request(t)==[]
        with t.expect_response("**/api/chat") as response:
            t.get_by_role("button", name="Share & match", exact=True).click()
        data = response.value.json()
        print("Match",response.value.status, data.get("cloudSave"),len(data.get("jobs",[])),flush=True)
        assert data.get("cloudSave") == "saved" and data.get("profile")
        t.locator(".saveReceipt").wait_for()
        rows = request(t)
        assert len(rows)==1 and set(rows[0])=={"id","format","created_at","expires_at"}
        assert "file_base64" not in rows[0] and "owner_hash" not in rows[0]
        url = api+"?id="+rows[0]["id"]
        other.goto(site)
        assert request(other,api,"POST")==200
        assert request(other)==[]
        assert request(other,url)==404
        assert request(other,url,"DELETE")==404
        assert request(t,url,"DELETE",False)==403
        assert bytes(request(t,url))==Path("public/sample-resume.pdf").read_bytes()
        print("PASS cross-browser isolation and original file",flush=True)
        t.reload(wait_until="networkidle")
        t.get_by_role("button", name="Open menu").click()
        t.get_by_text("Insights", exact=True).click()
        t.locator(".savedCopies > summary").click()
        t.locator(".savedCopy > summary").click()
        assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
        t.once("dialog", lambda d: d.accept())
        t.get_by_role("button", name="Delete copy").click()
        t.get_by_text("No saved copies for this browser.").wait_for()
        assert request(t,url)==404
        t.get_by_text("Back to chats",exact=True).click()
        t.route("**/api/saves",lambda route: route.fulfill(status=503))
        t.locator("input[type=file]").set_input_files("public/sample-resume.pdf")
        with t.expect_response("**/api/chat") as response:
            t.get_by_role("button",name="Share & match",exact=True).click()
        assert "x-compass-save" not in response.value.request.headers
        assert response.value.json()["profile"]
        t.locator(".attachment").wait_for(state="detached")
        t.unroute("**/api/saves")
        assert "unconfirmed" in t.locator(".saveReceipt").last.inner_text()
        assert request(t)==[]
        print("PASS no persistence before submit or when storage is unavailable")
        assert not errors, errors
        print("PASS mobile Insights, reload and deletion")
    finally:
        for row in request(t):
            request(t,api+"?id="+row["id"],"DELETE")
        browser.close()
