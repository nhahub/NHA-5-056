FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOME=/home/verification OMP_NUM_THREADS=2 TF_NUM_INTRAOP_THREADS=2 TF_NUM_INTEROP_THREADS=2 AI_INFERENCE_DEADLINE_SECONDS=180 \
    TF_CPP_MIN_LOG_LEVEL=3 DEEPFACE_HOME=/home/verification PADDLE_PDX_CACHE_HOME=/home/verification/.paddlex
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 && rm -rf /var/lib/apt/lists/* && useradd --create-home --uid 10001 verification
WORKDIR /app
COPY requirements*.txt constraints-models.txt ./
ARG INSTALL_MODELS=false
# Models image: CPU-only PyTorch from the official index (the PyPI build pulls ~2.5 GB of CUDA),
# then everything else from the lock so an upstream release cannot break the build.
RUN if [ "$INSTALL_MODELS" = true ]; then \
      pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.5.1+cpu && \
      pip install --no-cache-dir -r requirements-models.txt -c constraints-models.txt; \
    else pip install --no-cache-dir -r requirements.txt; fi
USER verification
# Download the model files first, from a script that does not use the app code, so changing the
# code later does not download them again (this layer stays cached).
COPY download_models.py ./
RUN if [ "$INSTALL_MODELS" = true ]; then python download_models.py; fi
COPY main.py engine.py rules.py document_intelligence.py pdf_text.py pdf_render.py runtime.py image_checks.py readiness.py prefetch_models.py \
     extract.py ocr_read.py digits.py digit_templates.npz ./
# Load every model once and check the pinned files; the build fails if anything is missing or
# altered. The running container then works without internet access.
RUN if [ "$INSTALL_MODELS" = true ]; then python prefetch_models.py; fi
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3).close()"]
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--no-access-log"]
