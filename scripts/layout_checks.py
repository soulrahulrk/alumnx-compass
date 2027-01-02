"""Responsive and keyboard checks for the Compass welcome screen and Insights.
Run after installing scripts/requirements.txt and Chrome. No AI or jobs calls.
"""
import sys
from playwright.sync_api import sync_playwright

SIZES = [
    (320, 660), (360, 800), (375, 740), (390, 844),
    (560, 764), (640, 750), (768, 1024), (1024, 700),
    (1180, 768), (1280, 600), (1366, 810), (1440, 900),
]
site = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3217"

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    try:
        page = browser.new_page(reduced_motion="reduce")
        page.route("**/api/admin", lambda route: route.fulfill(json=[]))
        page.goto(site, wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        for width, height in SIZES:
            page.set_viewport_size({"width": width, "height": height})
            assert page.locator(".stream").evaluate(
                "e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight+1"
            ), (width, height)
            assert page.locator(".grid button").count() == 4
            assert page.locator(".composer").evaluate(
                "e=>e.getBoundingClientRect().bottom<=innerHeight"
            )
            assert page.get_by_role("heading", level=1).count() == 1
            assert page.get_by_text("Attach sample PDF", exact=True).is_visible()
        print("PASS welcome and composer at", len(SIZES), "sizes")
        page.set_viewport_size({"width": 360, "height": 760})
        page.get_by_role("button", name="Enter profile").click()
        assert page.get_by_label("Target role").evaluate("e=>e===document.activeElement")
        page.keyboard.press("Escape")
        page.get_by_role("dialog").wait_for(state="detached")
        assert not page.locator(".usage, aside").count()
        page.get_by_text("Insights", exact=True).click()
        assert not page.get_by_label("Admin password").is_visible()
        page.get_by_text("Team activity", exact=False).wait_for()
        assert page.get_by_role("button", name="Refresh").is_visible()
        for width, height in SIZES:
            page.set_viewport_size({"width": width, "height": height})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert page.locator(".teamAccess").evaluate("e=>e.scrollWidth<=e.clientWidth"), width
        page.get_by_text("Back to chats", exact=True).click()
        page.get_by_label("Message", exact=True).wait_for()
        page.goto(site + "/admin", wait_until="networkidle")
        assert page.get_by_role("heading", name="Admin insights").is_visible()
        assert page.get_by_text("Team activity", exact=False).is_visible()
        print("PASS dialog focus, keyboard dismissal and Insights layout")
    finally:
        browser.close()
