from fastapi import APIRouter, HTTPException

from app.schemas import PlaylistRequest, PlaylistInfoResponse, VideoInfoResponse
from app.services.youtube import get_playlist_info

router = APIRouter(prefix="/api/playlist", tags=["playlist"])


@router.post("", response_model=PlaylistInfoResponse)
async def preview_playlist(request: PlaylistRequest):
    """
    Fetch playlist information without downloading.
    Returns metadata and list of all videos in the playlist.
    """
    try:
        playlist = await get_playlist_info(request.url)

        return PlaylistInfoResponse(
            id=playlist.id,
            title=playlist.title,
            channel=playlist.channel,
            thumbnail=playlist.thumbnail,
            video_count=playlist.video_count,
            videos=[
                VideoInfoResponse(
                    id=v.id,
                    title=v.title,
                    thumbnail=v.thumbnail,
                    duration=v.duration,
                    channel=v.channel,
                )
                for v in playlist.videos
            ],
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch playlist: {str(e)}")
