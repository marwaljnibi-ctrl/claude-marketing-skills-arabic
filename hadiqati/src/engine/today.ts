import type { AppSettings, CustomTask, GardenEvent, Photo, PlantBatch, PlantSpecies, TaskState } from '../db/types';
import { evaluateCare, type CareReport, type CareTask, type TaskKind } from './care';
import type { DateKey } from '../lib/date';

export interface TaskGroup {
  id: string;
  kind: TaskKind;
  priority: 'attention' | 'check';
  title: string;
  subtitle: string;
  tasks: CareTask[];
  batchIds: string[];
  done: boolean;
  custom?: CustomTask;
}

export interface GardenDay {
  reports: Map<string, CareReport>;
  attention: TaskGroup[];
  checks: TaskGroup[];
  done: TaskGroup[];
  noAction: { text: string; names: string[] }[];
  openCount: number;
  totalCount: number;
}

export function buildGardenDay(i: {
  batches: PlantBatch[];
  species: Map<string, PlantSpecies>;
  events: GardenEvent[];
  photos: Pick<Photo, 'batchId' | 'capturedAt'>[];
  taskStates: TaskState[];
  customTasks: CustomTask[];
  settings: AppSettings;
  today: DateKey;
  now: number;
}): GardenDay {
  const stateMap = new Map(i.taskStates.map((s) => [s.id, s]));
  const reports = new Map<string, CareReport>();
  const all: CareTask[] = [];
  const active = i.batches.filter((b) => !b.archived && !b.endedAt);
  for (const b of active) {
    const sp = i.species.get(b.speciesId);
    if (!sp) continue;
    const r = evaluateCare({
      species: sp, batch: b, events: i.events.filter((e) => e.batchId === b.id),
      photoTimes: i.photos.filter((p) => p.batchId === b.id).map((p) => p.capturedAt),
      today: i.today, now: i.now, settings: i.settings, taskStates: stateMap,
    });
    reports.set(b.id, r);
    all.push(...r.tasks);
  }

  const name = (id: string) => {
    const b = i.batches.find((x) => x.id === id);
    return b ? b.customName || i.species.get(b.speciesId)?.arabicName || '' : '';
  };

  const groups = new Map<string, TaskGroup>();
  for (const t of all) {
    const gid = `${t.group}|${t.slot}`;
    let g = groups.get(gid);
    if (!g) {
      g = { id: gid, kind: t.kind, priority: t.priority, title: t.title, subtitle: '', tasks: [], batchIds: [], done: true };
      groups.set(gid, g);
    }
    g.tasks.push(t);
    g.batchIds.push(t.batchId);
    if (t.priority === 'attention') g.priority = 'attention';
  }
  for (const g of groups.values()) {
    const open = g.tasks.filter((t) => !t.done);
    g.done = open.length === 0;
    const names = (g.done ? g.tasks : open).map((t) => name(t.batchId));
    const loc = i.batches.find((b) => b.id === g.batchIds[0])?.location;
    if (g.kind === 'moisture') {
      const slot = g.tasks[0].slot;
      const when = slot === 'am' ? ' الصباحي' : slot === 'pm' ? ' المسائي' : '';
      g.title = g.batchIds.length > 1 && loc ? `فحص رطوبة ${loc === 'صينية الإنبات' ? 'الصينية' : loc}${when}` : `فحص رطوبة ${names[0]}${when}`;
    } else if (g.kind === 'temperature') {
      g.title = g.batchIds.length > 1 ? 'تسجيل حرارة الوسط' : `تسجيل حرارة ${names[0]}`;
    } else if (g.kind === 'photo') {
      g.title = g.batchIds.length > 1 ? 'صور لرحلة زهورك' : `صورة لـ${names[0]}`;
    } else if (g.batchIds.length === 1 && !g.title.includes(names[0])) {
      g.subtitle = names[0];
    }
    if (!g.subtitle) g.subtitle = names.length > 3 ? `${names.length} زهور` : names.join('، ');
    const body = g.tasks.find((t) => t.body)?.body;
    if (body && g.kind !== 'moisture' && g.batchIds.length === 1) g.subtitle = `${names[0]} · ${body}`;
  }

  // مهام يدوية (مثل اقتراح المساعد بعد موافقتك)
  for (const c of i.customTasks) {
    if (c.dueDate > i.today) continue;
    if (c.status === 'done' && c.completedAt && new Date(c.completedAt).getTime() < i.now - 86400000) continue;
    groups.set(`custom|${c.id}`, {
      id: `custom|${c.id}`, kind: 'custom', priority: 'check', title: c.title, subtitle: name(c.batchId),
      tasks: [], batchIds: [c.batchId], done: c.status === 'done', custom: c,
    });
  }

  const list = [...groups.values()];
  const order: TaskKind[] = ['water', 'drainage', 'stage-check', 'moisture', 'temperature', 'light', 'germ-count', 'soil-fertilizer', 'fertilize-review', 'transplant-review', 'stretch-check', 'custom', 'photo'];
  list.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));

  const naMap = new Map<string, string[]>();
  for (const [bid, r] of reports) for (const t of r.noAction) naMap.set(t, [...(naMap.get(t) ?? []), name(bid)]);

  const attention = list.filter((g) => !g.done && g.priority === 'attention');
  const checks = list.filter((g) => !g.done && g.priority === 'check');
  return {
    reports,
    attention,
    checks,
    done: list.filter((g) => g.done),
    noAction: [...naMap.entries()].map(([text, names]) => ({ text, names })),
    openCount: attention.length + checks.length,
    totalCount: list.length,
  };
}
