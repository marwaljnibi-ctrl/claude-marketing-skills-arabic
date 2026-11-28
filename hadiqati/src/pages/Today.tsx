import { useMemo } from 'react';
import { CircleAlert, Leaf, Settings, Sparkles } from 'lucide-react';
import { batchName, useGarden } from '../lib/hooks';
import { dayNumber, diffDays, fmtLong, fmtShort, greeting, localMinutes, relativeDay, toDateKey } from '../lib/date';
import { navigate } from '../lib/router';
import { Sprig, StageArt } from '../components/art';
import { FlowerCard, groupToAction, journeyHeadline, TaskRow } from '../components/flower';
import { useAction } from '../components/actions';
import { Group, SectionTitle } from '../components/ui';
import { completeCustomTask, setTaskState } from '../db/repo';
import { stageDef } from '../data/stages';
import { PhotoImg } from '../components/photo';
import type { TaskGroup } from '../engine/today';

const QUICK = new Set(['stretch-check', 'drainage', 'transplant-review', 'fertilize-review', 'custom', 'light']);

export function TodayPage() {
  const g = useGarden();
  const act = useAction();
  const day = g.day!;
  const batches = g.activeBatches;
  const firstSow = batches.map((b) => b.sowingDate).sort()[0] ?? g.today;
  const gardenDay = dayNumber(firstSow, g.today);
  const head = journeyHeadline(gardenDay, batches.length);

  const sprouted = batches.filter((b) => b.firstGerminationAt).length;
  const sub = useMemo(() => {
    if (head.sub) return head.sub;
    if (!batches.length) return 'لا توجد رحلات نشطة';
    if (sprouted === 0) return 'ما زلنا ننتظر أول بادرة';
    if (sprouted < batches.length) return `ظهرت البادرات في ${sprouted} من ${batches.length} أصناف`;
    return 'كل زهورك بدأت النمو';
  }, [head.sub, batches.length, sprouted]);

  const quickDone = async (grp: TaskGroup) => {
    if (grp.custom) return completeCustomTask(grp.custom.id);
    for (const t of grp.tasks) await setTaskState(t.id, t.ruleKey, g.today, 'done');
  };
  const open = (grp: TaskGroup) => act(groupToAction(grp));

  const warnings = [...day.reports.entries()].flatMap(([bid, r]) =>
    r.warnings.filter((w) => w.level === 'attention').map((w) => ({ bid, text: w.text })),
  );

  // آخر إنجاز أو ذكرى
  const memory = useMemo(() => {
    const ms = g.activeEvents
      .filter((e) => e.type === 'stage' && e.details.stage && stageDef(e.details.stage).memory && e.details.stage !== 'sown')
      .sort((a, b) => b.occurredAt - a.occurredAt)[0];
    const ph = [...g.photos].sort((a, b) => b.capturedAt - a.capturedAt)[0];
    return { ms, ph };
  }, [g.activeEvents, g.photos]);

  const needsBackup = g.events.length > batches.length + 3 &&
    (!g.settings.lastBackupAt || diffDays(toDateKey(g.settings.lastBackupAt), g.today) >= g.settings.backupReminderDays);

  const total = day.openCount;
  const allDone = total === 0 && day.totalCount > 0;

  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="flex items-center justify-between pt-3">
        <p className="text-[13px] font-medium text-soft">{fmtLong(g.today)}</p>
        <button onClick={() => navigate({ name: 'settings' })} aria-label="الإعدادات" className="press grid h-9 w-9 place-items-center rounded-full bg-fog text-ink/70">
          <Settings size={18} strokeWidth={1.6} />
        </button>
      </header>
      <div className="mt-1 flex items-center gap-2">
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">حديقتي</h1>
        <Sprig size={30} className="mt-1" />
      </div>
      <p className="text-[15px] text-soft">{greeting(localMinutes(g.now))}</p>

      {/* البطاقة الرئيسية */}
      <section className="anim-rise relative mt-5 overflow-hidden rounded-[26px] bg-gradient-to-bl from-[#F7F2E9] via-white to-[#EEF5EF] p-5 hairline">
        <p className="num text-[13px] text-soft">{gardenDay > 0 ? `منذ ${fmtShort(firstSow)}` : fmtLong(firstSow)}</p>
        <h2 className="mt-1 text-[24px] font-semibold leading-tight tracking-tight">{head.title}</h2>
        <p className="mt-1 text-[15px] text-ink/70">{sub}</p>
        <div className="mt-4 flex items-end gap-1">
          {batches.map((b) => {
            const sp = g.species.get(b.speciesId);
            return (
              <div key={b.id} className="flex flex-1 flex-col items-center">
                <StageArt stage={b.currentStage} size={64} petal={sp?.petal} deep={sp?.petalDeep} title={batchName(b, g.species)} />
                <span className="mt-0.5 h-1 w-1 rounded-full" style={{ background: sp?.petal === '#FBFAF7' ? '#D9D2C2' : sp?.petal }} />
              </div>
            );
          })}
        </div>
      </section>

      {/* الزهور */}
      <SectionTitle action={<button onClick={() => navigate({ name: 'flowers' })} className="text-[14px] text-sage-deep">الكل</button>}>زهورك</SectionTitle>
      <div className="scroll-x -mx-4 flex gap-3 px-4 pb-2">
        {batches.map((b) => {
          const sp = g.species.get(b.speciesId);
          if (!sp) return null;
          const cover = b.coverPhotoId ? g.photos.find((p) => p.id === b.coverPhotoId) : undefined;
          return <FlowerCard key={b.id} batch={b} sp={sp} report={day.reports.get(b.id)} cover={cover} today={g.today} />;
        })}
      </div>

      {/* المهام */}
      <SectionTitle>ماذا تحتاج زهورك اليوم؟</SectionTitle>
      <div className="card mb-3 flex items-center gap-3 p-4" data-testid="task-summary">
        <span className={`grid h-10 w-10 place-items-center rounded-full ${allDone ? 'bg-sage text-sage-deep' : 'bg-mist text-ink/70'}`}>
          {allDone ? <Sparkles size={19} strokeWidth={1.6} /> : <Leaf size={19} strokeWidth={1.6} />}
        </span>
        <div>
          <p className="text-[16px] font-semibold">{allDone ? 'اكتملت عناية اليوم' : total === 0 ? 'لا شيء مطلوب الآن' : total === 1 ? 'لديك مهمة واحدة اليوم' : total === 2 ? 'لديك مهمتان اليوم' : `لديك ${total} مهام اليوم`}</p>
          <p className="text-[13px] text-soft">{allDone ? 'زهورك بخير. نلتقي في الفحص القادم.' : 'خطوات قصيرة، بلا استعجال.'}</p>
        </div>
      </div>

      {(day.attention.length > 0 || warnings.length > 0) && (
        <>
          <p className="mb-2 mt-5 px-1 text-[13px] font-medium text-amber-deep">تحتاج انتباهك</p>
          {warnings.map((w, i) => (
            <button key={i} onClick={() => navigate({ name: 'flower', id: w.bid })} className="press mb-2 flex w-full gap-3 rounded-[20px] bg-amber/70 p-3.5 text-start">
              <CircleAlert size={18} strokeWidth={1.6} className="mt-0.5 shrink-0 text-amber-deep" />
              <span className="text-[13.5px] leading-6"><b className="font-semibold">{batchName(g.batches.find((b) => b.id === w.bid), g.species)}: </b>{w.text}</span>
            </button>
          ))}
          {day.attention.length > 0 && (
            <Group>{day.attention.map((grp) => <TaskRow key={grp.id} g={grp} onOpen={() => open(grp)} />)}</Group>
          )}
        </>
      )}

      {day.checks.length > 0 && (
        <>
          <p className="mb-2 mt-5 px-1 text-[13px] font-medium text-soft">فحوص اليوم</p>
          <Group>
            {day.checks.map((grp) => (
              <TaskRow key={grp.id} g={grp} onOpen={() => open(grp)} onQuickDone={QUICK.has(grp.kind) ? () => quickDone(grp) : undefined} />
            ))}
          </Group>
        </>
      )}

      {day.done.length > 0 && (
        <>
          <p className="mb-2 mt-5 px-1 text-[13px] font-medium text-soft">أنجزتِ اليوم</p>
          <Group>{day.done.map((grp) => <TaskRow key={grp.id} g={grp} onOpen={() => open(grp)} />)}</Group>
        </>
      )}

      {day.noAction.length > 0 && (
        <>
          <p className="mb-2 mt-5 px-1 text-[13px] font-medium text-soft">لا تحتاج إلى إجراء</p>
          <div className="card space-y-2.5 p-4">
            {day.noAction.slice(0, 4).map((n) => (
              <p key={n.text} className="flex gap-2.5 text-[14px] leading-6">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sage-deep/60" />
                <span>{n.text}{n.names.length < batches.length && <span className="text-soft"> · {n.names.join('، ')}</span>}</span>
              </p>
            ))}
          </div>
        </>
      )}

      {(memory.ms || memory.ph) && (
        <>
          <SectionTitle>آخر ذكرى</SectionTitle>
          <button onClick={() => navigate({ name: 'journal' })} className="press card flex w-full items-center gap-4 overflow-hidden p-3 text-start">
            {memory.ph ? <PhotoImg photo={memory.ph} className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-ivory"><StageArt stage={memory.ms!.details.stage!} size={64} /></span>
            )}
            <span>
              {memory.ms && <span className="block text-[15px] font-medium">{stageDef(memory.ms.details.stage!).memory} · {batchName(g.batches.find((b) => b.id === memory.ms!.batchId), g.species)}</span>}
              <span className="block text-[13px] text-soft">{relativeDay(memory.ms ? memory.ms.occurredAt : memory.ph!.capturedAt, g.today)}</span>
            </span>
          </button>
        </>
      )}

      {needsBackup && (
        <button onClick={() => navigate({ name: 'settings', section: 'backup' })} className="press mt-6 w-full rounded-[20px] bg-lilac/70 p-4 text-start">
          <p className="text-[14.5px] font-medium">لحفظ ذكرياتك، خذي نسخة احتياطية</p>
          <p className="mt-0.5 text-[13px] text-soft">{g.settings.lastBackupAt ? `آخر نسخة ${relativeDay(g.settings.lastBackupAt, g.today)}` : 'لم تُؤخذ نسخة بعد'} — البيانات محفوظة على هذا الجهاز فقط.</p>
        </button>
      )}
    </div>
  );
}
