"""Install verified local model assets. Run from the repository root."""

import hashlib
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / ".local" / "compact"
BASE = "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/"
ARTIFACTS = {
    "model.onnx": (
        BASE + "onnx/model_quint8_avx2.onnx",
        "B941BF19F1F1283680F449FA6A7336BB5600BDCD5F84D10DDC5CD72218A0FD21",
    ),
    "tokenizer.json": (
        BASE + "tokenizer.json",
        "BE50C3628F2BF5BB5E3A7F17B1F74611B2561A3A27EEAB05E5AA30F411572037",
    ),
    "eng.traineddata": (
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata",
        "7D4322BD2A7749724879683FC3912CB542F19906C83BCC1A52132556427170B2",
    ),
}


def install():
    ROOT.mkdir(exist_ok=True, parents=True)
    for name, (url, digest) in ARTIFACTS.items():
        target = ROOT / name
        if target.exists():
            content = target.read_bytes()
        else:
            with urllib.request.urlopen(url, timeout=120) as response:
                content = response.read(30000000)
        if hashlib.sha256(content).hexdigest().upper() != digest:
            raise ValueError("Unexpected artifact digest for " + name)
        if not target.exists():
            with target.open("xb") as output:
                output.write(content)
        print("Verified", name)


if __name__ == "__main__":
    install()
