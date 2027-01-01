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
  t.get_by_role("button",name="Happy",exact=True).click()
  t.locator('[aria-pressed=true]').wait_for(timeout=15000)
  t.reload(wait_until="networkidle")
  assert t.locator("article").count()==1
  t.locator("input[type=file]").set_input_files({"name":"synthetic.pdf","mimeType":"application/pdf","buffer":doc.tobytes()})
  t.get_by_role("button",name="Send",exact=True).click()
  t.locator('article').nth(1).wait_for(timeout=50000)
  print(t.locator('article').last.inner_text()[:650],flush=True)
  assert t.locator('a[href^="https://alumnx.com/jobs/"]').count()>0
  t.screenshot(path=".local/results.png")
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
  fresh=b.new_page()
  fresh.goto(url,wait_until="networkidle")
  assert fresh.locator("article").count()==0
  assert fresh.request.get(url+"/api/admin").status==401
  assert not errors,errors
  print("PASS")
 except:
  print(t.locator('body').inner_text()[-650:])
  raise
 finally:b.close()

