import type { SessionStatus } from '../types';
import { api } from '../api/client';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import {
  Download04Icon,
  Cancel01Icon,
  Tick02Icon,
  AlertCircleIcon,
  Loading03Icon,
} from 'hugeicons-react';

interface DownloadProgressProps {
  session: SessionStatus;
  onCancel: () => void;
  isCancelling: boolean;
}

export function DownloadProgress({ session, onCancel, isCancelling }: DownloadProgressProps) {
  const progress = session.total_videos > 0
    ? Math.round((session.completed_videos / session.total_videos) * 100)
    : 0;

  const isCompleted = session.status === 'completed';
  const isCancelled = session.status === 'cancelled';
  const hasCompletedVideos = session.completed_videos > 0;
  const remaining = session.total_videos - session.completed_videos - session.failed_videos;

  return (
    <Card className="w-full shadow-sm">
      <CardContent className="p-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              {isCompleted ? (
                <Tick02Icon className="h-5 w-5 text-green-600" />
              ) : isCancelled ? (
                <Cancel01Icon className="h-5 w-5 text-muted-foreground" />
              ) : (
                <Loading03Icon className="h-5 w-5 animate-spin" />
              )}
              <h3 className="font-semibold">
                {isCompleted ? 'Download Complete' : isCancelled ? 'Download Cancelled' : 'Downloading...'}
              </h3>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              {session.playlist_title || 'Playlist'}
            </p>
          </div>

          {!isCompleted && !isCancelled && (
            <Button
              onClick={onCancel}
              disabled={isCancelling}
              variant="outline"
              size="sm"
            >
              <Cancel01Icon className="h-4 w-4" />
              Cancel
            </Button>
          )}
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <Progress
            value={progress}
            className={`h-2 ${isCompleted ? '[&>div]:bg-green-500' : ''}`}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <div className="flex gap-3">
              <span className="flex items-center gap-1">
                <Tick02Icon className="h-3 w-3 text-green-600" />
                {session.completed_videos} done
              </span>
              {session.failed_videos > 0 && (
                <span className="flex items-center gap-1">
                  <AlertCircleIcon className="h-3 w-3 text-destructive" />
                  {session.failed_videos} failed
                </span>
              )}
              {remaining > 0 && (
                <span>{remaining} remaining</span>
              )}
            </div>
            <span>{progress}%</span>
          </div>
        </div>

        {/* Download ZIP button */}
        {hasCompletedVideos && (isCompleted || isCancelled) && (
          <Button asChild className="w-full">
            <a href={api.getZipUrl(session.session_id)} download>
              <Download04Icon className="h-4 w-4" />
              Download All as ZIP ({session.completed_videos} files)
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
