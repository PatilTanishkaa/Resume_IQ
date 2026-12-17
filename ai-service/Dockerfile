FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOST=0.0.0.0 OMP_THREAD_LIMIT=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /srv/ai-service
COPY ai-service/requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt && python -m pip check
COPY scripts/fetch_models.py /srv/scripts/fetch_models.py
RUN python /srv/scripts/fetch_models.py
COPY ai-service/app ./app
USER 10001:10001
CMD ["python","-m","app.main"]
