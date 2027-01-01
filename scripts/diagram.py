from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(device_scale_factor=2.5)
    page.goto(Path("docs/architecture.html").resolve().as_uri())
    page.locator("main").screenshot(path="docs/Compass-Architecture.png")
    browser.close()
assert Path("docs/Compass-Architecture.png").stat().st_size < 10_000_000
