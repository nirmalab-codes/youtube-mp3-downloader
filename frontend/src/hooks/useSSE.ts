import { useEffect, useRef, useCallback } from 'react';
import { api } from '../api/client';
import type { ProgressEvent } from '../types';

interface UseSSEOptions {
  onProgress: (event: ProgressEvent) => void;
  onError?: (error: Error) => void;
}

export function useSSE(sessionId: string | null, options: UseSSEOptions) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  const connect = useCallback(() => {
    if (!sessionId) return;

    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const url = api.getProgressUrl(sessionId);
    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.addEventListener('progress', (event) => {
      try {
        const data: ProgressEvent = JSON.parse(event.data);
        options.onProgress(data);
      } catch (e) {
        console.error('Failed to parse SSE event:', e);
      }
    });

    eventSource.addEventListener('keepalive', () => {
      // Keepalive received, connection is healthy
    });

    eventSource.onerror = () => {
      eventSource.close();
      options.onError?.(new Error('SSE connection error'));

      // Reconnect after 3 seconds
      reconnectTimeoutRef.current = window.setTimeout(() => {
        connect();
      }, 3000);
    };
  }, [sessionId, options]);

  useEffect(() => {
    connect();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return {
    reconnect: connect,
  };
}
