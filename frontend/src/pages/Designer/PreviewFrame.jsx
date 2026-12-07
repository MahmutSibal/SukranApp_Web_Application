import { useEffect, useRef, useState } from 'react';

import {
  PREVIEW_MESSAGE,
  PREVIEW_MOVE,
  PREVIEW_NAVIGATE,
  PREVIEW_READY,
  PREVIEW_SELECT,
  PREVIEW_SELECT_MODE,
} from '../../siteDesign/context.js';
import { DEVICES } from './schemas.js';

/**
 * Siteyi iframe içinde "?designPreview=1" ile açar ve tasarım belgesini postMessage ile
 * gönderir. Mesaj hedefi her zaman kendi kökenimizdir (başka siteye gitmez).
 */
export default function PreviewFrame({ json, path = '/', device = 'desktop', selectMode = false, selectedId = null, onSelect, onMove }) {
  const frameRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [initialPath] = useState(path);
  const latest = useRef(json);
  const handlers = useRef({ onSelect, onMove });

  useEffect(() => {
    handlers.current = { onSelect, onMove };
  }, [onSelect, onMove]);

  useEffect(() => {
    latest.current = json;
  }, [json]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === PREVIEW_READY) {
        setReady(true);
        event.source.postMessage({ type: PREVIEW_MESSAGE, json: latest.current }, window.location.origin);
      }
      if (event.data?.type === PREVIEW_SELECT && typeof event.data.id === 'string') handlers.current.onSelect?.(event.data.id);
      if (event.data?.type === PREVIEW_MOVE && typeof event.data.from === 'string' && typeof event.data.to === 'string') {
        handlers.current.onMove?.(event.data);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const timer = setTimeout(() => {
      frameRef.current?.contentWindow?.postMessage({ type: PREVIEW_MESSAGE, json }, window.location.origin);
    }, 120);
    return () => clearTimeout(timer);
  }, [json, ready]);

  useEffect(() => {
    if (!ready) return;
    frameRef.current?.contentWindow?.postMessage({ type: PREVIEW_NAVIGATE, path }, window.location.origin);
  }, [path, ready]);

  useEffect(() => {
    if (!ready) return;
    frameRef.current?.contentWindow?.postMessage({ type: PREVIEW_SELECT_MODE, on: selectMode, selected: selectedId }, window.location.origin);
  }, [selectMode, selectedId, ready, json]);

  const width = DEVICES[device]?.width ?? '100%';

  return (
    <div className="flex h-full w-full justify-center overflow-auto bg-[#E7E8E9] p-3">
      <div
        className="relative h-full overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-black/10 transition-all duration-300"
        style={{ width, maxWidth: '100%' }}
      >
        {!ready && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white text-sm text-[#59635D]">
            Önizleme yükleniyor...
          </div>
        )}
        <iframe
          ref={frameRef}
          title="Site önizlemesi"
          src={`${initialPath}${initialPath.includes('?') ? '&' : '?'}designPreview=1`}
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
}
