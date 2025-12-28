# YouTube Playlist to MP3 Downloader

A modern web application to download YouTube playlists and convert them to MP3 files. Built with FastAPI backend and React frontend, featuring real-time progress tracking via Server-Sent Events.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Python](https://img.shields.io/badge/python-3.11+-blue.svg)
![Node](https://img.shields.io/badge/node-20+-green.svg)

## Features

- **Playlist & Video Support** - Download entire playlists or individual videos
- **Selective Download** - Preview all videos and select which ones to download
- **Real-time Progress** - Live progress updates for each video via SSE
- **Batch Download** - Download all completed MP3s as a single ZIP file
- **Auto Retry** - Automatic retry (3x) for failed downloads
- **Rate Limiting** - Built-in delays to avoid YouTube blocks
- **Clean UI** - Modern, responsive interface with light mode design

## Screenshots

### Input Screen
Enter a YouTube playlist or video URL to get started.

![Input Screen](assets/Screenshot%202025-12-28%20at%2023.02.24.png)

### Preview Screen
Select videos to download with checkboxes. View duration and channel info.

![Preview Screen](assets/Screenshot%202025-12-28%20at%2022.21.08.png)

### Download Screen
Real-time progress tracking with status indicators for each video.

![Download Screen](assets/Screenshot%202025-12-28%20at%2022.22.02.png)

## Tech Stack

### Backend
- **FastAPI** - Modern Python web framework
- **yt-dlp** - YouTube video/audio downloader
- **FFmpeg** - Audio conversion to MP3
- **SQLAlchemy** - Async database ORM
- **SQLite** - Lightweight database
- **SSE-Starlette** - Server-Sent Events support

### Frontend
- **React 18** - UI library
- **TypeScript** - Type safety
- **TanStack Query** - Data fetching & caching
- **Tailwind CSS** - Utility-first styling
- **shadcn/ui** - Component library
- **Vite** - Build tool

## Quick Start

### Prerequisites

- Docker & Docker Compose (recommended)
- Or: Python 3.11+, Node.js 20+, FFmpeg

### Using Docker (Recommended)

```bash
# Clone the repository
git clone https://github.com/nirmalab-codes/youtube-mp3-downloader.git
cd youtube-mp3-downloader

# Start the application
docker-compose up -d

# View logs
docker-compose logs -f
```

Open http://localhost:3000

### Manual Setup

#### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the server
uvicorn app.main:app --reload --port 8000
```

#### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

Open http://localhost:5173

## Project Structure

```
youtube-mp3-downloader/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # FastAPI application
│   │   ├── config.py            # Configuration settings
│   │   ├── database.py          # SQLite setup
│   │   ├── models.py            # SQLAlchemy models
│   │   ├── routes/
│   │   │   ├── playlist.py      # Playlist info endpoint
│   │   │   ├── download.py      # Download management
│   │   │   └── files.py         # MP3/ZIP file serving
│   │   └── services/
│   │       ├── youtube.py       # yt-dlp wrapper
│   │       ├── queue.py         # Download queue worker
│   │       └── zip.py           # ZIP file creation
│   ├── downloads/               # MP3 storage directory
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # Main application
│   │   ├── main.tsx             # Entry point
│   │   ├── api/
│   │   │   └── client.ts        # API client & React Query
│   │   ├── hooks/
│   │   │   ├── usePlaylist.ts   # Playlist fetching
│   │   │   ├── useDownload.ts   # Download mutations
│   │   │   ├── useSSE.ts        # SSE connection
│   │   │   └── useVideoSelection.ts
│   │   └── components/
│   │       ├── PlaylistInput.tsx
│   │       ├── VideoList.tsx
│   │       ├── VideoItem.tsx
│   │       ├── DownloadProgress.tsx
│   │       └── DownloadConfirmDialog.tsx
│   ├── package.json
│   └── Dockerfile
│
└── docker-compose.yml
```

## API Reference

### Get Playlist Info

```http
POST /api/playlist
Content-Type: application/json

{
  "url": "https://www.youtube.com/playlist?list=..."
}
```

**Response:**
```json
{
  "id": "PLxxxxxxx",
  "title": "Playlist Title",
  "channel": "Channel Name",
  "video_count": 10,
  "thumbnail": "https://...",
  "videos": [
    {
      "id": "video_id",
      "title": "Video Title",
      "channel": "Channel",
      "duration": 180,
      "thumbnail": "https://..."
    }
  ]
}
```

### Start Download

```http
POST /api/download/start
Content-Type: application/json

{
  "playlist_url": "https://...",
  "video_ids": ["id1", "id2", "id3"]
}
```

**Response:**
```json
{
  "session_id": "uuid",
  "total_videos": 3,
  "status": "started"
}
```

### Get Progress (SSE)

```http
GET /api/download/{session_id}/progress
Accept: text/event-stream
```

**Event Stream:**
```
event: progress
data: {"video_id": "xxx", "status": "downloading", "progress": 50}

event: progress
data: {"video_id": "xxx", "status": "done", "progress": 100}
```

### Cancel Download

```http
POST /api/download/{session_id}/cancel
```

### Download MP3

```http
GET /api/files/{session_id}/{video_id}
```

### Download ZIP

```http
GET /api/files/{session_id}/zip
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./app.db` | Database connection URL |
| `DOWNLOAD_DIR` | `./downloads` | Directory for MP3 files |
| `RATE_LIMIT_DELAY` | `3.0` | Seconds between downloads |
| `MAX_CONCURRENT_DOWNLOADS` | `2` | Parallel download workers |
| `MAX_RETRIES` | `3` | Retry count for failures |

### Docker Compose

```yaml
services:
  backend:
    environment:
      - RATE_LIMIT_DELAY=5.0
      - MAX_CONCURRENT_DOWNLOADS=1
```

## Development

### Running Tests

```bash
# Backend
cd backend
pytest

# Frontend
cd frontend
npm test
```

### Building for Production

```bash
# Build Docker images
docker-compose build

# Or build frontend separately
cd frontend
npm run build
```

### Code Style

- Backend: Black, isort, flake8
- Frontend: ESLint, Prettier

## Troubleshooting

### Common Issues

**1. FFmpeg not found**
```bash
# Ubuntu/Debian
sudo apt install ffmpeg

# macOS
brew install ffmpeg

# Windows
# Download from https://ffmpeg.org/download.html
```

**2. yt-dlp errors**
```bash
# Update yt-dlp to latest version
pip install -U yt-dlp
```

**3. Docker permission issues**
```bash
# Make sure downloads directory is writable
chmod 777 backend/downloads
```

**4. Port already in use**
```bash
# Change ports in docker-compose.yml
ports:
  - "3001:80"  # Frontend
  - "8001:8000"  # Backend
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This tool is intended for personal use only. Please respect copyright laws and YouTube's Terms of Service. Only download content you have the right to download.

## Acknowledgments

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) - YouTube downloader
- [FFmpeg](https://ffmpeg.org/) - Audio/video processing
- [shadcn/ui](https://ui.shadcn.com/) - UI components
- [TanStack Query](https://tanstack.com/query) - Data fetching
