import os
import secrets
import unittest

from httpx import ASGITransport, AsyncClient

os.environ["AI_SERVICE_KEY"] = secrets.token_hex(32)
from app.main import app


class HealthTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        )
        self.addAsyncCleanup(self.client.aclose)

    async def test_private(self):
        for headers in ({}, {"X-Service-Key": "bad"}):
            response = await self.client.get("/health", headers=headers)
            self.assertEqual(response.status_code, 401)
            self.assertFalse(response.json()["ok"])

    async def test_health(self):
        response = await self.client.get(
            "/health", headers={"X-Service-Key": os.environ["AI_SERVICE_KEY"]}
        )
        self.assertEqual(response.json(), {"ok": True, "service": "resumeiq-ai"})

    async def test_unknown(self):
        self.assertEqual((await self.client.get("/livez")).json(), {"ok": True})
        self.assertEqual((await self.client.get("/missing")).status_code, 404)

    async def test_internal_access(self):
        for path in ["documents/parse", "jobs/parse", "ats/analyze"]:
            response = await self.client.post("/internal/" + path, json={})
            self.assertEqual(response.status_code, 401)
        headers = {"X-Service-Key": os.environ["AI_SERVICE_KEY"]}
        response = await self.client.post(
            "/internal/ats/analyze", json={"text": "bad"}, headers=headers
        )
        self.assertEqual(response.status_code, 422)

    async def test_image_endpoint(self):
        import io
        import shutil

        from PIL import Image, ImageDraw, ImageFont

        from app.document import DATA

        if not (DATA / "eng.traineddata").exists() and not shutil.which("tesseract"):
            self.skipTest("No OCR installed")
        buf = io.BytesIO()
        image = Image.new("RGB", (960, 200), "white")
        ImageDraw.Draw(image).text(
            (35, 50),
            "Python Developer",
            font=ImageFont.load_default(size=68),
            fill="black",
        )
        image.save(buf, format="PNG")
        headers = {"X-Service-Key": os.environ["AI_SERVICE_KEY"]}
        response = await self.client.post(
            "/internal/documents/parse?kind=png",
            headers=headers,
            content=buf.getvalue(),
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("Python", response.json()["structured"]["skills"])
        response = await self.client.post(
            "/internal/documents/parse?kind=pdf",
            content=b"%PDF-broken",
            headers=headers,
        )
        self.assertEqual(response.status_code, 422)
