import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Download04Icon } from 'hugeicons-react';

interface DownloadConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  videoCount: number;
}

function estimateDownloadTime(count: number): string {
  const totalSeconds = count * 30; // ~30s per video
  const minutes = Math.ceil(totalSeconds / 60);

  if (minutes < 60) {
    return `~${minutes} minutes`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  return `~${hours}h ${remainingMins}m`;
}

export function DownloadConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  videoCount,
}: DownloadConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader className="flex flex-col items-center text-center">
          {/* Centered icon in gray circle */}
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Download04Icon className="h-7 w-7" />
          </div>
          <AlertDialogTitle className="text-xl">
            Start download?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Download {videoCount} video{videoCount !== 1 ? 's' : ''} as MP3.
            <br />
            Estimated time: {estimateDownloadTime(videoCount)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex gap-3 sm:justify-center">
          <AlertDialogCancel className="flex-1">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="flex-1">
            Download
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
