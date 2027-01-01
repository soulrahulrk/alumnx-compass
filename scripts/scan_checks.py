"""Check browser OCR with a generated, image-only résumé. No private files.
Run python scripts/scan_checks.py [your-site] after installing Playwright and PyMuPDF.
"""

import sys
from urllib.parse import urlsplit

import pymupdf
from playwright.sync_api import sync_playwright

site = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3274"


def scan(pages):
    with pymupdf.open() as original, pymupdf.open() as pdf:
        for line in pages:
            page = original.new_page()
            page.insert_text((55, 90), line, fontsize=16, lineheight=1.55)
            image = page.get_pixmap(matrix=pymupdf.Matrix(2, 2))
            pdf.new_page().insert_image(page.rect, stream=image.tobytes("png"))
        assert all(not page.get_text().strip() for page in pdf)
        return {
            "name": "fictional-scan.pdf",
            "mimeType": "application/pdf",
            "buffer": pdf.tobytes(deflate=True),
        }


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    try:
        t = browser.new_page(viewport={"width": 390, "height": 844})
        t.set_default_timeout(90000)
        errors, requests, replies = [], [], []
        t.on("pageerror", lambda e: errors.append(str(e)[:90]))
        t.on("request", lambda req: requests.append(req.url))
        t.on("response", lambda r: replies.append(r) if r.url.endswith("/api/chat") else None)
        t.goto(site, wait_until="networkidle")
        assert not any("/ocr/" in url for url in requests)

        def submit(pages):
            t.locator("input[type=file]").set_input_files(scan(pages))
            t.get_by_role("button", name="Share & match", exact=True).click()
            t.wait_for_selector("article, footer [role=alert]")

        submit(
            [
                "Fictional Candidate\nAI Engineer\nEducation: B.Tech Computer Science 2026\nExperience: Fresher with a six month internship",
                "Skills: Python, SQL, Git, FastAPI and Docker\nProjects: Built a RAG assistant using Python and SQL.",
            ]
        )
        print(
            "Scan calls",
            [r.status for r in replies],
            [urlsplit(u).path for u in requests if "/ocr/" in u],
            errors,
            flush=True,
        )
        if t.locator("footer [role=alert]").count():
            raise AssertionError(t.locator("footer [role=alert]").inner_text())
        assert (
            len(replies) == 2
            and replies[0].status == 202
            and replies[0].json()["scan"]
            and replies[1].ok
        )
        assert b"scanOriginal" in replies[1].request.post_data_buffer
        data = replies[1].json()
        assert data["category"] == "Résumé" and data["jobs"]
        assert {"python", "sql"}.issubset({s.lower() for s in data["profile"]["skills"]})
        assert "2026" in data["profile"]["education"]
        assert any(s["name"] == "OCR text validation" and s["cost"] == 0 for s in data["stages"])
        assert "Scanned PDF" in t.locator(".searchSummary").inner_text()
        assert not any(
            urlsplit(u).hostname not in (None, urlsplit(site).hostname)
            and not u.startswith(("blob:", "data:"))
            for u in requests
        )
        assert not errors, errors
        t.reload(wait_until="networkidle")
        assert t.locator("article").count() == 1
        assert not t.evaluate("JSON.stringify(localStorage).includes('Fictional Candidate')")
        print(
            "PASS scanned résumé, 2 pages, English OCR, same-origin assets, clean retry, profile, jobs, reload"
        )
        t.get_by_role("button", name="Open menu").click()
        t.get_by_role("button", name="New chat").click()
        submit(["Scanned page"] * 4)
        assert replies[-1].status == 400 and replies[-1].json()["manual"]
        t.locator("input[type=file]").set_input_files(
            scan(["Fictional AI Engineer with Python and SQL experience."])
        )
        t.get_by_role("button", name="Share & match", exact=True).click()
        t.get_by_role("button", name="Cancel scan").click()
        assert "cancelled" in t.locator("footer [role=alert]").inner_text()
        assert len(replies) == 4 and replies[-1].status == 202
        assert t.get_by_role("button", name="Enter profile").last.is_enabled()
        assert not errors, errors
        print("PASS page limit and cancellation with manual recovery")
    finally:
        browser.close()
