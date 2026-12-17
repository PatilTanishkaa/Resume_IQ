import os
import secrets

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as HttpError

load_dotenv()
key = os.getenv("AI_SERVICE_KEY", "")
if len(key.strip()) < 32 or not key.isascii():
    raise RuntimeError("Configure AI_SERVICE_KEY with at least 32 ASCII characters")

app = FastAPI(openapi_url=None)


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


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
        access_log=False,
    )
