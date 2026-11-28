import { useMemo, useState } from 'react';
import {
  ArrowRight, BookOpenText, Camera, ChevronLeft, Droplet, Ellipsis, FlaskConical, Leaf, MessageCircleQuestion, NotebookPen,
  Sprout, Sun, Thermometer, Waves,
} from 'lucide-react';
import { batchName, useGarden } from '../lib/hooks';
import { goBack, navigate } from '../lib/router';
import { STAGES, nextStage, stageDef, stageIndex } from '../data/stages';
import { careProfile, MEDIUM_NOTE } from '../data/care';
import { ageLabel, dayNumber, dayOrdinal, fmtFull, fmtShort, relativeDay, toDateKey } from '../lib/date';
import { FlowerVisual, petalInk } from '../components/flower';
import { StageArt } from '../components/art';
import { useAction, LIGHT_LABEL, type ActionReq } from '../components/actions';
import { ConfidenceBadge, Empty, Group, Row, SectionTitle, Sheet } from '../components/ui';
import { MOISTURE_LABEL } from '../engine/care';
import { fmtTemp } from '../engine/temperature';
import { setArchived } from '../db/repo';
import { PhotoImg } from '../components/photo';
import { PhotoViewer, JourneyPlayer } from './Journal';
import { EventItem } from '../components/timeline';
import { AssistantSheet } from '../components/Assistant';
import type { StageId } from '../db/types';

const NEXT_LABEL: Record<StageId, string> = {
  sown: 'زُرعت', sprouted: 'ظهرت بادرة', cotyledons: 'ظهرت الفلقتان', 'true-leaves': 'ظهرت ورقة حقيقية', 'seedling-ready': 'جاهزة للنقل',
  transplanted: 'نقلت الشتلة', established: 'بدأت تنمو', bud: 'ظهر برعم', 'first-flower': 'تفتحت زهرة', flowering: 'إزهار مستمر',
};

