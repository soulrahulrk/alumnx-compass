"""Rebuild Rahul Kadyan's three Compass architecture sheets as high resolution PNGs.
Python 3.10+ on Windows. pip install reportlab pymupdf pillow
Run from the project root with python scripts/diagram.py.
The script uses local fonts. It sends no files or credentials over the network.
"""

from io import BytesIO
from pathlib import Path
from math import sin, cos, pi, atan2
from PIL import Image
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor as C
import pymupdf as fitz
import os

base = Path(__file__).resolve().parent.parent / "output"
docs = base.parent / "docs"
book = fitz.open()
output = base / "Alumnx-Architecture"
output.mkdir(exist_ok=True)
review = base.parent / ".local" / "sheets"
review.mkdir(parents=True, exist_ok=True)
fonts = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
for name, filename in dict(
    R="segoeui", B="segoeuib", S="seguisb", G="georgiab", I="georgiai", M="consola", K="consolab"
).items():
    pdfmetrics.registerFont(TTFont(name, str(fonts / (filename + ".ttf"))))

W, H = 1440, 1400
paper = "#FCFCF9"
white = "#FFFFFF"
ink = "#102F30"
navy = "#162D36"
green = "#006553"
pine = "#0B473F"
slate = "#405657"
grid = "#C1D0CB"
edge = "#73938A"
mint = "#E5F3EC"
lighter = "#F2F6F3"
orange = "#AD461D"
copper = "#D65C25"
tan = "#FFF2E6"


def width(t, sz, f="R"):
    return pdfmetrics.stringWidth(t, f, sz)


def rect(x, y, w, h, fill=white, stroke=None, lw=1.8, r=0):
    c.saveState()
    if fill:
        c.setFillColor(C(fill))
    if stroke:
        c.setStrokeColor(C(stroke))
    c.setLineWidth(lw)
    if r:
        c.roundRect(x, H - y - h, w, h, r, stroke=int(bool(stroke)), fill=int(bool(fill)))
    else:
        c.rect(x, H - y - h, w, h, stroke=int(bool(stroke)), fill=int(bool(fill)))
    c.restoreState()


def path(pts, color=green, lw=2.8, dash=False, fill=None, closed=False):
    c.saveState()
    c.setLineWidth(lw)
    c.setLineCap(1)
    c.setLineJoin(1)
    if color:
        c.setStrokeColor(C(color))
    if fill:
        c.setFillColor(C(fill))
    if dash:
        c.setDash([7, 8])
    p = c.beginPath()
    for i, (x, y) in enumerate(pts):
        (p.lineTo if i else p.moveTo)(x, H - y)
    if closed:
        p.close()
    c.drawPath(p, stroke=int(bool(color)), fill=int(bool(fill)))
    c.restoreState()


def line(x, y, a, b, col=grid, lw=1.6, dash=False):
    path([(x, y), (a, b)], col, lw, dash)


def circ(x, y, r, col=green, border=None, lw=2):
    c.saveState()
    if col:
        c.setFillColor(C(col))
    if border:
        c.setStrokeColor(C(border))
    c.setLineWidth(lw)
    c.circle(x, H - y, r, stroke=int(bool(border)), fill=int(bool(col)))
    c.restoreState()


def txt(x, y, t, sz=22, f="R", col=ink, align="l", maxw=None):
    w = width(t, sz, f)
    if maxw and w > maxw + 0.1:
        print("width:", round(w - maxw, 1), t)
    l = x - ({"l": 0, "c": 0.5, "r": 1}[align] * w)
    assert 0 <= l and l + w < W and 0 < y < H, (x, y, t)
    c.setFont(f, sz)
    c.setFillColor(C(col))
    c.drawString(l, H - y, t)


def center(x, y, t, sz=22, f="R", col=ink, maxw=None):
    txt(x, y, t, sz, f, col, "c", maxw)


def label(x, y, t, col=green):
    txt(x, y, t, 19, "K", col)


def arrow(*pts, col=green, lw=3, dash=False, both=False, head=13):
    def tip(p1, p2):
        a = atan2(p2[1] - p1[1], p2[0] - p1[0])
        x, y = p2
        back = (x - cos(a) * head, y - sin(a) * head)
        d = head * 0.43
        path(
            [
                p2,
                (back[0] + sin(a) * d, back[1] - cos(a) * d),
                (back[0] - sin(a) * d, back[1] + cos(a) * d),
            ],
            None,
            fill=col,
            closed=True,
        )
        return (x - cos(a) * head * 0.64, y - sin(a) * head * 0.64)

    route = list(pts)
    route[-1] = tip(pts[-2], pts[-1])
    if both:
        route[0] = tip(pts[1], pts[0])
    path(route, col, lw, dash)


