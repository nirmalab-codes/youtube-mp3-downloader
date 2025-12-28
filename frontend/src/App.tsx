import { useState, useCallback, useMemo } from 'react';
import { PlaylistInput } from './components/PlaylistInput';
import { VideoList } from './components/VideoList';
import { DownloadProgress } from './components/DownloadProgress';
import { DownloadConfirmDialog } from './components/DownloadConfirmDialog';
import { usePlaylist } from './hooks/usePlaylist';
import { useStartDownload, useCancelDownload } from './hooks/useDownload';
import { useVideoSelection } from './hooks/useVideoSelection';
import { useSSE } from './hooks/useSSE';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Download04Icon,
  Loading03Icon,
  ArrowReloadHorizontalIcon,
  MusicNote01Icon,
} from 'hugeicons-react';
import type { VideoDownloadStatus, SessionStatus, ProgressEvent } from './types';

type AppState = 'input' | 'preview' | 'downloading';

export default function App() {
  const [state, setState] = useState<AppState>('input');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [playlistUrl, setPlaylistUrl] = useState('');

  // Session status from SSE updates
  const [sessionStatus, setSessionStatus] = useState<SessionStatus | null>(null);
  const [videoStatuses, setVideoStatuses] = useState<Record<string, VideoDownloadStatus>>({});
  const [showDownloadConfirm, setShowDownloadConfirm] = useState(false);

  // Hooks
  const { playlist, isLoading: playlistLoading, error: playlistError, fetchPlaylist, reset: resetPlaylist } = usePlaylist();
  const startDownload = useStartDownload();
  const cancelDownload = useCancelDownload();
  const videoSelection = useVideoSelection(playlist?.videos || []);

  // Handle SSE progress updates
  const handleProgress = useCallback((event: ProgressEvent) => {
    setVideoStatuses((prev) => ({
      ...prev,
      [event.video_id]: {
        video_id: event.video_id,
        title: prev[event.video_id]?.title || '',
        status: event.status as VideoDownloadStatus['status'],
        progress: event.progress,
        error_message: event.error,
      },
    }));

    // Update session status counts
    setSessionStatus((prev) => {
      if (!prev) return prev;

      const statuses = Object.values({
        ...videoStatuses,
        [event.video_id]: { status: event.status },
      });

      const completed = statuses.filter((s) => s.status === 'done').length;
      const failed = statuses.filter((s) => s.status === 'error').length;

      return {
        ...prev,
        completed_videos: completed,
        failed_videos: failed,
        status: completed + failed >= prev.total_videos ? 'completed' : 'in_progress',
      };
    });
  }, [videoStatuses]);

  // SSE connection
  useSSE(sessionId, {
    onProgress: handleProgress,
    onError: (error) => console.error('SSE error:', error),
  });

  // Handle playlist fetch
  const handleFetchPlaylist = useCallback((url: string) => {
    setPlaylistUrl(url);
    fetchPlaylist(url, {
      onSuccess: () => setState('preview'),
    });
  }, [fetchPlaylist]);

  // Handle start download
  const handleStartDownload = useCallback(() => {
    if (!playlist || videoSelection.selectedCount === 0) return;

    startDownload.mutate(
      { playlistUrl, videoIds: videoSelection.selectedIds },
      {
        onSuccess: (response) => {
          setSessionId(response.session_id);
          setSessionStatus({
            session_id: response.session_id,
            status: 'in_progress',
            playlist_title: playlist.title,
            total_videos: response.total_videos,
            completed_videos: 0,
            failed_videos: 0,
            videos: [],
            created_at: new Date().toISOString(),
          });

          // Initialize video statuses
          const initialStatuses: Record<string, VideoDownloadStatus> = {};
          videoSelection.selectedIds.forEach((id) => {
            const video = playlist.videos.find((v) => v.id === id);
            initialStatuses[id] = {
              video_id: id,
              title: video?.title || '',
              status: 'queued',
              progress: 0,
            };
          });
          setVideoStatuses(initialStatuses);

          setState('downloading');
        },
      }
    );
  }, [playlist, playlistUrl, videoSelection, startDownload]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    if (!sessionId) return;
    cancelDownload.mutate(sessionId, {
      onSuccess: () => {
        setSessionStatus((prev) => prev ? { ...prev, status: 'cancelled' } : null);
      },
    });
  }, [sessionId, cancelDownload]);

  // Handle new download
  const handleNewDownload = useCallback(() => {
    setState('input');
    setSessionId(null);
    setSessionStatus(null);
    setVideoStatuses({});
    setPlaylistUrl('');
    resetPlaylist();
  }, [resetPlaylist]);

  // Filter videos for download view
  const selectedVideos = useMemo(() => {
    if (!playlist) return [];
    return playlist.videos.filter((v) => videoSelection.selectedIds.includes(v.id));
  }, [playlist, videoSelection.selectedIds]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MusicNote01Icon className="w-5 h-5" />
              <span className="font-semibold">YouTube MP3</span>
            </div>

            {state !== 'input' && (
              <Button variant="ghost" size="sm" onClick={handleNewDownload}>
                <ArrowReloadHorizontalIcon className="h-4 w-4" />
                Start Over
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Input state */}
        {state === 'input' && (
          <div className="py-12">
            <PlaylistInput
              onSubmit={handleFetchPlaylist}
              isLoading={playlistLoading}
              error={playlistError}
            />
          </div>
        )}

        {/* Preview state */}
        {state === 'preview' && playlist && (
          <div className="space-y-4">
            {/* Playlist info */}
            <Card className="shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    {playlist.thumbnail && (
                      <img
                        src={playlist.thumbnail}
                        alt={playlist.title}
                        className="w-16 h-10 object-cover rounded"
                      />
                    )}
                    <div className="min-w-0">
                      <h2 className="font-medium truncate">{playlist.title}</h2>
                      <p className="text-xs text-muted-foreground">
                        {playlist.channel} • {playlist.video_count} videos
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setShowDownloadConfirm(true)}
                    disabled={videoSelection.selectedCount === 0 || startDownload.isPending}
                    size="sm"
                  >
                    {startDownload.isPending ? (
                      <>
                        <Loading03Icon className="h-4 w-4 animate-spin" />
                        Starting...
                      </>
                    ) : (
                      <>
                        <Download04Icon className="h-4 w-4" />
                        Download ({videoSelection.selectedCount})
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Video list */}
            <VideoList
              videos={playlist.videos}
              selectedIds={videoSelection.selectedIds}
              onToggle={videoSelection.toggleVideo}
              onSelectAll={videoSelection.selectAll}
              onDeselectAll={videoSelection.deselectAll}
              allSelected={videoSelection.allSelected}
            />
          </div>
        )}

        {/* Downloading state */}
        {state === 'downloading' && sessionStatus && playlist && (
          <div className="space-y-4">
            <DownloadProgress
              session={sessionStatus}
              onCancel={handleCancel}
              isCancelling={cancelDownload.isPending}
            />

            <VideoList
              videos={selectedVideos}
              selectedIds={videoSelection.selectedIds}
              onToggle={() => {}}
              onSelectAll={() => {}}
              onDeselectAll={() => {}}
              allSelected={false}
              downloadStatuses={videoStatuses}
              sessionId={sessionId || undefined}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t mt-auto">
        <div className="max-w-4xl mx-auto px-4 py-3 text-center text-muted-foreground text-xs">
          For personal use only
        </div>
      </footer>

      {/* Download confirmation dialog */}
      <DownloadConfirmDialog
        open={showDownloadConfirm}
        onOpenChange={setShowDownloadConfirm}
        onConfirm={() => {
          setShowDownloadConfirm(false);
          handleStartDownload();
        }}
        videoCount={videoSelection.selectedCount}
      />
    </div>
  );
}
