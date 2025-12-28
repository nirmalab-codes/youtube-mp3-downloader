import os
from pathlib import Path
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import Session, VideoDownload
from app.config import DOWNLOADS_DIR
from app.services.zip import create_session_zip
from app.services.youtube import sanitize_filename

router = APIRouter(prefix="/api/files", tags=["files"])


# NOTE: /zip route MUST be before /{video_id} to avoid route conflict
@router.get("/{session_id}/zip")
async def download_zip(
    session_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Download all completed MP3s as a ZIP file."""
    # Get session
    result = await db.execute(
        select(Session).where(Session.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Get completed videos
    video_result = await db.execute(
        select(VideoDownload).where(
            VideoDownload.session_id == session_id,
            VideoDownload.status == "done",
        )
    )
    videos = video_result.scalars().all()

    if not videos:
        raise HTTPException(status_code=400, detail="No completed downloads to zip")

    # Build video info list
    video_list = []
    for v in videos:
        file_path = DOWNLOADS_DIR / session_id / f"{v.video_id}.mp3"
        if file_path.exists():
            video_list.append({
                "video_id": v.video_id,
                "title": v.title,
                "file_path": str(file_path),
            })

    if not video_list:
        raise HTTPException(status_code=400, detail="No files available")

    # Create ZIP
    zip_path = await create_session_zip(
        session_id=session_id,
        videos=video_list,
        playlist_title=session.playlist_title or "playlist",
    )

    # Safe filename for download
    safe_title = sanitize_filename(session.playlist_title or "playlist")
    download_name = f"{safe_title}.zip"

    return FileResponse(
        path=str(zip_path),
        filename=download_name,
        media_type="application/zip",
    )


@router.get("/{session_id}/{video_id}")
async def download_mp3(
    session_id: str,
    video_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Download a single MP3 file."""
    # Get video record
    result = await db.execute(
        select(VideoDownload).where(
            VideoDownload.session_id == session_id,
            VideoDownload.video_id == video_id,
        )
    )
    video = result.scalar_one_or_none()

    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    if video.status != "done":
        raise HTTPException(status_code=400, detail="Video not yet downloaded")

    # Build file path
    file_path = DOWNLOADS_DIR / session_id / f"{video_id}.mp3"

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    # Create safe filename for download
    safe_title = sanitize_filename(video.title or video_id)
    download_name = f"{safe_title}.mp3"

    return FileResponse(
        path=str(file_path),
        filename=download_name,
        media_type="audio/mpeg",
    )
