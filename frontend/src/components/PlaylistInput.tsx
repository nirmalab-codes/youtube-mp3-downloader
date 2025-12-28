import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  YoutubeIcon,
  Loading03Icon,
  MusicNote01Icon,
  Download04Icon,
  FileZipIcon,
  Clock01Icon,
  HelpCircleIcon,
} from 'hugeicons-react';

interface PlaylistInputProps {
  onSubmit: (url: string) => void;
  isLoading: boolean;
  error?: string;
}

export function PlaylistInput({ onSubmit, isLoading, error }: PlaylistInputProps) {
  const [urls, setUrls] = useState('');

  // Parse and validate URLs
  const parsedUrls = urls
    .split('\n')
    .map((u) => u.trim())
    .filter((u) => u.includes('youtube.com') || u.includes('youtu.be'));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedUrls.length > 0) {
      // Submit the first valid URL for now
      onSubmit(parsedUrls[0]);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-4">
      {/* Description */}
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <YoutubeIcon className="h-5 w-5" />
          <span className="text-sm">Paste YouTube URLs below</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Supports playlists, single videos, and multiple URLs (one per line)
        </p>
      </div>

      {/* Input Card */}
      <Card className="shadow-sm">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Textarea
                value={urls}
                onChange={(e) => setUrls(e.target.value)}
                placeholder={"https://youtube.com/playlist?list=...\nhttps://youtube.com/watch?v=...\nhttps://youtu.be/..."}
                rows={4}
                disabled={isLoading}
                className="resize-none font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {parsedUrls.length > 0
                  ? `${parsedUrls.length} valid URL${parsedUrls.length > 1 ? 's' : ''} detected`
                  : 'Enter one or more YouTube URLs to get started'}
              </p>
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            <Button
              type="submit"
              disabled={isLoading || parsedUrls.length === 0}
              className="w-full"
              size="lg"
            >
              {isLoading ? (
                <>
                  <Loading03Icon className="h-4 w-4 animate-spin" />
                  Loading...
                </>
              ) : (
                'Get Playlist'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* FAQ Accordion */}
      <Card className="shadow-sm">
        <CardContent className="pt-4 pb-2">
          <div className="flex items-center gap-2 mb-2">
            <HelpCircleIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Frequently Asked Questions</span>
          </div>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger className="text-sm">
                <div className="flex items-center gap-2">
                  <MusicNote01Icon className="h-4 w-4 text-muted-foreground" />
                  What formats are supported?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                All videos are converted to high-quality MP3 format (320kbps). The audio is extracted directly from YouTube and converted using FFmpeg.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger className="text-sm">
                <div className="flex items-center gap-2">
                  <Download04Icon className="h-4 w-4 text-muted-foreground" />
                  How do I download my files?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                After the download completes, you can download each MP3 individually or get all files as a single ZIP archive.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3">
              <AccordionTrigger className="text-sm">
                <div className="flex items-center gap-2">
                  <FileZipIcon className="h-4 w-4 text-muted-foreground" />
                  Can I download entire playlists?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Yes! Just paste a playlist URL and you'll see all videos. You can select all or choose specific videos to download.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-4" className="border-b-0">
              <AccordionTrigger className="text-sm">
                <div className="flex items-center gap-2">
                  <Clock01Icon className="h-4 w-4 text-muted-foreground" />
                  How long are files kept?
                </div>
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Downloaded files are temporarily stored and automatically deleted after 24 hours. Make sure to download them before they expire.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
