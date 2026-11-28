import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Camera, ImagePlus } from 'lucide-react';
import type { Photo } from '../db/types';
import { useObjectUrl } from '../lib/hooks';
import { processImage, type ProcessedImage } from '../db/repo';
import { useToast } from './ui';

export function PhotoImg({ photo, full, className = '', alt = '' }: { photo: Pick<Photo, 'thumb' | 'blob'>; full?: boolean; className?: string; alt?: string }) {
  const url = useObjectUrl(full ? photo.blob : photo.thumb);
  return url ? <img src={url} alt={alt} loading="lazy" decoding="async" className={className} draggable={false} /> : <div className={`bg-fog ${className}`} />;
}

/** اختيار صورة: معرض الآيفون أو الكاميرا، مع معالجة محلية (نسخة عالية الجودة + مصغّرة) */
export function PhotoPicker({ onPicked, children, multiple }: { onPicked: (imgs: { img: ProcessedImage; capturedAt: number }[]) => void; children?: ReactNode; multiple?: boolean }) {
  const lib = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const handle = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const out = [];
      for (const f of Array.from(files)) {
        out.push({ img: await processImage(f), capturedAt: f.lastModified && Date.now() - f.lastModified < 400 * 86400000 ? Math.min(f.lastModified, Date.now()) : Date.now() });
      }
      onPicked(out);
    } catch {
      toast({ text: 'تعذّر قراءة الصورة. جرّبي صورة أخرى.' });
    } finally {
      setBusy(false);
      if (lib.current) lib.current.value = '';
      if (cam.current) cam.current.value = '';
    }
  };
  return (
    <div className="flex gap-2">
      <input ref={lib} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => handle(e.target.files)} data-testid="photo-input" />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => handle(e.target.files)} />
      <button type="button" disabled={busy} onClick={() => cam.current?.click()} className="press flex flex-1 items-center justify-center gap-2 rounded-2xl bg-fog py-3 text-[14px]">
        <Camera size={18} strokeWidth={1.6} /> الكاميرا
      </button>
      <button type="button" disabled={busy} onClick={() => lib.current?.click()} className="press flex flex-1 items-center justify-center gap-2 rounded-2xl bg-fog py-3 text-[14px]">
        <ImagePlus size={18} strokeWidth={1.6} /> {busy ? 'جارٍ التجهيز…' : 'من المعرض'}
      </button>
      {children}
    </div>
  );
}

export function PreviewImg({ img, className }: { img: ProcessedImage; className?: string }) {
  const url = useObjectUrl(img.thumb);
  return url ? <img src={url} alt="" className={className} /> : null;
}

/** عارض بملء الشاشة مع تكبير باللمس (قرص + سحب + نقر مزدوج) */
export function useZoom() {
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ d: number; s: number; x: number; y: number; cx: number; cy: number } | null>(null);
  const lastTap = useRef(0);
  const reset = () => setT({ s: 1, x: 0, y: 0 });
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      (e.target as Element).setPointerCapture?.(e.pointerId);
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const arr = [...pts.current.values()];
      if (arr.length === 2) {
        const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
        start.current = { d, s: t.s, x: t.x, y: t.y, cx: (arr[0].x + arr[1].x) / 2, cy: (arr[0].y + arr[1].y) / 2 };
      } else if (arr.length === 1) {
        start.current = { d: 0, s: t.s, x: t.x, y: t.y, cx: e.clientX, cy: e.clientY };
        const now = Date.now();
        if (now - lastTap.current < 280) setT((p) => (p.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }));
        lastTap.current = now;
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!pts.current.has(e.pointerId) || !start.current) return;
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const arr = [...pts.current.values()];
      const st = start.current;
      if (arr.length >= 2 && st.d) {
        const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
        const s = Math.min(5, Math.max(1, (st.s * d) / st.d));
        const cx = (arr[0].x + arr[1].x) / 2;
        const cy = (arr[0].y + arr[1].y) / 2;
        setT({ s, x: st.x + (cx - st.cx), y: st.y + (cy - st.cy) });
      } else if (arr.length === 1 && t.s > 1) {
        setT({ s: t.s, x: st.x + (e.clientX - st.cx), y: st.y + (e.clientY - st.cy) });
      }
    },
    onPointerUp: (e: React.PointerEvent) => {
      pts.current.delete(e.pointerId);
      const arr = [...pts.current.values()];
      if (arr.length === 1) start.current = { d: 0, s: t.s, x: t.x, y: t.y, cx: arr[0].x, cy: arr[0].y };
      else if (!arr.length) {
        start.current = null;
        if (t.s <= 1.02) reset();
      }
    },
  };
  return { t, reset, handlers: { ...handlers, onPointerCancel: handlers.onPointerUp } };
}

export function useBodyLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const p = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => void (document.body.style.overflow = p);
  }, [on]);
}
