import { useState, useCallback, useMemo, useEffect } from 'react';
import type { VideoInfo } from '../types';

export function useVideoSelection(videos: VideoInfo[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Reset selection when videos change (new playlist loaded) - auto select all
  useEffect(() => {
    if (videos.length > 0) {
      setSelected(new Set(videos.map((v) => v.id)));
    } else {
      setSelected(new Set());
    }
  }, [videos]);

  const toggleVideo = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(videos.map((v) => v.id)));
  }, [videos]);

  const deselectAll = useCallback(() => {
    setSelected(new Set());
  }, []);

  const isSelected = useCallback(
    (id: string) => selected.has(id),
    [selected]
  );

  const selectedCount = useMemo(() => selected.size, [selected]);

  const allSelected = useMemo(
    () => videos.length > 0 && selected.size === videos.length,
    [videos.length, selected.size]
  );

  const selectedIds = useMemo(() => Array.from(selected), [selected]);

  return {
    selected,
    selectedIds,
    selectedCount,
    allSelected,
    toggleVideo,
    selectAll,
    deselectAll,
    isSelected,
  };
}