def tag(x, y, t, col=green, sz=19, fill=paper):
    w = width(t, sz, "K")
    rect(x - w / 2 - 9, y - sz - 4, w + 18, sz + 11, fill)
    center(x, y, t, sz, "K", col)


def compass(x, y):
    circ(x, y, 24, None, ink, 2.8)
    for j in range(8):
        a = j * pi / 4
        line(x + 20 * cos(a), y + 20 * sin(a), x + 24 * cos(a), y + 24 * sin(a), ink, 2)
    path([(x - 13, y + 16), (x - 6, y - 5), (x + 6, y + 5)], None, fill=pine, closed=True)
    path([(x + 13, y - 16), (x - 6, y - 5), (x + 6, y + 5)], None, fill=copper, closed=True)
    circ(x, y, 2.9, white)


def glyph(name, x, y, col=green, k=1):
    def p(*pts):
        path([(x + a * k, y + b * k) for a, b in pts], col, 2.35 * k)

    def o(a, b, r):
        circ(x + a * k, y + b * k, r * k, None, col, 2.2 * k)

    def box(a, b, w, h):
        rect(x + a * k, y + b * k, w * k, h * k, None, col, 2.15 * k, 2 * k)

    if name == "message":
        p((-14, -11), (14, -11), (14, 7), (-4, 7), (-11, 14), (-11, 7), (-14, 7), (-14, -11))
        p((-7, -4), (7, -4))
        p((-7, 1), (2, 1))
    if name == "store":

        def arc(m, s):
            p(*[(13 * cos(i * pi / 16), m + 4 * s * sin(i * pi / 16)) for i in range(17)])

        arc(-9, 1)
        arc(-9, -1)
        arc(0, 1)
        arc(9, 1)
        p((-13, -9), (-13, 9))
        p((13, -9), (13, 9))
    if name == "route":
        box(-4, -14, 8, 7)
        p((0, -7), (0, 0), (-11, 0), (-11, 6))
        p((0, 0), (11, 0), (11, 6))
        p((0, 0), (0, 6))
        for a in [-11, 0, 11]:
            box(a - 3.2, 6, 6.4, 7)
    if name == "book":
        p(
            (0, -8),
            (-5, -11),
            (-14, -11),
            (-14, 9),
            (-5, 9),
            (0, 12),
            (5, 9),
            (14, 9),
            (14, -11),
            (5, -11),
            (0, -8),
            (0, 12),
        )
    if name == "file":
        p((-10, 14), (-10, -14), (3, -14), (11, -6), (11, 14), (-10, 14))
        p((3, -14), (3, -6), (11, -6))
        p((-5, 1), (5, 1))
        p((-5, 6), (3, 6))
    if name == "case":
        box(-14, -8, 28, 20)
        p((-6, -8), (-6, -13), (6, -13), (6, -8))
        p((-14, 0), (-4, 3), (4, 3), (14, 0))
        p((0, 1), (0, 5))
    if name == "person":
        o(0, -7, 6)
        p((-12, 12), (-12, 9), (-9, 5), (-5, 4), (5, 4), (9, 5), (12, 9), (12, 12))
    if name == "code":
        p((-7, -8), (-15, 0), (-7, 8))
        p((7, -8), (15, 0), (7, 8))
        p((3, -12), (-3, 12))
    if name == "links":
        o(-10, 0, 4)
        o(10, -9, 4)
        o(10, 9, 4)
        p((-6, -2), (6, -8))
        p((-6, 2), (6, 8))
    if name == "rank":
        for i in range(3):
            p((-6, i * 9 - 9), (14 - i * 5, i * 9 - 9))
            p((-13, i * 9 - 9), (-12, i * 9 - 9))
    if name == "chart":
        p((-13, -13), (-13, 12), (14, 12))
        p((-6, 6), (-6, -2))
        p((1, 6), (1, -10))
        p((8, 6), (8, -5))
    if name == "check":
        o(0, 0, 13)
        p((-6, 0), (-1, 5), (7, -5))
    if name == "send":
        p((-14, -3), (14, -13), (4, 14), (-2, 3), (-14, -3))
        p((-2, 3), (14, -13))
    if name == "vote":
        o(0, 0, 13)
        p((-5, -3), (-5, -2))
        p((5, -3), (5, -2))
        p((-6, 3), (-3, 6), (3, 6), (6, 3))
    if name == "filter":
        p((-13, -11), (13, -11), (4, 0), (4, 9), (-4, 13), (-4, 0), (-13, -11))
    if name == "search":
        o(-3, -3, 10)
        p((5, 5), (13, 13))
    if name == "lock":
        box(-11, -2, 22, 15)
        p((-7, -2), (-7, -8), (-4, -13), (4, -13), (7, -8), (7, -2))
        p((0, 4), (0, 7))
    if name == "time":
        o(0, 0, 13)
        p((0, -8), (0, 0), (6, 4))


