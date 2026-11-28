import { Camera, CircleAlert, Droplet, FlaskConical, Heart, Leaf, NotebookPen, Sprout, Sun, Thermometer, Waves, Flag } from 'lucide-react';
import type { GardenEvent } from '../db/types';
import { stageDef } from '../data/stages';
import { MOISTURE_LABEL } from '../engine/care';
import { fmtTemp } from '../engine/temperature';
import { fmtTime } from '../lib/date';
import { batchName, useGarden } from '../lib/hooks';
import { useAction, LIGHT_LABEL } from './actions';
import { PhotoImg } from './photo';
import { StageArt } from './art';

export function eventTitle(e: GardenEvent): string {
  switch (e.type) {
    case 'stage': return stageDef(e.details.stage!).eventTitle;
    case 'water': return 'ري';
    case 'moisture': return `فحص الرطوبة: ${MOISTURE_LABEL[e.details.moisture!]}`;
    case 'temperature': return `حرارة ${e.details.tempKind === 'air' ? 'الهواء' : 'الوسط'}`;
    case 'fertilize': return `تسميد${e.details.product ? `: ${e.details.product}` : ''}`;
    case 'light': return `الإضاءة: ${LIGHT_LABEL[e.details.light!] ?? ''}`;
    case 'photo': return 'صورة';
    case 'note': return 'ملاحظة';
    case 'problem': return 'مشكلة';
    case 'recovery': return 'تعافٍ';
    case 'germ-count': return `تحديث عدد البادرات: ${e.details.count}`;
    case 'transplant': return 'نقل';
    case 'end': return 'نهاية الرحلة';
  }
}

const ICONS: Record<GardenEvent['type'], React.ReactNode> = {
  stage: <Sprout size={16} strokeWidth={1.6} />, water: <Waves size={16} strokeWidth={1.6} />, moisture: <Droplet size={16} strokeWidth={1.6} />,
  temperature: <Thermometer size={16} strokeWidth={1.6} />, fertilize: <FlaskConical size={16} strokeWidth={1.6} />, light: <Sun size={16} strokeWidth={1.6} />,
  photo: <Camera size={16} strokeWidth={1.6} />, note: <NotebookPen size={16} strokeWidth={1.6} />, problem: <CircleAlert size={16} strokeWidth={1.6} />,
  recovery: <Heart size={16} strokeWidth={1.6} />, 'germ-count': <Leaf size={16} strokeWidth={1.6} />, transplant: <Sprout size={16} strokeWidth={1.6} />, end: <Flag size={16} strokeWidth={1.6} />,
};

export function EventItem({ ev, compact, showFlower, onPhoto }: { ev: GardenEvent; compact?: boolean; showFlower?: boolean; onPhoto?: (id: string) => void }) {
  const g = useGarden();
  const act = useAction();
  const b = g.batches.find((x) => x.id === ev.batchId);
  const sp = b && g.species.get(b.speciesId);
  const photos = (ev.photoIds ?? []).map((id) => g.photos.find((p) => p.id === id)).filter(Boolean);
  const isStage = ev.type === 'stage';
  const undone = ev.active === 0;
  const detail =
    ev.type === 'temperature' ? fmtTemp(ev.details.valueC!, g.settings.tempUnit)
      : ev.type === 'water' ? [ev.details.method, ev.details.amount].filter(Boolean).join(' · ')
      : ev.type === 'fertilize' ? [ev.details.concentration, ev.details.amount].filter(Boolean).join(' · ')
      : isStage && ev.details.stage === 'sprouted' && ev.details.count ? `${ev.details.count} بادرة`
      : isStage && ev.details.stage === 'transplanted' ? [ev.details.potSize, ev.details.soil, ev.details.soilHasFertilizer === true ? 'تربة مسمّدة' : ev.details.soilHasFertilizer === false ? 'بلا سماد' : ''].filter(Boolean).join(' · ')
      : '';
  return (
    <button onClick={() => act({ kind: 'edit-event', eventId: ev.id })} className={`press-soft flex w-full gap-3 rounded-2xl p-2.5 text-start ${undone ? 'opacity-45' : ''}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: isStage ? sp?.tint ?? '#F5F5F4' : '#F5F5F4', color: '#5D6B60' }}>
        {isStage ? <StageArt stage={ev.details.stage!} size={32} petal={sp?.petal} deep={sp?.petalDeep} /> : ICONS[ev.type]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`text-[14.5px] ${isStage ? 'font-semibold' : ''} ${undone ? 'line-through' : ''}`}>{eventTitle(ev)}</span>
          <span className="num shrink-0 text-[12px] text-faint">{fmtTime(ev.occurredAt)}</span>
        </span>
        {(showFlower || detail) && (
          <span className="block text-[12.5px] text-soft">{[showFlower ? batchName(b, g.species) : '', detail].filter(Boolean).join(' · ')}</span>
        )}
        {ev.notes && !compact && <span className="mt-1 block text-[13.5px] leading-6 text-ink/80">{ev.notes}</span>}
        {ev.notes && compact && ev.type !== 'stage' && <span className="block truncate text-[12.5px] text-soft">{ev.notes}</span>}
        {undone && <span className="block text-[11.5px] text-soft">أُلغي — محفوظ في السجل</span>}
        {photos.length > 0 && (
          <span className="mt-2 flex gap-1.5">
            {photos.slice(0, 3).map((p) => (
              <span key={p!.id} role="button" tabIndex={0} onClick={(e) => { if (onPhoto) { e.stopPropagation(); onPhoto(p!.id); } }}>
                <PhotoImg photo={p!} className={`${compact ? 'h-12 w-12' : 'h-24 w-24'} rounded-xl object-cover`} />
              </span>
            ))}
          </span>
        )}
      </span>
    </button>
  );
}