export default function FlowerPage({ id }: { id: string }) {
  const g = useGarden();
  const act = useAction();
  const b = g.batches.find((x) => x.id === id);
  const sp = b && g.species.get(b.speciesId);
  const [more, setMore] = useState(false);
  const [info, setInfo] = useState(false);
  const [ask, setAsk] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [journey, setJourney] = useState(false);
  const [allEvents, setAllEvents] = useState(false);

  const events = useMemo(() => g.events.filter((e) => e.batchId === id).sort((a, b) => b.occurredAt - a.occurredAt), [g.events, id]);
  const photos = useMemo(() => g.photos.filter((p) => p.batchId === id).sort((a, b) => a.capturedAt - b.capturedAt), [g.photos, id]);

  if (!b || !sp) return <Empty title="لم نجد هذه الزهرة" action={<button onClick={() => navigate({ name: 'flowers' })} className="text-sage-deep">العودة</button>} />;

  const r = g.day?.reports.get(b.id);
  const day = dayNumber(b.sowingDate, g.today);
  const sd = stageDef(b.currentStage);
  const nxt = nextStage(b.currentStage);
  const prof = careProfile(sp.family, sd.phase);
  const ink = petalInk(sp);
  const cover = (b.coverPhotoId && photos.find((p) => p.id === b.coverPhotoId)) || photos[photos.length - 1];
  const stageEvents = events.filter((e) => e.type === 'stage' && e.active);
  const stageAt = (s: StageId) => stageEvents.filter((e) => e.details.stage === s).sort((a, b) => a.occurredAt - b.occurredAt)[0];
  const ended = !!b.endedAt;
  const lastTemp = events.find((e) => e.active && e.type === 'temperature');
  const lastMoist = events.find((e) => e.active && e.type === 'moisture');
  const lastWater = events.find((e) => e.active && e.type === 'water');
  const lastFert = events.find((e) => e.active && e.type === 'fertilize');
  const unit = g.settings.tempUnit;
  const germRate = b.seedCount ? Math.round((b.germinatedCount / b.seedCount) * 100) : null;

  // الأفعال المرتبطة بالمرحلة الحالية فقط
  const primary: { label: string; icon: React.ReactNode; req: ActionReq }[] = [];
  if (nxt && !ended) primary.push({ label: NEXT_LABEL[nxt.id], icon: <Sprout size={20} strokeWidth={1.5} />, req: { kind: 'stage', batchId: b.id, stage: nxt.id } });
  if (b.currentStage === 'sprouted') primary.push({ label: 'بادرات أخرى', icon: <Leaf size={20} strokeWidth={1.5} />, req: { kind: 'germ-count', batchId: b.id } });
  primary.push({ label: 'فحصت الرطوبة', icon: <Droplet size={20} strokeWidth={1.5} />, req: { kind: 'moisture', batchIds: [b.id] } });
  if (stageIndex(b.currentStage) <= 1) primary.push({ label: 'سجلت الحرارة', icon: <Thermometer size={20} strokeWidth={1.5} />, req: { kind: 'temperature', batchIds: [b.id] } });
  else primary.push({ label: 'سقيت', icon: <Waves size={20} strokeWidth={1.5} />, req: { kind: 'water', batchIds: [b.id] } });
  primary.push({ label: 'صورة', icon: <Camera size={20} strokeWidth={1.5} />, req: { kind: 'photo', batchId: b.id } });

  const allActions: { label: string; req: ActionReq; icon: React.ReactNode }[] = [
    { label: 'ظهرت بادرة', req: { kind: 'stage', batchId: b.id, stage: 'sprouted' }, icon: <Sprout size={18} /> },
    { label: 'تحديث عدد البادرات', req: { kind: 'germ-count', batchId: b.id }, icon: <Leaf size={18} /> },
    { label: 'ظهرت ورقة حقيقية', req: { kind: 'stage', batchId: b.id, stage: 'true-leaves' }, icon: <Leaf size={18} /> },
    { label: 'نقلت الشتلة', req: { kind: 'transplant', batchId: b.id }, icon: <Sprout size={18} /> },
    { label: 'ظهر برعم', req: { kind: 'stage', batchId: b.id, stage: 'bud' }, icon: <Sprout size={18} /> },
    { label: 'تفتحت زهرة', req: { kind: 'stage', batchId: b.id, stage: 'first-flower' }, icon: <Sprout size={18} /> },
    { label: 'سقيت', req: { kind: 'water', batchIds: [b.id] }, icon: <Waves size={18} /> },
    { label: 'فحصت الرطوبة', req: { kind: 'moisture', batchIds: [b.id] }, icon: <Droplet size={18} /> },
    { label: 'سجلت الحرارة', req: { kind: 'temperature', batchIds: [b.id] }, icon: <Thermometer size={18} /> },
    { label: 'الإضاءة', req: { kind: 'light', batchIds: [b.id] }, icon: <Sun size={18} /> },
    { label: 'أضفت سمادًا', req: { kind: 'fertilize', batchIds: [b.id] }, icon: <FlaskConical size={18} /> },
    { label: 'أضفت صورة', req: { kind: 'photo', batchId: b.id }, icon: <Camera size={18} /> },
    { label: 'كتبت ملاحظة', req: { kind: 'note', batchId: b.id }, icon: <NotebookPen size={18} /> },
    { label: 'سجلت مشكلة', req: { kind: 'note', batchId: b.id, type: 'problem' }, icon: <NotebookPen size={18} /> },
  ];

  return (
    <div className="pb-tabbar">
      {/* صورة كبيرة */}
      <div className="relative aspect-[4/4.2] w-full overflow-hidden">
        {cover ? (
          <button className="h-full w-full" onClick={() => setViewer(cover.id)} aria-label="عرض الصورة"><PhotoImg photo={cover} full className="h-full w-full object-cover" alt={sp.arabicName} /></button>
        ) : (
          <FlowerVisual sp={sp} batch={b} size={250} />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white to-transparent" />
        <div className="absolute inset-x-0 top-0 flex justify-between px-4" style={{ paddingTop: 'calc(var(--safe-top) + 10px)' }}>
          <button onClick={() => goBack({ name: 'flowers' })} aria-label="رجوع" className="press grid h-9 w-9 place-items-center rounded-full bg-white/80 shadow-sm backdrop-blur"><ArrowRight size={19} /></button>
          <button onClick={() => setAsk(true)} className="press flex h-9 items-center gap-1.5 rounded-full bg-white/80 px-3 text-[13px] shadow-sm backdrop-blur">
            <MessageCircleQuestion size={16} strokeWidth={1.6} /> اسألي المساعد
          </button>
        </div>
        <span className="absolute bottom-3 end-4 rounded-full bg-white/80 px-2.5 py-1 text-[11.5px] text-soft backdrop-blur">
          {cover ? 'صورة زهرتي الفعلية' : 'رسم مرجعي للزهرة المتوقعة'}
        </span>
      </div>

      <div className="relative -mt-4 px-4">
        <h1 className="text-[30px] font-bold leading-tight tracking-tight">{b.customName || sp.arabicName}</h1>
        <p className="latin mt-0.5 text-start text-[14px] text-soft"><span className="sci">{sp.scientificName}</span>{sp.cultivar ? ` · ${sp.cultivar}` : ''}</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="يوم الرحلة" value={day > 0 ? String(day) : '—'} />
          <Stat label="العمر" value={ageLabel(day)} small />
          <Stat label="آخر تطور" value={fmtShort(toDateKey(b.stageStartedAt))} small />
        </div>
        {ended && <p className="mt-3 rounded-2xl bg-fog p-3 text-[14px] text-soft">انتهت هذه الرحلة {relativeDay(b.endedAt!, g.today)}: {b.endReason}. السجل والصور محفوظة.</p>}

        {/* رحلة النمو */}
        <SectionTitle>رحلة النمو</SectionTitle>
        <div className="card overflow-hidden">
          <div className="p-5 pb-3" style={{ background: `linear-gradient(180deg, ${sp.tint}, #fff)` }}>
            <p className="text-[13px] text-soft">{day > 0 ? `${dayOrdinal(day)} من رحلة زهرتك` : 'الرحلة لم تبدأ'}</p>
            <div className="mt-1 flex items-center gap-3">
              <div className="anim-pop" key={b.currentStage}><StageArt stage={b.currentStage} size={86} petal={sp.petal} deep={sp.petalDeep} /></div>
              <div className="min-w-0">
                <p className="text-[21px] font-semibold" style={{ color: ink }}>{sd.name}</p>
                <p className="text-[14px] leading-6 text-ink/70">{sd.summary}</p>
              </div>
            </div>
            {nxt && !ended && (
              <p className="mt-3 text-[14px] text-ink/75">{nxt.name} هو الحدث التالي المتوقع{r?.germinationDelayed ? ' — الإنبات متأخر عن التوقع، دون أن يعني ذلك الفشل' : ''}</p>
            )}
          </div>
          <ol className="px-5 pb-4 pt-2" aria-label="مراحل النمو">
            {STAGES.map((s, i) => {
              const ev = stageAt(s.id);
              const cur = s.id === b.currentStage;
              const done = !!ev && !cur;
              const future = !ev && !cur;
              return (
                <li key={s.id} className="relative flex gap-3 pb-3 last:pb-0">
                  {i < STAGES.length - 1 && <span className="absolute start-[19px] top-10 h-[calc(100%-28px)] w-px" style={{ background: done ? ink : '#E8E8E5', opacity: done ? 0.35 : 1 }} />}
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${cur ? 'ring-2' : ''}`} style={{ background: cur ? sp.tint : done ? '#F6F6F4' : '#FAFAF9', ['--tw-ring-color' as string]: ink, opacity: future ? 0.45 : 1 }}>
                    <StageArt stage={s.id} size={34} petal={sp.petal} deep={sp.petalDeep} />
                  </span>
                  <span className="min-w-0 flex-1 pt-1">
                    <span className={`block text-[14.5px] ${cur ? 'font-semibold' : future ? 'text-faint' : ''}`}>{s.name}</span>
                    <span className="block text-[12px] text-soft">
                      {ev ? `${fmtFull(toDateKey(ev.occurredAt))}${s.id === 'sprouted' && b.germinatedCount ? ` · ${b.germinatedCount} بادرة${germRate != null ? ` (${germRate}%)` : ''}` : ''}` : cur ? 'الآن' : s.id === 'sprouted' && r?.expected[0]?.kind === 'germination' ? `متوقع تقريبًا ${fmtShort(r.expected[0].from!)} – ${fmtShort(r.expected[0].to!)}` : s.id === 'first-flower' && r?.expected.find((x) => x.kind === 'flowering') ? `تقدير: ${fmtShort(r.expected.find((x) => x.kind === 'flowering')!.from!)} – ${fmtShort(r.expected.find((x) => x.kind === 'flowering')!.to!)}` : ''}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* إجراءات سريعة */}
        {!ended && (
          <div className="scroll-x -mx-4 mt-4 flex gap-2 px-4">
            {primary.map((p) => (
              <button key={p.label} onClick={() => act(p.req)} className="press card flex min-w-[88px] shrink-0 flex-col items-center gap-1.5 px-3 py-3 text-[12.5px]">
                <span style={{ color: ink }}>{p.icon}</span>{p.label}
              </button>
            ))}
            <button onClick={() => setMore(true)} className="press card flex min-w-[88px] shrink-0 flex-col items-center gap-1.5 px-3 py-3 text-[12.5px]"><Ellipsis size={20} />إضافة حدث</button>
          </div>
        )}

        {/* ما يحدث الآن */}
        <SectionTitle>المرحلة الحالية</SectionTitle>
        <div className="card space-y-4 p-5">
          <Block title="ماذا يحدث للنبات الآن؟">{sd.whatHappens}</Block>
          <Block title="ماذا أراقب؟"><ul className="space-y-1">{sd.signs.map((s) => <li key={s}>· {s}</li>)}</ul></Block>
          <Block title="ماذا يحتاج؟"><ul className="space-y-1">{[prof.temperature, prof.light, prof.moisture].map((s) => <li key={s}>· {s}</li>)}</ul></Block>
          <Block title="ما الذي أتجنبه؟"><ul className="space-y-1">{[...(r?.avoid ?? []), ...sd.mistakes].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5).map((s) => <li key={s}>· {s}</li>)}</ul></Block>
          <button onClick={() => setInfo(true)} className="flex items-center gap-1 text-[14px] text-sage-deep"><BookOpenText size={16} strokeWidth={1.6} /> تفاصيل العناية والمصادر</button>
        </div>

        {/* القراءات */}
        <SectionTitle>أهم القراءات</SectionTitle>
        {r?.warnings.filter((w) => w.text !== 'تبدأ الرحلة يوم الزراعة.').map((w, i) => (
          <p key={i} className={`mb-2 rounded-2xl p-3.5 text-[13.5px] leading-6 ${w.level === 'attention' ? 'bg-amber' : 'bg-mist'}`}>{w.text}</p>
        ))}
        <Group>
          <Row icon={<Droplet size={17} strokeWidth={1.6} />} title="الرطوبة" onClick={() => act({ kind: 'moisture', batchIds: [b.id] })}
            sub={r?.watering ? r.watering.title : undefined}
            value={lastMoist ? `${MOISTURE_LABEL[lastMoist.details.moisture!]} · ${relativeDay(lastMoist.occurredAt, g.today)}` : 'لم تُسجل بعد'} />
          <Row icon={<Thermometer size={17} strokeWidth={1.6} />} title="الحرارة" onClick={() => act({ kind: 'temperature', batchIds: [b.id] })}
            sub={r?.temperature.medium ? r.temperature.medium.message : lastTemp?.details.tempKind === 'air' ? r?.temperature.air?.message : `نطاق الإنبات للوسط \u2066${sp.germTempC.min}–${sp.germTempC.max}°C\u2069`}
            value={lastTemp ? <span className="num">{fmtTemp(lastTemp.details.valueC!, unit)} · {lastTemp.details.tempKind === 'air' ? 'هواء' : 'وسط'}</span> : 'لم تُسجل بعد'} />
          <Row icon={<Waves size={17} strokeWidth={1.6} />} title="آخر ري" onClick={() => act({ kind: 'water', batchIds: [b.id] })} value={lastWater ? relativeDay(lastWater.occurredAt, g.today) : 'لم يُسجل بعد'} />
          <Row icon={<FlaskConical size={17} strokeWidth={1.6} />} title="آخر تسميد" sub={r?.fertilizer.message} value={lastFert ? relativeDay(lastFert.occurredAt, g.today) : 'لم يُسجل'} />
          <Row icon={<Sun size={17} strokeWidth={1.6} />} title="الإضاءة" onClick={() => act({ kind: 'light', batchIds: [b.id] })} value={r?.lastLight ? LIGHT_LABEL[r.lastLight] : 'لم تُسجل'} />
        </Group>
        <p className="mt-2 px-1 text-[12px] leading-5 text-faint">الوسط: <span className="latin">{b.medium}</span> · {b.location}{b.transplant?.soil ? ` · التربة: ${b.transplant.soil}` : ''}</p>

        {/* الصور */}
        <SectionTitle action={photos.length > 1 ? <button onClick={() => setJourney(true)} className="text-[14px] text-sage-deep">رحلتها بالصور</button> : undefined}>الصور</SectionTitle>
        {photos.length ? (
          <div className="grid grid-cols-3 gap-1.5">
            {[...photos].reverse().slice(0, 9).map((p) => (
              <button key={p.id} onClick={() => setViewer(p.id)} className="press relative aspect-square overflow-hidden rounded-2xl" aria-label="عرض الصورة">
                <PhotoImg photo={p} className="h-full w-full object-cover" />
                {p.id === b.coverPhotoId && <span className="absolute bottom-1.5 start-1.5 rounded-full bg-black/40 px-1.5 text-[10px] text-white">غلاف</span>}
              </button>
            ))}
          </div>
        ) : (
          <button onClick={() => act({ kind: 'photo', batchId: b.id })} className="press card flex w-full items-center gap-3 p-4 text-start">
            <span className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: sp.tint, color: ink }}><Camera size={20} strokeWidth={1.5} /></span>
            <span><span className="block text-[15px] font-medium">أول صورة لرحلتها</span><span className="block text-[13px] text-soft">صورك الشخصية تظهر هنا وتتصدر الصفحة</span></span>
          </button>
        )}

        {/* السجل */}
        <SectionTitle>سجل الأحداث</SectionTitle>
        <div className="card p-2">
          {(allEvents ? events : events.slice(0, 8)).map((e) => <EventItem key={e.id} ev={e} compact />)}
          {events.length > 8 && <button onClick={() => setAllEvents(!allEvents)} className="w-full py-2.5 text-[14px] text-sage-deep">{allEvents ? 'عرض أقل' : `عرض كل الأحداث (${events.length})`}</button>}
        </div>

        <SectionTitle>إدارة الرحلة</SectionTitle>
        <Group>
          <Row title="بدء دفعة جديدة من الصنف نفسه" onClick={() => navigate({ name: 'settings', section: `new-batch-${sp.id}` })} />
          {!ended && <Row title="تسجيل نهاية الرحلة" sub="مثل ذبول الشتلة أو انتهاء التجربة — دون حذف التاريخ" onClick={() => act({ kind: 'end', batchId: b.id })} />}
          <Row title={b.archived ? 'إلغاء الأرشفة' : 'أرشفة'} onClick={() => setArchived(b.id, !b.archived)} />
        </Group>
        <p className="mt-3 px-1 text-[12px] text-faint">زُرعت {fmtFull(b.sowingDate)} · {ageLabel(day)}</p>
      </div>

      <Sheet open={more} onClose={() => setMore(false)} title="إضافة حدث">
        <div className="grid grid-cols-2 gap-2">
          {allActions.map((a) => (
            <button key={a.label} onClick={() => { setMore(false); act(a.req); }} className="press flex items-center gap-2.5 rounded-2xl bg-mist p-3.5 text-start text-[14px]">
              <span style={{ color: ink }}>{a.icon}</span>{a.label}
            </button>
          ))}
        </div>
        <p className="mt-3 px-1 text-[12px] text-faint">يمكن تسجيل أي مرحلة مباشرة إن حدثت فعلًا، ودمج حدثين في يوم واحد.</p>
      </Sheet>

      <Sheet open={info} onClose={() => setInfo(false)} title="تفاصيل العناية" tall>
        <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-[14px]">{sp.arabicName}</span><ConfidenceBadge level={sp.confidence} /></div>
        <div className="card mb-4 space-y-3 p-4 text-[14px] leading-6">
          <InfoLine k="حرارة الإنبات (وسط)" v={`\u2066${sp.germTempC.min}–${sp.germTempC.max}°C\u2069`} />
          <InfoLine k="الإنبات المنزلي المتوقع" v={`${sp.germDays.min}–${sp.germDays.max} يومًا`} />
          <InfoLine k="حرارة النمو" v={`\u2066${sp.growTempC.min}–${sp.growTempC.max}°C\u2069`} />
          <InfoLine k="الإزهار" v={sp.flowerDays ? `${sp.flowerDays.min}–${sp.flowerDays.max} يومًا من الزراعة (بحسب العبوة)` : sp.flowerWindow ? `${fmtShort(sp.flowerWindow.from)} – ${fmtShort(sp.flowerWindow.to)} تقريبًا` : 'غير محدد'} />
          <InfoLine k="الضوء للإنبات" v={sp.germNeedsLight === true ? 'يحتاج ضوءًا — لا تُدفن البذور' : sp.germNeedsLight === false ? 'لا يحتاج ضوءًا مباشرًا' : 'غير مؤكد'} />
        </div>
        <p className="mb-2 text-[14px] font-medium">إرشادات مرحلة «{sd.name}» <ConfidenceBadge level={prof.confidence} /></p>
        <div className="card mb-4 space-y-2.5 p-4 text-[14px] leading-6">
          <InfoLine k="الحرارة" v={prof.temperature} />
          <InfoLine k="الضوء" v={prof.light} />
          <InfoLine k="الرطوبة" v={prof.moisture} />
          <InfoLine k="الري" v={prof.watering} />
          <InfoLine k="التسميد" v={prof.fertilizer} />
          <InfoLine k="التهوية" v={prof.ventilation} />
          <InfoLine k="الوسط/التربة" v={prof.soil} />
          {prof.transplant && <InfoLine k="النقل" v={prof.transplant} />}
          <InfoLine k="علامات طبيعية" v={prof.normal.join('، ')} />
          <InfoLine k="علامات خطر" v={prof.danger.join('، ')} />
        </div>
        {b.medium === 'Vermiculite' && <p className="mb-4 rounded-2xl bg-mist p-3.5 text-[13.5px] leading-6">{MEDIUM_NOTE}</p>}
        <p className="mb-2 text-[14px] font-medium">ملاحظات الصنف</p>
        <ul className="mb-4 space-y-1.5 text-[14px] leading-6 text-ink/80">{sp.notes.map((n) => <li key={n}>· {n}</li>)}</ul>
        <p className="mb-2 text-[14px] font-medium">المصادر ومستوى الثقة</p>
        <div className="space-y-2">
          {sp.sources.map((s) => (
            <div key={s.title} className="rounded-2xl bg-mist p-3.5">
              <div className="flex flex-wrap items-center gap-2"><span className="text-[14px]">{s.title}</span><ConfidenceBadge level={s.kind} /></div>
              {s.note && <p className="mt-1 text-[12.5px] leading-5 text-soft">{s.note}</p>}
              {s.url && <a href={s.url} target="_blank" rel="noreferrer noopener" className="latin mt-1 block truncate text-start text-[12px] text-sage-deep">{s.url}</a>}
              <p className="mt-1 text-[11.5px] text-faint">{s.checkedAt ? `تاريخ التحقق: ${fmtFull(s.checkedAt)}` : 'لم يُسجل تاريخ تحقق'}</p>
            </div>
          ))}
        </div>
        <button onClick={() => { setInfo(false); navigate({ name: 'settings', section: `species-${sp.id}` }); }} className="mt-4 flex items-center gap-1 text-[14px] text-sage-deep">تعديل بيانات العناية <ChevronLeft size={15} /></button>
      </Sheet>

      {viewer && <PhotoViewer photos={photos} startId={viewer} onClose={() => setViewer(null)} />}
      {journey && <JourneyPlayer photos={photos} title={batchName(b, g.species)} onClose={() => setJourney(false)} />}
      <AssistantSheet open={ask} onClose={() => setAsk(false)} batchId={b.id} />
    </div>
  );
}

function Stat({ label, value, unit, small }: { label: string; value: string; unit?: string; small?: boolean }) {
  return (
    <div className="rounded-[18px] bg-mist px-3 py-3">
      <p className="text-[11.5px] text-soft">{label}</p>
      <p className={`num-thin mt-0.5 leading-tight ${small ? 'text-[17px]' : 'text-[28px]'}`}>{value}{unit && <span className="ms-1 text-[12px] font-normal text-soft">{unit}</span>}</p>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[14px] font-semibold">{title}</p>
      <div className="text-[14px] leading-7 text-ink/75">{children}</div>
    </div>
  );
}

function InfoLine({ k, v }: { k: string; v: string }) {
  return <p><span className="text-soft">{k}: </span>{v}</p>;
}
