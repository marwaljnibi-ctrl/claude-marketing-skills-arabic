import { useEffect, useMemo, useState } from 'react';
import { CircleAlert, ListPlus, Send } from 'lucide-react';
import { batchName, useGarden } from '../lib/hooks';
import { stageDef } from '../data/stages';
import { askAssistant, buildContext, fetchAssistantStatus, type AssistantAnswer, type AssistantStatus } from '../ai/client';
import { addCustomTask, aiUsedToday, type ProcessedImage } from '../db/repo';
import { addDays, todayKey } from '../lib/date';
import { Button, Sheet, Toggle, useToast } from './ui';
import { PhotoImg, PhotoPicker, PreviewImg } from './photo';

const EXAMPLES = ['هل هذه البقع على الأوراق مرض؟', 'لماذا لم تنبت البذور بعد؟', 'هل هذه أوراق حقيقية أم فلقية؟', 'هل تبدو البادرة ضعيفة؟', 'هل النبتة جاهزة للنقل؟'];

/** المساعد لا يرسل أي شيء إلا بضغطة «إرسال»، ولا يغير المرحلة أو يسجل شيئًا تلقائيًا */
export function AssistantSheet({ open, onClose, batchId }: { open: boolean; onClose: () => void; batchId: string }) {
  const g = useGarden();
  const toast = useToast();
  const b = g.batches.find((x) => x.id === batchId)!;
  const sp = g.species.get(b.speciesId)!;
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [q, setQ] = useState('');
  const [withReadings, setWithReadings] = useState(true);
  const [img, setImg] = useState<ProcessedImage | null>(null);
  const [existing, setExisting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ans, setAns] = useState<AssistantAnswer | null>(null);
  const [added, setAdded] = useState<Set<number>>(new Set());
  const [used, setUsed] = useState(0);
  const [showCtx, setShowCtx] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetchAssistantStatus().then(setStatus);
    aiUsedToday().then(setUsed);
  }, [open]);

  const ctx = useMemo(() => buildContext(sp, b, g.events, withReadings), [sp, b, g.events, withReadings]);
  const recent = g.photos.filter((p) => p.batchId === batchId).slice(-6).reverse();
  const online = status?.reachable && status.configured && status.tokenConfigured;

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      const photo = img ? img.blob : existing ? g.photos.find((p) => p.id === existing)! : null;
      const a = await askAssistant({ question: q, context: ctx, photo });
      setAns(a);
      setUsed((u) => u + 1);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="اسألي المساعد" tall>
      <div className="mb-3 flex items-center gap-2 text-[13px]">
        <span className={`h-2 w-2 rounded-full ${online ? 'bg-sage-deep' : 'bg-[#C9C9C5]'}`} />
        <span className="text-soft">{status == null ? 'جارٍ التحقق…' : online ? `متصل · ${used}/${g.settings.aiDailyLimit} اليوم` : 'غير متصل'}</span>
      </div>
      {status && !online && (
        <div className="mb-4 rounded-2xl bg-mist p-4 text-[13.5px] leading-6 text-ink/75">
          المساعد غير متصل الآن{!status.reachable ? ' (لا يوجد خادم أو اتصال)' : !status.configured ? ' — لم يُضف مفتاح Gemini على الخادم' : ' — رمز الوصول غير مُعدّ على الخادم'}. كل ميزات حديقتي الأخرى تعمل كالمعتاد.
        </div>
      )}

      {!ans ? (
        <>
          <div className="mb-3 rounded-2xl p-3.5" style={{ background: sp.tint }}>
            <p className="text-[15px] font-medium">{batchName(b, g.species)}</p>
            <p className="text-[13px] text-soft">المرحلة الفعلية: {stageDef(b.currentStage).name}</p>
          </div>
          <textarea className="field mb-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="صفي ما تلاحظينه…" aria-label="سؤالك" />
          <div className="scroll-x -mx-5 mb-3 flex gap-2 px-5">
            {EXAMPLES.map((x) => <button key={x} onClick={() => setQ(x)} className="press shrink-0 rounded-full bg-fog px-3 py-1.5 text-[12.5px]">{x}</button>)}
          </div>
          <p className="mb-2 px-1 text-[13px] text-soft">صورة (اختياري)</p>
          {recent.length > 0 && (
            <div className="scroll-x -mx-5 mb-2 flex gap-2 px-5">
              {recent.map((p) => (
                <button key={p.id} onClick={() => { setExisting(existing === p.id ? null : p.id); setImg(null); }} className={`shrink-0 rounded-xl ${existing === p.id ? 'ring-2 ring-ink' : ''}`}>
                  <PhotoImg photo={p} className="h-16 w-16 rounded-xl object-cover" />
                </button>
              ))}
            </div>
          )}
          <PhotoPicker onPicked={(x) => { setImg(x[0]?.img ?? null); setExisting(null); }} />
          {img && <PreviewImg img={img} className="mt-2 h-20 w-20 rounded-xl object-cover" />}
          <label className="mt-4 flex items-center justify-between rounded-2xl bg-mist px-4 py-3">
            <span className="text-[14px]">إرفاق آخر قراءات الحرارة والرطوبة والري</span>
            <Toggle label="إرفاق القراءات" checked={withReadings} onChange={setWithReadings} />
          </label>
          <button onClick={() => setShowCtx(!showCtx)} className="mt-2 px-1 text-[12.5px] text-sage-deep">{showCtx ? 'إخفاء' : 'عرض'} ما سيُرسل</button>
          {showCtx && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-fog p-3 text-[11.5px] leading-5">{JSON.stringify(ctx, null, 1)}</pre>}
          {err && <p className="mt-3 flex gap-2 rounded-2xl bg-[#FBEAEA] p-3 text-[13.5px] text-[#B3261E]"><CircleAlert size={17} className="shrink-0" />{err}</p>}
          <div className="mt-4">
            <Button full disabled={!q.trim() || busy || !online} onClick={send}>
              <span className="flex items-center justify-center gap-2"><Send size={16} />{busy ? 'جارٍ التحليل…' : 'إرسال إلى المساعد'}</span>
            </Button>
            <p className="mt-2 px-1 text-[11.5px] leading-5 text-faint">تُرسل البيانات والصورة إلى Gemini فقط عند الضغط على «إرسال». لا تُرفع لأي جهة أخرى.</p>
          </div>
        </>
      ) : (
        <div className="anim-rise space-y-4">
          <div className="rounded-2xl bg-mist p-4">
            <p className="text-[15.5px] leading-7">{ans.summary}</p>
            <p className="mt-2 text-[12.5px] text-soft">درجة الثقة: {ans.confidence}</p>
          </div>
          {ans.observations?.length ? <AnsList title="ما لاحظه المساعد" items={ans.observations} /> : null}
          {ans.possibilities?.length ? (
            <div>
              <p className="mb-1.5 text-[14px] font-semibold">الاحتمالات</p>
              <div className="space-y-2">
                {ans.possibilities.map((p, i) => (
                  <div key={i} className="rounded-2xl border border-line p-3">
                    <div className="flex items-center justify-between gap-2"><span className="text-[14.5px]">{p.cause}</span><span className="shrink-0 rounded-full bg-fog px-2 py-0.5 text-[11.5px] text-soft">{p.likelihood}</span></div>
                    {p.why && <p className="mt-1 text-[13px] leading-6 text-soft">{p.why}</p>}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {ans.safeSteps?.length ? <AnsList title="خطوات آمنة أولًا" items={ans.safeSteps} /> : null}
          {ans.needMore && <p className="rounded-2xl bg-lilac/60 p-3 text-[13.5px] leading-6">{ans.needMore}</p>}
          {ans.suggestedChecks?.length ? (
            <div>
              <p className="mb-1.5 text-[14px] font-semibold">فحوص مقترحة</p>
              {ans.suggestedChecks.map((c, i) => (
                <div key={i} className="mb-2 flex items-center gap-3 rounded-2xl bg-mist p-3">
                  <span className="flex-1 text-[14px]">{c.title}</span>
                  <button disabled={added.has(i)} onClick={async () => {
                    await addCustomTask({ batchId, title: c.title, dueDate: addDays(todayKey(), Math.max(0, Math.round(c.inDays ?? 0))), source: 'assistant' });
                    setAdded(new Set([...added, i]));
                    toast({ text: 'أُضيف الفحص إلى مهامك' });
                  }} className="press flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[12.5px] shadow-sm disabled:opacity-50">
                    <ListPlus size={14} />{added.has(i) ? 'أُضيف' : 'إضافة فحص إلى مهامي'}
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <p className="px-1 text-[12px] leading-5 text-faint">إجابة احتمالية وليست تشخيصًا قطعيًا. لم يُسجل أي ري أو علاج أو تغيير مرحلة — أنتِ من تقررين.</p>
          <Button full kind="soft" onClick={() => { setAns(null); setQ(''); setAdded(new Set()); }}>سؤال آخر</Button>
        </div>
      )}
    </Sheet>
  );
}

function AnsList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="mb-1.5 text-[14px] font-semibold">{title}</p>
      <ul className="space-y-1.5 text-[14px] leading-6 text-ink/80">{items.map((x, i) => <li key={i}>· {x}</li>)}</ul>
    </div>
  );
}
