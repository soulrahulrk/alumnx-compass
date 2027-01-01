"""Exercise scan recovery, the file-free path and private chat navigation."""
import sys
from pathlib import Path

import pymupdf
from playwright.sync_api import sync_playwright

site = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3217"
Path(".local").mkdir(exist_ok=True)

# The pixels on the page look like text, but there is no PDF text layer.
with pymupdf.open() as source, pymupdf.open() as scan:
    page = source.new_page()
    page.insert_text((55, 80), "Fictional Candidate - AI Engineer. Python, SQL, FastAPI.")
    image = page.get_pixmap()
    scan.new_page().insert_image(page.rect, pixmap=image)
    payload = scan.tobytes()

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    try:
        tab = browser.new_page(viewport={"width": 360, "height": 760})
        tab.set_default_timeout(15000)
        errors = []
        tab.on("pageerror", lambda e: errors.append(str(e)))
        tab.goto(site, wait_until="networkidle")
        tab.locator("input[type=file]").set_input_files({
            "name": "scan.pdf", "mimeType": "application/pdf", "buffer": payload
        })
        with tab.expect_response("**/api/chat") as read:
            tab.get_by_role("button", name="Find jobs", exact=True).click()
        assert read.value.status == 400 and read.value.json()["manual"]
        tab.locator('footer [role=alert]').wait_for()
        tab.get_by_role("button", name="Enter profile").click()
        modal = tab.get_by_role("dialog")
        modal.get_by_label("Target role").fill("AI Engineer")
        modal.get_by_label("Education").fill("B.Tech 2026")
        modal.get_by_label("Experience").fill("6 month internship")
        skills = modal.get_by_label("Skills, separated by commas")
        skills.fill("Python, test@example.com")
        modal.get_by_text("Find matches", exact=True).click()
        assert "contact" in modal.get_by_role("alert").inner_text()
        skills.fill("Python, SQL, FastAPI, Git, RAG")
        assert modal.evaluate("el=>el.scrollWidth<=el.clientWidth")
        tab.screenshot(path=".local/manual-profile.png")
        with tab.expect_response("**/api/chat", timeout=55000) as matched:
            modal.get_by_text("Find matches", exact=True).click()
        response = matched.value
        assert b'filename=' not in response.request.post_data_buffer
        data = response.json()
        assert response.ok and data["jobs"] and data["query"] == "AI Engineer"
        assert all(j["score"] is not None for j in data["jobs"])
        assert data["cost"] == 0 and data["mood"] is None
        tab.locator("article").first.wait_for()
        assert not tab.locator(".attachment").count()
        tab.get_by_role("button", name="Happy", exact=True).click()
        tab.locator('[aria-label="Happy"][aria-pressed="true"]').wait_for()
        tab.get_by_role("button", name="Open menu").click()
        tab.get_by_text("Insights", exact=True).click()
        summary = tab.locator(".chatSummary")
        assert "Human rating" in summary.inner_text()
        assert "Happy" in summary.locator("tbody").inner_text()
        assert "Calls" in tab.locator(".detailsGrid").inner_text()
        assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth")
        tab.set_viewport_size({"width": 1280, "height": 720})
        summary.scroll_into_view_if_needed()
        tab.screenshot(path=".local/chat-summary.png")
        summary.get_by_role("button").click()
        tab.get_by_text("Edit profile", exact=True).wait_for()
        tab.reload(wait_until="networkidle")
        assert tab.locator(".job a").count() == len(data["jobs"])
        tab.get_by_text("New chat", exact=True).click()
        tab.screenshot(path=".local/sample-entry.png")
        tab.get_by_text("Attach sample PDF", exact=True).click()
        tab.locator(".attachment").wait_for()
        assert "sample-resume.pdf" in tab.locator(".attachment").inner_text()
        assert not tab.locator("article").count()
        with tab.expect_response("**/api/chat", timeout=55000) as sample:
            tab.get_by_role("button", name="Find jobs", exact=True).click()
        result = sample.value.json()
        assert sample.value.ok and result["jobs"] and result["profile"]["skills"]
        assert "Python" in result["profile"]["skills"]
        tab.locator("article").first.wait_for()
        links = tab.locator(".listing a")
        assert links.count() == len(result["jobs"])
        assert [link.get_attribute("href") for link in links.all()] == [job["url"] for job in result["jobs"]]
        assert tab.locator(".listing a:visible").count() == min(2, len(result["jobs"]))
        assert tab.locator(".profile summary").is_visible()
        assert not tab.locator(".profileBody").is_visible()
        for width, height in [(320,660), (360,740), (390,844), (1366,810)]:
            tab.set_viewport_size({"width":width, "height":height})
            assert tab.locator(".stream").evaluate("""stream=>{
                const bounds=stream.getBoundingClientRect()
                const link=stream.querySelector('.listing a').getBoundingClientRect()
                return link.top>=bounds.top && link.bottom<=bounds.bottom && stream.scrollWidth<=stream.clientWidth
            }"""), width
        if len(result["jobs"]) > 2:
            tab.locator(".moreJobs > summary").click()
            assert tab.locator(".listing a:visible").count() == len(result["jobs"])
        tab.locator(".profile summary").click()
        assert "Python" in tab.locator(".profileBody").inner_text()
        print("PASS first job visible at four sizes, all links preserved, profile expandable")
        print("PASS sample PDF, profile and", len(result["jobs"]), "ranked jobs")
        assert not errors, errors
        print("PASS scan guidance, manual profile, no file resent, ranked jobs, rating, summary, reopen, reload")
    finally:
        browser.close()
