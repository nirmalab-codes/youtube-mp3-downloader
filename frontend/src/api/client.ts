import type { PlaylistInfo, StartDownloadResponse, SessionStatus } from '../types';

const API_BASE = '/api';

class APIError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'APIError';
  }
}

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new APIError(error.detail || 'Request failed', response.status);
  }

  return response.json();
}

export const api = {
  // Playlist
  async getPlaylistInfo(url: string): Promise<PlaylistInfo> {
    return fetchJSON<PlaylistInfo>(`${API_BASE}/playlist`, {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  // Download
  async startDownload(playlistUrl: string, videoIds: string[]): Promise<StartDownloadResponse> {
    return fetchJSON<StartDownloadResponse>(`${API_BASE}/download/start`, {
      method: 'POST',
      body: JSON.stringify({
        playlist_url: playlistUrl,
        video_ids: videoIds,
      }),
    });
  },

  async getSessionStatus(sessionId: string): Promise<SessionStatus> {
    return fetchJSON<SessionStatus>(`${API_BASE}/download/${sessionId}/status`);
  },

  async cancelDownload(sessionId: string): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>(`${API_BASE}/download/${sessionId}/cancel`, {
      method: 'POST',
    });
  },

  // File URLs (for download links)
  getMP3Url(sessionId: string, videoId: string): string {
    return `${API_BASE}/files/${sessionId}/${videoId}`;
  },

  getZipUrl(sessionId: string): string {
    return `${API_BASE}/files/${sessionId}/zip`;
  },

  // SSE URL for progress
  getProgressUrl(sessionId: string): string {
    return `${API_BASE}/download/${sessionId}/progress`;
  },
};

export { APIError };
