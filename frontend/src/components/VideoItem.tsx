import type { VideoInfo, VideoDownloadStatus } from '../types';
import { api } from '../api/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import {
  Download04Icon,
  Tick02Icon,
  PauseIcon,
  ArrowDown01Icon,
  MusicNote01Icon,
  AlertCircleIcon,
} from 'hugeicons-react';

interface VideoItemProps {
  video: VideoInfo;
  isSelected: boolean;
  onToggle: () => void;
  disabled?: boolean;
  downloadStatus?: VideoDownloadStatus;
  sessionId?: string;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getStatusIcon(status?: string) {
  switch (status) {
    case 'done':
      return <Tick02Icon className="h-4 w-4 text-green-600" />;
    case 'downloading':
    case 'converting':
      return <PauseIcon className="h-4 w-4 text-foreground" />;
    case 'queued':
      return <ArrowDown01Icon className="h-4 w-4 text-muted-foreground" />;
    case 'error':
      return <AlertCircleIcon className="h-4 w-4 text-destructive" />;
    default:
      return null;
  }
}

function getStatusText(status?: string) {
  switch (status) {
    case 'done':
      return 'Completed';
    case 'downloading':
      return 'Downloading';
    case 'converting':
      return 'Converting';
    case 'queued':
      return 'In queue';
    case 'error':
      return 'Error';
    default:
      return '';
  }
}

export function VideoItem({
  video,
  isSelected,
  onToggle,
  disabled,
  downloadStatus,
  sessionId,
}: VideoItemProps) {
  const isDone = downloadStatus?.status === 'done';
  const isDownloading = downloadStatus?.status === 'downloading' || downloadStatus?.status === 'converting';

  // Preview mode (selection)
  if (!downloadStatus) {
    return (
      <div className="grid grid-cols-[auto_1fr_80px_100px] items-center gap-4 px-4 py-3 border-b last:border-b-0 hover:bg-muted/50 transition-colors">
        <Checkbox
          checked={isSelected}
          onCheckedChange={onToggle}
          disabled={disabled}
        />
        <div className="flex items-center gap-3 min-w-0">
          <MusicNote01Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <span className="text-sm truncate" title={video.title}>
            {video.title}
          </span>
        </div>
        <span className="text-sm text-muted-foreground text-right">
          {formatDuration(video.duration)}
        </span>
        <span className="text-sm text-muted-foreground truncate" title={video.channel}>
          {video.channel}
        </span>
      </div>
    );
  }

  // Download mode (progress tracking)
  return (
    <div className="grid grid-cols-[auto_1fr_180px_100px] items-center gap-4 px-4 py-3 border-b last:border-b-0">
      <div className="w-5 flex justify-center">
        {getStatusIcon(downloadStatus.status)}
      </div>
      <div className="flex items-center gap-3 min-w-0">
        <MusicNote01Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        <span className="text-sm truncate" title={video.title}>
          {video.title}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Progress
          value={downloadStatus.progress}
          className={`h-1.5 flex-1 ${isDone ? '[&>div]:bg-green-500' : isDownloading ? '[&>div]:bg-foreground' : ''}`}
        />
        <span className="text-xs text-muted-foreground w-8 text-right">
          {isDone ? '' : `${downloadStatus.progress}%`}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          {getStatusText(downloadStatus.status)}
        </span>
        {isDone && sessionId && (
          <Button size="sm" variant="ghost" className="h-7 px-2" asChild>
            <a href={api.getMP3Url(sessionId, video.id)} download>
              <Download04Icon className="h-3.5 w-3.5" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
