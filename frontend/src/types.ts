// API Response Types

export interface VideoInfo {
  id: string;
  title: string;
  thumbnail: string;
  duration: number;
  channel: string;
}

export interface PlaylistInfo {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  video_count: number;
  videos: VideoInfo[];
}

export interface StartDownloadResponse {
  session_id: string;
  total_videos: number;
}

export interface VideoDownloadStatus {
  video_id: string;
  title: string;
  status: 'queued' | 'downloading' | 'converting' | 'done' | 'error';
  progress: number;
  error_message?: string;
  file_size?: number;
}

export interface SessionStatus {
  session_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'error';
  playlist_title?: string;
  total_videos: number;
  completed_videos: number;
  failed_videos: number;
  videos: VideoDownloadStatus[];
  created_at: string;
}

export interface ProgressEvent {
  session_id: string;
  video_id: string;
  status: string;
  progress: number;
  message: string;
  error?: string;
}
