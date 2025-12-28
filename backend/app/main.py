import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routes import playlist, download, files
from app.services.queue import download_queue
from app.services.youtube import download_video_as_mp3

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events."""
    # Startup
    logger.info("Starting application...")

    # Initialize database
    await init_db()
    logger.info("Database initialized")

    # Start download queue
    await download_queue.start(download_video_as_mp3)
    logger.info("Download queue started")

    yield

    # Shutdown
    logger.info("Shutting down...")
    await download_queue.stop()


# Create FastAPI app
app = FastAPI(
    title="YouTube Playlist to MP3 Downloader",
    description="Download YouTube playlists as MP3 files",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(playlist.router)
app.include_router(download.router)
app.include_router(files.router)


@app.get("/")
async def root():
    """Health check endpoint."""
    return {"status": "ok", "message": "YouTube MP3 Downloader API"}


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "healthy"}
