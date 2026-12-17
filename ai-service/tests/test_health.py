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
        self.assertEqual((await self.client.get("/missing")).status_code, 404)
