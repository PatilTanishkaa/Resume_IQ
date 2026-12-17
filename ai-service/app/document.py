"""One disposable process per document. No user-controlled filesystem paths."""

import io
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

if __name__ == "__main__" and sys.platform.startswith("linux"):
    import resource

    resource.setrlimit(resource.RLIMIT_AS, (1024**3, 1024**3))
    resource.setrlimit(resource.RLIMIT_CPU, (25, 26))

from PIL import Image

LIMIT = min(30, max(1, int(os.getenv("MAX_PAGES", "8"))))
PIXELS = 12000000
Image.MAX_IMAGE_PIXELS = PIXELS
DATA = Path(os.getenv("TESSDATA_DIR", "../.local/compact"))


class Invalid(ValueError):
    pass


def ocr(image: Image.Image) -> tuple[str, float | None]:
    if (DATA / "eng.traineddata").exists():
        try:
            from tesserocr import PyTessBaseAPI

            with PyTessBaseAPI(path=str(DATA.resolve()), lang="eng") as api:
                api.SetImage(image.convert("RGB"))
                return api.GetUTF8Text(), api.MeanTextConf()
        except (ImportError, RuntimeError):
            pass
    cmd = shutil.which("tesseract")
    if not cmd:
        raise Invalid("OCR_UNAVAILABLE")
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    result = subprocess.run(
        [cmd, "stdin", "stdout", "-l", "eng", "tsv"],
        input=buf.getvalue(),
        capture_output=True,
        check=False,
        timeout=15,
    )
    if result.returncode:
        raise Invalid("OCR_UNAVAILABLE")
    lines = {}
    scores = []
    for row in result.stdout.decode().splitlines()[1:]:
        cells = row.split("\t", 11)
        if len(cells) == 12 and cells[11].strip():
            lines.setdefault(tuple(cells[1:5]), []).append(cells[11])
            scores.append(float(cells[10]))
    return "\n".join(" ".join(v) for v in lines.values()), sum(scores) / len(
        scores
    ) if scores else None


def word(blob: bytes) -> tuple[str, int]:
    from docx import Document
    from docx.text.paragraph import Paragraph

    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        items = archive.infolist()
        if (
            len(items) > 500
            or sum(i.file_size for i in items) > 24000000
            or "word/document.xml" not in archive.namelist()
        ):
            raise Invalid("INVALID")
        for item in items:
            if (
                ".." in item.filename
                or item.filename.startswith(("/", "\\"))
                or item.flag_bits & 1
                or item.filename.endswith((".bin", ".exe"))
                or item.file_size > max(item.compress_size * 200, 1000000)
            ):
                raise Invalid("INVALID")
            if item.filename.endswith((".xml", ".rels")):
                xml = archive.read(item)
                if b"<!DOCTYPE" in xml or b"<!ENTITY" in xml:
                    raise Invalid("INVALID")
    doc = Document(io.BytesIO(blob))
    body = doc.element.xml
    pages = 1 + len(re.findall(r'<w:br [^>]*w:type="page"', body))
    if pages > LIMIT:
        raise Invalid("PAGES")
    lines = []
    for item in doc.iter_inner_content():
        if isinstance(item, Paragraph):
            lines.append(item.text)
        else:
            for row in item.rows:
                lines.append(" | ".join(cell.text for cell in row.cells))
    return "\n".join(lines), pages


def extract(blob: bytes, kind: str) -> dict:
    pages = []
    warnings = []
    confidence = []
    count = 1
    if kind == "pdf":
        import pymupdf as pdf

        if not blob.startswith(b"%PDF-"):
            raise Invalid("INVALID")
        with pdf.open(stream=blob, filetype="pdf") as doc:
            if doc.needs_pass:
                raise Invalid("LOCKED")
            if not 0 < len(doc) <= LIMIT:
                raise Invalid("PAGES")
            if doc.is_repaired:
                raise Invalid("INVALID")
            count = len(doc)
            for i, page in enumerate(doc, 1):
                text = page.get_text("text", sort=True)
                if len(text) > 40000:
                    raise Invalid("LENGTH")
                blocks = page.get_text("blocks")[:100]
                if any(
                    a[2] < b[0] - 12 and min(a[3], b[3]) - max(a[1], b[1]) > 5
                    for a in blocks
                    for b in blocks
                ):
                    warnings.append(
                        f"Page {i} may contain columns. Check reading order or use a single column."
                    )
                if len(text.strip()) < 25 and (page.get_images() or not text.strip()):
                    if page.rect.width * page.rect.height * 4 > PIXELS:
                        raise Invalid("PIXELS")
                    pix = page.get_pixmap(
                        matrix=pdf.Matrix(2, 2), colorspace=pdf.csRGB, alpha=False
                    )
                    try:
                        text, score = ocr(
                            Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                        )
                        confidence.append(score)
                    except Invalid:
                        warnings.append(
                            f"Page {i} could not use OCR. Check missing text or upload a searchable PDF."
                        )
                    if not text.strip():
                        warnings.append(
                            f"Page {i} has no readable text. Replace the scan."
                        )
                pages.append(text)
                if sum(map(len, pages)) > 40000:
                    raise Invalid("LENGTH")
    elif kind == "docx":
        text, count = word(blob)
        warnings.append(
            "DOCX page count uses explicit page breaks. Check tables, headers and reading order."
        )
        pages.append(text)
    elif kind in ("png", "jpeg"):
        with Image.open(io.BytesIO(blob), formats=[kind.upper()]) as image:
            if (
                image.width * image.height > PIXELS
                or getattr(image, "n_frames", 1) != 1
            ):
                raise Invalid("PIXELS")
            text, score = ocr(image)
            pages.append(text)
            confidence.append(score)
    else:
        raise Invalid("INVALID")
    original = "\n".join(pages)
    clean = "\n".join(
        " ".join(line.split()) for line in original.splitlines() if line.strip()
    )
    if not clean:
        raise Invalid(
            "OCR_UNAVAILABLE"
            if any("could not use OCR" in w for w in warnings)
            else "EMPTY"
        )
    if (
        len(original) > 40000
        or len(clean.splitlines()) > 800
        or any(len(line) > 4000 for line in clean.splitlines())
    ):
        raise Invalid("LENGTH")
    if confidence:
        warnings.append(
            "Image-based content lacks reliable selectable text. Review OCR or export a searchable PDF."
        )
    scores = [v for v in confidence if v is not None]
    return {
        "original": original,
        "text": clean,
        "metadata": {
            "pages": count,
            "method": "native"
            if not confidence
            else "OCR"
            if len(confidence) == count
            else "mixed",
            "ocr": bool(confidence),
            "confidence": round(sum(scores) / len(scores), 1) if scores else None,
            "warnings": warnings,
        },
    }


if __name__ == "__main__":
    try:
        result = extract(sys.stdin.buffer.read(), sys.argv[1])
    except Invalid as exc:
        result = {"error": str(exc)}
    except Exception:  # noqa: BLE001 - isolate native parser failures from the API
        result = {"error": "INVALID"}
    print(json.dumps(result, ensure_ascii=True))
