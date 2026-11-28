import { useMemo, useState } from 'react';
import { ArrowRight, FlaskConical, Plus } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { batchName, useGarden } from '../lib/hooks';
import { goBack, navigate } from '../lib/router';
import { Button, Empty, Field, Sheet, useToast } from '../components/ui';
import { saveExperiment, deleteExperiment } from '../db/repo';
import { diffDays, fmtFull, toDateKey } from '../lib/date';
import { PhotoImg } from '../components/photo';
import type { Experiment, Photo, PlantBatch } from '../db/types';

interface ExpRow { b: PlantBatch; avg: number | null; lights: string[]; germDays: number | null; rate: number | null; photo?: Photo; nTemps: number }

export default function ExperimentsPage({ id }: { id?: string }) {
  const g = useGarden();
  const exps = useLiveQuery(() => db.experiments.orderBy('id').toArray(), []) ?? [];
  const [editing, setEditing] = useState<Partial<Experiment> | null>(null);
  const cur = id ? exps.find((e) => e.id === id) : undefined;

  if (id && cur) return <ExperimentDetail exp={cur} onEdit={() => setEditing(cur)} editing={editing} setEditing={setEditing} />;

  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="flex items-center justify-between pt-3">
        <button onClick={() => goBack({ name: 'flowers' })} aria-label="رجوع" className="press grid h-9 w-9 place-items-center rounded-full bg-fog"><ArrowRight size={18} /></button>
        <button onClick={() => setEditing({ batchIds: [] })} aria-label="تجربة جديدة" className="press grid h-9 w-9 place-items-center rounded-full bg-fog"><Plus size={18} /></button>
      </header>
      <h1 className="mt-2 text-[34px] font-bold tracking-tight">التجارب</h1>
      <p className="text-[14px] text-soft">قارني دفعات من الصنف نفسه في ظروف مختلفة</p>
      {exps.length === 0 ? (
        <Empty art={<span className="mt-6 grid h-20 w-20 place-items-center rounded-full bg-lilac text-lilac-deep"><FlaskConical size={30} strokeWidth={1.3} /></span>}
          title="لا تجارب بعد" text="ابدئي دفعة ثانية من صنف ما (من صفحة الزهرة)، ثم أنشئي تجربة تقارن بينهما."
          action={<Button onClick={() => setEditing({ batchIds: [] })}>تجربة جديدة</Button>} />
      ) : (
        <div className="mt-5 space-y-2">
          {exps.map((e) => (
            <button key={e.id} onClick={() => navigate({ name: 'experiments', id: e.id })} className="press card w-full p-4 text-start">
              <p className="text-[16px] font-semibold">{e.name}</p>
              <p className="text-[13px] text-soft">{e.batchIds.map((b) => batchName(g.batches.find((x) => x.id === b), g.species)).join(' · ')}</p>
            </button>
          ))}
        </div>
      )}
      {editing && <ExperimentForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ExperimentForm({ initial, onClose }: { initial: Partial<Experiment>; onClose: () => void }) {
  const g = useGarden();
  const toast = useToast();
  const [name, setName] = useState(initial.name ?? '');
  const [ids, setIds] = useState<string[]>(initial.batchIds ?? []);
  const [hyp, setHyp] = useState(initial.hypothesis ?? '');
  const [notes, setNotes] = useState(initial.notes ?? '');
  const [conclusion, setConclusion] = useState(initial.conclusion ?? '');
  return (
    <Sheet open onClose={onClose} title={initial.id ? 'تعديل التجربة' : 'تجربة جديدة'} tall
      footer={<Button full disabled={!name.trim() || ids.length < 2} onClick={async () => { const id = await saveExperiment({ id: initial.id, name, batchIds: ids, hypothesis: hyp, notes, conclusion }); toast({ text: 'حُفظت التجربة' }); onClose(); navigate({ name: 'experiments', id }, true); }}>حفظ</Button>}>
      <Field label="اسم التجربة"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلًا: فيرميكوليت مقابل خليط" /></Field>
      <Field label="الدفعات (اختاري دفعتين أو أكثر)">
        <div className="space-y-2">
          {g.batches.map((b) => {
            const on = ids.includes(b.id);
            return (
              <button key={b.id} onClick={() => setIds(on ? ids.filter((x) => x !== b.id) : [...ids, b.id])} className={`press flex w-full items-center justify-between rounded-2xl p-3 text-start ${on ? 'bg-ink text-white' : 'bg-fog'}`}>
                <span className="text-[14.5px]">{batchName(b, g.species)}</span>
                <span className="text-[12px] opacity-70">{fmtFull(b.sowingDate)}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <Field label="ما الذي تختبرينه؟"><input className="field" value={hyp} onChange={(e) => setHyp(e.target.value)} /></Field>
      <Field label="ملاحظات"><textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <Field label="ملاحظتي النهائية"><textarea className="field" value={conclusion} onChange={(e) => setConclusion(e.target.value)} /></Field>
    </Sheet>
  );
}

function ExperimentDetail({ exp, onEdit, editing, setEditing }: { exp: Experiment; onEdit: () => void; editing: Partial<Experiment> | null; setEditing: (v: null) => void }) {
  const g = useGarden();
  const rows = useMemo(() => {
    const out: ExpRow[] = [];
    for (const id of exp.batchIds) {
      const b = g.batches.find((x) => x.id === id);
      if (!b) continue;
      const evs = g.activeEvents.filter((e) => e.batchId === id);
      const temps = evs.filter((e) => e.type === 'temperature' && e.details.tempKind === 'medium').map((e) => e.details.valueC!);
      const avg = temps.length ? +(temps.reduce((a, c) => a + c, 0) / temps.length).toFixed(1) : null;
      const lights = [...new Set(evs.filter((e) => e.type === 'light').map((e) => e.details.light ?? ''))];
      const germDays = b.firstGerminationAt ? diffDays(b.sowingDate, toDateKey(b.firstGerminationAt)) : null;
      const rate = b.seedCount ? Math.round((b.germinatedCount / b.seedCount) * 100) : null;
      const photo = g.photos.filter((p) => p.batchId === id).sort((a, c) => c.capturedAt - a.capturedAt)[0];
      out.push({ b, avg, lights, germDays, rate, photo, nTemps: temps.length });
    }
    return out;
  }, [exp, g]);

  const germinated = rows.filter((r) => r.b.firstGerminationAt).sort((a, c) => a.b.firstGerminationAt! - c.b.firstGerminationAt!);
  const diffs: string[] = [];
  if (new Set(rows.map((r) => r.b.medium)).size > 1) diffs.push('الوسط');
  if (new Set(rows.map((r) => r.b.location)).size > 1) diffs.push('المكان');
  if (new Set(rows.map((r) => r.b.sowingDate)).size > 1) diffs.push('تاريخ الزراعة');
  if (new Set(rows.map((r) => r.lights.join(','))).size > 1) diffs.push('الإضاءة');
  const avgs = rows.map((r) => r.avg).filter((x): x is number => x != null);
  if (avgs.length > 1 && Math.max(...avgs) - Math.min(...avgs) >= 1) diffs.push('متوسط حرارة الوسط');

  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="flex items-center justify-between pt-3">
        <button onClick={() => goBack({ name: 'experiments' })} aria-label="رجوع" className="press grid h-9 w-9 place-items-center rounded-full bg-fog"><ArrowRight size={18} /></button>
        <button onClick={onEdit} className="text-[15px] text-sage-deep">تعديل</button>
      </header>
      <h1 className="mt-2 text-[28px] font-bold tracking-tight">{exp.name}</h1>
      {exp.hypothesis && <p className="mt-1 text-[14.5px] text-soft">{exp.hypothesis}</p>}

      <div className="card mt-5 p-4">
        <p className="text-[13px] text-soft">أي دفعة أنبتت أولًا؟</p>
        <p className="mt-1 text-[18px] font-semibold">{germinated.length ? batchName(germinated[0].b, g.species) : 'لم تنبت أي دفعة بعد'}</p>
      </div>

      <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(rows.length, 2)}, minmax(0,1fr))` }}>
        {rows.map((r) => (
          <div key={r.b.id} className="card overflow-hidden">
            {r.photo ? <PhotoImg photo={r.photo} className="aspect-square w-full object-cover" /> : <div className="grid aspect-square place-items-center bg-fog text-[12px] text-faint">لا صورة</div>}
            <div className="space-y-1 p-3 text-[13px]">
              <p className="text-[14.5px] font-semibold">{batchName(r.b, g.species)}</p>
              <p><span className="text-soft">الإنبات: </span>{r.germDays != null ? `${r.germDays} يومًا` : 'لم يُسجل'}</p>
              <p><span className="text-soft">النسبة: </span>{r.rate != null ? `${r.rate}%` : 'عدد البذور غير معروف'}</p>
              <p><span className="text-soft">الوسط: </span>{r.b.medium}</p>
              <p><span className="text-soft">المكان: </span>{r.b.location}</p>
              <p><span className="text-soft">حرارة الوسط: </span>{r.avg != null ? `\u2066${r.avg}°C\u2069 (${r.nTemps} قراءة)` : 'غير مسجلة'}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[20px] bg-mist p-4 text-[13.5px] leading-6">
        <p className="font-medium">اختلافات الظروف المسجلة</p>
        <p className="text-ink/75">{diffs.length ? diffs.join('، ') : 'لا اختلافات مسجلة بين الدفعات.'}</p>
        {diffs.length > 1 && <p className="mt-1 text-amber-deep">تغيّر أكثر من عامل معًا، لذلك لا يمكن نسب الفرق إلى عامل واحد بعينه.</p>}
      </div>
      {exp.notes && <p className="mt-4 whitespace-pre-wrap px-1 text-[14px] leading-7">{exp.notes}</p>}
      <div className="card mt-4 p-4">
        <p className="text-[13px] text-soft">ملاحظتي النهائية</p>
        <p className="mt-1 whitespace-pre-wrap text-[15px] leading-7">{exp.conclusion || '—'}</p>
      </div>
      <button className="mt-6 w-full py-2 text-[14px] text-[#B3261E]" onClick={async () => { await deleteExperiment(exp.id); navigate({ name: 'experiments' }, true); }}>حذف التجربة (الدفعات لا تتأثر)</button>
      {editing && <ExperimentForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
