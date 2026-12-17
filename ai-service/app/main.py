import asyncio
import json
import os
import secrets
import sys
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException as HttpError

from .exporter import router as studio
from .language import job, resume
from .scoring import analyze, fingerprint

load_dotenv()
key = os.getenv("AI_SERVICE_KEY", "")
if len(key.strip()) < 32 or not key.isascii():
    raise RuntimeError("Configure AI_SERVICE_KEY with at least 32 ASCII characters")

app = FastAPI(openapi_url=None)
app.include_router(studio)


class Health(BaseModel):
    ok: bool = True
    service: str = "resumeiq-ai"


@app.exception_handler(HttpError)
@app.exception_handler(RequestValidationError)
@app.exception_handler(Exception)
async def handle_error(request: Request, exc: Exception):
    status = (
        422
        if isinstance(exc, RequestValidationError)
        else getattr(exc, "status_code", 500)
    )
    return JSONResponse(
        {
            "ok": False,
            "error": {
                "message": "Request denied" if status == 401 else "Request failed"
            },
        },
        status_code=status,
    )


@app.get("/health")
def health(x_service_key: str = Header(default="")) -> Health:
    if not secrets.compare_digest(x_service_key.encode(), key.encode()):
        raise HTTPException(status_code=401)
    return Health()


@app.get("/livez")
def live() -> dict:
    return {"ok": True}


limit = min(10, max(1, int(os.getenv("MAX_FILE_MB", "5")))) * 1024 * 1024
gate = asyncio.Semaphore(1)


@app.middleware("http")
async def protect(request: Request, call_next):
    if not request.url.path.startswith("/internal/"):
        return await call_next(request)
    if not secrets.compare_digest(
        request.headers.get("x-service-key", "").encode(), key.encode()
    ):
        return JSONResponse({"error": "DENIED"}, 401)
    cap = limit if request.url.path.endswith("/documents/parse") else 512000
    size = request.headers.get("content-length", "0")
    if (
        "transfer-encoding" in request.headers
        or not size.isdigit()
        or len(size) > 10
        or int(size) > cap
    ):
        return JSONResponse({"error": "SIZE"}, 413)
    if gate.locked():
        return JSONResponse({"error": "BUSY"}, 429)
    async with gate:
        return await call_next(request)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=40000)


class Meta(BaseModel):
    pages: int
    method: Literal["native", "OCR", "mixed"]
    ocr: bool
    confidence: float | None
    warnings: list[str]


class RequestPair(Input):
    jd: str = Field(min_length=10, max_length=16000)
    metadata: Meta


class Document(BaseModel):
    text: str
    original: str
    metadata: Meta
    structured: dict


class Job(BaseModel):
    company: str
    title: str
    required: list[str]
    preferred: list[str]
    tools: list[str]
    unclassified: list[str]
    responsibilities: list[str]
    fields: dict[str, list[str]]
    evidence: dict[str, list[str]]


class Report(BaseModel):
    score: float = Field(ge=0, le=100)
    components: list[dict]
    skills: dict
    evidence: dict
    eligibility: list[dict]
    formatting: list[str]
    warnings: list[str]
    recommendations: list[str]
    passages: list[dict]
    model: str
    algorithm: str
    mode: str
    threshold: float


def check_text(text: str):
    if len(text.splitlines()) > 800 or any(len(s) > 4000 for s in text.splitlines()):
        raise HTTPException(422)


@app.post("/internal/documents/parse", response_model=Document)
async def parse_document(request: Request, kind: Literal["pdf", "png", "jpeg", "docx"]):
    blob = await request.body()
    if not blob or len(blob) > limit:
        raise HTTPException(413)
    proc = await asyncio.create_subprocess_exec(
        sys.executable,
        "-m",
        "app.document",
        kind,
        stdin=-1,
        stdout=-1,
        stderr=-3,
        env={
            k: v
            for k, v in os.environ.items()
            if k.upper()
            in {
                "SYSTEMROOT",
                "PATH",
                "TEMP",
                "TMP",
                "HOME",
                "TESSDATA_DIR",
                "MAX_PAGES",
                "WINDIR",
                "LANG",
                "LD_LIBRARY_PATH",
                "OMP_THREAD_LIMIT",
                "OPENBLAS_NUM_THREADS",
                "MKL_NUM_THREADS",
            }
        },
    )
    try:
        raw, _ = await asyncio.wait_for(proc.communicate(blob), 32)
        result = json.loads(raw)
    except (TimeoutError, ValueError):
        if proc.returncode is None:
            proc.kill()
            await proc.wait()
        return JSONResponse({"error": "INVALID"}, 422)
    if "error" in result:
        return JSONResponse(result, 422)
    return {**result, "structured": resume(result["text"])}


@app.post("/internal/documents/review")
def review(data: Input) -> dict:
    check_text(data.text)
    return resume(data.text)


class JobInput(Input):
    external: bool = False


@app.post("/internal/jobs/parse")
def parse_job(data: JobInput) -> Job:
    check_text(data.text)
    if not 10 <= len(data.text) <= 16000:
        raise HTTPException(422)
    from .job_details import enrich

    result = job(data.text)
    return Job(**(enrich(data.text, result) if data.external else result))


@app.get("/internal/version")
async def version() -> dict:
    return {"version": await run_in_threadpool(fingerprint)}


@app.post("/internal/ats/analyze")
def score(data: RequestPair) -> Report:
    check_text(data.text)
    check_text(data.jd)
    return Report(**analyze(data.text, data.jd, data.metadata.model_dump()))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        access_log=False,
    )
