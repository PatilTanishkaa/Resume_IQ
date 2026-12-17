import base64
import io
import re
from html import escape
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field

from .studio import router


class Block(BaseModel):
    heading: str
    entries: list[str]


class DocumentSpec(BaseModel):
    blocks: list[Block] = Field(min_length=1, max_length=200)
    template: Literal["Classic Professional", "Modern Minimal"]
    size: int = Field(ge=9, le=13)
    margin: int = Field(ge=12, le=28)
    format: Literal["pdf", "docx"]


def parts(value):
    for text in re.split(
        r'(https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:/[^\s<>"]*)?)', value
    ):
        yield (
            text,
            text.startswith("https://")
            and bool(
                re.fullmatch(
                    r'https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:/[^\s<>"]*)?', text
                )
            ),
        )


def pdf(spec, lines, stream):
    import pymupdf
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate

    margin = spec.margin * mm
    modern = spec.template == "Modern Minimal"
    doc = SimpleDocTemplate(
        stream,
        pagesize=A4,
        topMargin=margin,
        bottomMargin=margin,
        leftMargin=margin,
        rightMargin=margin,
    )
    story = []
    for heading, line in lines:
        size = spec.size + 2 * heading
        style = ParagraphStyle(
            "resume",
            fontName=("Helvetica" if modern else "Times")
            + ("-Bold" if heading else "" if modern else "-Roman"),
            fontSize=size,
            leading=size * 1.35,
            spaceBefore=7 * heading,
            spaceAfter=5,
            textColor="#4236a4" if modern and heading else "#151923",
            keepWithNext=heading,
        )
        story.append(
            Paragraph(
                "".join(
                    f'<link href="{escape(s)}" color="blue">{escape(s)}</link>'
                    if link
                    else escape(s)
                    for s, link in parts(line)
                ),
                style,
            )
        )
    doc.build(story)
    with pymupdf.open(stream=stream.getvalue(), filetype="pdf") as result:
        return "".join(page.get_text() for page in result)


def word(spec, lines, stream):
    from docx import Document
    from docx.opc.constants import RELATIONSHIP_TYPE as RT
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Mm, Pt, RGBColor

    doc = Document()
    section = doc.sections[0]
    section.page_height, section.page_width = Mm(297), Mm(210)
    section.top_margin = section.bottom_margin = section.left_margin = (
        section.right_margin
    ) = Mm(spec.margin)
    modern = spec.template == "Modern Minimal"
    for heading, line in lines:
        p = doc.add_paragraph()
        p.paragraph_format.keep_with_next = heading
        p.paragraph_format.space_after = Pt(5)
        for text, link in parts(line):
            run = p.add_run(text)
            run.font.name = "Arial" if modern else "Times New Roman"
            run.font.size = Pt(spec.size + 2 * heading)
            run.bold = heading
            if modern and heading:
                run.font.color.rgb = RGBColor.from_string("4236A4")
            if link:
                anchor = OxmlElement("w:hyperlink")
                anchor.set(
                    qn("r:id"), p.part.relate_to(text, RT.HYPERLINK, is_external=True)
                )
                run.underline = True
                anchor.append(run._r)
                p._p.append(anchor)
    doc.save(stream)
    return "".join(p.text for p in Document(io.BytesIO(stream.getvalue())).paragraphs)


@router.post("/versions/export")
def export(spec: DocumentSpec) -> dict:
    lines = []
    for b in spec.blocks:
        if b.heading:
            lines.append((True, b.heading))
        lines.extend((False, x) for x in b.entries)
    content = "".join(line for _, line in lines)
    if not content or len(content) > 40000:
        raise HTTPException(422)
    stream = io.BytesIO()
    result = (pdf if spec.format == "pdf" else word)(spec, lines, stream)
    if "".join(result.split()) != "".join(content.split()):
        raise HTTPException(422)
    return {"file": base64.b64encode(stream.getvalue()).decode()}
