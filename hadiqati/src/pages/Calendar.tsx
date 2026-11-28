import { useMemo, useState } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { batchName, useGarden } from '../lib/hooks';
import { addDays, diffDays, fmtLong, fmtMonth, toDateKey, type DateKey } from '../lib/date';
import { stageIndex } from '../data/stages';
import { EventItem } from '../components/timeline';
import { Sheet, Button, Toggle, useToast } from '../components/ui';
import { buildIcs } from '../engine/ics';
import { navigate } from '../lib/router';

const WEEK = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج']; // يبدأ الأسبوع يوم السبت

interface Forecast { from: DateKey; to: DateKey; label: string; batchId: string; color: string }

export default function CalendarPage() {
  const g = useGarden();
  const toast = useToast();
  const [month, setMonth] = useState(() => g.today.slice(0, 7));
  const [sel, setSel] = useState<DateKey>(g.today);
  const [ics, setIcs] = useState(false);
  const [opts, setOpts] = useState({ checks: true, forecasts: true, days: 21 });

  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 1) % 7; // السبت = 0
  const cells: (DateKey | null)[] = [...Array(dow).fill(null), ...Array.from({ length: daysIn }, (_, i) => addDays(first, i))];

  const actualByDay = useMemo(() => {
    const mm = new Map<DateKey, typeof g.events>();
    for (const e of g.activeEvents) {
      const k = toDateKey(e.occurredAt);
      mm.set(k, [...(mm.get(k) ?? []), e]);
    }
    return mm;
  }, [g.activeEvents]);
  const photoDays = useMemo(() => new Set(g.photos.map((p) => toDateKey(p.capturedAt))), [g.photos]);

  const forecasts = useMemo(() => {
    const out: Forecast[] = [];
    for (const [bid, r] of g.day?.reports ?? []) {
      const b = g.batches.find((x) => x.id === bid)!;
      const sp = g.species.get(b.speciesId)!;
      for (const e of r.expected) if (e.from && e.to) out.push({ from: e.from, to: e.to, label: `${e.label}: ${batchName(b, g.species)}`, batchId: bid, color: sp.petal === '#FBFAF7' ? '#D8D0BE' : sp.petal });
    }
    return out;
  }, [g.day, g.batches, g.species]);

  /** المهام المجدولة للأيام القادمة: مبنية على المرحلة الفعلية، لا التاريخ فقط */
  const scheduledFor = (k: DateKey) => {
    if (k < g.today) return [];
    const out: string[] = [];
    if (k === g.today) {
      for (const grp of [...(g.day?.attention ?? []), ...(g.day?.checks ?? [])]) out.push(grp.title);
      return out;
    }
    const germ = g.activeBatches.filter((b) => stageIndex(b.currentStage) <= 1);
    if (germ.length && diffDays(g.today, k) <= 21) out.push(`فحص الرطوبة ${g.settings.morningTime} و${g.settings.eveningTime}`);
    if (g.activeBatches.some((b) => b.currentStage === 'sown') && diffDays(g.today, k) <= 21) out.push('تسجيل حرارة الوسط');
    if (g.activeBatches.some((b) => stageIndex(b.currentStage) > 1)) out.push('فحص الرطوبة قبل الري');
    return out;
  };

  const selActual = (actualByDay.get(sel) ?? []).sort((a, b) => a.occurredAt - b.occurredAt);
  const selSched = scheduledFor(sel);
  const selFc = forecasts.filter((f) => sel >= f.from && sel <= f.to);

  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  const download = () => {
    const text = buildIcs({ batches: g.batches, species: g.species, settings: g.settings, today: g.today, opts, stamp: Date.now() });
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hadiqati.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast({ text: 'جُهّز ملف التقويم' });
    setIcs(false);
  };

  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="flex items-end justify-between pt-6">
        <h1 className="text-[34px] font-bold tracking-tight">التقويم</h1>
        <button onClick={() => setIcs(true)} aria-label="إضافة إلى تقويم الآيفون" className="press mb-1.5 grid h-9 w-9 place-items-center rounded-full bg-fog"><CalendarPlus size={18} strokeWidth={1.6} /></button>
      </header>

      <div className="card mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => shift(-1)} aria-label="الشهر السابق" className="press grid h-8 w-8 place-items-center rounded-full bg-fog"><ChevronRight size={17} /></button>
          <p className="text-[16px] font-semibold">{fmtMonth(first)}</p>
          <button onClick={() => shift(1)} aria-label="الشهر التالي" className="press grid h-8 w-8 place-items-center rounded-full bg-fog"><ChevronLeft size={17} /></button>
        </div>
        <div className="grid grid-cols-7 text-center text-[11.5px] text-faint">{WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}</div>
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((k, i) => {
            if (!k) return <span key={i} />;
            const act = actualByDay.get(k)?.some((e) => e.type === 'stage');
            const care = actualByDay.has(k);
            const fc = forecasts.filter((f) => k >= f.from && k <= f.to);
            const sched = k > g.today && scheduledFor(k).length > 0;
            const isSel = k === sel;
            const isToday = k === g.today;
            return (
              <button key={k} onClick={() => setSel(k)} aria-label={fmtLong(k)} aria-pressed={isSel} className="relative flex h-12 flex-col items-center justify-start pt-1">
                {fc.length > 0 && <span className="absolute inset-x-0 top-[5px] mx-0.5 h-[26px] rounded-full border border-dashed" style={{ borderColor: fc[0].color, background: `${fc[0].color}1A` }} />}
                <span className={`num relative grid h-[26px] w-[26px] place-items-center rounded-full text-[14px] ${isSel ? 'bg-ink text-white' : isToday ? 'font-semibold text-sage-deep' : ''}`}>{Number(k.slice(8))}</span>
                <span className="mt-1 flex h-1.5 gap-0.5">
                  {act && <span className="h-1.5 w-1.5 rounded-full bg-sage-deep" />}
                  {!act && care && <span className="h-1.5 w-1.5 rounded-full bg-[#9CBCA6]" />}
                  {photoDays.has(k) && <span className="h-1.5 w-1.5 rounded-full bg-blush-deep/60" />}
                  {sched && <span className="h-1.5 w-1.5 rounded-full border border-[#B5B5B2]" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[11.5px] text-soft">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sage-deep" />حدث وقع فعلًا</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border border-[#B5B5B2]" />مهمة مجدولة</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-full border border-dashed border-[#C9A3B4]" />توقع غير مؤكد</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blush-deep/60" />صور</span>
        </div>
      </div>

      <h2 className="mb-2 mt-6 px-1 text-[18px] font-semibold">{fmtLong(sel)}</h2>
      {selActual.length > 0 && (
        <>
          <p className="mb-1.5 px-1 text-[12.5px] font-medium text-sage-deep">حدث فعلًا</p>
          <div className="card mb-3 p-1.5">{selActual.map((e) => <EventItem key={e.id} ev={e} compact showFlower />)}</div>
        </>
      )}
      {selSched.length > 0 && (
        <>
          <p className="mb-1.5 px-1 text-[12.5px] font-medium text-soft">مجدول</p>
          <div className="card mb-3 divide-y divide-line">
            {selSched.map((s) => (
              <button key={s} onClick={() => sel === g.today && navigate({ name: 'today' })} className="flex w-full items-center gap-3 px-4 py-3 text-start text-[14.5px]">
                <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#B5B5B2]" />{s}
              </button>
            ))}
          </div>
        </>
      )}
      {selFc.length > 0 && (
        <>
          <p className="mb-1.5 px-1 text-[12.5px] font-medium text-blush-deep">توقع غير مؤكد</p>
          <div className="card mb-3 divide-y divide-line">
            {selFc.map((f) => (
              <button key={f.label} onClick={() => navigate({ name: 'flower', id: f.batchId })} className="flex w-full items-center gap-3 px-4 py-3 text-start">
                <span className="h-2.5 w-4 shrink-0 rounded-full border border-dashed" style={{ borderColor: f.color }} />
                <span className="text-[14px]">{f.label}<span className="block text-[12px] text-soft">نافذة تقديرية، لا موعد مؤكد</span></span>
              </button>
            ))}
          </div>
        </>
      )}
      {!selActual.length && !selSched.length && !selFc.length && <p className="card p-5 text-center text-[14px] text-soft">يوم هادئ — لا أحداث مسجلة.</p>}

      <Sheet open={ics} onClose={() => setIcs(false)} title="إضافة إلى تقويم الآيفون" footer={<Button full onClick={download}>تنزيل ملف التقويم</Button>}>
        <p className="mb-4 text-[14px] leading-6 text-soft">
          يضيف التقويم تنبيهات تصل حتى والتطبيق مغلق، لأن تقويم الآيفون هو من يرسلها. افتحي الملف بعد التنزيل واختاري «إضافة الكل».
        </p>
        <div className="card divide-y divide-line">
          <label className="flex items-center justify-between gap-3 px-4 py-3.5"><span className="text-[15px]">الفحوص اليومية ({g.settings.morningTime} و{g.settings.eveningTime})</span><Toggle label="الفحوص" checked={opts.checks} onChange={(v) => setOpts({ ...opts, checks: v })} /></label>
          <label className="flex items-center justify-between gap-3 px-4 py-3.5"><span className="text-[15px]">نوافذ الإنبات والإزهار المتوقعة</span><Toggle label="التوقعات" checked={opts.forecasts} onChange={(v) => setOpts({ ...opts, forecasts: v })} /></label>
          <label className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="text-[15px]">المدة</span>
            <select className="rounded-lg bg-fog px-2 py-1 text-[14px]" value={opts.days} onChange={(e) => setOpts({ ...opts, days: +e.target.value })}>
              {[7, 14, 21, 30].map((d) => <option key={d} value={d}>{d} يومًا</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 px-1 text-[12px] leading-5 text-faint">عند انتقال الزهور إلى مرحلة جديدة، صدّري الملف مجددًا لتتوافق التذكيرات مع المرحلة الفعلية. الأوقات قابلة للتعديل من الإعدادات.</p>
      </Sheet>
    </div>
  );
}
