from pathlib import Path
from playwright.sync_api import sync_playwright
import pymupdf
with sync_playwright() as p:
 b=p.chromium.launch(channel="chrome",headless=True)
 page=b.new_page()
 page.goto(Path("docs/architecture.html").resolve().as_uri())
 page.pdf(path="docs/architecture.pdf",prefer_css_page_size=True,print_background=True)
 b.close()
d=pymupdf.open("docs/architecture.pdf")
print(len(d))
Path(".local").mkdir(exist_ok=True)
d[0].get_pixmap().save(".local/architecture.png")
assert len(d)==1
