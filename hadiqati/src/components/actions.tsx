import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Droplet, Droplets, Minus, Plus, Sun, Thermometer } from 'lucide-react';
import type { LightLevel, Moisture, StageId, TempKind } from '../db/types';
import {
  addCustomTask, addNote, addPhoto, completeCustomTask, confirmStage, editEvent, endBatch, recordFertilize, recordLight,
  recordMoisture, recordTemperature, recordTransplant, recordWater, setTaskState, undoEvent, updateBatch, updateGermCount,
  type ProcessedImage,
} from '../db/repo';
import { db } from '../db/db';
import { stageDef } from '../data/stages';
import { MEDIUM_NOTE, TRUE_VS_COTYLEDON } from '../data/care';
import { batchName, useGarden } from '../lib/hooks';
import { localInputToMs, msToLocalInput, todayKey } from '../lib/date';
import { wateringAdvice, type WateringAdvice } from '../engine/watering';
import { evaluateTemperature, fmtTemp } from '../engine/temperature';
import { MOISTURE_LABEL, type CareTask } from '../engine/care';
import type { TaskGroup } from '../engine/today';
import { Button, Field, Segmented, Sheet, useToast } from './ui';
import { StageArt } from './art';
import { PhotoPicker, PreviewImg } from './photo';

export type ActionReq =
  | { kind: 'moisture'; batchIds: string[]; taskIds?: string[] }
  | { kind: 'temperature'; batchIds: string[] }
  | { kind: 'water'; batchIds: string[] }
  | { kind: 'fertilize'; batchIds: string[] }
  | { kind: 'light'; batchIds: string[] }
  | { kind: 'stage'; batchId: string; stage: StageId }
  | { kind: 'stage-check'; group: TaskGroup }
  | { kind: 'germ-count'; batchId: string }
  | { kind: 'transplant'; batchId: string }
  | { kind: 'note'; batchId: string; type?: 'note' | 'problem' | 'recovery' }
  | { kind: 'photo'; batchId: string }
  | { kind: 'check'; group: TaskGroup }
  | { kind: 'soil-fertilizer'; batchId: string; taskId: string }
  | { kind: 'end'; batchId: string }
  | { kind: 'edit-event'; eventId: string };

const Ctx = createContext<(r: ActionReq) => void>(() => {});
export const useAction = () => useContext(Ctx);