def begin(i, title, subtitle):
    global c, b, idx
    idx = i
    b = BytesIO()
    c = Canvas(b, pagesize=(W, H))
    rect(0, 0, W, H, paper)
    compass(89, 65)
    txt(129, 77, "Compass", 36, "G", ink)
    line(323, 45, 323, 85, grid, 2)
    txt(347, 73, "Alumnx AI Labs    /    FDE Talent Hunt", 23, "S", slate)
    txt(1212, 73, "Rahul Kadyan", 23, "S", ink, "r")
    line(1240, 47, 1240, 83, grid, 2)
    txt(1376, 73, f"0{i} / 03", 22, "K", green, "r")
    line(64, 110, 1376, 110, ink, 2)
    txt(63, 181, title, 57, "B", navy, maxw=1310)
    txt(66, 225, subtitle, 25, "R", slate, maxw=1300)


def finish(name, source):
    line(64, 1317, 1376, 1317, grid, 1.75)
    txt(64, 1361, "github.com/soulrahulrk/alumnx-compass", 19, "K", green)
    txt(1376, 1361, source, 19, "M", slate, "r")
    c.showPage()
    c.save()
    with fitz.open(stream=b.getvalue(), filetype="pdf") as doc:
        book.insert_pdf(doc)
        pix = doc[0].get_pixmap(matrix=fitz.Matrix(2.5, 2.5), alpha=False)
        im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        im.save(output / name, optimize=True, dpi=(240, 240))
        (docs / name[3:]).write_bytes((output / name).read_bytes())
        im.resize((1080, 1050), Image.Resampling.LANCZOS).save(review / f"page{idx}.png")
        im.resize((648, 630), Image.Resampling.LANCZOS).save(review / f"mini{idx}.png")
    print(name, (output / name).stat().st_size)
    assert (output / name).stat().st_size < 10_000_000


def node(x, y, w, h, name, title, rows, style="std", fs=22, ts=27, mono=False):
    dark = style == "dark"
    bg, bd, fg, mc, ic = {
        "dark": (pine, pine, white, "#E2F2E9", "#F6B486"),
        "std": (white, edge, navy, slate, green),
        "mint": (mint, green, pine, ink, green),
        "warm": (tan, "#CE774C", ink, ink, orange),
        "soft": (lighter, grid, ink, slate, green),
    }[style]
    rect(x, y, w, h, bg, bd, 2, 7)
    pitch = fs + 7
    span = ts + 9 + (len(rows) - 1) * pitch + fs if rows else ts
    y1 = y + (h - span) / 2 + ts * 0.84
    if name:
        glyph(name, x + 37, y1 - ts * 0.33, ic, 0.97)
    txt(x + (66 if name else 23), y1, title, ts, "B", fg, maxw=w - (83 if name else 42))
    for j, t in enumerate(rows):
        txt(x + 23, y1 + fs + 10 + j * pitch, t, fs, "M" if mono else "R", mc, maxw=w - 42)


def key(x, y, t, dotted=False):
    col = orange if dotted else green
    arrow((x, y - 7), (x + 45, y - 7), col=col, dash=dotted, lw=2.7, head=11)
    txt(x + 58, y, t, 20, "S", slate)


def note(x, y, w, title, lines, icon="lock", warm=False):
    color = orange if warm else green
    glyph(icon, x + 16, y + 9, color, 0.9)
    txt(x + 46, y + 17, title, 24, "B", color, maxw=w - 46)
    for i, t in enumerate(lines):
        txt(x + 46, y + 51 + i * 28, t, 22, "R", ink, maxw=w - 46)


