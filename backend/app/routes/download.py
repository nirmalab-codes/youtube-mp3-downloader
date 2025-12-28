import asyncio
import json
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sse_starlette.sse import EventSourceResponse

from app.database import get_db, async_session
from app.models import Session, VideoDownload
from app.schemas import (
    StartDownloadRequest,
    StartDownloadResponse,
    SessionStatusResponse,
    VideoDownloadStatus,
    CancelResponse,
)
from app.services.youtube import get_playlist_info
from app.services.queue import download_queue, DownloadJob

# Note: Database updates for video progress are handled in the queue worker
# to avoid connection issues when SSE clients reconnect

router = APIRouter(prefix="/api/download", tags=["download"])


@router.post("/start", response_model=StartDownloadResponse)
async def start_download(
    request: StartDownloadRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Start downloading selected videos from a playlist.
    Creates a new session and queues all videos for download.
    """
    try:
        # Fetch playlist info to get video details
        playlist = await get_playlist_info(request.playlist_url)

        # Filter to only selected videos
        selected_videos = [v for v in playlist.videos if v.id in request.video_ids]

        if not selected_videos:
            raise HTTPException(status_code=400, detail="No valid videos selected")

        # Create session
        session = Session(
            playlist_url=request.playlist_url,
            playlist_id=playlist.id,
            playlist_title=playlist.title,
            channel=playlist.channel,
            thumbnail=playlist.thumbnail,
            status="in_progress",
            total_videos=len(selected_videos),
        )
        db.add(session)
        await db.flush()  # Get session ID

        # Create video download records
        for video in selected_videos:
            video_download = VideoDownload(
                session_id=session.id,
                video_id=video.id,
                title=video.title,
                thumbnail=video.thumbnail,
                duration=video.duration,
                channel=video.channel,
                status="queued",
            )
            db.add(video_download)

        await db.commit()

        # Queue downloads
        for video in selected_videos:
            await download_queue.add_job(DownloadJob(
                session_id=session.id,
                video_id=video.id,
                title=video.title,
            ))

        return StartDownloadResponse(
            session_id=session.id,
            total_videos=len(selected_videos),
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start download: {str(e)}")


@router.get("/{session_id}/status", response_model=SessionStatusResponse)
async def get_session_status(
    session_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Get the current status of a download session."""
    result = await db.execute(
        select(Session).where(Session.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Get video statuses
    video_result = await db.execute(
        select(VideoDownload).where(VideoDownload.session_id == session_id)
    )
    videos = video_result.scalars().all()

    return SessionStatusResponse(
        session_id=session.id,
        status=session.status,
        playlist_title=session.playlist_title,
        total_videos=session.total_videos,
        completed_videos=session.completed_videos,
        failed_videos=session.failed_videos,
        videos=[
            VideoDownloadStatus(
                video_id=v.video_id,
                title=v.title or "",
                status=v.status,
                progress=v.progress,
                error_message=v.error_message,
                file_size=v.file_size,
            )
            for v in videos
        ],
        created_at=session.created_at,
    )


@router.get("/{session_id}/progress")
async def progress_stream(session_id: str):
    """
    Server-Sent Events stream for real-time progress updates.
    """
    # Verify session exists using a fresh session
    async with async_session() as db:
        result = await db.execute(
            select(Session).where(Session.id == session_id)
        )
        session = result.scalar_one_or_none()

        if not session:
            raise HTTPException(status_code=404, detail="Session not found")

    async def event_generator():
        # Subscribe to progress updates
        queue = await download_queue.subscribe(session_id)

        try:
            while True:
                try:
                    # Wait for progress update with timeout
                    update = await asyncio.wait_for(queue.get(), timeout=30.0)

                    yield {
                        "event": "progress",
                        "data": json.dumps({
                            "session_id": update.session_id,
                            "video_id": update.video_id,
                            "status": update.status,
                            "progress": update.progress,
                            "message": update.message,
                            "error": update.error,
                        }),
                    }
                    # NOTE: Database updates are now handled in the queue worker
                    # to avoid connection issues when SSE reconnects

                except asyncio.TimeoutError:
                    # Send keepalive
                    yield {"event": "keepalive", "data": ""}

        finally:
            download_queue.unsubscribe(session_id, queue)

    return EventSourceResponse(event_generator())


@router.post("/{session_id}/cancel", response_model=CancelResponse)
async def cancel_download(
    session_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Cancel all downloads for a session."""
    result = await db.execute(
        select(Session).where(Session.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Cancel in queue
    await download_queue.cancel_session(session_id)

    # Update database
    session.status = "cancelled"
    await db.commit()

    return CancelResponse(success=True, message="Download cancelled")
