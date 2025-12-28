import asyncio
from dataclasses import dataclass, field
from typing import Dict, Set, Optional, Callable
from datetime import datetime
import logging

from sqlalchemy import select

from app.config import RATE_LIMIT_DELAY, MAX_RETRIES, MAX_CONCURRENT_DOWNLOADS
from app.database import async_session
from app.models import Session, VideoDownload

logger = logging.getLogger(__name__)


@dataclass
class DownloadJob:
    """A single download job."""
    session_id: str
    video_id: str
    title: str = ""
    created_at: datetime = field(default_factory=datetime.utcnow)
    retry_count: int = 0


@dataclass
class ProgressUpdate:
    """Progress update for SSE."""
    session_id: str
    video_id: str
    status: str  # queued, downloading, converting, done, error
    progress: int  # 0-100
    message: str = ""
    error: str = ""


class DownloadQueue:
    """
    In-memory download queue with rate limiting.
    Manages concurrent downloads and progress tracking.
    """

    def __init__(
        self,
        max_workers: int = MAX_CONCURRENT_DOWNLOADS,
        rate_limit_delay: float = RATE_LIMIT_DELAY,
        max_retries: int = MAX_RETRIES,
    ):
        self.queue: asyncio.Queue[DownloadJob] = asyncio.Queue()
        self.max_workers = max_workers
        self.rate_limit_delay = rate_limit_delay
        self.max_retries = max_retries

        # Track active downloads per session
        self.active_jobs: Dict[str, Set[str]] = {}  # session_id -> set of video_ids

        # Progress subscribers (session_id -> list of queues)
        self.subscribers: Dict[str, list[asyncio.Queue]] = {}

        # Workers
        self.workers: list[asyncio.Task] = []
        self.running = False

        # Download function (set by main app)
        self.download_fn: Optional[Callable] = None

        # Cancelled sessions
        self.cancelled_sessions: Set[str] = set()

        # Event loop reference for sync callbacks
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    async def start(self, download_fn: Callable):
        """Start the queue workers."""
        self.download_fn = download_fn
        self.running = True
        self._loop = asyncio.get_running_loop()

        for i in range(self.max_workers):
            task = asyncio.create_task(self._worker(i))
            self.workers.append(task)

        logger.info(f"Started {self.max_workers} download workers")

    async def stop(self):
        """Stop all workers."""
        self.running = False
        for worker in self.workers:
            worker.cancel()
        self.workers.clear()
        logger.info("Stopped download workers")

    async def add_job(self, job: DownloadJob):
        """Add a job to the queue."""
        if job.session_id not in self.active_jobs:
            self.active_jobs[job.session_id] = set()

        self.active_jobs[job.session_id].add(job.video_id)
        await self.queue.put(job)

        # Notify subscribers
        self._notify_sync(ProgressUpdate(
            session_id=job.session_id,
            video_id=job.video_id,
            status="queued",
            progress=0,
            message="Waiting in queue...",
        ))

    async def cancel_session(self, session_id: str):
        """Cancel all downloads for a session."""
        self.cancelled_sessions.add(session_id)
        if session_id in self.active_jobs:
            for video_id in self.active_jobs[session_id]:
                self._notify_sync(ProgressUpdate(
                    session_id=session_id,
                    video_id=video_id,
                    status="cancelled",
                    progress=0,
                    message="Download cancelled",
                ))
            self.active_jobs[session_id].clear()

    def is_cancelled(self, session_id: str) -> bool:
        """Check if session is cancelled."""
        return session_id in self.cancelled_sessions

    async def subscribe(self, session_id: str) -> asyncio.Queue:
        """Subscribe to progress updates for a session."""
        if session_id not in self.subscribers:
            self.subscribers[session_id] = []

        queue: asyncio.Queue = asyncio.Queue()
        self.subscribers[session_id].append(queue)
        return queue

    def unsubscribe(self, session_id: str, queue: asyncio.Queue):
        """Unsubscribe from progress updates."""
        if session_id in self.subscribers:
            try:
                self.subscribers[session_id].remove(queue)
            except ValueError:
                pass

    def _notify_sync(self, update: ProgressUpdate):
        """Notify all subscribers of a progress update (sync version for callbacks)."""
        if update.session_id in self.subscribers:
            for queue in self.subscribers[update.session_id]:
                try:
                    queue.put_nowait(update)
                except asyncio.QueueFull:
                    pass
                except Exception:
                    pass

    async def _update_video_status(
        self,
        session_id: str,
        video_id: str,
        status: str,
        progress: int = 0,
        error: str = "",
        file_size: int = 0,
    ):
        """Update video and session status in database."""
        try:
            async with async_session() as db:
                # Update video status
                video_result = await db.execute(
                    select(VideoDownload).where(
                        VideoDownload.session_id == session_id,
                        VideoDownload.video_id == video_id,
                    )
                )
                video = video_result.scalar_one_or_none()
                if video:
                    video.status = status
                    video.progress = progress
                    if error:
                        video.error_message = error
                    if file_size:
                        video.file_size = file_size

                # Update session counts if done or error
                if status in ("done", "error"):
                    session_result = await db.execute(
                        select(Session).where(Session.id == session_id)
                    )
                    sess = session_result.scalar_one_or_none()
                    if sess:
                        if status == "done":
                            sess.completed_videos += 1
                        elif status == "error":
                            sess.failed_videos += 1

                        # Check if all videos are processed
                        if sess.completed_videos + sess.failed_videos >= sess.total_videos:
                            sess.status = "completed"

                await db.commit()
        except Exception as e:
            logger.error(f"Failed to update database: {e}")

    async def _worker(self, worker_id: int):
        """Worker that processes download jobs."""
        logger.info(f"Worker {worker_id} started")

        while self.running:
            try:
                # Get job from queue with timeout
                try:
                    job = await asyncio.wait_for(self.queue.get(), timeout=1.0)
                except asyncio.TimeoutError:
                    continue

                # Check if cancelled
                if self.is_cancelled(job.session_id):
                    self.queue.task_done()
                    continue

                logger.info(f"Worker {worker_id}: Processing {job.video_id}")

                # Sync progress callback that uses put_nowait
                def sync_progress(progress: int, status: str):
                    self._notify_sync(ProgressUpdate(
                        session_id=job.session_id,
                        video_id=job.video_id,
                        status=status,
                        progress=progress,
                        message=f"{status.capitalize()}..." if status != "done" else "Complete!",
                    ))

                try:
                    # Notify start and update DB
                    self._notify_sync(ProgressUpdate(
                        session_id=job.session_id,
                        video_id=job.video_id,
                        status="downloading",
                        progress=0,
                        message="Starting download...",
                    ))
                    await self._update_video_status(
                        job.session_id, job.video_id, "downloading", 0
                    )

                    # Execute download
                    if self.download_fn:
                        file_path, file_size = await self.download_fn(
                            job.video_id,
                            job.session_id,
                            sync_progress,
                        )

                        # Notify complete and update DB
                        self._notify_sync(ProgressUpdate(
                            session_id=job.session_id,
                            video_id=job.video_id,
                            status="done",
                            progress=100,
                            message="Complete!",
                        ))
                        await self._update_video_status(
                            job.session_id, job.video_id, "done", 100,
                            file_size=file_size
                        )

                except Exception as e:
                    error_msg = str(e)
                    logger.error(f"Worker {worker_id}: Error downloading {job.video_id}: {error_msg}")

                    # Retry logic
                    if job.retry_count < self.max_retries:
                        job.retry_count += 1
                        logger.info(f"Worker {worker_id}: Retrying {job.video_id} (attempt {job.retry_count})")
                        self._notify_sync(ProgressUpdate(
                            session_id=job.session_id,
                            video_id=job.video_id,
                            status="queued",
                            progress=0,
                            message=f"Retrying... (attempt {job.retry_count})",
                        ))
                        await self.queue.put(job)
                    else:
                        # Final failure - update DB with error
                        self._notify_sync(ProgressUpdate(
                            session_id=job.session_id,
                            video_id=job.video_id,
                            status="error",
                            progress=0,
                            message="Download failed",
                            error=error_msg,
                        ))
                        await self._update_video_status(
                            job.session_id, job.video_id, "error", 0, error=error_msg
                        )

                finally:
                    # Remove from active jobs
                    if job.session_id in self.active_jobs:
                        self.active_jobs[job.session_id].discard(job.video_id)

                    self.queue.task_done()

                # Rate limiting - wait before next download
                await asyncio.sleep(self.rate_limit_delay)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Worker {worker_id} error: {e}")
                await asyncio.sleep(1)

        logger.info(f"Worker {worker_id} stopped")


# Global queue instance
download_queue = DownloadQueue()
