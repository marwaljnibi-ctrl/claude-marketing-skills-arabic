import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Columns2, Download, ImageIcon, Pause, Play, Star, Trash2, X } from 'lucide-react';
import type { Photo } from '../db/types';
import { batchName, useGarden, useObjectUrl } from '../lib/hooks';
import { dayNumber, fmtFull, fmtLong, fmtShort, toDateKey } from '../lib/date';
import { stageDef } from '../data/stages';
import { EventItem } from '../components/timeline';
import { PhotoImg, useBodyLock, useZoom } from '../components/photo';
import { Empty, Segmented, useToast } from '../components/ui';
import { StageArt } from '../components/art';
import { deletePhoto, setCover } from '../db/repo';
import { navigate } from '../lib/router';

const ROUTINE = new Set(['moisture', 'temperature', 'light', 'water']);

export default function JournalPage() {
  const g = useGarden();
  const [tab, setTab] = useState<'story' | 'photos' | 'firsts'>(() => (sessionStorage.getItem('hq-journal-tab') as 'story') || 'story');
  const [flower, setFlower] = useState<string>('all');
  const [routine, setRoutine] = useState(false);
  const [viewer, setViewer] = useState<{ list: Photo[]; id: string } | null>(null);
  useEffect(() => sessionStorage.setItem('hq-journal-tab', tab), [tab]);

  const events = useMemo(
    () => g.events.filter((e) => (flower === 'all' || e.batchId === flower) && (routine || !ROUTINE.has(e.type)) && e.active === 1).sort((a, b) => b.occurredAt - a.occurredAt),
    [g.events, flower, routine],
  );
  const byDay = useMemo(() => {
    const m = new Map<string, typeof events>();
    for (const e of events) {
      const k = toDateKey(e.occurredAt);
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()];
  }, [events]);
  const photos = useMemo(() => g.photos.filter((p) => flower === 'all' || p.batchId === flower).sort((a, b) => b.capturedAt - a.capturedAt), [g.photos, flower]);
  const firsts = useMemo(
    () => g.activeEvents
      .filter((e) => e.type === 'stage' && e.details.stage && stageDef(e.details.stage).memory && (flower === 'all' || e.batchId === flower))
      .sort((a, b) => b.occurredAt - a.occurredAt),
    [g.activeEvents, flower],
  );
  const firstSow = g.batches.map((b) => b.sowingDate).sort()[0];

  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="pt-6">
        <h1 className="text-[34px] font-bold tracking-tight">اليوميات</h1>
        <p className="text-[14px] text-soft">رحلة حديقتك منذ {firstSow ? fmtFull(firstSow) : 'البداية'}</p>
      </header>
      <div className="mt-4"><Segmented label="العرض" value={tab} onChange={setTab} options={[{ value: 'story', label: 'السجل' }, { value: 'photos', label: 'الصور' }, { value: 'firsts', label: 'أول مرة' }]} /></div>
      <div className="scroll-x -mx-4 mt-3 flex gap-2 px-4">
        {[{ id: 'all', label: 'كل الزهور' }, ...g.batches.map((b) => ({ id: b.id, label: batchName(b, g.species) }))].map((f) => (
          <button key={f.id} onClick={() => setFlower(f.id)} className={`press shrink-0 rounded-full px-3 py-1.5 text-[13px] ${flower === f.id ? 'bg-ink text-white' : 'bg-fog text-soft'}`}>{f.label}</button>
        ))}
      </div>

      {tab === 'story' && (
        <>
          <label className="mt-3 flex items-center justify-end gap-2 px-1 text-[13px] text-soft">
            <input type="checkbox" checked={routine} onChange={(e) => setRoutine(e.target.checked)} className="accent-[#5D8A6A]" /> إظهار القياسات اليومية
          </label>
          {byDay.length === 0 && <Empty title="لا أحداث بعد" text="كل ما تسجلينه يظهر هنا كيوميات." />}
          {byDay.map(([k, evs]) => (
            <section key={k} className="mt-5">
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h3 className="text-[16px] font-semibold">{fmtLong(k)}</h3>
                {firstSow && dayNumber(firstSow, k) > 0 && <span className="num text-[12px] text-faint">اليوم {dayNumber(firstSow, k)}</span>}
              </div>
              <div className="card p-1.5">
                {evs.map((e) => <EventItem key={e.id} ev={e} showFlower={flower === 'all'} onPhoto={(id) => setViewer({ list: g.photos.filter((p) => p.batchId === e.batchId).sort((a, b) => a.capturedAt - b.capturedAt), id })} />)}
              </div>
            </section>
          ))}
        </>
      )}

      {tab === 'photos' && (
        photos.length === 0 ? (
          <Empty art={<span className="grid h-20 w-20 place-items-center rounded-full bg-ivory text-amber-deep"><ImageIcon size={30} strokeWidth={1.3} /></span>} title="ألبومك ينتظر أول صورة" text="أضيفي صورة من صفحة أي زهرة، وستُرتب هنا زمنيًا تلقائيًا." />
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {photos.map((p, i) => {
              const b = g.batches.find((x) => x.id === p.batchId);
              const big = i % 5 === 0;
              return (
                <button key={p.id} onClick={() => setViewer({ list: [...photos].reverse(), id: p.id })}
                  className={`press relative overflow-hidden rounded-[20px] ${big ? 'col-span-2 aspect-[4/3]' : 'aspect-[4/5]'}`} aria-label="عرض الصورة">
                  <PhotoImg photo={p} full={big} className="h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/45 to-transparent p-3 pt-8 text-start text-white">
                    <span className="block text-[13px] font-medium">{batchName(b, g.species)}</span>
                    <span className="block text-[11.5px] opacity-85">{fmtShort(toDateKey(p.capturedAt))}{b && ` · اليوم ${dayNumber(b.sowingDate, toDateKey(p.capturedAt))}`}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )
      )}

      {tab === 'firsts' && (
        firsts.length === 0 ? <Empty title="التذكارات تُحفظ تلقائيًا" text="أول بادرة، أول ورقة حقيقية، أول نقل، أول برعم، وأول زهرة." /> : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {firsts.map((e) => {
              const b = g.batches.find((x) => x.id === e.batchId);
              const sp = b && g.species.get(b.speciesId);
              const ph = (e.photoIds ?? []).map((id) => g.photos.find((p) => p.id === id)).find(Boolean);
              return (
                <button key={e.id} onClick={() => navigate({ name: 'flower', id: e.batchId })} className="press card overflow-hidden text-start">
                  <div className="grid aspect-square place-items-center" style={{ background: sp?.tint }}>
                    {ph ? <PhotoImg photo={ph} className="h-full w-full object-cover" /> : <StageArt stage={e.details.stage!} size={110} petal={sp?.petal} deep={sp?.petalDeep} />}
                  </div>
                  <div className="p-3">
                    <p className="text-[11.5px] uppercase tracking-wide text-soft">{stageDef(e.details.stage!).memory}</p>
                    <p className="text-[15px] font-semibold">{batchName(b, g.species)}</p>
                    <p className="text-[12px] text-soft">{fmtFull(toDateKey(e.occurredAt))}{b && ` · اليوم ${dayNumber(b.sowingDate, toDateKey(e.occurredAt))}`}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}
      {viewer && <PhotoViewer photos={viewer.list} startId={viewer.id} onClose={() => setViewer(null)} />}
    </div>
  );
}

function ZoomImage({ photo }: { photo: Photo }) {
  const { t, handlers, reset } = useZoom();
  const url = useObjectUrl(photo.blob);
  useEffect(() => reset(), [photo.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="absolute inset-0 grid touch-none place-items-center overflow-hidden" {...handlers}>
      {url && <img src={url} alt={photo.caption ?? ''} draggable={false} className="max-h-full max-w-full select-none object-contain" style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, transition: 'transform 60ms linear' }} />}
    </div>
  );
}

export function PhotoViewer({ photos, startId, onClose }: { photos: Photo[]; startId: string; onClose: () => void }) {
  const g = useGarden();
  const toast = useToast();
  useBodyLock(true);
  const [idx, setIdx] = useState(() => Math.max(0, photos.findIndex((p) => p.id === startId)));
  const [compare, setCompare] = useState<Photo | null>(null);
  const [picking, setPicking] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const p = photos[idx];
  const swipe = useRef<number | null>(null);
  useEffect(() => { if (!p) onClose(); }, [p, onClose]);
  if (!p) return null;
  const b = g.batches.find((x) => x.id === p.batchId);
  const isCover = b?.coverPhotoId === p.id;

  return createPortal(
    <div className="anim-fade fixed inset-0 z-[75] flex flex-col bg-black text-white" role="dialog" aria-label="عارض الصور">
      <div className="flex items-center justify-between px-4" style={{ paddingTop: 'calc(var(--safe-top) + 8px)' }}>
        <button onClick={onClose} aria-label="إغلاق" className="press grid h-9 w-9 place-items-center rounded-full bg-white/15"><X size={18} /></button>
        <div className="text-center">
          <p className="text-[14px] font-medium">{batchName(b, g.species)}</p>
          <p className="num text-[12px] opacity-70">{fmtFull(toDateKey(p.capturedAt))}{b && ` · اليوم ${dayNumber(b.sowingDate, toDateKey(p.capturedAt))}`}</p>
        </div>
        <span className="num w-9 text-center text-[12px] opacity-60">{idx + 1}/{photos.length}</span>
      </div>

      <div className="relative flex-1"
        onTouchStart={(e) => (swipe.current = e.touches.length === 1 ? e.touches[0].clientX : null)}
        onTouchEnd={(e) => {
          if (swipe.current == null || compare) return;
          const dx = e.changedTouches[0].clientX - swipe.current;
          if (Math.abs(dx) > 70) setIdx((i) => Math.min(photos.length - 1, Math.max(0, i + (dx > 0 ? 1 : -1))));
          swipe.current = null;
        }}>
        {compare ? <CompareView a={compare} b={p} /> : <ZoomImage photo={p} />}
        {!compare && idx < photos.length - 1 && <button aria-label="التالية" onClick={() => setIdx(idx + 1)} className="absolute start-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/10"><ChevronRight size={20} /></button>}
        {!compare && idx > 0 && <button aria-label="السابقة" onClick={() => setIdx(idx - 1)} className="absolute end-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/10"><ChevronLeft size={20} /></button>}
      </div>
      {p.caption && <p className="px-6 pb-1 text-center text-[14px] opacity-85">{p.caption}</p>}

      {picking && (
        <div className="scroll-x flex gap-2 px-4 pb-2">
          {photos.filter((x) => x.id !== p.id).map((x) => (
            <button key={x.id} onClick={() => { setCompare(x); setPicking(false); }} className="shrink-0"><PhotoImg photo={x} className="h-16 w-16 rounded-xl object-cover" /></button>
          ))}
        </div>
      )}
      <div className="flex justify-around px-4 pt-2" style={{ paddingBottom: 'calc(var(--safe-bottom) + 12px)' }}>
        <ViewerBtn label={isCover ? 'الغلاف الحالي' : 'تعيين غلافًا'} onClick={async () => { await setCover(p.batchId, isCover ? null : p.id); toast({ text: isCover ? 'أزيل الغلاف' : 'عُيّنت صورة الغلاف' }); }}>
          <Star size={20} strokeWidth={1.6} fill={isCover ? 'currentColor' : 'none'} />
        </ViewerBtn>
        <ViewerBtn label={compare ? 'إنهاء المقارنة' : 'مقارنة'} onClick={() => (compare ? setCompare(null) : setPicking(!picking))} disabled={photos.length < 2}><Columns2 size={20} strokeWidth={1.6} /></ViewerBtn>
        <ViewerBtn label="حفظ" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(p.blob); a.download = `hadiqati-${toDateKey(p.capturedAt)}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }}><Download size={20} strokeWidth={1.6} /></ViewerBtn>
        {confirmDel ? (
          <ViewerBtn label="تأكيد الحذف" danger onClick={async () => { await deletePhoto(p.id); setConfirmDel(false); toast({ text: 'حُذفت الصورة' }); if (photos.length <= 1) onClose(); else setIdx(Math.max(0, idx - 1)); }}><Trash2 size={20} strokeWidth={1.6} /></ViewerBtn>
        ) : (
          <ViewerBtn label="حذف" onClick={() => setConfirmDel(true)}><Trash2 size={20} strokeWidth={1.6} /></ViewerBtn>
        )}
      </div>
    </div>,
    document.body,
  );
}

function ViewerBtn({ children, label, onClick, disabled, danger }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`press flex flex-col items-center gap-1 text-[11px] disabled:opacity-30 ${danger ? 'text-[#FF8A80]' : ''}`}>
      {children}{label}
    </button>
  );
}

function CompareView({ a, b }: { a: Photo; b: Photo }) {
  const ua = useObjectUrl(a.blob);
  const ub = useObjectUrl(b.blob);
  const [pos, setPos] = useState(50);
  const [older, newer] = a.capturedAt <= b.capturedAt ? [ua, ub] : [ub, ua];
  const [oa, ob] = a.capturedAt <= b.capturedAt ? [a, b] : [b, a];
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="relative flex-1 overflow-hidden">
        {newer && <img src={newer} alt="" className="absolute inset-0 h-full w-full object-contain" />}
        {older && <img src={older} alt="" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}
        <span className="absolute inset-y-0 w-0.5 bg-white/80" style={{ left: `${pos}%` }} />
        <span className="absolute start-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[11px]">{fmtShort(toDateKey(ob.capturedAt))}</span>
        <span className="absolute end-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[11px]">{fmtShort(toDateKey(oa.capturedAt))}</span>
      </div>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="شريط المقارنة" className="mx-6 my-3 accent-white" dir="ltr" />
    </div>
  );
}

/** «رحلتها بالصور»: عرض زمني سريع، مع تصدير فيديو Time-lapse محليًا إن دعمه المتصفح */
export function JourneyPlayer({ photos, title, onClose }: { photos: Photo[]; title: string; onClose: () => void }) {
  const g = useGarden();
  useBodyLock(true);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [rec, setRec] = useState<'idle' | 'busy'>('idle');
  const toast = useToast();
  const p = photos[i];
  const url = useObjectUrl(p?.blob);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setI((x) => (x + 1) % photos.length), 1100);
    return () => clearTimeout(t);
  }, [playing, i, photos.length]);
  const b = p && g.batches.find((x) => x.id === p.batchId);
  const canRecord = typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;

  const exportVideo = async () => {
    setRec('busy');
    try {
      const W = 1080, H = 1350;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d')!;
      const stream = c.captureStream(30);
      const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      if (!type) throw new Error('codec');
      const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (mr.onstop = () => r()));
      mr.start();
      for (const ph of photos) {
        const bmp = await createImageBitmap(ph.blob);
        const s = Math.max(W / bmp.width, H / bmp.height);
        const start = performance.now();
        while (performance.now() - start < 900) {
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
          ctx.drawImage(bmp, (W - bmp.width * s) / 2, (H - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, H - 120, W, 120);
          ctx.fillStyle = '#fff'; ctx.font = '500 44px -apple-system, system-ui'; ctx.textAlign = 'center'; ctx.direction = 'rtl';
          const bb = g.batches.find((x) => x.id === ph.batchId);
          ctx.fillText(`${title} · ${fmtShort(toDateKey(ph.capturedAt))}${bb ? ` · اليوم ${dayNumber(bb.sowingDate, toDateKey(ph.capturedAt))}` : ''}`, W / 2, H - 48);
          await new Promise((r) => requestAnimationFrame(r));
        }
        bmp.close?.();
      }
      mr.stop();
      await done;
      const blob = new Blob(chunks, { type });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `hadiqati-timelapse.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast({ text: 'جُهّز فيديو الرحلة' });
    } catch {
      toast({ text: 'هذا المتصفح لا يدعم إنشاء الفيديو — العرض الزمني متاح دائمًا' });
    } finally {
      setRec('idle');
    }
  };

  if (!p) return null;
  return createPortal(
    <div className="anim-fade fixed inset-0 z-[75] flex flex-col bg-white" role="dialog" aria-label="رحلتها بالصور">
      <div className="flex items-center justify-between px-4" style={{ paddingTop: 'calc(var(--safe-top) + 8px)' }}>
        <button onClick={onClose} aria-label="إغلاق" className="press grid h-9 w-9 place-items-center rounded-full bg-fog"><X size={18} /></button>
        <p className="text-[15px] font-semibold">رحلتها بالصور</p>
        <span className="w-9" />
      </div>
      <div className="relative mx-4 mt-3 flex-1 overflow-hidden rounded-[26px] bg-fog">
        {url && <img key={p.id} src={url} alt="" className="anim-fade absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent p-5 pt-14 text-white">
          <p className="num text-[30px] font-light">اليوم {b ? dayNumber(b.sowingDate, toDateKey(p.capturedAt)) : ''}</p>
          <p className="text-[14px] opacity-90">{fmtFull(toDateKey(p.capturedAt))}</p>
        </div>
      </div>
      <div className="px-6 pt-4">
        <input type="range" dir="ltr" min={0} max={photos.length - 1} value={i} onChange={(e) => { setPlaying(false); setI(+e.target.value); }} aria-label="التنقل الزمني" className="w-full accent-[#5D8A6A]" />
      </div>
      <div className="flex items-center justify-center gap-3 px-4 pt-2" style={{ paddingBottom: 'calc(var(--safe-bottom) + 14px)' }}>
        <button onClick={() => setPlaying(!playing)} className="press flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[14px] text-white">
          {playing ? <Pause size={16} /> : <Play size={16} />}{playing ? 'إيقاف' : 'تشغيل'}
        </button>
        {canRecord && photos.length > 1 && (
          <button onClick={exportVideo} disabled={rec === 'busy'} className="press rounded-full bg-fog px-5 py-2.5 text-[14px] disabled:opacity-50">
            {rec === 'busy' ? 'جارٍ إنشاء الفيديو…' : 'فيديو Time-lapse'}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
