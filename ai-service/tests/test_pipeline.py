import io
import shutil
import unittest
import zipfile
from unittest.mock import patch

import pymupdf
from docx import Document
from PIL import Image, ImageDraw, ImageFont

from app import document
from app.eligibility import NO, UNKNOWN, YES, assess
from app.language import job, resume, skills
from app.matching import encoder
from app.scoring import analyze

META = {"method": "native", "warnings": []}
CASES = [
    ("strong", "Java, SQL, Git", "Java|SQL|Git", "Java, SQL, Git"),
    ("weak", "Sales", "Sales", "Java, Python"),
    (
        "frontend",
        "JS React.js HTML CSS",
        "JavaScript|React|HTML|CSS",
        "React, JavaScript",
    ),
    ("full stack", "ReactJS NodeJS MongoDB", "React|Node.js|MongoDB", "Node.js, React"),
    (
        "data analyst",
        "MS Excel SQL Power BI",
        "Microsoft Excel|SQL|Power BI",
        "Microsoft Excel and Tableau",
    ),
    (
        "business analyst",
        "stakeholder management, business analysis",
        "Stakeholder management|Business analysis",
        "Stakeholder management",
    ),
    (
        "customer success",
        "CRM Onboarding",
        "Customer relationship management|Onboarding",
        "Customer relationship management",
    ),
    (
        "sales associate",
        "Lead generation, sales",
        "Lead generation|Sales",
        "Sales, cold calling",
    ),
    ("fresher", "Python", "Python", "Python\nFreshers welcome"),
    ("missing", "SQL", "SQL", "SQL and Tableau"),
    (
        "aliases",
        "RESTful API, Postgres",
        "REST API|PostgreSQL",
        "REST APIs and PostgreSQL",
    ),
    ("boundaries", "JavaScript and coding", "JavaScript", "Java, C"),
    ("stuffing", "Java " * 12, "Java", "Java and Python"),
    ("unknown", "C++ C# .NET", "C++|C#|.NET", "C++\nCGPA: 8"),
    ("mismatch", "Git", "Git", "Git\nGraduation year: 2025"),
    (
        "multiword",
        "object-oriented programming and data visualization",
        "Object-oriented programming|Data visualization",
        "OOP",
    ),
    ("unrelated", "scalable communication", "Communication", "C, Java"),
]


def sample(s):
    return (
        "Sample Candidate\nstudent@example.org\nEducation\nGraduation year: 2024\nSkills\n"
        + s
        + "\nProjects\nBuilt a prototype with "
        + s
    )


def pdf_bytes(scan=False, locked=False):
    with pymupdf.open() as pdf:
        page = pdf.new_page()
        if scan:
            page.insert_image(pymupdf.Rect(0, 0, 550, 150), stream=image_bytes())
        else:
            page.insert_text((40, 40), sample("Python"))
        if locked:
            return pdf.tobytes(
                encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw="owner", user_pw="user"
            )
        return pdf.tobytes()


def image_bytes(kind="PNG"):
    image = Image.new("RGB", (1100, 300), "white")
    ImageDraw.Draw(image).text(
        (40, 60), "Python Developer", font=ImageFont.load_default(size=70), fill="black"
    )
    out = io.BytesIO()
    image.save(out, kind)
    return out.getvalue()