def overview():
    begin(
        1,
        "Agent architecture",
        "A learner can ask about a course, upload a résumé or search for a role in the same chat.",
    )
    L, M, R = 64, 529, 994
    w = 382
    a, b, d = 255, 720, 1185
    # Browser and server, with position showing the trust boundary.
    label(64, 286, "BROWSER")
    line(155, 280, 911, 280)
    label(994, 286, "SERVER   /   NEXT.JS ON VERCEL")
    line(1325, 280, 1376, 280)
    node(
        L,
        310,
        w,
        121,
        "store",
        "Local history",
        ["Restore chats and profiles", "on the same device."],
        "soft",
    )
    node(
        M,
        310,
        w,
        121,
        "message",
        "React chat",
        ["Send a message, file or edit.", "Use OCR for scanned PDFs."],
    )
    node(
        R,
        310,
        w,
        121,
        "route",
        "Compass agent",
        ["POST /api/chat", "Validate input and route."],
        "dark",
    )
    arrow((448, 370), (527, 370), both=True)
    arrow((913, 370), (992, 370))
    line(a, 474, d, 474, green, 3)
    line(d, 431, d, 474, green, 3)
    circ(b, 474, 5)
    for x, t in [(a, "Program question"), (b, "Résumé upload"), (d, "Job search")]:
        arrow((x, 474), (x, 555))
        tag(x, 519, t)
    node(
        L,
        557,
        w,
        114,
        "book",
        "Alumnx overview",
        ["Use verified facts or retrieve", "2–3 relevant page excerpts."],
    )
    node(
        M,
        557,
        w,
        114,
        "file",
        "Read PDF or Word",
        ["Parse in memory. Remove", "common contact details."],
    )
    node(
        R,
        557,
        w,
        114,
        "case",
        "Search criteria",
        ["Use a keyword, filters or", "a manually entered profile."],
    )
    for x in (a, b, d):
        arrow((x, 672), (x, 718))
    node(
        L,
        720,
        w,
        123,
        "search",
        "Check evidence",
        ["Check Gemini’s citations,", "prices and years."],
    )
    node(
        M,
        720,
        w,
        123,
        "person",
        "Gemini 3.1 Flash-Lite",
        ["Extract skills, education,", "experience and target role."],
    )
    node(
        R,
        720,
        w,
        123,
        "links",
        "Alumnx Jobs · MCP",
        ["search_jobs_by_keyword", "search_jobs_by_resume"],
        "mint",
        fs=22,
        mono=True,
    )
    arrow((912, 781), (992, 781))
    for x in (a, d):
        arrow((x, 844), (x, 889))
    node(
        L,
        891,
        w,
        119,
        "check",
        "Program answer",
        ["Cite the source page or flag", "an unanswered question."],
    )
    node(
        M,
        891,
        w,
        119,
        "send",
        "Reply in chat",
        ["Show sources or job links.", "Offer profile corrections."],
        "dark",
    )
    node(
        R,
        891,
        w,
        119,
        "rank",
        "Rank matches",
        ["Filter, deduplicate and rank.", "Return up to six job links."],
    )
    arrow((447, 951), (527, 951))
    arrow((993, 951), (913, 951))
    arrow((572, 1011), (572, 1049), (255, 1049), (255, 1087), col=orange, dash=True)
    tag(375, 1055, "Optional vote", orange)
    arrow((b, 1011), (b, 1087), col=orange, dash=True)
    tag(b, 1055, "Response metrics", orange)
    node(
        L,
        1089,
        w,
        120,
        "vote",
        "Learner rating",
        ["Happy, Neutral or Not happy", "POST /api/admin"],
        "soft",
        fs=21.5,
    )
    node(
        M,
        1089,
        w,
        120,
        "store",
        "Private Vercel Blob",
        ["Topics, sentiment, feedback,", "tokens, cost and latency."],
        "soft",
    )
    node(
        R,
        1089,
        w,
        120,
        "chart",
        "Team Insights",
        ["Review issues and costs per", "chat with admin access."],
        "soft",
    )
    arrow((447, 1150), (527, 1150), col=orange, dash=True)
    arrow((912, 1150), (992, 1150), col=orange, dash=True)
    key(64, 1270, "Request and reply")
    key(327, 1270, "Analytics", True)
    glyph("lock", 620, 1262, green, 0.8)
    txt(
        648,
        1270,
        "Team metrics exclude chat text, profile details and uploaded files.",
        22,
        "S",
        ink,
        maxw=730,
    )
    finish("01-Compass-Architecture.png", "app/api/chat/route.ts   /   lib/events.ts")


