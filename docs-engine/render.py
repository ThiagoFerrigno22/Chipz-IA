"""Fixed data-to-document renderer. No evaluation of user instructions/code."""
import base64
import csv
import io
import json
import re
import sys
import textwrap
from xml.sax.saxutils import escape

GOLD = "B88628"
DARK = "17202A"


def blocks(content):
    for line in content.splitlines():
        line = line.strip()
        if not line:
            continue
        match = re.match(r"^(#{1,6})\s+(.+)", line)
        if match:
            yield ("title" if len(match[1]) == 1 else "heading", match[2])
        elif re.match(r"^[-*+]\s+", line):
            yield ("bullet", line[2:].strip())
        else:
            yield ("body", line)


def word(source, title, out):
    from docx import Document
    from docx.shared import Inches, Pt, RGBColor
    d = Document()
    sec = d.sections[0]
    sec.top_margin = sec.bottom_margin = Inches(.8)
    sec.left_margin = sec.right_margin = Inches(.85)
    normal = d.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(6)
    for style, size in [("Title", 28), ("Heading 1", 17), ("Heading 2", 14)]:
        d.styles[style].font.color.rgb = RGBColor.from_string(GOLD)
        d.styles[style].font.size = Pt(size)
    entries = list(blocks(source))
    if not entries or entries[0][0] != "title":
        d.add_heading(title, 0)
    for kind, value in entries:
        if kind in ("title", "heading"):
            d.add_heading(value, 0 if kind == "title" else 1)
        else:
            d.add_paragraph(value, style="List Bullet" if kind == "bullet" else "Normal")
    d.core_properties.title = title
    d.save(out)


def pdf(source, title, out):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
    doc = SimpleDocTemplate(out, pagesize=A4, title=title, leftMargin=49,
                            rightMargin=49, topMargin=50, bottomMargin=50)
    styles = getSampleStyleSheet()
    styles["Title"].textColor = colors.HexColor("#" + GOLD)
    styles["Heading2"].textColor = colors.HexColor("#" + GOLD)
    styles["BodyText"].fontSize = 11
    styles["BodyText"].leading = 16
    flow = []
    items = list(blocks(source))
    if not items or items[0][0] != "title":
        flow.append(Paragraph(escape(title), styles["Title"]))
    for kind, value in items:
        style = "Title" if kind == "title" else "Heading2" if kind == "heading" else "BodyText"
        flow.append(Paragraph(escape(value), styles[style], bulletText="•" if kind == "bullet" else None))
        flow.append(Spacer(1, 6))
    def footer(canvas, d):
        canvas.setFont("Helvetica", 9)
        canvas.setFillColor(colors.HexColor("#" + GOLD))
        canvas.drawRightString(A4[0] - 49, 28, str(d.page))
    doc.build(flow, onFirstPage=footer, onLaterPages=footer)


def cell_value(value):
    # No Excel formulas or DDE. Retain leading zeroes and long identifiers.
    if re.fullmatch(r"-?(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?", value):
        return float(value) if "." in value else int(value)
    return value


def spreadsheet(source, title, out):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
    try:
        dialect = csv.Sniffer().sniff(source[:4096], delimiters=",;\t")
    except csv.Error:
        dialect = csv.excel
    rows = list(csv.reader(io.StringIO(source), dialect))
    if not rows or len(rows) > 1000 or max(map(len, rows)) > 50:
        raise ValueError("CSV deve ter 1 a 1000 linhas e até 50 colunas.")
    if any(len(row) != len(rows[0]) for row in rows):
        raise ValueError("CSV deve ter o mesmo número de colunas em cada linha.")
    w = Workbook()
    s = w.active
    s.title = re.sub(r"[\\/:?*\[\]]", "_", title)[:31] or "Dados"
    widths = [12] * len(rows[0])
    for i, row in enumerate(rows, 1):
        for j, value in enumerate(row, 1):
            c = s.cell(i, j, value if i == 1 else cell_value(value))
            if isinstance(c.value, str):
                c.data_type = "s"
            c.alignment = Alignment(vertical="center", wrap_text=True)
            if i == 1:
                c.font = Font(bold=True, color="FFFFFF")
                c.fill = PatternFill("solid", fgColor=GOLD)
            elif i % 2 == 0:
                c.fill = PatternFill("solid", fgColor="F3F0E9")
            widths[j-1] = min(50, max(widths[j-1], len(value) + 3))
    for j, width in enumerate(widths, 1):
        s.column_dimensions[get_column_letter(j)].width = width
    s.freeze_panes = "A2"
    s.auto_filter.ref = s.dimensions
    w.save(out)


def presentation(source, title, out):
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.dml.color import RGBColor
    p = Presentation()
    p.slide_width, p.slide_height = Inches(13.333), Inches(7.5)
    sections = []
    heading, lines, explicit = title, [], False
    for kind, value in blocks(source):
        if kind in ("title", "heading"):
            if lines or explicit:
                sections.append((heading, lines))
            heading, lines, explicit = value, [], True
        else:
            lines.extend(textwrap.wrap(("• " if kind == "bullet" else "") + value,
                                       width=64, break_long_words=True) or [""])
    if lines or explicit or not sections:
        sections.append((heading, lines))
    for heading, lines in sections:
        for start in range(0, max(1, len(lines)), 8):
            slide = p.slides.add_slide(p.slide_layouts[6])
            fill = slide.background.fill
            fill.solid(); fill.fore_color.rgb = RGBColor.from_string(DARK)
            h = slide.shapes.add_textbox(Inches(.65), Inches(.35), Inches(12), Inches(1.3)).text_frame
            h.word_wrap = True
            h.text = heading[:130] + ("…" if len(heading) > 130 else "") + (" — continuação" if start else "")
            h.paragraphs[0].font.size = Pt(26 if len(heading) < 85 else 17)
            h.paragraphs[0].font.bold = True
            h.paragraphs[0].font.color.rgb = RGBColor.from_string("EABF65")
            b = slide.shapes.add_textbox(Inches(.75), Inches(1.9), Inches(11.8), Inches(5)).text_frame
            b.word_wrap = True
            for i, line in enumerate(lines[start:start+8]):
                para = b.paragraphs[0] if i == 0 else b.add_paragraph()
                para.text = line
                para.font.size = Pt(20)
                para.font.color.rgb = RGBColor.from_string("FFFFFF")
                para.space_after = Pt(9)
            footer = slide.shapes.add_textbox(Inches(11.7), Inches(7), Inches(1), Inches(.3)).text_frame
            footer.text = str(len(p.slides))
            footer.paragraphs[0].font.color.rgb = RGBColor.from_string("EABF65")
    p.save(out)


def render(data):
    source, title, fmt = data["content"], data["title"], data["format"]
    if not isinstance(source, str) or not source.strip() or len(source.encode("utf-8")) > 24000:
        raise ValueError("Conteúdo vazio ou acima do limite.")
    out = io.BytesIO()
    {"docx": word, "pdf": pdf, "xlsx": spreadsheet, "pptx": presentation}[fmt](source, title, out)
    if out.tell() > 4 * 1024 * 1024:
        raise ValueError("Documento acima de quatro MB.")
    return out.getvalue()


if __name__ == "__main__":
    try:
        payload = json.loads(sys.stdin.read(120000))
        sys.stdout.write(base64.b64encode(render(payload)).decode("ascii"))
    except (ValueError, KeyError) as err:
        sys.stderr.write(str(err)[:300])
        sys.exit(1)
