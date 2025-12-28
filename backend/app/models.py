import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base


def generate_uuid():
    return str(uuid.uuid4())


class Session(Base):
    """Download session for a playlist."""
    __tablename__ = "sessions"

    id = Column(String, primary_key=True, default=generate_uuid)
    playlist_url = Column(Text, nullable=False)
    playlist_id = Column(String)
    playlist_title = Column(String)
    channel = Column(String)
    thumbnail = Column(String)
    status = Column(String, default="pending")  # pending, in_progress, completed, cancelled, error
    total_videos = Column(Integer, default=0)
    completed_videos = Column(Integer, default=0)
    failed_videos = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    videos = relationship("VideoDownload", back_populates="session", cascade="all, delete-orphan")


class VideoDownload(Base):
    """Individual video download within a session."""
    __tablename__ = "video_downloads"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String, ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    video_id = Column(String, nullable=False)  # YouTube video ID
    title = Column(String)
    thumbnail = Column(String)
    duration = Column(Integer)  # seconds
    channel = Column(String)
    status = Column(String, default="queued")  # queued, downloading, converting, done, error, skipped
    progress = Column(Integer, default=0)  # 0-100
    file_path = Column(String)
    file_size = Column(Integer)  # bytes
    error_message = Column(Text)
    retry_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    session = relationship("Session", back_populates="videos")
