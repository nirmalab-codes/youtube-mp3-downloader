import asyncio
import re
from pathlib import Path
from typing import Callable, Optional
from dataclasses import dataclass

import yt_dlp

from app.config import DOWNLOADS_DIR, COOKIES_FILE


@dataclass
class VideoInfo:
    """Information about a single video."""
    id: str
    title: str
    thumbnail: str
    duration: int  # seconds
    channel: str


@dataclass
class PlaylistInfo:
    """Information about a playlist."""
    id: str
    title: str
    channel: str
    thumbnail: str
    video_count: int
    videos: list[VideoInfo]


def extract_playlist_id(url: str) -> Optional[str]:
    """Extract playlist ID from YouTube URL."""
    patterns = [
        r'[?&]list=([a-zA-Z0-9_-]+)',
        r'youtube\.com/playlist\?list=([a-zA-Z0-9_-]+)',
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


async def get_playlist_info(url: str) -> PlaylistInfo:
    """
    Fetch playlist information without downloading.
    Returns playlist metadata and list of videos.
    """
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': True,  # Don't download, just get info
        'ignoreerrors': True,
    }

    # Add cookies if available
    if COOKIES_FILE:
        ydl_opts['cookiefile'] = str(COOKIES_FILE)

    def _extract():
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            return ydl.extract_info(url, download=False)

    # Run in executor to not block async loop
    loop = asyncio.get_event_loop()
    info = await loop.run_in_executor(None, _extract)

    if not info:
        raise ValueError("Could not fetch playlist information")

    # Handle single video vs playlist
    if info.get('_type') != 'playlist':
        # Single video, wrap in playlist-like structure
        videos = [VideoInfo(
            id=info.get('id', ''),
            title=info.get('title', 'Unknown'),
            thumbnail=info.get('thumbnail', ''),
            duration=info.get('duration', 0) or 0,
            channel=info.get('uploader', info.get('channel', 'Unknown')),
        )]
        return PlaylistInfo(
            id=info.get('id', ''),
            title=info.get('title', 'Single Video'),
            channel=info.get('uploader', info.get('channel', 'Unknown')),
            thumbnail=info.get('thumbnail', ''),
            video_count=1,
            videos=videos,
        )

    # Process playlist entries
    videos = []
    entries = info.get('entries', []) or []

    for entry in entries:
        if entry is None:
            continue
        videos.append(VideoInfo(
            id=entry.get('id', ''),
            title=entry.get('title', 'Unknown'),
            thumbnail=entry.get('thumbnail', entry.get('thumbnails', [{}])[0].get('url', '') if entry.get('thumbnails') else ''),
            duration=entry.get('duration', 0) or 0,
            channel=entry.get('uploader', entry.get('channel', 'Unknown')),
        ))

    return PlaylistInfo(
        id=info.get('id', extract_playlist_id(url) or ''),
        title=info.get('title', 'Unknown Playlist'),
        channel=info.get('uploader', info.get('channel', 'Unknown')),
        thumbnail=info.get('thumbnail', videos[0].thumbnail if videos else ''),
        video_count=len(videos),
        videos=videos,
    )


async def download_video_as_mp3(
    video_id: str,
    session_id: str,
    progress_callback: Optional[Callable[[int, str], None]] = None,
) -> tuple[str, int]:
    """
    Download a YouTube video and convert to MP3.

    Args:
        video_id: YouTube video ID
        session_id: Session ID for organizing downloads
        progress_callback: Callback function(progress: int, status: str)

    Returns:
        Tuple of (file_path, file_size)
    """
    # Create session download directory
    session_dir = DOWNLOADS_DIR / session_id
    session_dir.mkdir(exist_ok=True)

    output_template = str(session_dir / f"{video_id}.%(ext)s")
    final_path = session_dir / f"{video_id}.mp3"

    def progress_hook(d):
        if progress_callback is None:
            return

        if d['status'] == 'downloading':
            # Calculate progress (download is 0-80%, conversion is 80-100%)
            total = d.get('total_bytes') or d.get('total_bytes_estimate', 0)
            downloaded = d.get('downloaded_bytes', 0)
            if total > 0:
                progress = int((downloaded / total) * 80)
                progress_callback(progress, 'downloading')

        elif d['status'] == 'finished':
            progress_callback(80, 'converting')

    def postprocessor_hook(d):
        if progress_callback is None:
            return
        if d['status'] == 'finished':
            progress_callback(100, 'done')

    ydl_opts = {
        'format': 'bestaudio/best',
        'outtmpl': output_template,
        'postprocessors': [{
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'mp3',
            'preferredquality': '192',
        }],
        'progress_hooks': [progress_hook],
        'postprocessor_hooks': [postprocessor_hook],
        'quiet': True,
        'no_warnings': True,
        'ignoreerrors': False,
    }

    # Add cookies if available
    if COOKIES_FILE:
        ydl_opts['cookiefile'] = str(COOKIES_FILE)

    video_url = f"https://www.youtube.com/watch?v={video_id}"

    def _download():
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([video_url])

    # Run in executor to not block async loop
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, _download)

    # Verify file exists and get size
    if not final_path.exists():
        raise FileNotFoundError(f"Download completed but file not found: {final_path}")

    file_size = final_path.stat().st_size
    return str(final_path), file_size


def sanitize_filename(filename: str) -> str:
    """Sanitize filename for safe filesystem usage."""
    # Remove or replace invalid characters
    invalid_chars = '<>:"/\\|?*'
    for char in invalid_chars:
        filename = filename.replace(char, '_')
    # Limit length
    if len(filename) > 200:
        filename = filename[:200]
    return filename.strip()
