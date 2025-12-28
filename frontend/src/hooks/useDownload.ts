import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function useStartDownload() {
  return useMutation({
    mutationFn: ({ playlistUrl, videoIds }: { playlistUrl: string; videoIds: string[] }) =>
      api.startDownload(playlistUrl, videoIds),
  });
}

export function useSessionStatus(sessionId: string | null) {
  return useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => api.getSessionStatus(sessionId!),
    enabled: !!sessionId,
    refetchInterval: 5000, // Polling as backup to SSE
  });
}

export function useCancelDownload() {
  return useMutation({
    mutationFn: (sessionId: string) => api.cancelDownload(sessionId),
  });
}
