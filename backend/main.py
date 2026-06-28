"""
Mental Health App — Main FastAPI Application
Cross-platform mobile mental health companion.
Backend: FastAPI + SQLite + JWT Auth + BDI Test + Emotion Diary + Analytics
"""
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
import os

from database import engine, Base
from routes import auth, bdi, emotions
from services.notifications import start_scheduler, stop_scheduler
from schemas import HealthResponse
from contextlib import asynccontextmanager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup & shutdown."""
    # Create tables
    Base.metadata.create_all(bind=engine)
    print("✅ Database tables created")

    # Start notification scheduler
    start_scheduler()

    yield

    # Cleanup
    stop_scheduler()
    print("👋 Shutdown complete")


app = FastAPI(
    title="Mental Health App API",
    description=(
        "Кроссплатформенное мобильное приложение для мониторинга "
        "психоэмоционального состояния.\n\n"
        "**Функции:**\n"
        "- Тест на депрессию Бека (BDI) — 21 шкала\n"
        "- Дневник эмоций — 8 базовых эмоций\n"
        "- Аналитика: неделя, месяц, год\n"
        "- Еженедельные отчёты\n"
        "- Настраиваемые уведомления"
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow mobile app and web access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(bdi.router)
app.include_router(emotions.router)

# Serve web frontend
FRONTEND_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend-web")


@app.get("/app")
@app.get("/app/")
async def serve_frontend():
    """Serve the web frontend."""
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


@app.get("/manifest.json")
async def serve_manifest():
    """PWA manifest."""
    return FileResponse(os.path.join(FRONTEND_DIR, "manifest.json"),
                        media_type="application/manifest+json")


@app.get("/sw.js")
async def serve_service_worker():
    """PWA service worker."""
    return FileResponse(os.path.join(FRONTEND_DIR, "sw.js"),
                        media_type="application/javascript")


@app.get("/icons/{filename}")
async def serve_icons(filename: str):
    """PWA icons."""
    filepath = os.path.join(FRONTEND_DIR, "icons", filename)
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(filepath)


@app.get("/health", response_model=HealthResponse)
def health():
    """Health check endpoint."""
    return HealthResponse(status="ok", version="1.0.0")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8000")),
        reload=False,
        log_level="info",
    )
