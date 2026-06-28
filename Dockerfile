# ────── Mental Health App — Production Dockerfile ──────
FROM python:3.11-slim

WORKDIR /app

# Install system deps (none needed beyond what Python slim provides)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy backend code
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

COPY backend/ /app/backend/
COPY frontend-web/ /app/frontend-web/

# Create data dir for SQLite
RUN mkdir -p /app/data
ENV DATABASE_URL=sqlite:////app/data/mental_health.db

# Health check
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

WORKDIR /app/backend
EXPOSE 8000

# Production: no reload, single worker
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
