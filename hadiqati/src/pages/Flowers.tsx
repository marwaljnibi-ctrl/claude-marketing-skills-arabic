import { useState } from 'react';
import { ChevronLeft, FlaskConical, Plus } from 'lucide-react';
import { useGarden } from '../lib/hooks';
import { navigate } from '../lib/router';
import { FlowerVisual, StageDots, petalInk } from '../components/flower';
import { stageDef } from '../data/stages';
import { ageLabel, dayNumber, fmtShort, toDateKey } from '../lib/date';
import { SectionTitle } from '../components/ui';
import { AddBatchSheet } from './Settings';

export function FlowersPage() {
  const g = useGarden();
  const [adding, setAdding] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const past = g.batches.filter((b) => b.archived || b.endedAt);
  return (
    <div className="pt-safe pb-tabbar px-4">
      <header className="flex items-end justify-between pt-6">
        <h1 className="text-[34px] font-bold tracking-tight">زهوراتي</h1>
        <button onClick={() => setAdding(true)} aria-label="إضافة دفعة" className="press mb-1.5 grid h-9 w-9 place-items-center rounded-full bg-fog"><Plus size={19} strokeWidth={1.7} /></button>
      </header>
      <p className="text-[14px] text-soft">{g.activeBatches.length} رحلات نشطة</p>

      <div className="mt-5 space-y-3">
        {g.activeBatches.map((b, i) => {
          const sp = g.species.get(b.speciesId)!;
          const cover = b.coverPhotoId ? g.photos.find((p) => p.id === b.coverPhotoId) : undefined;
          const day = dayNumber(b.sowingDate, g.today);
          const r = g.day?.reports.get(b.id);
          const next = r?.expected.find((e) => e.kind === 'next-stage');
          return (
            <button key={b.id} onClick={() => navigate({ name: 'flower', id: b.id })} style={{ animationDelay: `${i * 40}ms` }}
              className="press card anim-rise flex w-full items-stretch overflow-hidden text-start" data-testid={`flower-row-${b.speciesId}`}>
              <div className="w-[34%] shrink-0"><FlowerVisual sp={sp} batch={b} cover={cover} size={104} /></div>
              <div className="min-w-0 flex-1 p-4">
                <p className="truncate text-[17px] font-semibold">{b.customName || sp.arabicName}</p>
                <p className="latin truncate text-start text-[12px] text-soft">{sp.cultivar ?? sp.englishName}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="text-[14px] font-medium" style={{ color: petalInk(sp) }}>{stageDef(b.currentStage).name}</span>
                </div>
                <div className="mt-1.5"><StageDots batch={b} tint={petalInk(sp)} /></div>
                <p className="mt-2 text-[12.5px] text-soft">
                  <span className="num">{day > 0 ? `اليوم ${day}` : 'قريبًا'}</span> · {ageLabel(day)}
                </p>
                {next && <p className="mt-0.5 truncate text-[12.5px] text-faint">{next.label}</p>}
                {b.firstGerminationAt && <p className="mt-0.5 text-[12.5px] text-soft">أول بادرة {fmtShort(toDateKey(b.firstGerminationAt))} · {b.germinatedCount} بادرة</p>}
              </div>
            </button>
          );
        })}
      </div>

      <SectionTitle>التجارب</SectionTitle>
      <button onClick={() => navigate({ name: 'experiments' })} className="press card flex w-full items-center gap-3 p-4 text-start">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-lilac text-lilac-deep"><FlaskConical size={19} strokeWidth={1.6} /></span>
        <span className="flex-1">
          <span className="block text-[15px] font-medium">سجل التجارب والمقارنة</span>
          <span className="block text-[13px] text-soft">قارني دفعتين من الصنف نفسه في ظروف مختلفة</span>
        </span>
        <ChevronLeft size={16} className="text-faint" />
      </button>

      {past.length > 0 && (
        <>
          <SectionTitle action={<button className="text-[14px] text-sage-deep" onClick={() => setShowPast(!showPast)}>{showPast ? 'إخفاء' : 'عرض'}</button>}>رحلات سابقة</SectionTitle>
          {showPast && (
            <div className="space-y-2">
              {past.map((b) => {
                const sp = g.species.get(b.speciesId)!;
                return (
                  <button key={b.id} onClick={() => navigate({ name: 'flower', id: b.id })} className="press card flex w-full items-center gap-3 p-3 text-start">
                    <span className="h-12 w-12 overflow-hidden rounded-xl"><FlowerVisual sp={sp} batch={b} size={44} /></span>
                    <span className="flex-1">
                      <span className="block text-[15px]">{b.customName || sp.arabicName}</span>
                      <span className="block text-[12.5px] text-soft">{b.endedAt ? `انتهت: ${b.endReason}` : 'مؤرشفة'} · زُرعت {fmtShort(b.sowingDate)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
      <AddBatchSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
