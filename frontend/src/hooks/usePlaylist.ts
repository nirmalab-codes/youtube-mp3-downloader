import { useMutation } from '@tanstack/react-query';
import { api } from '../api/client';
import type { PlaylistInfo } from '../types';

export function usePlaylist() {
  const mutation = useMutation({
    mutationFn: (url: string) => api.getPlaylistInfo(url),
  });

  return {
    playlist: mutation.data as PlaylistInfo | undefined,
    isLoading: mutation.isPending,
    error: mutation.error?.message,
    fetchPlaylist: mutation.mutate,
    reset: mutation.reset,
  };
}
