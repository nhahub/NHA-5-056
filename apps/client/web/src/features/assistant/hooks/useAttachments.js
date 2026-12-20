'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { assistantApi } from '../api/assistant-api';
import { uid } from '../lib/id';
import { isImageFile, MAX_FILES, MediaError, prepareImage } from '../lib/media';

const errorCode = (error) => {
  if (error instanceof MediaError) return error.code;
  if (error?.code === 'FILE_TOO_LARGE') return 'tooLarge';
  if (error?.code === 'FILE_TYPE' || error?.code === 'FILE_INVALID') return 'type';
  if (error?.code === 'RATE_LIMITED') return 'rateLimited';
  return 'failed';
};

/**
 * The photos waiting in the composer. Each one is made smaller in the browser and uploaded at once, so pressing send
 * only sends the ids. Items: { key, preview (object URL), status: 'uploading'|'ready'|'error', progress, error, file }.
 */
export function useAttachments({ enabled }) {
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState(null); // 'tooMany' | 'type' when nothing could be added
  const live = useRef(new Map()); // key -> { controller, preview, source }
  const count = items.length;

  const patch = useCallback((key, update) => setItems((list) => list.map((item) => (item.key === key ? { ...item, ...update } : item))), []);

  const start = useCallback(
    async (key, source) => {
      const controller = new AbortController();
      const entry = live.current.get(key);
      if (entry) entry.controller = controller;
      try {
        const { blob } = await prepareImage(source);
        if (controller.signal.aborted) return;
        const file = await assistantApi.upload(blob, 'photo.jpg', {
          signal: controller.signal,
          onProgress: (fraction) => patch(key, { progress: fraction }),
        });
        patch(key, { status: 'ready', progress: 1, file });
      } catch (error) {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        patch(key, { status: 'error', error: errorCode(error) });
      }
    },
    [patch]
  );

  const add = useCallback(
    (fileList) => {
      if (!enabled) return;
      const files = [...(fileList || [])];
      if (!files.length) return;
      const images = files.filter(isImageFile);
      const accepted = images.slice(0, Math.max(0, MAX_FILES - count));
      setNotice(images.length < files.length ? 'type' : images.length > accepted.length ? 'tooMany' : null);
      if (!accepted.length) return;
      const added = accepted.map((source) => {
        const key = uid();
        const preview = URL.createObjectURL(source);
        live.current.set(key, { controller: null, preview, source });
        return { key, preview, status: 'uploading', progress: 0, error: null, file: null };
      });
      setItems((list) => [...list, ...added]);
      added.forEach((item) => start(item.key, live.current.get(item.key)?.source));
    },
    [enabled, count, start]
  );

  const drop = useCallback((key) => {
    const entry = live.current.get(key);
    entry?.controller?.abort();
    if (entry?.preview) URL.revokeObjectURL(entry.preview);
    live.current.delete(key);
    setItems((list) => list.filter((item) => item.key !== key));
    setNotice(null);
  }, []);

  const retry = useCallback(
    (key) => {
      const source = live.current.get(key)?.source;
      if (!source) return;
      patch(key, { status: 'uploading', progress: 0, error: null });
      start(key, source);
    },
    [patch, start]
  );

  /** After sending: the previews are no longer needed (the message shows the uploaded files). */
  const clear = useCallback(() => {
    live.current.forEach((entry) => {
      entry.controller?.abort();
      if (entry.preview) URL.revokeObjectURL(entry.preview);
    });
    live.current.clear();
    setItems([]);
    setNotice(null);
  }, []);

  useEffect(() => {
    const entries = live.current;
    return () => {
      entries.forEach((entry) => {
        entry.controller?.abort();
        if (entry.preview) URL.revokeObjectURL(entry.preview);
      });
      entries.clear();
    };
  }, []);

  const uploading = items.some((item) => item.status === 'uploading');
  const ready = items.filter((item) => item.status === 'ready').map((item) => item.file);
  return { items, ready, uploading, notice, full: items.length >= MAX_FILES, add, drop, retry, clear, dismissNotice: () => setNotice(null) };
}
