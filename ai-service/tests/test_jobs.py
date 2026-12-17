import unittest
from unittest.mock import patch

from test_pipeline import META

from app.job_details import enrich
from app.language import job
from app.scoring import analyze


class JobChecks(unittest.TestCase):
    def test_synthetic_deloitte(self):
        # Synthetic regression, only the employer and role were supplied.
        result = job(
            "Executive/Senior Executive at Deloitte\nLocation: Pune\nHybrid\nResponsibilities:\nPrepare reports\nPrepare the reports\nSupport a Data Analyst"
        )
        self.assertEqual(result["title"], "Executive/Senior Executive")
        self.assertEqual(result["company"], "Deloitte")
        self.assertEqual(len(result["responsibilities"]), 2)
        self.assertEqual(job("Work with a Data Analyst")["title"], "Untitled job")
        self.assertEqual(
            job("Role: You will support a Software Engineer")["title"], "Untitled job"
        )

    def test_alternatives(self):
        jd = "Required: React, Angular or Vue.js and SQL\nPreferred: Java"
        self.assertEqual(job(jd)["required"], ["React or Angular or Vue", "SQL"])
        report = analyze("Skills\nVue.js SQL", jd, META)
        self.assertEqual(report["skills"]["required"]["missing"], [])
        self.assertEqual(report["skills"]["preferred"]["missing"], ["Java"])

    @patch.dict("os.environ", GEMINI_API_KEY="test", GEMINI_MODEL="fake")
    @patch("app.job_details.request")
    def test_allow_only_supported_quotes(self, request):
        text = "Our office is in Pune"
        request.return_value = {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {
                                "text": '{"spans":[{"field":"location","text":"Pune"},{"field":"title","text":"Engineer"}]}'
                            }
                        ]
                    }
                }
            ]
        }
        result = enrich(text, job(text))
        self.assertEqual(result["fields"]["location"], ["Pune"])
        self.assertEqual(result["title"], "Untitled job")
        request.return_value = {}
        self.assertIn("fallback", enrich(text, job(text))["fields"])
