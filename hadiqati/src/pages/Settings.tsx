import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, Bot, CalendarClock, Database, Flower2, Info, Moon, Ruler, ShieldCheck } from 'lucide-react';
import { db, requestPersistence } from '../db/db';
import { useGarden, batchName } from '../lib/hooks';
import { goBack, navigate } from '../lib/router';
import { Button, Field, Group, Row, SectionTitle, Segmented, Sheet, Toggle, useToast, ConfidenceBadge } from '../components/ui';
import { applyBackup, exportBackup, markBackupDone, parseBackup, type ParsedBackup } from '../backup/backup';
import { fmtFull, relativeDay, toDateKey, todayKey } from '../lib/date';
import { addBatch, addSpecies, updateSpecies, setArchived } from '../db/repo';
import type { AppSettings, PlantSpecies } from '../db/types';
import { fetchAssistantStatus, type AssistantStatus } from '../ai/client';

async function save(patch: Partial<AppSettings>) {
  await db.settings.update('app', patch);
}

export default function SettingsPage({ section }: { section?: string }) {
  const g = useGarden();
  const s = g.settings;
  const toast = useToast();
  const [persist, setPersist] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const [ai, setAi] = useState<AssistantStatus | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [parsed, setParsed] = useState<ParsedBackup | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [newBatchFor, setNewBatchFor] = useState<string | null>(section?.startsWith('new-batch-') ? section.slice(10) : null);
  const [editSpecies, setEditSpecies] = useState<string | null>(section?.startsWith('species-') ? section.slice(8) : null);
  const [addingSpecies, setAddingSpecies] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersist).catch(() => setPersist(null));
    navigator.storage?.estimate?.().then((e) => setUsage({ used: e.usage ?? 0, quota: e.quota ?? 0 })).catch(() => {});
    fetchAssistantStatus().then(setAi);
    if (section === 'backup') setTimeout(() => backupRef.current?.scrollIntoView({ behavior: 'smooth' }), 200);
  }, [section]);

  const doExport = async () => {
    setBackupBusy(true);
    try {
      const { blob, manifest } = await exportBackup();
      const name = `hadiqati-${todayKey()}.zip`;
      const file = new File([blob], name, { type: 'application/zip' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'نسخة حديقتي' });
        } catch (e) {
          if ((e as Error).name === 'AbortError') return;
          throw e;
        }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      await markBackupDone();
      toast({ text: `اكتملت النسخة: ${manifest.counts.events} حدثًا و${manifest.counts.photos} صورة` });
    } catch {
      toast({ text: 'تعذّر إنشاء النسخة. حاولي مجددًا.' });
    } finally {
      setBackupBusy(false);
    }
  };

  const onImportFile = async (f?: File) => {
    setImportErr(null);
    if (!f) return;
    try {
      setParsed(await parseBackup(f));
    } catch (e) {
      setImportErr((e as Error).message || 'الملف غير صالح');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n > 50e6 ? 0 : 1)} م.ب`;

  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="flex items-center gap-2 pt-3">
        <button onClick={() => goBack({ name: 'today' })} aria-label="رجوع" className="press grid h-9 w-9 place-items-center rounded-full bg-fog"><ArrowRight size={18} /></button>
      </header>
      <h1 className="mt-2 text-[34px] font-bold tracking-tight">الإعدادات</h1>

      <SectionTitle>التذكيرات</SectionTitle>
      <Group>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-fog"><Bell size={17} strokeWidth={1.6} /></span>
          <span className="flex-1 text-[15px]">تذكيرات داخل التطبيق</span>
          <Toggle label="التذكيرات" checked={s.remindersEnabled} onChange={(v) => save({ remindersEnabled: v })} />
        </div>
        <TimeRow label="الفحص الصباحي" value={s.morningTime} onChange={(v) => save({ morningTime: v })} />
        <TimeRow label="الفحص المسائي" value={s.eveningTime} onChange={(v) => save({ eveningTime: v })} />
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-fog"><Moon size={17} strokeWidth={1.6} /></span>
          <span className="flex-1 text-[15px]">ساعات الهدوء</span>
          <input type="time" aria-label="بداية ساعات الهدوء" className="num rounded-lg bg-fog px-2 py-1 text-[14px]" value={s.quietStart} onChange={(e) => save({ quietStart: e.target.value })} />
          <span className="text-soft">–</span>
          <input type="time" aria-label="نهاية ساعات الهدوء" className="num rounded-lg bg-fog px-2 py-1 text-[14px]" value={s.quietEnd} onChange={(e) => save({ quietEnd: e.target.value })} />
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1 text-[15px]">تذكير بالتصوير كل</span>
          <select aria-label="فترة التصوير" className="rounded-lg bg-fog px-2 py-1 text-[14px]" value={s.photoEveryDays} onChange={(e) => save({ photoEveryDays: +e.target.value })}>
            {[2, 3, 4, 7].map((d) => <option key={d} value={d}>{d} أيام</option>)}
          </select>
          <Toggle label="تذكير التصوير" checked={s.photoReminder} onChange={(v) => save({ photoReminder: v })} />
        </div>
      </Group>
      <div className="mt-3 rounded-[20px] bg-mist p-4 text-[13.5px] leading-6">
        <p className="mb-1 font-medium">حالة الإشعارات</p>
        <p className="text-ink/75">
          تظهر التذكيرات داخل التطبيق عند فتحه، مجمّعة ودون تكرار. إشعارات Web Push والتطبيق مغلق تحتاج خادم إرسال مجدول غير مُعدّ حاليًا، لذلك لا نعد بوصولها.
          للتنبيه والتطبيق مغلق: أضيفي المواعيد إلى تقويم الآيفون.
        </p>
        <button onClick={() => navigate({ name: 'calendar' })} className="mt-2 flex items-center gap-1 text-sage-deep"><CalendarClock size={15} /> تصدير إلى تقويم الآيفون</button>
      </div>

      <SectionTitle>العرض</SectionTitle>
      <Group>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-fog"><Ruler size={17} strokeWidth={1.6} /></span>
          <span className="flex-1 text-[15px]">وحدة الحرارة</span>
          <div className="w-28"><Segmented label="وحدة الحرارة" value={s.tempUnit} onChange={(v) => save({ tempUnit: v })} options={[{ value: 'C', label: '°C' }, { value: 'F', label: '°F' }]} /></div>
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1 text-[15px]">تقليل الحركة</span>
          <Toggle label="تقليل الحركة" checked={!!s.reduceMotion} onChange={(v) => save({ reduceMotion: v })} />
        </div>
      </Group>

      <SectionTitle>ربط Gemini</SectionTitle>
      <Group>
        <Row icon={<Bot size={17} strokeWidth={1.6} />} title="حالة المساعد"
          value={ai == null ? '…' : ai.reachable === false ? 'غير متصل' : ai.configured && ai.tokenConfigured ? 'متصل بالخادم' : 'غير متصل'}
          sub={ai == null ? undefined : ai.reachable === false ? 'لا يوجد خادم متاح (أو لا اتصال بالإنترنت). باقي التطبيق يعمل كالمعتاد.' : !ai.configured ? 'لم يُضف GEMINI_API_KEY في أسرار الخادم بعد.' : !ai.tokenConfigured ? 'أضيفي HADIQATI_ACCESS_TOKEN في أسرار الخادم.' : 'الطبقة المجانية أولًا، دون أي بديل مدفوع.'} />
        <div className="px-4 py-3">
          <Field label="رمز الوصول الشخصي" hint="الرمز نفسه الذي وضعتِه في HADIQATI_ACCESS_TOKEN. ليس مفتاح Gemini، ويُحفظ على جهازك فقط.">
            <input type="password" autoComplete="off" className="field latin text-start" value={s.aiAccessToken ?? ''} onChange={(e) => save({ aiAccessToken: e.target.value })} placeholder="••••••" />
          </Field>
          <div className="flex items-center gap-3">
            <span className="flex-1 text-[15px]">الحد اليومي للأسئلة</span>
            <select aria-label="الحد اليومي" className="rounded-lg bg-fog px-2 py-1 text-[14px]" value={s.aiDailyLimit} onChange={(e) => save({ aiDailyLimit: +e.target.value })}>
              {[1, 3, 5, 8, 10, 15].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      </Group>
      <p className="mt-2 px-1 text-[12px] leading-5 text-faint">مفتاح Gemini لا يُكتب هنا ولا يُخزن في المتصفح. يُضاف في أسرار لوحة الاستضافة (GEMINI_API_KEY). لا يُرسل أي شيء إلى Gemini إلا عند ضغطك «إرسال» في المساعد.</p>

      <div ref={backupRef} />
      <SectionTitle>النسخ الاحتياطي</SectionTitle>
      <Group>
        <Row icon={<Database size={17} strokeWidth={1.6} />} title="آخر نسخة احتياطية" value={s.lastBackupAt ? `${relativeDay(s.lastBackupAt, g.today)}` : 'لم تُؤخذ بعد'} sub={s.lastBackupAt ? fmtFull(toDateKey(s.lastBackupAt)) : undefined} />
        <div className="space-y-2 px-4 py-3">
          <Button full onClick={doExport} disabled={backupBusy}>{backupBusy ? 'جارٍ التجهيز…' : 'تصدير نسخة كاملة (بيانات + صور)'}</Button>
          <Button full kind="soft" onClick={() => fileRef.current?.click()}>استيراد نسخة احتياطية</Button>
          <input ref={fileRef} type="file" accept=".zip,application/zip" hidden onChange={(e) => onImportFile(e.target.files?.[0])} data-testid="import-input" />
          {importErr && <p className="rounded-xl bg-[#FBEAEA] p-3 text-[13px] text-[#B3261E]">{importErr}</p>}
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1 text-[15px]">تذكير هادئ بالنسخ كل</span>
          <select aria-label="فترة التذكير بالنسخ" className="rounded-lg bg-fog px-2 py-1 text-[14px]" value={s.backupReminderDays} onChange={(e) => save({ backupReminderDays: +e.target.value })}>
            {[7, 14, 30].map((d) => <option key={d} value={d}>{d} يومًا</option>)}
          </select>
        </div>
      </Group>

      <SectionTitle>إدارة البيانات</SectionTitle>
      <Group>
        <Row icon={<ShieldCheck size={17} strokeWidth={1.6} />} title="التخزين المستمر"
          value={persist ? 'مفعّل' : persist === false ? 'غير مضمون' : 'غير معروف'}
          sub="طلبنا من المتصفح عدم حذف البيانات تلقائيًا، لكن ذلك ليس ضمانًا."
          onClick={persist ? undefined : async () => { const r = await requestPersistence(); setPersist(r); toast({ text: r ? 'فُعّل التخزين المستمر' : 'لم يوافق المتصفح — النسخ الاحتياطي هو الضمان' }); }} />
        {usage && <Row title="المساحة المستخدمة" value={<span className="num">{mb(usage.used)}</span>} sub={`${g.photos.length} صورة · ${g.events.length} حدث`} />}
      </Group>
      <p className="mt-2 px-1 text-[12px] leading-5 text-faint">البيانات محفوظة على هذا الجهاز فقط ولا تُزامن تلقائيًا بين الأجهزة. حذف بيانات الموقع من Safari قد يحذف السجلات — احتفظي بنسخة احتياطية.</p>

      <SectionTitle action={<button onClick={() => setAddingSpecies(true)} className="text-[14px] text-sage-deep">صنف جديد</button>}>الأصناف والدفعات</SectionTitle>
      <Group>
        {g.speciesList.map((sp) => {
          const bs = g.batches.filter((b) => b.speciesId === sp.id);
          return (
            <Row key={sp.id} icon={<Flower2 size={17} strokeWidth={1.6} />} title={sp.arabicName}
              sub={`${bs.length} دفعة${bs.some((b) => b.archived) ? ' · بعضها مؤرشف' : ''}`} onClick={() => setEditSpecies(sp.id)} />
          );
        })}
      </Group>

      <SectionTitle>عن التطبيق</SectionTitle>
      <Group>
        <Row icon={<Info size={17} strokeWidth={1.6} />} title="حديقتي" value="1.0.0" sub="يوميات زهورك من البذرة حتى الإزهار. بلا حسابات ولا تتبع ولا إعلانات." />
        <Row title="المنطقة الزمنية" value={<span className="latin">{s.timezone}</span>} />
      </Group>

      <Sheet open={!!parsed} onClose={() => setParsed(null)} title="استيراد نسخة احتياطية">
        {parsed && <ImportConfirm parsed={parsed} onDone={() => setParsed(null)} />}
      </Sheet>
      <AddBatchSheet open={!!newBatchFor} speciesId={newBatchFor ?? undefined} onClose={() => setNewBatchFor(null)} />
      {editSpecies && <SpeciesSheet id={editSpecies} onClose={() => setEditSpecies(null)} onNewBatch={(id) => { setEditSpecies(null); setNewBatchFor(id); }} />}
      <AddSpeciesSheet open={addingSpecies} onClose={() => setAddingSpecies(false)} />
    </div>
  );
}

function TimeRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="flex-1 text-[15px]">{label}</span>
      <input type="time" aria-label={label} className="num rounded-lg bg-fog px-2 py-1 text-[14px]" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
    </div>
  );
}

function ImportConfirm({ parsed, onDone }: { parsed: ParsedBackup; onDone: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const c = parsed.manifest.counts;
  const run = async () => {
    setBusy(true);
    try {
      const r = await applyBackup(parsed, mode);
      toast({ text: `اكتمل الاستيراد: ${r.events} حدثًا و${r.photos} صورة` });
      onDone();
    } catch {
      toast({ text: 'تعذّر الاستيراد. لم تتغير بياناتك.' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="mb-4 rounded-2xl bg-sage/60 p-4 text-[14px] leading-6">
        <p className="font-medium">النسخة صالحة</p>
        <p className="text-ink/75">من {fmtFull(toDateKey(parsed.manifest.exportedAt))} · {c.batches} دفعات · {c.events} حدثًا · {c.photos} صورة</p>
      </div>
      <Segmented label="طريقة الاستيراد" value={mode} onChange={(v) => { setMode(v); setConfirm(false); }} options={[{ value: 'merge', label: 'دمج' }, { value: 'replace', label: 'استبدال' }]} />
      <p className="mb-4 mt-3 px-1 text-[13px] leading-6 text-soft">
        {mode === 'merge' ? 'يضيف ما ليس موجودًا فقط، ولا يكتب فوق أي سجل حالي.' : 'يحذف كل البيانات الحالية على هذا الجهاز ويضع مكانها محتوى النسخة.'}
      </p>
      {mode === 'replace' && !confirm ? (
        <Button full kind="danger" onClick={() => setConfirm(true)}>استبدال البيانات الحالية…</Button>
      ) : (
        <Button full kind={mode === 'replace' ? 'danger' : 'primary'} disabled={busy} onClick={run}>{busy ? 'جارٍ الاستيراد…' : mode === 'replace' ? 'نعم، استبدلي كل البيانات' : 'دمج النسخة'}</Button>
      )}
    </div>
  );
}

export function AddBatchSheet({ open, onClose, speciesId }: { open: boolean; onClose: () => void; speciesId?: string }) {
  const g = useGarden();
  const toast = useToast();
  const [sp, setSp] = useState(speciesId ?? '');
  const [date, setDate] = useState(todayKey());
  const [name, setName] = useState('');
  const [seeds, setSeeds] = useState('');
  const [loc, setLoc] = useState('صينية الإنبات');
  const [medium, setMedium] = useState('Vermiculite');
  useEffect(() => { if (speciesId) setSp(speciesId); }, [speciesId]);
  const spec = g.species.get(sp);
  return (
    <Sheet open={open} onClose={onClose} title="دفعة بذور جديدة"
      footer={<Button full disabled={!sp} onClick={async () => { const id = await addBatch({ speciesId: sp, sowingDate: date, customName: name, seedCount: seeds ? +seeds : null, location: loc, medium }); toast({ text: 'بدأت رحلة جديدة' }); onClose(); navigate({ name: 'flower', id }); }}>بدء الرحلة</Button>}>
      <Field label="الصنف">
        <select className="field" value={sp} onChange={(e) => setSp(e.target.value)}>
          <option value="">اختاري…</option>
          {g.speciesList.map((s) => <option key={s.id} value={s.id}>{s.arabicName}</option>)}
        </select>
      </Field>
      <Field label="تاريخ الزراعة"><input type="date" className="field num" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="اسم مميز (اختياري)" hint="مثلًا: التجربة B"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={spec ? `${spec.arabicName} — دفعة ${g.batches.filter((b) => b.speciesId === sp).length + 1}` : ''} /></Field>
      <Field label="عدد البذور (اختياري)"><input className="field num" inputMode="numeric" value={seeds} onChange={(e) => setSeeds(e.target.value.replace(/\D/g, ''))} /></Field>
      <Field label="المكان"><input className="field" value={loc} onChange={(e) => setLoc(e.target.value)} /></Field>
      <Field label="الوسط"><input className="field" value={medium} onChange={(e) => setMedium(e.target.value)} /></Field>
    </Sheet>
  );
}

function SpeciesSheet({ id, onClose, onNewBatch }: { id: string; onClose: () => void; onNewBatch: (id: string) => void }) {
  const g = useGarden();
  const toast = useToast();
  const sp = g.species.get(id);
  const [d, setD] = useState<PlantSpecies | undefined>(sp);
  if (!sp || !d) return null;
  const num = (v: string) => (v === '' ? 0 : Number(v));
  const bs = g.batches.filter((b) => b.speciesId === id);
  return (
    <Sheet open onClose={onClose} title={sp.arabicName} tall
      footer={<Button full onClick={async () => { await updateSpecies(id, { arabicName: d.arabicName, germTempC: d.germTempC, germDays: d.germDays, growTempC: d.growTempC, notes: d.notes }); toast({ text: 'حُفظت بيانات العناية' }); onClose(); }}>حفظ</Button>}>
      <div className="mb-3"><ConfidenceBadge level={sp.confidence} /></div>
      <Field label="الاسم العربي"><input className="field" value={d.arabicName} onChange={(e) => setD({ ...d, arabicName: e.target.value })} /></Field>
      <RangeField label="حرارة الإنبات (°C)" v={d.germTempC} onChange={(r) => setD({ ...d, germTempC: r })} num={num} />
      <RangeField label="أيام الإنبات المتوقعة" v={d.germDays} onChange={(r) => setD({ ...d, germDays: r })} num={num} />
      <RangeField label="حرارة النمو (°C)" v={d.growTempC} onChange={(r) => setD({ ...d, growTempC: r })} num={num} />
      <Field label="ملاحظات (سطر لكل ملاحظة)"><textarea className="field" value={d.notes.join('\n')} onChange={(e) => setD({ ...d, notes: e.target.value.split('\n') })} /></Field>
      <p className="mb-2 mt-4 px-1 text-[14px] font-medium">الدفعات</p>
      <Group>
        {bs.map((b) => (
          <Row key={b.id} title={batchName(b, g.species)} sub={`زُرعت ${fmtFull(b.sowingDate)}${b.endedAt ? ' · انتهت' : ''}${b.archived ? ' · مؤرشفة' : ''}`}
            value={<button className="text-[13px] text-sage-deep" onClick={(e) => { e.stopPropagation(); setArchived(b.id, !b.archived); }}>{b.archived ? 'إلغاء الأرشفة' : 'أرشفة'}</button>}
            onClick={() => { onClose(); navigate({ name: 'flower', id: b.id }); }} />
        ))}
      </Group>
      <div className="mt-3"><Button full kind="soft" onClick={() => onNewBatch(id)}>دفعة جديدة من هذا الصنف</Button></div>
    </Sheet>
  );
}

function RangeField({ label, v, onChange, num }: { label: string; v: { min: number; max: number }; onChange: (r: { min: number; max: number }) => void; num: (s: string) => number }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input className="field num text-center" inputMode="decimal" aria-label={`${label} الأدنى`} value={v.min} onChange={(e) => onChange({ ...v, min: num(e.target.value) })} />
        <span className="text-soft">–</span>
        <input className="field num text-center" inputMode="decimal" aria-label={`${label} الأعلى`} value={v.max} onChange={(e) => onChange({ ...v, max: num(e.target.value) })} />
      </div>
    </Field>
  );
}

function AddSpeciesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [ar, setAr] = useState('');
  const [en, setEn] = useState('');
  const [sci, setSci] = useState('');
  const [family, setFamily] = useState<PlantSpecies['family']>('other');
  const [color, setColor] = useState('#E9A9C0');
  return (
    <Sheet open={open} onClose={onClose} title="صنف جديد"
      footer={<Button full disabled={!ar.trim()} onClick={async () => {
        await addSpecies({
          arabicName: ar.trim(), englishName: en.trim() || ar.trim(), scientificName: sci.trim(), family,
          art: family === 'other' ? 'generic' : family, petal: color, petalDeep: color, tint: '#F7F2E9',
          germTempC: { min: 20, max: 24 }, germDays: { min: 5, max: 14 }, growTempC: { min: 18, max: 24 }, germNeedsLight: null,
          notes: ['بيانات افتراضية عامة — عدّليها من صفحة الصنف.'], confidence: 'unconfirmed', sources: [],
        });
        toast({ text: 'أُضيف الصنف — ابدئي دفعة له' });
        onClose();
      }}>إضافة</Button>}>
      <Field label="الاسم العربي"><input className="field" value={ar} onChange={(e) => setAr(e.target.value)} /></Field>
      <Field label="الاسم الإنجليزي"><input className="field latin text-start" value={en} onChange={(e) => setEn(e.target.value)} /></Field>
      <Field label="الاسم العلمي"><input className="field latin text-start" value={sci} onChange={(e) => setSci(e.target.value)} /></Field>
      <Field label="العائلة" hint="تحدد قواعد العناية العامة المستخدمة.">
        <select className="field" value={family} onChange={(e) => setFamily(e.target.value as PlantSpecies['family'])}>
          <option value="geranium">جيرانيوم</option><option value="vinca">فينكا</option><option value="impatiens">إمباتينس</option><option value="other">أخرى (إرشاد عام غير مؤكد)</option>
        </select>
      </Field>
      <Field label="لون الزهرة"><input type="color" className="h-11 w-full rounded-xl" value={color} onChange={(e) => setColor(e.target.value)} /></Field>
    </Sheet>
  );
}
