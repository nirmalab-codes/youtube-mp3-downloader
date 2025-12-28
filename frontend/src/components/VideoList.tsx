import type { VideoInfo, VideoDownloadStatus } from '../types';
import { VideoItem } from './VideoItem';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';

interface VideoListProps {
  videos: VideoInfo[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  allSelected: boolean;
  disabled?: boolean;
  downloadStatuses?: Record<string, VideoDownloadStatus>;
  sessionId?: string;
}

export function VideoList({
  videos,
  selectedIds,
  onToggle,
  onSelectAll,
  onDeselectAll,
  allSelected,
  disabled,
  downloadStatuses,
  sessionId,
}: VideoListProps) {
  const isDownloading = !!downloadStatuses;
  const selectedSet = new Set(selectedIds);

  return (
    <Card className="w-full shadow-sm">
      {/* Table header */}
      {!isDownloading ? (
        <div className="grid grid-cols-[auto_1fr_80px_100px] items-center gap-4 px-4 py-3 border-b bg-muted/30">
          <Checkbox
            checked={allSelected}
            onCheckedChange={() => (allSelected ? onDeselectAll() : onSelectAll())}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Name
            </span>
            <button
              onClick={allSelected ? onDeselectAll : onSelectAll}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {allSelected ? 'Deselect All' : 'Select All'} ({selectedIds.length}/{videos.length})
            </button>
          </div>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide text-right">
            Duration
          </span>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Channel
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-[auto_1fr_180px_100px] items-center gap-4 px-4 py-3 border-b bg-muted/30">
          <div className="w-5" />
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Name
          </span>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Progress
          </span>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Status
          </span>
        </div>
      )}

      {/* Video list */}
      <CardContent className="p-0">
        <div className="max-h-[60vh] overflow-y-auto overflow-x-hidden">
          {videos.map((video) => (
            <VideoItem
              key={video.id}
              video={video}
              isSelected={selectedSet.has(video.id)}
              onToggle={() => onToggle(video.id)}
              disabled={disabled}
              downloadStatus={downloadStatuses?.[video.id]}
              sessionId={sessionId}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