def trace():
    begin(
        2,
        "From résumé to shortlist",
        "For a profile search, Compass runs two job queries in parallel and scores the combined results.",
    )
    a, b, d, e = 200, 532, 881, 1238
    for x, ww, ic, name in [
        (a, 272, "message", "Chat"),
        (b, 280, "route", "Next.js API"),
        (d, 322, "person", "Gemini 3.1 Flash-Lite"),
        (e, 276, "links", "Alumnx Jobs"),
    ]:
        bg = pine if x == b else mint if x == e else white
        fg = white if x == b else ink
        rect(x - ww / 2, 269, ww, 67, bg, pine if x == b else green if x == e else edge, 1.8, 6)
        w = width(name, 25, "B")
        glyph(ic, x - w / 2 - 9, 301, "#F6B486" if x == b else green, 0.95)
        txt(x - w / 2 + 22, 311, name, 25, "B", fg)
        line(x, 338, x, 742, edge, 2, True)
        circ(x, 742, 4.5, edge)

    def signal(start, end, y, caption, alt=False):
        col = orange if alt else green
        mid = (start + end) / 2
        length = abs(end - start)
        arrow((start, y), (end, y), col=col, lw=2.8, dash=alt, head=14)
        circ(start, y, 4.3, col)
        s = 22
        w = width(caption, s, "S")
        rect(mid - w / 2 - 10, y - 36, w + 20, 34, paper)
        center(mid, y - 11, caption, s, "S", orange if alt else ink, length - 16)

    signal(a, b, 396, "Upload PDF, DOC or DOCX")
    signal(b, d, 447, "Send redacted text")
    signal(d, b, 506, "Return structured profile")
    signal(a, b, 565, "Or enter a profile by hand", True)
    signal(b, e, 614, "Send keyword and profile in separate MCP calls")
    signal(e, b, 675, "Return listings with source URLs")
    signal(b, a, 730, "Show up to six matches")
    # Notes align with the service each recovery path belongs to.
    rect(942, 371, 263, 149, lighter, None, r=5)
    label(961, 402, "SCANNED PDF", orange)
    for j, t in enumerate(["Run English OCR in", "the browser. Allow", "manual entry too."]):
        txt(961, 435 + 29 * j, t, 21, "R", ink, maxw=230)
    line(64, 775, 1376, 775, grid, 1.75)
    glyph("check", 80, 810, green, 0.93)
    txt(109, 817, "Edit a skill to rerun the search without reuploading.", 21.5, "S", ink, maxw=601)
    glyph("links", 753, 810, green, 0.93)
    txt(
        783,
        817,
        "If one tool fails, Compass labels the results as partial.",
        21.5,
        "S",
        ink,
        maxw=593,
    )
    line(64, 850, 1376, 850, ink, 2)
    label(64, 897, "WORKED EXAMPLE   /   FICTIONAL APPLICANT")
    txt(63, 948, "AI Automation Engineer at DataBeat", 36, "B", navy)
    txt(
        64,
        990,
        "A fresher targeting Python Developer roles matches Python, SQL and FastAPI.",
        23,
        "R",
        slate,
        maxw=998,
    )
    txt(1250, 977, "66", 97, "B", green, "r")
    txt(1263, 972, "/ 100", 35, "S", slate)
    for i, (name, value, cap, why) in enumerate(
        [
            ("Skill coverage", 21, 35, "3 of 5 skills. LangChain and LangGraph are missing."),
            ("Matched skills", 25, 25, "3 × 8.5 points, capped at 25."),
            ("Title overlap", 0, 20, "Neither “Python” nor “Developer” appears in the title."),
            ("Experience", 20, 20, "The listing accepts applicants with 0–3 years of experience."),
        ]
    ):
        y = 1058 + i * 55
        line(64, y - 35, 1376, y - 35, grid, 1.35)
        txt(64, y, name, 23, "S", ink)
        rect(282, y - 16, cap * 7.4, 15, "#DCE7E1", r=1.8)
        if value:
            rect(282, y - 16, value * 7.4, 15, green, r=1.8)
        else:
            line(282, y - 17, 282, y, orange, 3)
        txt(665, y, f"{value} / {cap}", 22, "K", green, "r")
        txt(705, y, why, 21.5, "R", slate, maxw=674)
    line(64, 1244, 1376, 1244, grid, 1.35)
    txt(
        64,
        1284,
        "The score orders the shortlist. A job that requires too much experience loses 45 points.",
        22,
        "S",
        ink,
    )
    finish("02-Job-Matching.png", "lib/resume.ts   /   lib/jobs.ts")