export function ActionsHost({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<ActionReq | null>(null);
  const close = useCallback(() => setReq(null), []);
  // إغلاق أي نافذة مفتوحة عند الانتقال إلى صفحة أخرى
  useEffect(() => {
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, [close]);
  return (
    <Ctx.Provider value={setReq}>
      {children}
      {req && <ActionSheet req={req} close={close} open={setReq} />}
    </Ctx.Provider>
  );
}

const MOIST: { v: Moisture; label: string; hint: string; icon: ReactNode }[] = [
  { v: 'saturated', label: 'مشبع', hint: 'ماء ظاهر أو يقطر', icon: <Droplets size={22} strokeWidth={1.5} /> },
  { v: 'moist', label: 'رطب', hint: 'رطب عند اللمس', icon: <Droplet size={22} strokeWidth={1.5} fill="#DCEAF0" /> },
  { v: 'drying', label: 'بدأ يجف', hint: 'السطح أفتح لونًا', icon: <Droplet size={22} strokeWidth={1.5} /> },
  { v: 'dry', label: 'جاف', hint: 'خفيف وجاف', icon: <Droplet size={22} strokeWidth={1.2} className="opacity-40" /> },
];

export const LIGHT_LABEL: Record<LightLevel, string> = {
  indirect: 'ضوء طبيعي غير مباشر', 'morning-sun': 'شمس صباحية', 'direct-sun': 'شمس مباشرة', 'grow-light': 'مصباح زراعة', low: 'إضاءة ضعيفة',
};

function FlowerChips({ ids, selected, onChange }: { ids: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  const g = useGarden();
  if (ids.length <= 1) return null;
  return (
    <div className="mb-4">
      <p className="mb-2 px-1 text-[13px] text-soft">ينطبق على</p>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => {
          const b = g.batches.find((x) => x.id === id);
          const on = selected.includes(id);
          const sp = b && g.species.get(b.speciesId);
          return (
            <button key={id} onClick={() => onChange(on ? selected.filter((x) => x !== id) : [...selected, id])} aria-pressed={on}
              className={`press flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] transition-colors ${on ? 'bg-ink text-white' : 'bg-fog text-soft'}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: sp?.petal === '#FBFAF7' ? '#E6E1D6' : sp?.petal }} />
              {batchName(b, g.species)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WhenField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button onClick={() => setOpen(true)} className="mb-3 px-1 text-[13px] text-sage-deep">حدث في وقت آخر؟ تعديل التاريخ</button>;
  return (
    <Field label="وقت الحدث">
      <input type="datetime-local" className="field num" value={value} max={msToLocalInput(Date.now() + 60000)} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function Stepper({ value, onChange, step = 1, min = 0, label }: { value: number; onChange: (v: number) => void; step?: number; min?: number; label: string }) {
  return (
    <div className="flex items-center justify-center gap-5" aria-label={label}>
      <button className="press grid h-11 w-11 place-items-center rounded-full bg-fog" aria-label="زيادة" onClick={() => onChange(+(value + step).toFixed(1))}><Plus size={18} /></button>
      <input inputMode="decimal" aria-label={label} className="num-thin w-28 bg-transparent text-center text-[44px] outline-none" value={String(value)}
        onChange={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (!Number.isNaN(v)) onChange(v); else if (e.target.value === '') onChange(0); }} />
      <button className="press grid h-11 w-11 place-items-center rounded-full bg-fog" aria-label="نقصان" onClick={() => onChange(Math.max(min, +(value - step).toFixed(1)))}><Minus size={18} /></button>
    </div>
  );
}

function AdviceCard({ a }: { a: WateringAdvice }) {
  const tone = a.level === 'attention' ? 'bg-amber' : 'bg-sage';
  return (
    <div className={`anim-rise rounded-2xl ${tone} p-4`}>
      <p className="text-[16px] font-semibold">{a.title}</p>
      <p className="mt-1 text-[14px] leading-6 text-ink/75">{a.text}</p>
    </div>
  );
}

function ActionSheet({ req, close, open }: { req: ActionReq; close: () => void; open: (r: ActionReq) => void }) {
  const g = useGarden();
  const toast = useToast();
  const undoToast = (text: string, ids: string[]) =>
    toast({ text, action: { label: 'تراجع', run: () => ids.forEach((id) => undoEvent(id)) } });

  const nm = (batchId: string) => batchName(g.batches.find((b) => b.id === batchId), g.species);

  switch (req.kind) {
    case 'moisture': return <MoistureSheet req={req} close={close} open={open} />;
    case 'temperature': return <TempSheet req={req} close={close} />;
    case 'water': {
      return <WaterSheet ids={req.batchIds} close={close} onSaved={(evs) => undoToast('سُجّل الري', evs)} />;
    }
    case 'fertilize': return <FertSheet ids={req.batchIds} close={close} />;
    case 'light': return <LightSheet ids={req.batchIds} close={close} />;
    case 'stage': return <StageSheet batchId={req.batchId} stage={req.stage} close={close} open={open} />;
    case 'stage-check': {
      const stage = req.group.tasks[0]?.stage ?? 'sprouted';
      const sd = stageDef(stage);
      return (
        <Sheet open onClose={close} title={sd.question}>
          <div className="mb-4 flex justify-center"><StageArt stage={stage} size={96} /></div>
          {stage === 'true-leaves' && <p className="mb-4 rounded-2xl bg-mist p-3 text-[13.5px] leading-6 text-soft">{TRUE_VS_COTYLEDON}</p>}
          <div className="space-y-2">
            {req.group.tasks.map((t: CareTask) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-mist p-3">
                <span className="flex-1 text-[15px]">{nm(t.batchId)}</span>
                {t.done ? <span className="text-[13px] text-soft">{t.doneNote ?? 'تم'}</span> : (
                  <>
                    <button className="press rounded-full bg-white px-3 py-1.5 text-[13px] shadow-sm" onClick={() => setTaskState(t.id, t.ruleKey, todayKey(), 'done', { result: 'ليس بعد' })}>ليس بعد</button>
                    <button className="press rounded-full bg-ink px-3 py-1.5 text-[13px] text-white" onClick={() => open({ kind: 'stage', batchId: t.batchId, stage })}>{sd.confirmLabel}</button>
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="mt-4 px-1 text-[12.5px] leading-5 text-faint">لا تنتقل أي زهرة إلى مرحلة جديدة إلا بتأكيدك.</p>
        </Sheet>
      );
    }
    case 'germ-count': return <GermCountSheet batchId={req.batchId} close={close} />;
    case 'transplant': return <TransplantSheet batchId={req.batchId} close={close} />;
    case 'note': return <NoteSheet batchId={req.batchId} type={req.type ?? 'note'} close={close} />;
    case 'photo': return <PhotoSheet batchId={req.batchId} close={close} />;
    case 'soil-fertilizer': {
      const answer = async (v: boolean | null) => {
        const ev = (await db.events.where('batchId').equals(req.batchId).toArray())
          .filter((e) => e.active && e.type === 'stage' && e.details.stage === 'transplanted').sort((a, b) => b.occurredAt - a.occurredAt)[0];
        if (ev) await editEvent(ev.id, { details: { soilHasFertilizer: v } });
        await setTaskState(req.taskId, req.taskId.split('|')[0], todayKey(), 'done');
        toast({ text: 'حُدّثت قواعد التسميد' });
        close();
      };
      return (
        <Sheet open onClose={close} title="هل التربة الجديدة تحتوي سمادًا؟">
          <p className="mb-4 text-[14px] leading-6 text-soft">كثير من خلطات الأصص تحتوي سمادًا بطيء التحرر. انظري إلى عبوة التربة. إن كانت مسمّدة سنؤجل تذكيرات التسميد.</p>
          <div className="grid grid-cols-3 gap-2">
            <Button kind="soft" onClick={() => answer(true)}>نعم</Button>
            <Button kind="soft" onClick={() => answer(false)}>لا</Button>
            <Button kind="ghost" onClick={() => answer(null)}>لا أعرف</Button>
          </div>
        </Sheet>
      );
    }
    case 'check': {
      const grp = req.group;
      const done = async () => {
        if (grp.custom) await completeCustomTask(grp.custom.id);
        else for (const t of grp.tasks) await setTaskState(t.id, t.ruleKey, todayKey(), 'done');
        close();
      };
      const snooze = async () => {
        for (const t of grp.tasks) await setTaskState(t.id, t.ruleKey, todayKey(), 'snoozed', { snoozedUntil: Date.now() + 3 * 3600_000 });
        toast({ text: 'أُجّلت ثلاث ساعات' });
        close();
      };
      const dismiss = async () => {
        for (const t of grp.tasks) await setTaskState(t.id, t.ruleKey, todayKey(), 'dismissed');
        toast({ text: 'أُخفيت لليوم' });
        close();
      };
      const info: Record<string, ReactNode> = {
        'stretch-check': 'انظري إلى الساق: إن كانت طويلة رفيعة ومائلة نحو مصدر الضوء فالبادرة تحتاج ضوءًا أقوى أو أقرب، دون شمس حارقة.',
        drainage: 'ارفعي الصينية أو الأصيص: لا يجب أن يبقى ماء راكد في القاع. أفرغيه إن وُجد.',
        'transplant-review': 'العلامات: 2–4 أوراق حقيقية، جذور بيضاء تمسك الوسط عند أطراف الخلية، وساق متماسكة. إن تحققت فسجّلي «جاهزة للنقل».',
        'fertilize-review': 'انظري إلى لون الأوراق ونموها. إن قررتِ التسميد فابدئي بجرعة مخففة وفق ملصق السماد، ثم سجّليها.',
        custom: grp.custom?.body,
      };
      return (
        <Sheet open onClose={close} title={grp.title}>
          {grp.subtitle && <p className="mb-2 text-[14px] text-soft">{grp.subtitle}</p>}
          {info[grp.kind] && <p className="mb-4 rounded-2xl bg-mist p-4 text-[14.5px] leading-7">{info[grp.kind]}</p>}
          <div className="space-y-2">
            {grp.kind === 'fertilize-review' && <Button full onClick={() => open({ kind: 'fertilize', batchIds: grp.batchIds })}>سجّلت سمادًا</Button>}
            {grp.kind === 'transplant-review' && grp.batchIds.length === 1 && (
              <Button full onClick={() => open({ kind: 'stage', batchId: grp.batchIds[0], stage: g.batches.find((b) => b.id === grp.batchIds[0])?.currentStage === 'seedling-ready' ? 'transplanted' : 'seedling-ready' })}>
                {g.batches.find((b) => b.id === grp.batchIds[0])?.currentStage === 'seedling-ready' ? 'نقلتها الآن' : 'نعم، جاهزة للنقل'}
              </Button>
            )}
            {grp.kind === 'photo' && grp.batchIds.length === 1 && <Button full onClick={() => open({ kind: 'photo', batchId: grp.batchIds[0] })}>إضافة صورة</Button>}
            {grp.kind === 'photo' && grp.batchIds.length > 1 && (
              <div className="grid grid-cols-2 gap-2">{grp.batchIds.map((id) => <Button key={id} kind="soft" onClick={() => open({ kind: 'photo', batchId: id })}>{nm(id)}</Button>)}</div>
            )}
            <Button full kind={grp.kind === 'fertilize-review' || grp.kind === 'photo' ? 'soft' : 'primary'} onClick={done}>تم</Button>
            {!grp.custom && (
              <div className="grid grid-cols-2 gap-2">
                <Button kind="ghost" onClick={snooze}>لاحقًا</Button>
                <Button kind="ghost" onClick={dismiss}>ليس اليوم</Button>
              </div>
            )}
          </div>
        </Sheet>
      );
    }
    case 'end': {
      return <EndSheet batchId={req.batchId} close={close} />;
    }
    case 'edit-event': return <EditEventSheet eventId={req.eventId} close={close} />;
  }
}

function MoistureSheet({ req, close, open }: { req: Extract<ActionReq, { kind: 'moisture' }>; close: () => void; open: (r: ActionReq) => void }) {
  const g = useGarden();
  const toast = useToast();
  const [sel, setSel] = useState(req.batchIds);
  const [result, setResult] = useState<{ state: Moisture; advice: WateringAdvice; evIds: string[] } | null>(null);
  const first = g.batches.find((b) => b.id === sel[0]);
  const pick = async (m: Moisture) => {
    if (!sel.length) return;
    const evs = await recordMoisture(sel, m);
    const sp = g.species.get(first!.speciesId)!;
    const advice = wateringAdvice({ species: sp, stage: first!.currentStage, lastMoisture: evs[0], lastWater: null, now: Date.now() });
    setResult({ state: m, advice, evIds: evs.map((e) => e.id) });
  };
  const differ = useMemo(() => new Set(sel.map((id) => g.species.get(g.batches.find((b) => b.id === id)?.speciesId ?? '')?.family)).size > 1, [sel, g]);
  return (
    <Sheet open onClose={close} title="فحص الرطوبة">
      {!result ? (
        <>
          <FlowerChips ids={req.batchIds} selected={sel} onChange={setSel} />
          <div className="grid grid-cols-2 gap-2.5">
            {MOIST.map((m) => (
              <button key={m.v} onClick={() => pick(m.v)} className="press flex flex-col items-start gap-2 rounded-[20px] bg-mist p-4 text-start hairline" data-testid={`moist-${m.v}`}>
                <span className="text-[#7FA3B3]">{m.icon}</span>
                <span className="text-[16px] font-medium">{m.label}</span>
                <span className="text-[12px] text-soft">{m.hint}</span>
              </button>
            ))}
          </div>
          {first?.medium === 'Vermiculite' && <p className="mt-4 px-1 text-[12.5px] leading-5 text-soft">{MEDIUM_NOTE}</p>}
        </>
      ) : (
        <div className="space-y-3">
          <AdviceCard a={result.advice} />
          {differ && result.advice.level === 'attention' && <p className="px-1 text-[12.5px] text-soft">التوصية تختلف قليلًا بين الأصناف — تظهر لكل زهرة في صفحتها.</p>}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {result.advice.action === 'water' ? (
              <>
                <Button onClick={async () => { await recordWater(sel, { method: 'رذاذ خفيف' }); toast({ text: 'سُجّل الري' }); close(); }}>سقيت الآن</Button>
                <Button kind="soft" onClick={close}>لاحقًا</Button>
              </>
            ) : (
              <>
                <Button onClick={() => { toast({ text: 'سُجّل الفحص', action: { label: 'تراجع', run: () => result.evIds.forEach(undoEvent) } }); close(); }}>تم</Button>
                <Button kind="soft" onClick={() => open({ kind: 'temperature', batchIds: sel })}>سجّلي الحرارة</Button>
              </>
            )}
          </div>
          <p className="px-1 text-[12.5px] text-faint">سُجّلت الحالة «{MOISTURE_LABEL[result.state]}» لـ {sel.length === 1 ? batchName(first, g.species) : `${sel.length} زهور`}.</p>
        </div>
      )}
    </Sheet>
  );
}

function TempSheet({ req, close }: { req: Extract<ActionReq, { kind: 'temperature' }>; close: () => void }) {
  const g = useGarden();
  const toast = useToast();
  const [sel, setSel] = useState(req.batchIds);
  const [v, setV] = useState(23);
  const [kind, setKind] = useState<TempKind>('medium');
  const [when, setWhen] = useState(() => msToLocalInput(Date.now()));
  const [res, setRes] = useState<string[] | null>(null);
  const save = async () => {
    const evs = await recordTemperature(sel, v, kind, localInputToMs(when));
    const msgs = evs.map((e) => {
      const b = g.batches.find((x) => x.id === e.batchId)!;
      const a = evaluateTemperature({ species: g.species.get(b.speciesId)!, stage: b.currentStage, reading: e, previous: null, now: Date.now() });
      return `${batchName(b, g.species)}: ${a.status === 'ok' ? `ضمن النطاق (\u2066${a.range!.min}–${a.range!.max}°C\u2069)` : a.status === 'reference' ? 'مرجع فقط' : a.message.split('.')[0]}`;
    });
    setRes(msgs);
    toast({ text: 'سُجّلت الحرارة', action: { label: 'تراجع', run: () => evs.forEach((e) => undoEvent(e.id)) } });
  };
  return (
    <Sheet open onClose={close} title="تسجيل الحرارة">
      {!res ? (
        <>
          <FlowerChips ids={req.batchIds} selected={sel} onChange={setSel} />
          <div className="mb-4"><Segmented label="نوع القراءة" value={kind} onChange={setKind} options={[{ value: 'medium', label: 'وسط الزراعة' }, { value: 'air', label: 'الهواء' }]} /></div>
          <div className="flex items-center justify-center gap-1 py-2"><Stepper value={v} onChange={setV} step={0.5} label="درجة الحرارة" /><span className="text-[20px] text-soft">°C</span></div>
          <p className="mb-3 mt-2 text-center text-[12.5px] text-soft">
            {kind === 'medium' ? 'ضعي المقياس داخل الوسط قرب البذور.' : 'حرارة الهواء لا تُقارن بنطاق الإنبات، فهو يخص الوسط.'}
          </p>
          <WhenField value={when} onChange={setWhen} />
          <Button full onClick={save} disabled={!sel.length}>حفظ القراءة</Button>
        </>
      ) : (
        <div className="space-y-2">
          {res.map((m, i) => <p key={i} className="anim-rise rounded-2xl bg-mist p-3 text-[14.5px] leading-6">{m}</p>)}
          <Button full onClick={close}>تم</Button>
        </div>
      )}
    </Sheet>
  );
}

function WaterSheet({ ids, close, onSaved }: { ids: string[]; close: () => void; onSaved: (ids: string[]) => void }) {
  const [sel, setSel] = useState(ids);
  const [method, setMethod] = useState('من الأسفل');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [when, setWhen] = useState(() => msToLocalInput(Date.now()));
  return (
    <Sheet open onClose={close} title="سقيت" footer={<Button full disabled={!sel.length} onClick={async () => { const evs = await recordWater(sel, { method, amount, notes, occurredAt: localInputToMs(when) }); onSaved(evs.map((e) => e.id)); close(); }}>حفظ</Button>}>
      <FlowerChips ids={ids} selected={sel} onChange={setSel} />
      <Field label="الطريقة">
        <div className="flex flex-wrap gap-2">
          {['من الأسفل', 'رذاذ خفيف', 'ري سطحي', 'ري عميق'].map((m) => (
            <button key={m} onClick={() => setMethod(m)} className={`press rounded-full px-3 py-1.5 text-[13px] ${method === m ? 'bg-ink text-white' : 'bg-fog'}`}>{m}</button>
          ))}
        </div>
      </Field>
      <Field label="الكمية (اختياري)"><input className="field" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="مثلًا: قليل" /></Field>
      <Field label="ملاحظة (اختياري)"><input className="field" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <WhenField value={when} onChange={setWhen} />
    </Sheet>
  );
}

function FertSheet({ ids, close }: { ids: string[]; close: () => void }) {
  const toast = useToast();
  const [sel, setSel] = useState(ids);
  const [product, setProduct] = useState('');
  const [conc, setConc] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [when, setWhen] = useState(() => msToLocalInput(Date.now()));
  return (
    <Sheet open onClose={close} title="أضفت سمادًا" footer={<Button full disabled={!product.trim() || !sel.length} onClick={async () => { await recordFertilize(sel, { product, concentration: conc, amount, notes, occurredAt: localInputToMs(when) }); toast({ text: 'سُجّل التسميد' }); close(); }}>حفظ</Button>}>
      <FlowerChips ids={ids} selected={sel} onChange={setSel} />
      <Field label="اسم السماد"><input className="field" value={product} onChange={(e) => setProduct(e.target.value)} placeholder="كما على العبوة" /></Field>
      <Field label="التركيز" hint="ابدئي بجرعة مخففة وفق ملصق السماد."><input className="field" value={conc} onChange={(e) => setConc(e.target.value)} placeholder="مثلًا: ربع الجرعة" /></Field>
      <Field label="الكمية (عند معرفتها)"><input className="field" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label="ملاحظات"><input className="field" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <WhenField value={when} onChange={setWhen} />
    </Sheet>
  );
}

function LightSheet({ ids, close }: { ids: string[]; close: () => void }) {
  const toast = useToast();
  const [sel, setSel] = useState(ids);
  const [hours, setHours] = useState('');
  const save = async (l: LightLevel) => {
    await recordLight(sel, l, hours ? Number(hours) : undefined);
    toast({ text: 'سُجّلت الإضاءة' });
    close();
  };
  return (
    <Sheet open onClose={close} title="الإضاءة الحالية">
      <FlowerChips ids={ids} selected={sel} onChange={setSel} />
      <Field label="ساعات التعرض التقريبية (اختياري)"><input className="field num" inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
      <div className="space-y-2">
        {(Object.keys(LIGHT_LABEL) as LightLevel[]).map((l) => (
          <button key={l} onClick={() => save(l)} className="press flex w-full items-center gap-3 rounded-2xl bg-mist p-3.5 text-start">
            <Sun size={18} strokeWidth={1.5} className={l === 'low' ? 'opacity-40' : 'text-amber-deep'} />
            <span className="text-[15px]">{LIGHT_LABEL[l]}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function StageSheet({ batchId, stage, close, open }: { batchId: string; stage: StageId; close: () => void; open: (r: ActionReq) => void }) {
  const g = useGarden();
  const toast = useToast();
  const b = g.batches.find((x) => x.id === batchId);
  const sp = b && g.species.get(b.speciesId);
  const sd = stageDef(stage);
  const [when, setWhen] = useState(() => msToLocalInput(Date.now()));
  const [notes, setNotes] = useState('');
  const [count, setCount] = useState(1);
  const [imgs, setImgs] = useState<{ img: ProcessedImage; capturedAt: number }[]>([]);
  if (stage === 'transplanted') return <TransplantSheet batchId={batchId} close={close} />;
  const save = async () => {
    const ev = await confirmStage(batchId, stage, { occurredAt: localInputToMs(when), notes, count: stage === 'sprouted' ? count : undefined });
    for (const p of imgs) await addPhoto(batchId, p.img, { capturedAt: p.capturedAt, eventId: ev.id });
    toast({ text: stage === 'first-flower' ? 'تفتحت أول زهرة' : `بدأ فصل جديد: ${sd.name}`, action: { label: 'تراجع', run: () => undoEvent(ev.id) } });
    close();
    if (stage === 'first-flower') window.dispatchEvent(new CustomEvent('hq-celebrate', { detail: { petal: sp?.petal } }));
  };
  return (
    <Sheet open onClose={close} title={sd.question} footer={<Button full onClick={save}>{stage === 'sprouted' ? 'نعم، ظهرت' : sd.confirmLabel}</Button>}>
      <div className="mb-3 flex items-center gap-4">
        <StageArt stage={stage} size={88} petal={sp?.petal} deep={sp?.petalDeep} />
        <div>
          <p className="text-[13px] text-soft">{batchName(b, g.species)}</p>
          <p className="text-[18px] font-semibold">{sd.name}</p>
          <p className="mt-1 text-[13.5px] leading-6 text-soft">{sd.summary}</p>
        </div>
      </div>
      <div className="mb-4 rounded-2xl bg-mist p-3.5">
        <p className="mb-1 text-[13px] font-medium">العلامات</p>
        <ul className="space-y-1 text-[13.5px] leading-6 text-ink/75">{sd.signs.map((s) => <li key={s}>· {s}</li>)}</ul>
        {stage === 'true-leaves' && <p className="mt-2 text-[12.5px] leading-5 text-soft">{TRUE_VS_COTYLEDON}</p>}
      </div>
      {stage === 'sprouted' && (
        <Field label="كم بادرة ظهرت؟">
          <Stepper value={count} onChange={(v) => setCount(Math.max(1, Math.round(v)))} min={1} label="عدد البادرات" />
          {b?.seedCount ? <p className="mt-1 text-center text-[12px] text-soft">من {b.seedCount} بذرة</p> : null}
        </Field>
      )}
      <WhenField value={when} onChange={setWhen} />
      <Field label="ملاحظة (اختياري)"><textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <PhotoPicker onPicked={(x) => setImgs((p) => [...p, ...x])} />
      {imgs.length > 0 && <div className="mt-3 flex gap-2">{imgs.map((p, i) => <PreviewImg key={i} img={p.img} className="h-16 w-16 rounded-xl object-cover" />)}</div>}
      <button className="mt-4 px-1 text-[13px] text-soft" onClick={() => open({ kind: 'note', batchId })}>ليس بعد؟ اكتبي ملاحظة بدلًا من ذلك</button>
    </Sheet>
  );
}

function GermCountSheet({ batchId, close }: { batchId: string; close: () => void }) {
  const g = useGarden();
  const toast = useToast();
  const b = g.batches.find((x) => x.id === batchId)!;
  const [count, setCount] = useState(Math.max(1, b.germinatedCount));
  const [seeds, setSeeds] = useState(b.seedCount ? String(b.seedCount) : '');
  const save = async () => {
    const sc = seeds ? Math.max(0, parseInt(seeds, 10)) : null;
    if (sc !== (b.seedCount ?? null)) await updateBatch(batchId, { seedCount: sc });
    if (count !== b.germinatedCount) await updateGermCount(batchId, count);
    toast({ text: 'حُدّث عدد البادرات' });
    close();
  };
  return (
    <Sheet open onClose={close} title="عدد البادرات" footer={<Button full onClick={save}>حفظ</Button>}>
      <p className="mb-4 text-[14px] text-soft">{batchName(b, g.species)} — تسجيل بادرات إضافية لا يلغي تاريخ أول بادرة.</p>
      <Stepper value={count} onChange={(v) => setCount(Math.max(0, Math.round(v)))} label="عدد البادرات" />
      <Field label="عدد البذور المزروعة (اختياري)" hint="لحساب نسبة الإنبات فقط.">
        <input className="field num" inputMode="numeric" value={seeds} onChange={(e) => setSeeds(e.target.value.replace(/\D/g, ''))} />
      </Field>
    </Sheet>
  );
}

function TransplantSheet({ batchId, close }: { batchId: string; close: () => void }) {
  const g = useGarden();
  const toast = useToast();
  const b = g.batches.find((x) => x.id === batchId);
  const [when, setWhen] = useState(() => msToLocalInput(Date.now()));
  const [pot, setPot] = useState('');
  const [soil, setSoil] = useState('Peat Moss + Perlite');
  const [fert, setFert] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [notes, setNotes] = useState('');
  const [imgs, setImgs] = useState<{ img: ProcessedImage; capturedAt: number }[]>([]);
  const save = async () => {
    const ev = await recordTransplant(batchId, { occurredAt: localInputToMs(when), potSize: pot, soil, soilHasFertilizer: fert === 'yes' ? true : fert === 'no' ? false : null, notes });
    for (const p of imgs) await addPhoto(batchId, p.img, { capturedAt: p.capturedAt, eventId: ev.id });
    toast({ text: 'سُجّل النقل — بداية فصل جديد', action: { label: 'تراجع', run: () => undoEvent(ev.id) } });
    close();
  };
  return (
    <Sheet open onClose={close} title="نقل الشتلة إلى أصيص" footer={<Button full onClick={save}>حفظ النقل</Button>}>
      <p className="mb-3 text-[14px] text-soft">{batchName(b, g.species)}</p>
      <Field label="حجم الأصيص"><input className="field" value={pot} onChange={(e) => setPot(e.target.value)} placeholder="مثلًا: 10 سم" /></Field>
      <Field label="نوع التربة">
        <div className="mb-2 flex flex-wrap gap-2">
          {['Peat Moss + Perlite', 'Coco Coir + Perlite', 'تربة أصص جاهزة'].map((s) => (
            <button key={s} onClick={() => setSoil(s)} className={`press rounded-full px-3 py-1.5 text-[13px] ${soil === s ? 'bg-ink text-white' : 'bg-fog'}`}><span className={/[a-z]/i.test(s) ? 'latin' : ''}>{s}</span></button>
          ))}
        </div>
        <input className="field" value={soil} onChange={(e) => setSoil(e.target.value)} />
      </Field>
      <Field label="هل التربة الجديدة تحتوي سمادًا؟">
        <Segmented label="سماد التربة" value={fert} onChange={setFert} options={[{ value: 'yes', label: 'نعم' }, { value: 'no', label: 'لا' }, { value: 'unknown', label: 'لا أعرف' }]} />
      </Field>
      <WhenField value={when} onChange={setWhen} />
      <Field label="ملاحظات"><textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <PhotoPicker onPicked={(x) => setImgs((p) => [...p, ...x])} />
      {imgs.length > 0 && <div className="mt-3 flex gap-2">{imgs.map((p, i) => <PreviewImg key={i} img={p.img} className="h-16 w-16 rounded-xl object-cover" />)}</div>}
    </Sheet>
  );
}

function NoteSheet({ batchId, type, close }: { batchId: string; type: 'note' | 'problem' | 'recovery'; close: () => void }) {
  const toast = useToast();
  const [t, setT] = useState(type);
  const [text, setText] = useState('');
  const [when, setWhen] = useState(() => msToLocalInput(Date.now()));
  const [imgs, setImgs] = useState<{ img: ProcessedImage; capturedAt: number }[]>([]);
  const save = async () => {
    const ev = await addNote(batchId, t, text, localInputToMs(when));
    for (const p of imgs) await addPhoto(batchId, p.img, { capturedAt: p.capturedAt, eventId: ev.id });
    toast({ text: 'حُفظت في اليوميات' });
    close();
  };
  return (
    <Sheet open onClose={close} title="كتابة ملاحظة" footer={<Button full disabled={!text.trim() && !imgs.length} onClick={save}>حفظ</Button>}>
      <div className="mb-3"><Segmented label="النوع" value={t} onChange={setT} options={[{ value: 'note', label: 'ملاحظة' }, { value: 'problem', label: 'مشكلة' }, { value: 'recovery', label: 'تعافٍ' }]} /></div>
      <textarea autoFocus className="field mb-3" value={text} onChange={(e) => setText(e.target.value)} placeholder="ماذا لاحظتِ اليوم؟" />
      <WhenField value={when} onChange={setWhen} />
      <PhotoPicker onPicked={(x) => setImgs((p) => [...p, ...x])} />
      {imgs.length > 0 && <div className="mt-3 flex gap-2">{imgs.map((p, i) => <PreviewImg key={i} img={p.img} className="h-16 w-16 rounded-xl object-cover" />)}</div>}
    </Sheet>
  );
}

function PhotoSheet({ batchId, close }: { batchId: string; close: () => void }) {
  const g = useGarden();
  const toast = useToast();
  const [imgs, setImgs] = useState<{ img: ProcessedImage; capturedAt: number }[]>([]);
  const [caption, setCaption] = useState('');
  const b = g.batches.find((x) => x.id === batchId);
  const save = async () => {
    let first: string | undefined;
    for (const p of imgs) {
      const id = await addPhoto(batchId, p.img, { capturedAt: p.capturedAt, caption });
      first ??= id;
    }
    if (b && !b.coverPhotoId && first) await db.batches.update(batchId, { coverPhotoId: first });
    toast({ text: imgs.length > 1 ? `حُفظت ${imgs.length} صور` : 'حُفظت الصورة' });
    close();
  };
  return (
    <Sheet open onClose={close} title={`صورة لـ${batchName(b, g.species)}`} footer={<Button full disabled={!imgs.length} onClick={save}>حفظ</Button>}>
      <PhotoPicker multiple onPicked={(x) => setImgs((p) => [...p, ...x])} />
      {imgs.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">{imgs.map((p, i) => <PreviewImg key={i} img={p.img} className="aspect-square w-full rounded-2xl object-cover" />)}</div>
      )}
      <Field label="تعليق (اختياري)"><input className="field" value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
      <p className="px-1 text-[12px] text-faint">تُحفظ نسخة عالية الجودة ومصغّرة خفيفة على جهازك فقط.</p>
    </Sheet>
  );
}

function EndSheet({ batchId, close }: { batchId: string; close: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  return (
    <Sheet open onClose={close} title="إنهاء هذه الرحلة" footer={<Button full kind="danger" disabled={!reason.trim()} onClick={async () => { const ev = await endBatch(batchId, reason); toast({ text: 'حُفظت الرحلة في السجل', action: { label: 'تراجع', run: () => undoEvent(ev.id) } }); close(); }}>تسجيل النهاية</Button>}>
      <p className="mb-3 text-[14px] leading-6 text-soft">لا يُحذف شيء: تبقى الصور واليوميات محفوظة، وتتوقف المهام لهذه الدفعة.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {['انتهت التجربة', 'ذبلت الشتلة', 'لم تنبت البذور', 'أُهديت لشخص'].map((r) => (
          <button key={r} onClick={() => setReason(r)} className={`press rounded-full px-3 py-1.5 text-[13px] ${reason === r ? 'bg-ink text-white' : 'bg-fog'}`}>{r}</button>
        ))}
      </div>
      <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="السبب" />
    </Sheet>
  );
}

function EditEventSheet({ eventId, close }: { eventId: string; close: () => void }) {
  const g = useGarden();
  const toast = useToast();
  const ev = g.events.find((e) => e.id === eventId);
  const [when, setWhen] = useState(() => msToLocalInput(ev?.occurredAt ?? Date.now()));
  const [notes, setNotes] = useState(ev?.notes ?? '');
  if (!ev) return null;
  return (
    <Sheet open onClose={close} title="تعديل الحدث"
      footer={
        <div className="space-y-2">
          <Button full onClick={async () => { await editEvent(eventId, { occurredAt: localInputToMs(when), notes }); toast({ text: 'حُدّث الحدث' }); close(); }}>حفظ التعديل</Button>
          {ev.active ? (
            <Button full kind="danger" onClick={async () => { await undoEvent(eventId); toast({ text: 'أُلغي الحدث — يبقى ظاهرًا في السجل كمُلغى' }); close(); }}>التراجع عن هذا الحدث</Button>
          ) : null}
        </div>
      }>
      <Field label="التاريخ والوقت"><input type="datetime-local" className="field num" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
      <Field label="الملاحظة"><textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <p className="px-1 text-[12px] text-faint">يُحفظ وقت التعديل في السجل، ويُعاد حساب المرحلة من الأحداث المؤكدة.</p>
    </Sheet>
  );
}

export { Thermometer, addCustomTask, fmtTemp };
