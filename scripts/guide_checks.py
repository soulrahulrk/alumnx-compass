"""Check live keyword search, usage, and sentiment without a human rating.
Run only against your own deployment. Uses the model and real job searches.
"""
from playwright.sync_api import sync_playwright
import sys
from urllib.parse import urlparse
from pathlib import Path
site=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3217"
Path(".local").mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",headless=True)
    try:
        c=b.new_context(viewport={"width":390,"height":844})
        t=c.new_page()
        t.set_default_timeout(55000)
        t.goto(site,wait_until='networkidle')
        results=[]
        def send(q):
            t.get_by_label("Message",exact=True).fill(q)
            with t.expect_response("**/api/chat") as r:
                t.get_by_role("button",name="Send",exact=True).click()
            assert r.value.ok
            x=r.value.json()
            results.append(x)
            t.locator("article").nth(len(results)-1).wait_for()
            assert x["cost"] is not None and abs(sum(s['cost'] for s in x['stages'])-x['cost'])<1e-10
            assert x['mood'] in ['Happy','Neutral','Not happy'], x.get('mode')
            print(q,x['category'],x['mode'],x['mood'],len(x.get('jobs',[])),[n['page'] for n in x['sources']],flush=True)
            return x
        d=send("Who founded Alumnx AI Labs?")
        assert "Vijender" in d['answer'] and 4 in [s['page'] for s in d['sources']]
        d=send("What is the refund policy?")
        assert d['gap'] and not d['sources'] and d['issue']=='refund'
        d=send("Find AI Engineer jobs.")
        assert d['query'].lower()=='ai engineer' and d['jobs'] and not d.get('issue')
        assert all(urlparse(j['url']).hostname=='alumnx.com' for j in d['jobs'])
        assert t.locator('article').last.locator(".listing a:visible").count()==min(3,len(d['jobs']))
        assert not t.locator('article').last.locator('.scoring').count()
        t.screenshot(path=".local/keyword.png")
        state=c.storage_state()
        c.close()
        c=b.new_context(storage_state=state,viewport={"width":1280,"height":800})
        t=c.new_page()
        t.set_default_timeout(45000)
        t.goto(site,wait_until='networkidle')
        assert t.locator("article").count()==3
        follow=send("Remote only")
        assert follow['query']==d['query'] and 'remote' in [f.lower() for f in follow['filters']]
        usage=sum(s['input']+s['output'] for r in results for s in r['stages'])
        assert usage>0
        t.locator(".usage").click()
        summary=t.locator(".popover").inner_text().replace(",","")
        assert str(usage)+" tokens" in summary and format(sum(r["cost"] for r in results),".6f") in summary,summary
        t.get_by_text("Insights",exact=True).click()
        assert "AI estimate" in t.locator(".chatSummary tbody").inner_text()
        assert t.locator(".chatSummary tbody tr").count()==1
        assert t.locator(".table").last.locator("tbody tr").count()==4
        print("PASS restored browser storage, keyword links, context, no-vote sentiment, response and conversation accounting",usage)
    finally:
        b.close()