def decision(y, t1, t2):
    x = 720
    path([(x, y - 99), (x + 208, y), (x, y + 99), (x - 208, y)], green, 2.4, fill=mint, closed=True)
    center(x, y - 6, t1, 25, "B", ink, 307)
    center(x, y + 26, t2, 25, "B", ink, 258)
    arrow((511, y), (417, y))
    arrow((929, y), (1023, y))
    center(464, y - 14, "Yes", 21, "K", green)
    center(976, y - 14, "No", 21, "K", green)


def evidence():
    begin(
        3,
        "How Compass checks program answers",
        "Compass uses the Alumnx overview to answer course questions and flags missing policies for review.",
    )
    decision(368, "Is there a rule", "for this question?")
    node(
        64,
        280,
        351,
        176,
        "book",
        "Verified lookup",
        ["Use a reviewed answer", "with page references or", "flag a known gap."],
        fs=22,
    )
    node(
        1025,
        280,
        351,
        176,
        "search",
        "Page retrieval",
        ["Give Gemini 2–3 excerpts.", "Check cited pages, rupee", "amounts and years."],
        fs=22,
    )
    line(239, 457, 239, 510, green, 3)
    line(1201, 457, 1201, 510, green, 3)
    line(239, 510, 1201, 510, green, 3)
    circ(720, 510, 5)
    arrow((720, 510), (720, 552))
    decision(655, "Is there enough", "evidence?")
    node(
        64,
        569,
        351,
        172,
        "check",
        "Cite the answer",
        ["Show the learner which", "pages support the facts", "in the response."],
        "dark",
        fs=22,
    )
    node(
        1025,
        569,
        351,
        172,
        "message",
        "Flag a gap",
        ["Explain what is missing", "and direct the learner to", "support@alumnx.com."],
        "warm",
        fs=22,
    )
    line(64, 797, 1376, 797, ink, 2)
    line(716, 823, 716, 1011, grid, 1.75)
    label(64, 845, "QUESTION   /   OVERVIEW PAGES 5 AND 7")
    label(758, 845, "FOLLOW-UP   /   MISSING POLICY", orange)
    txt(63, 892, "“How do the two Accelerator plans compare?”", 27, "S", navy, maxw=636)
    txt(757, 892, "“Can I pay by EMI?”", 27, "S", navy)
    for i, t in enumerate(
        [
            "Standard costs ₹20,060. The ₹25,000 plan adds",
            "placement support and mock interviews. Both prices",
            "include GST. The difference is ₹4,940.",
        ]
    ):
        txt(64, 933 + i * 32, t, 23, "R", slate, maxw=627)
    for i, t in enumerate(
        [
            "The overview gives no EMI terms. Compass refers the",
            "learner to support and logs the issue as “Payment plans”",
            "for the team to review.",
        ]
    ):
        txt(758, 933 + i * 32, t, 23, "R", slate, maxw=620)
    line(64, 1041, 1376, 1041, grid, 1.75)
    txt(64, 1095, "What the team can review", 33, "B", navy)
    glyph("lock", 1010, 1086, green, 0.82)
    txt(1376, 1093, "Admin access   /   Latest 100 replies", 20, "S", green, "r")
    for x, ic, t, rows in [
        (
            64,
            "links",
            "Unanswered questions",
            [
                "Group gaps by topic. Ask",
                "admissions to confirm EMI terms",
                "before publishing an answer.",
            ],
        ),
        (
            522,
            "vote",
            "Satisfaction",
            [
                "Use the latest learner rating.",
                "When none exists, show a labeled",
                "AI estimate if available.",
            ],
        ),
        (
            982,
            "chart",
            "Usage and cost",
            ["Track tokens, latency and", "estimated spend by stage.", "Sum costs for each chat."],
        ),
    ]:
        glyph(ic, x + 15, 1147, green, 0.92)
        txt(x + 41, 1155, t, 24, "B", ink, maxw=368)
        for i, s in enumerate(rows):
            txt(x, 1196 + i * 31, s, 22, "R", slate, maxw=408)
    finish(
        "03-Answers-and-Feedback.png",
        "lib/facts.ts   /   lib/ai.ts   /   lib/review.ts   /   lib/usage.ts",
    )


if __name__ == "__main__":
    overview()
    trace()
    evidence()
    book.set_metadata({"title": "Compass | Agent architecture", "author": "Rahul Kadyan"})
    book.save(docs / "architecture.pdf", garbage=4, deflate=True)
    book.close()
