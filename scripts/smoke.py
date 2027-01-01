from playwright.sync_api import sync_playwright
import sys, pymupdf, os
from pathlib import Path
url=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3217"
Path('.local').mkdir(exist_ok=True)
doc=pymupdf.open()
doc.new_page().insert_textbox((60,60,520,400),"Sample Candidate\nB.Tech Computer Science 2026\nFresher Python AI Engineer\nSkills: Python, SQL, FastAPI, RAG.\nProjects: Built a knowledge assistant with Python and SQL.")
with sync_playwright() as p:
 b=p.chromium.launch(channel="chrome",headless=True)
 try:
  t=b.new_page(viewport={"width":1300,"height":820})
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.goto(url,wait_until="networkidle")
  print(t.title(), t.locator('button').all_text_contents(),flush=True)
  t.screenshot(path=".local/home.png")
  t.set_viewport_size({"width":390,"height":844})
  t.screenshot(path=".local/mobile.png")
  assert t.evaluate("document.documentElement.scrollWidth<=390")
  t.get_by_text("Explore programs").click()
  t.locator(".copy").wait_for(timeout=50000)
  print(t.locator(".copy").inner_text(),flush=True)
  assert "20,060" in t.locator(".copy").inner_text()
  assert "Both plans offer a personal referral" in t.locator(".copy").inner_text()
  t.get_by_text("Alumnx overview · page 7",exact=True).click()
  quote=t.locator(".evidence blockquote").first
  assert "20,060" in quote.inner_text() and "25,000" in quote.inner_text()
  t.get_by_text("Read full page 7",exact=True).click()
  assert quote.text_content() in t.locator(".evidence .excerpt").first.text_content()
  t.get_by_text("Read full page 7",exact=True).click()
  t.screenshot(path=".local/evidence.png")
  t.get_by_role("button",name="Happy",exact=True).click()
  t.locator('[aria-pressed=true]').wait_for(timeout=15000)
  t.reload(wait_until="networkidle")
  assert t.locator("article").count()==1
  t.locator("input[type=file]").set_input_files({"name":"synthetic.pdf","mimeType":"application/pdf","buffer":doc.tobytes()})
  t.get_by_label("Message",exact=True).fill("Analyze this synthetic resume and match suitable jobs.")
  with t.expect_response("**/api/chat",timeout=50000) as upload:
   t.get_by_role("button",name="Share & match",exact=True).click()
  result=upload.value.json()
  assert result["query"]==result["profile"]["role"][:65]
  t.locator('article').nth(1).wait_for(timeout=50000)
  print(t.locator('article').last.inner_text()[:650],flush=True)
  assert t.locator('a[href^="https://alumnx.com/jobs/"]').count()>0
  t.screenshot(path=".local/results.png")
  t.locator("article").last.locator(".turnUsage summary").click()
  assert "tokens" in t.locator(".turnUsage").last.inner_text()
  assert "MCP search" in t.locator(".turnUsage").last.inner_text()
  t.locator(".turnUsage summary").last.click()
  t.get_by_text("Compare jobs",exact=True).click()
  a,b2=t.get_by_label("First job"),t.get_by_label("Second job")
  assert a.input_value()=="0" and b2.input_value()=="1"
  a.select_option("1")
  assert b2.input_value()=="0"
  assert t.locator(".pair a").first.get_attribute("href")==t.locator(".job a").nth(1).get_attribute("href")
  t.locator(".pair").scroll_into_view_if_needed()
  assert t.locator(".stream").evaluate("el=>el.scrollWidth<=el.clientWidth")
  t.screenshot(path=".local/pair.png")
  t.locator(".scoring summary").first.click()
  assert t.locator(".scoring").first.locator("dd").count()==4
  t.get_by_label("Open menu").click()
  t.get_by_text("Insights",exact=True).click()
  assert t.locator(".table").last.locator("tbody tr").count()==2
  assert t.get_by_text("Usage by stage").is_visible()
  assert t.get_by_text("Tokens by day").is_visible()
  t.set_viewport_size({"width":1260,"height":800})
  t.screenshot(path=".local/dashboard.png",full_page=True)
  t.get_by_label("Filter conversation").select_option(index=1)
  t.get_by_label("Period").select_option("1")
  assert t.locator(".table").last.locator("tbody tr").count()==2
  t.get_by_text("Back to chats").click()
  t.get_by_role("button",name="Neutral",exact=True).last.click()
  t.locator('article').last.locator('[aria-pressed=true]').wait_for()
  t.get_by_role("button",name="Not happy",exact=True).last.click()
  t.locator('article').last.locator('[aria-label="Not happy"][aria-pressed=true]').wait_for()
  t.reload(wait_until="networkidle")
  assert t.locator('article').last.locator('[aria-label="Not happy"][aria-pressed=true]').count()==1
  t.locator('.usage').click()
  assert 'MCP search' in t.locator('.popover').inner_text()
  t.locator('.usage').click()
  t.get_by_text('Remote only',exact=True).last.click()
  t.locator('article').nth(2).wait_for(timeout=50000)
  t.reload(wait_until="networkidle")
  assert t.locator("article").count()==3
  t.get_by_text('Fresher only',exact=True).last.click()
  t.locator('article').nth(3).wait_for(timeout=50000)
  assert 'remote' in t.locator('article').last.locator('.copy').inner_text().lower()
  t.get_by_text('New chat').click()
  assert t.locator("article").count()==0
  t.locator('nav button').first.click()
  assert t.locator("article").count()==4
  t.set_viewport_size({"width":360,"height":780})
  t.get_by_role("button",name="Edit profile").click()
  t.get_by_label("Target role").fill("Python Developer")
  t.get_by_role("textbox",name="Experience").fill("1 year of experience")
  t.get_by_label("Skills, separated by commas").fill("Python, SQL, python, Docker, test@example.com")
  t.get_by_role("button",name="Refresh matches").click()
  assert "contact" in t.locator(".editProfile [role=alert]").inner_text()
  t.get_by_label("Skills, separated by commas").fill("Python, SQL, Docker, Docker")
  assert t.locator(".stream").evaluate("el=>el.scrollWidth<=el.clientWidth")
  with t.expect_response("**/api/chat",timeout=50000) as refresh:
   t.get_by_role("button",name="Refresh matches").click()
  data=refresh.value.json()
  assert data["query"]=="Python Developer" and not data["filters"]
  assert data["cost"]==0 and data["mood"] is None
  assert [s["name"] for s in data["stages"]]==["MCP search + ranking"]
  print("Refreshed profile",data["ms"],"ms, 0 Compass model tokens",len(data["jobs"]),"jobs",flush=True)
  t.locator("article").nth(4).wait_for(timeout=50000)
  t.reload(wait_until="networkidle")
  edited=t.locator('article').last
  assert "Python Developer" in edited.locator(".job h3").first.inner_text()
  assert edited.locator(".job").first.locator(".tags span").count()==3
  assert edited.locator(".scoring").count()>0
  assert "extraction" not in edited.text_content()
  assert "Clear filters" not in edited.inner_text()
  assert t.get_by_role("button",name="Edit profile").count()==1
  t.get_by_label("Message",exact=True).fill("Can I pay by EMI?")
  t.get_by_role("button",name="Send",exact=True).click()
  t.locator("article").nth(5).wait_for(timeout=50000)
  assert "support@alumnx.com" in t.locator(".copy").last.inner_text()
  t.get_by_label("Open menu").click()
  t.get_by_text("Insights",exact=True).click()
  assert "Payment plans" in t.locator(".review").inner_text()
  assert "Negative ratings" in t.locator(".review").inner_text()
  t.locator(".review").scroll_into_view_if_needed()
  t.screenshot(path=".local/review.png")
  fresh=b.new_page()
  fresh.goto(url,wait_until="networkidle")
  assert fresh.locator("article").count()==0
  assert fresh.request.get(url+"/api/admin").status==401
  assert not errors,errors
  print("PASS")
 except:
  t.screenshot(path=".local/failed.png")
  print(t.locator('body').inner_text()[-650:])
  raise
 finally:b.close()

