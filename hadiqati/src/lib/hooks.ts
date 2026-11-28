import { createContext, createElement, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SETTINGS } from '../db/db';
import type { AppSettings, GardenEvent, Photo, PlantBatch, PlantSpecies } from '../db/types';
import { todayKey, type DateKey } from './date';
import { buildGardenDay, type GardenDay } from '../engine/today';

/** الوقت الحالي يتجدد كل دقيقة وعند العودة للتطبيق، فيتحدث العمر مع تغيّر اليوم */
let nowState = Date.now();
const subs = new Set<() => void>();
function tick() {
  nowState = Date.now();
  subs.forEach((f) => f());
}
if (typeof window !== 'undefined') {
  setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && tick());
  window.addEventListener('focus', tick);
}
export function useNow(): number {
  return useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => nowState);
}
export function useToday(): DateKey {
  const now = useNow();
  return useMemo(() => todayKey(), [Math.floor(now / 60000)]); // eslint-disable-line react-hooks/exhaustive-deps
}

export interface Garden {
  ready: boolean;
  species: Map<string, PlantSpecies>;
  speciesList: PlantSpecies[];
  batches: PlantBatch[];
  activeBatches: PlantBatch[];
  events: GardenEvent[];
  activeEvents: GardenEvent[];
  photos: Photo[];
  settings: AppSettings;
  day: GardenDay | null;
  today: DateKey;
  now: number;
}

function useGardenData(): Garden {
  const now = useNow();
  const today = useToday();
  const species = useLiveQuery(() => db.species.toArray(), []);
  const batches = useLiveQuery(() => db.batches.orderBy('order').toArray(), []);
  const events = useLiveQuery(() => db.events.toArray(), []);
  const photos = useLiveQuery(() => db.photos.orderBy('capturedAt').toArray(), []);
  const settings = useLiveQuery(() => db.settings.get('app'), []);
  const taskStates = useLiveQuery(() => db.taskStates.where('dateKey').equals(today).toArray(), [today]);
  const customTasks = useLiveQuery(() => db.customTasks.toArray(), []);

  return useMemo(() => {
    const ready = !!(species && batches && events && photos && taskStates && customTasks);
    const sp = new Map((species ?? []).map((s) => [s.id, s]));
    const st = { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
    const activeEvents = (events ?? []).filter((e) => e.active === 1);
    const bs = batches ?? [];
    const day = ready
      ? buildGardenDay({ batches: bs, species: sp, events: activeEvents, photos: photos!, taskStates: taskStates!, customTasks: customTasks!, settings: st, today, now })
      : null;
    return {
      ready, species: sp, speciesList: species ?? [], batches: bs, activeBatches: bs.filter((b) => !b.archived && !b.endedAt),
      events: events ?? [], activeEvents, photos: photos ?? [], settings: st, day, today, now,
    };
  }, [species, batches, events, photos, settings, taskStates, customTasks, today, now]);
}

/** رابط مؤقت لـ Blob مع تحرير الذاكرة */
export function useObjectUrl(blob?: Blob | null): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function batchName(b: PlantBatch | undefined, sp: Map<string, PlantSpecies>) {
  if (!b) return '';
  return b.customName || sp.get(b.speciesId)?.arabicName || 'زهرة';
}

const GardenCtx = createContext<Garden | null>(null);

/** مصدر واحد للبيانات الحية لكل الصفحات */
export function GardenProvider({ children }: { children: ReactNode }) {
  const g = useGardenData();
  return createElement(GardenCtx.Provider, { value: g }, children);
}

export function useGarden(): Garden {
  const g = useContext(GardenCtx);
  if (!g) throw new Error('GardenProvider missing');
  return g;
}
