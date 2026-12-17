"""Local diagnostic only. Uses the synthetic fixtures from the Python suite."""

import os
import sys
import time
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "ai-service"
os.chdir(root)
sys.path[:0] = [str(root), str(root / "tests")]
import psutil
from app.document import extract
from app.scoring import analyze
from test_pipeline import META, pdf_bytes, sample


def measure(name, fn):
    start = time.perf_counter()
    result = fn()
    print(
        name,
        round(time.perf_counter() - start, 3),
        "seconds",
        round(psutil.Process().memory_info().rss / 1048576, 1),
        "MiB RSS",
        result.get("mode", ""),
    )


for scan in [False, True]:
    blob = pdf_bytes(scan)
    measure("scan" if scan else "native", lambda data=blob: extract(data, "pdf"))
for label in ["first", "warm"]:
    measure(
        label,
        lambda: analyze(
            sample("Python SQL"),
            "Required: SQL, Python\nResponsibilities: Built reports with Python",
            META,
        ),
    )
