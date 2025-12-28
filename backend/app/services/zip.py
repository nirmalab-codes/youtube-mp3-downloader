import zipfile
from pathlib import Path
from typing import List
import os

from app.config import DOWNLOADS_DIR
from app.services.youtube import sanitize_filename


async def create_session_zip(
    session_id: str,
    videos: List[dict],  # List of {video_id, title, file_path}
    playlist_title: str = "playlist",
) -> Path:
    """
    Create a ZIP file containing all downloaded MP3s for a session.

    Args:
        session_id: Session ID
        videos: List of video info dicts with file_path
        playlist_title: Title for the ZIP file

    Returns:
        Path to the created ZIP file
    """
    session_dir = DOWNLOADS_DIR / session_id

    # Sanitize playlist title for filename
    safe_title = sanitize_filename(playlist_title) or "playlist"
    zip_path = session_dir / f"{safe_title}.zip"

    # Create ZIP file
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        for i, video in enumerate(videos, 1):
            file_path = video.get('file_path')
            if not file_path or not os.path.exists(file_path):
                continue

            # Use video title as filename in ZIP
            title = video.get('title', f'track_{i}')
            safe_filename = sanitize_filename(title)

            # Add track number prefix for ordering
            arcname = f"{i:03d} - {safe_filename}.mp3"

            zf.write(file_path, arcname)

    return zip_path


def get_session_zip_path(session_id: str) -> Path:
    """Get the path where session ZIP would be stored."""
    return DOWNLOADS_DIR / session_id


def cleanup_session_files(session_id: str):
    """Delete all files for a session."""
    session_dir = DOWNLOADS_DIR / session_id
    if session_dir.exists():
        import shutil
        shutil.rmtree(session_dir)