class Evaluation(unittest.TestCase):
    def test_labels(self):
        tp = fp = fn = 0
        for name, s, labels, needed in CASES:
            expected = set(labels.split("|"))
            found = set(skills(sample(s)))
            tp += len(expected & found)
            fp += len(found - expected)
            fn += len(expected - found)
        print(
            "skill labels",
            tp,
            fp,
            fn,
            "precision recall F1",
            tp / (tp + fp),
            tp / (tp + fn),
            2 * tp / (2 * tp + fp + fn),
        )
        self.assertEqual((tp, fp, fn), (33, 0, 0))

    @patch("app.matching.encoder", return_value=None)
    def test_scores(self, _):
        outputs = {}
        for name, s, labels, needed in CASES:
            with self.subTest(name=name):
                args = (sample(s), "Required: " + needed, META)
                a = analyze(*args)
                self.assertEqual(a, analyze(*args))
                self.assertGreaterEqual(a["score"], 0)
                self.assertLessEqual(a["score"], 100)
                self.assertAlmostEqual(
                    sum(c["contribution"] for c in a["components"]),
                    a["score"],
                    delta=0.006,
                )
                for c in a["components"]:
                    self.assertAlmostEqual(
                        c["contribution"],
                        (c["raw"] or 0) * c["effective"] / 100,
                        delta=0.006,
                    )
                self.assertEqual(a["mode"], "Lexical fallback")
                self.assertFalse(a["components"][2]["applicable"])
                self.assertAlmostEqual(
                    sum(c["effective"] for c in a["components"]), 100, places=2
                )
                outputs[name] = a
        self.assertGreater(outputs["strong"]["score"], outputs["weak"]["score"])
        self.assertFalse(outputs["boundaries"]["skills"]["required"]["matched"])
        self.assertEqual(outputs["mismatch"]["eligibility"][0]["status"], NO)
        self.assertEqual(outputs["unknown"]["eligibility"][0]["status"], UNKNOWN)
        self.assertEqual(outputs["fresher"]["components"][1]["raw"], 100)
        self.assertLessEqual(
            outputs["stuffing"]["score"],
            analyze(sample("Java"), "Required: Java and Python", META)["score"],
        )
        self.assertFalse(
            analyze("Education", "Job title: Intern", META)["components"][0][
                "applicable"
            ]
        )
        print(
            "strong fallback",
            outputs["strong"]["score"],
            [c["raw"] for c in outputs["strong"]["components"]],
        )

    def test_semantic(self):
        if encoder() is None:
            self.skipTest("No MiniLM artifacts installed")
        args = (
            sample("Python"),
            "Required: Python\nResponsibilities: Built a prototype with Python",
            META,
        )
        r = analyze(*args)
        self.assertEqual(r["mode"], "Semantic + lexical")
        self.assertEqual(r, analyze(*args))
        self.assertTrue(r["passages"][0]["matched"])
        print(
            "semantic example",
            r["model"],
            r["score"],
            [c["raw"] for c in r["components"]],
            r["passages"][0],
        )

    def test_entities(self):
        self.assertEqual(skills("No Java experience, not Python"), [])
        self.assertEqual(job("Java not required")["required"], [])
        result = job(
            "Company: Example\nJob title: Developer\nRequired: JS\nPreferred: SQL\nSalary: 5 LPA"
        )
        self.assertEqual(result["required"], ["JavaScript"])
        self.assertEqual(result["preferred"], ["SQL"])
        self.assertEqual(result["company"], "Example")
        self.assertIn("Projects", resume(sample("Python"))["sections"])
        self.assertEqual(
            skills("C# JavaScript C++ .NET"), [".NET", "C#", "C++", "JavaScript"]
        )
        self.assertEqual(
            assess({"grades": ["CGPA: 8"]}, "Percentage: 75%")[0]["status"], UNKNOWN
        )
        self.assertEqual(assess({"grades": ["CGPA: 8"]}, "CGPA: 9")[0]["status"], YES)
        self.assertEqual(
            assess({"experience": ["3 years experience"]}, "Experience: 1 year")[0][
                "status"
            ],
            NO,
        )

    def test_native(self):
        self.assertIn("Python", document.extract(pdf_bytes(), "pdf")["text"])
        buf = io.BytesIO()
        doc = Document()
        doc.add_paragraph("Skills: Python")
        doc.add_table(rows=1, cols=1).cell(0, 0).text = "Git"
        doc.save(buf)
        self.assertIn("Git", document.extract(buf.getvalue(), "docx")["text"])

    def test_ocr(self):
        if not (document.DATA / "eng.traineddata").exists() and not shutil.which(
            "tesseract"
        ):
            self.skipTest("Install OCR data")
        for kind, data in [
            ("pdf", pdf_bytes(True)),
            ("png", image_bytes()),
            ("jpeg", image_bytes("JPEG")),
        ]:
            row = document.extract(data, kind)
            self.assertTrue(row["metadata"]["ocr"])
            self.assertIn("python", row["text"].lower())

    def test_rejections(self):
        with (
            patch("app.document.LIMIT", 0),
            self.assertRaisesRegex(document.Invalid, "PAGES"),
        ):
            document.extract(pdf_bytes(), "pdf")
        with (
            patch("app.document.PIXELS", 100),
            self.assertRaisesRegex(document.Invalid, "PIXELS"),
        ):
            document.extract(image_bytes(), "png")
        with self.assertRaisesRegex(document.Invalid, "LOCKED"):
            document.extract(pdf_bytes(locked=True), "pdf")
        for kind in ["pdf", "docx", "jpeg", "exe"]:
            with self.assertRaises((ValueError, OSError, zipfile.BadZipFile)):
                document.extract(b"fake", kind)
        with (
            patch("app.document.ocr", side_effect=document.Invalid("OCR_UNAVAILABLE")),
            self.assertRaisesRegex(document.Invalid, "OCR_UNAVAILABLE"),
        ):
            document.extract(pdf_bytes(True), "pdf")
