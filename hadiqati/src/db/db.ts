import Dexie, { type Table } from 'dexie';
import type {
  AiUsage, AppSettings, CustomTask, Experiment, GardenEvent, Photo, PlantBatch, PlantSpecies, TaskState,
} from './types';
import { SEED_SPECIES, SOWING_DATE } from '../data/species';
import { localToMs, TIMEZONE } from '../lib/date';

export class HadiqatiDB extends Dexie {
  species!: Table<PlantSpecies, string>;
  batches!: Table<PlantBatch, string>;
  events!: Table<GardenEvent, string>;
  photos!: Table<Photo, string>;
  taskStates!: Table<TaskState, string>;
  customTasks!: Table<CustomTask, string>;
  experiments!: Table<Experiment, string>;
  settings!: Table<AppSettings, string>;
  aiUsage!: Table<AiUsage, string>;

  constructor(name = 'hadiqati') {
    super(name);
    // الإصدار 1. أي تغيير مستقبلي يضيف version(2) مع upgrade() — لا حذف للبيانات.
    this.version(1).stores({
      species: 'id',
      batches: 'id, speciesId, archived, order',
      events: 'id, batchId, type, occurredAt, active, [batchId+occurredAt], [batchId+type]',
      photos: 'id, batchId, eventId, capturedAt',
      taskStates: 'id, dateKey, ruleKey',
      customTasks: 'id, batchId, dueDate, status',
      experiments: 'id, archived',
      settings: 'id',
      aiUsage: 'id',
    });
    // يعمل مرة واحدة فقط عند إنشاء قاعدة البيانات لأول مرة
    this.on('populate', (tx) => {
      seedInto(tx.table('species'), tx.table('batches'), tx.table('events'), tx.table('settings'));
    });
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  timezone: TIMEZONE,
  morningTime: '10:00',
  eveningTime: '20:00',
  quietStart: '22:30',
  quietEnd: '07:30',
  photoReminder: true,
  photoEveryDays: 3,
  remindersEnabled: true,
  tempUnit: 'C',
  aiDailyLimit: 5,
  lastBackupAt: null,
  backupReminderDays: 14,
  schemaSeededAt: 0,
};

export function seedBatches(): PlantBatch[] {
  const sownAt = localToMs(SOWING_DATE, '09:00');
  return SEED_SPECIES.map((s, i) => ({
    id: `batch-${s.id}`,
    speciesId: s.id,
    sowingDate: SOWING_DATE,
    seedCount: null,
    germinatedCount: 0,
    firstGerminationAt: null,
    germCountUpdatedAt: null,
    currentStage: 'sown',
    stageStartedAt: sownAt,
    location: 'صينية الإنبات',
    medium: 'Vermiculite',
    light: 'indirect',
    coverPhotoId: null,
    archived: false,
    endedAt: null,
    endReason: null,
    createdAt: s.createdAt,
    order: i,
  }));
}

function seedInto(
  species: Table<PlantSpecies, string>,
  batches: Table<PlantBatch, string>,
  events: Table<GardenEvent, string>,
  settings: Table<AppSettings, string>,
) {
  const now = Date.now();
  const bs = seedBatches();
  species.bulkPut(SEED_SPECIES);
  batches.bulkPut(bs);
  events.bulkPut(
    bs.map((b) => ({
      id: `ev-sown-${b.id}`,
      batchId: b.id,
      type: 'stage' as const,
      occurredAt: b.stageStartedAt,
      recordedAt: now,
      details: { stage: 'sown' as const },
      notes: 'بذرة مزروعة — انتظار الإنبات',
      active: 1 as const,
    })),
  );
  settings.put({ ...DEFAULT_SETTINGS, schemaSeededAt: now });
}

export let db = new HadiqatiDB();

/** للاختبارات فقط */
export function resetDb(name = 'hadiqati') {
  db.close();
  db = new HadiqatiDB(name);
  return db;
}

export async function getSettings(): Promise<AppSettings> {
  const s = await db.settings.get('app');
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* غير مدعوم */
  }
  return null;
}
