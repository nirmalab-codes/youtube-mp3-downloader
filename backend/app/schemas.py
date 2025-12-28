from pydantic import BaseModel, HttpUrl
from typing import List, Optional
from datetime import datetime


# ============ Playlist Schemas ============

class VideoInfoResponse(BaseModel):
    id: str
    title: str
    thumbnail: str
    duration: int
    channel: str


class PlaylistInfoResponse(BaseModel):
    id: str
    title: str
    channel: str
    thumbnail: str
    video_count: int
    videos: List[VideoInfoResponse]


class PlaylistRequest(BaseModel):
    url: str


# ============ Download Schemas ============

class StartDownloadRequest(BaseModel):
    playlist_url: str
    video_ids: List[str]


class StartDownloadResponse(BaseModel):
    session_id: str
    total_videos: int


class VideoDownloadStatus(BaseModel):
    video_id: str
    title: str
    status: str  # queued, downloading, converting, done, error
    progress: int
    error_message: Optional[str] = None
    file_size: Optional[int] = None


class SessionStatusResponse(BaseModel):
    session_id: str
    status: str  # pending, in_progress, completed, cancelled, error
    playlist_title: Optional[str]
    total_videos: int
    completed_videos: int
    failed_videos: int
    videos: List[VideoDownloadStatus]
    created_at: datetime


class CancelResponse(BaseModel):
    success: bool
    message: str


# ============ Progress Event (SSE) ============

class ProgressEvent(BaseModel):
    session_id: str
    video_id: str
    status: str
    progress: int
    message: str
    error: Optional[str] = None
