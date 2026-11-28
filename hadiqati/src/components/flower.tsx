import { ChevronLeft } from 'lucide-react';
import type { Photo, PlantBatch, PlantSpecies } from '../db/types';
import { STAGES, stageDef, stageIndex } from '../data/stages';
import { ageLabel, dayNumber, dayOrdinal, fmtShort, toDateKey, type DateKey } from '../lib/date';
import { navigate } from '../lib/router';
import { FlowerArt, StageArt } from './art';
import { PhotoImg } from './photo';
import type { CareReport } from '../engine/care';
import type { TaskGroup } from '../engine/today';
import { CheckDot } from './ui';
import type { ActionReq } from './actions';

/** تقدم الرحلة مبني على الأحداث المؤكدة فقط: نقاط للمراحل، لا نسبة نمو */
export function StageDots({ batch, tint = '#5D8A6A' }: { batch: PlantBatch; tint?: string }) {
  const cur = stageIndex(batch.currentStage);
  return (
    <div className="flex items-center gap-[3px]" aria-label={`المرحلة ${cur + 1} من ${STAGES.length}`}>
      {STAGES.map((s, i) => (
        <span key={s.id} className="h-[5px] rounded-full transition-all duration-500"
          style={{ width: i === cur ? 16 : 5, background: i <= cur ? tint : '#E7E7E4', opacity: i < cur ? 0.45 : 1 }} />
      ))}
    </div>
  );
}

export const petalInk = (sp?: PlantSpecies) => (!sp ? '#5D8A6A' : sp.petal === '#FBFAF7' ? '#9C937F' : sp.petalDeep);

export function FlowerVisual({ sp, batch, cover, size = 132, className = '' }: { sp: PlantSpecies; batch: PlantBatch; cover?: Photo; size?: number; className?: string }) {
  if (cover) return <PhotoImg photo={cover} className={`h-full w-full object-cover ${className}`} alt={sp.arabicName} />;
  const early = stageIndex(batch.currentStage) < stageIndex('first-flower');
  return (
    <div className={`relative grid h-full w-full place-items-center ${className}`} style={{ background: sp.tint }}>
      <FlowerArt art={sp.art} petal={sp.petal} deep={sp.petalDeep} size={size} title={`رسم للزهرة المتوقعة: ${sp.arabicName}`} />
      {early && (
        <span className="absolute bottom-2.5 start-2.5 grid h-11 w-11 place-items-center rounded-full bg-white/85 shadow-sm backdrop-blur" title="المرحلة الحالية">
          <StageArt stage={batch.currentStage} size={38} petal={sp.petal} deep={sp.petalDeep} />
        </span>
      )}
    </div>
  );
}

export function FlowerCard({ batch, sp, report, cover, today, wide }: {
  batch: PlantBatch; sp: PlantSpecies; report?: CareReport; cover?: Photo; today: DateKey; wide?: boolean;
}) {
  const day = dayNumber(batch.sowingDate, today);
  const sd = stageDef(batch.currentStage);
  const top = report?.tasks.find((t) => !t.done && t.priority === 'attention') ?? report?.tasks.find((t) => !t.done);
  return (
    <button onClick={() => navigate({ name: 'flower', id: batch.id })} data-testid={`flower-card-${batch.speciesId}`}
      className={`press card flex shrink-0 snap-start flex-col overflow-hidden text-start ${wide ? 'w-full' : 'w-[68vw] max-w-[260px]'}`}>
      <div className="relative aspect-[5/4] w-full overflow-hidden">
        <FlowerVisual sp={sp} batch={batch} cover={cover} size={wide ? 150 : 132} />
        {cover && <span className="absolute end-2.5 top-2.5 rounded-full bg-black/35 px-2 py-0.5 text-[11px] text-white backdrop-blur">صورتي</span>}
      </div>
      <div className="flex flex-1 flex-col p-4 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[17px] font-semibold leading-6">{batch.customName || sp.arabicName}</p>
            <p className="latin truncate text-start text-[12px] text-soft">{sp.englishName}</p>
          </div>
          <span className="num shrink-0 rounded-full px-2 py-0.5 text-[12px]" style={{ background: sp.tint, color: petalInk(sp) }}>
            {day > 0 ? `اليوم ${day}` : 'قريبًا'}
          </span>
        </div>
        <p className="mt-2.5 text-[14px] font-medium">{sd.name}</p>
        <div className="mt-1.5"><StageDots batch={batch} tint={petalInk(sp)} /></div>
        <p className="mt-2 text-[12.5px] text-soft">
          {day > 0 ? ageLabel(day) : 'تبدأ يوم الزراعة'} · آخر تطور {fmtShort(toDateKey(batch.stageStartedAt))}
        </p>
        {top && (
          <p className={`mt-3 rounded-xl px-2.5 py-1.5 text-[12.5px] ${top.priority === 'attention' ? 'bg-amber text-amber-deep' : 'bg-mist text-ink/70'}`}>{top.title}</p>
        )}
        {batch.endedAt && <p className="mt-3 rounded-xl bg-fog px-2.5 py-1.5 text-[12.5px] text-soft">انتهت الرحلة — {batch.endReason}</p>}
      </div>
    </button>
  );
}

export function journeyHeadline(day: number, n: number) {
  if (day <= 0) return { title: 'رحلتك تبدأ قريبًا', sub: 'البذور تنتظر يوم الزراعة' };
  if (day === 1) return { title: 'اليوم الأول من حديقتك', sub: n === 5 ? 'خمس رحلات صغيرة بدأت اليوم' : `${n} رحلات صغيرة بدأت اليوم` };
  return { title: `${dayOrdinal(day)} من حديقتك`, sub: '' };
}

export function groupToAction(g: TaskGroup): ActionReq {
  switch (g.kind) {
    case 'moisture': return { kind: 'moisture', batchIds: g.batchIds };
    case 'temperature': return { kind: 'temperature', batchIds: g.batchIds };
    case 'light': return { kind: 'light', batchIds: g.batchIds };
    case 'water': return { kind: 'water', batchIds: g.batchIds };
    case 'stage-check': return { kind: 'stage-check', group: g };
    case 'germ-count': return { kind: 'germ-count', batchId: g.batchIds[0] };
    case 'soil-fertilizer': return { kind: 'soil-fertilizer', batchId: g.batchIds[0], taskId: g.tasks[0].id };
    default: return { kind: 'check', group: g };
  }
}

export function TaskRow({ g, onOpen, onQuickDone }: { g: TaskGroup; onOpen: () => void; onQuickDone?: () => void }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2.5" data-testid="task-row">
      <CheckDot done={g.done} label={g.done ? `${g.title} مكتملة` : `إكمال ${g.title}`} onClick={g.done ? undefined : onQuickDone ?? onOpen} />
      <button onClick={onOpen} className="press-soft flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1 text-start">
        <span className="min-w-0 flex-1">
          <span className={`block text-[15px] leading-6 ${g.done ? 'text-soft line-through decoration-black/20' : ''}`}>{g.title}</span>
          {g.subtitle && <span className="block truncate text-[12.5px] text-soft">{g.subtitle}</span>}
        </span>
        <ChevronLeft size={16} className="shrink-0 text-faint" />
      </button>
    </div>
  );
}
