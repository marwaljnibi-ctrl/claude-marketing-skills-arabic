import type { DateKey } from '../lib/date';

export type StageId =
  | 'sown'
  | 'sprouted'
  | 'cotyledons'
  | 'true-leaves'
  | 'seedling-ready'
  | 'transplanted'
  | 'established'
  | 'bud'
  | 'first-flower'
  | 'flowering';

export type Confidence = 'verified' | 'general' | 'home-estimate' | 'unconfirmed';
export type Moisture = 'saturated' | 'moist' | 'drying' | 'dry';
export type TempKind = 'medium' | 'air';
export type LightLevel = 'indirect' | 'morning-sun' | 'direct-sun' | 'grow-light' | 'low';
export type PlantFamily = 'geranium' | 'vinca' | 'impatiens' | 'other';
export type FlowerArtKey = 'geranium' | 'vinca' | 'impatiens' | 'generic';

export interface Range { min: number; max: number }

export interface Source {
  title: string;
  url?: string;
  kind: Confidence;
  checkedAt?: DateKey;
  note?: string;
}

export interface PlantSpecies {
  id: string;
  arabicName: string;
  englishName: string;
  scientificName: string;
  cultivar?: string;
  manufacturer?: string;
  family: PlantFamily;
  art: FlowerArtKey;
  /** لون الزهرة المتوقعة */
  petal: string;
  petalDeep: string;
  tint: string; // لون الخلفية الباستيل
  germTempC: Range;
  germDays: Range;
  growTempC: Range;
  /** نافذة الإزهار: إما أيام من الزراعة أو تواريخ تقريبية */
  flowerDays?: Range;
  flowerWindow?: { from: DateKey; to: DateKey };
  germNeedsLight: boolean | null;
  notes: string[];
  confidence: Confidence;
  sources: Source[];
  custom?: boolean;
  createdAt: number;
}

export interface TransplantInfo {
  potSize?: string;
  soil?: string;
  soilHasFertilizer?: boolean | null;
}

export interface PlantBatch {
  id: string;
  speciesId: string;
  customName?: string;
  sowingDate: DateKey;
  seedCount?: number | null;
  germinatedCount: number;
  firstGerminationAt?: number | null;
  germCountUpdatedAt?: number | null;
  currentStage: StageId;
  stageStartedAt: number;
  location: string;
  medium: string;
  light?: LightLevel;
  coverPhotoId?: string | null;
  transplant?: TransplantInfo;
  archived: boolean;
  endedAt?: number | null;
  endReason?: string | null;
  createdAt: number;
  order: number;
}

export type EventType =
  | 'stage'
  | 'water'
  | 'moisture'
  | 'temperature'
  | 'fertilize'
  | 'light'
  | 'photo'
  | 'note'
  | 'problem'
  | 'recovery'
  | 'germ-count'
  | 'transplant'
  | 'end';

export interface EventDetails {
  stage?: StageId;
  moisture?: Moisture;
  valueC?: number;
  tempKind?: TempKind;
  method?: string;
  amount?: string;
  product?: string;
  concentration?: string;
  light?: LightLevel;
  hours?: number;
  count?: number;
  potSize?: string;
  soil?: string;
  soilHasFertilizer?: boolean | null;
  reason?: string;
}

export interface GardenEvent {
  id: string;
  batchId: string;
  type: EventType;
  occurredAt: number;
  recordedAt: number;
  details: EventDetails;
  notes?: string;
  photoIds?: string[];
  /** التراجع لا يحذف السجل: يعلّمه فقط */
  undoneAt?: number | null;
  editedAt?: number | null;
  /** 0/1 لفهرسة Dexie */
  active: 0 | 1;
}

export interface Photo {
  id: string;
  batchId: string;
  eventId?: string | null;
  capturedAt: number;
  createdAt: number;
  blob: Blob;
  thumb: Blob;
  width: number;
  height: number;
  caption?: string;
}

export type TaskStatus = 'done' | 'snoozed' | 'dismissed' | 'open';

/** حالة المهام المولّدة: المعرّف حتمي => التوليد idempotent */
export interface TaskState {
  id: string; // `${ruleKey}|${dateKey}|${slot}`
  ruleKey: string;
  dateKey: DateKey;
  status: TaskStatus;
  completedAt?: number | null;
  snoozedUntil?: number | null;
  result?: string;
}

/** مهام يدوية (مثلًا من اقتراح المساعد بعد موافقتك) */
export interface CustomTask {
  id: string;
  batchId: string;
  title: string;
  body?: string;
  dueDate: DateKey;
  status: 'open' | 'done';
  completedAt?: number | null;
  source: 'assistant' | 'user';
  createdAt: number;
}

export interface Experiment {
  id: string;
  name: string;
  batchIds: string[];
  hypothesis?: string;
  notes?: string;
  conclusion?: string;
  archived: boolean;
  createdAt: number;
}

export interface AppSettings {
  id: 'app';
  timezone: string;
  morningTime: string; // HH:MM
  eveningTime: string;
  quietStart: string;
  quietEnd: string;
  photoReminder: boolean;
  photoEveryDays: number;
  remindersEnabled: boolean;
  tempUnit: 'C' | 'F';
  aiDailyLimit: number;
  aiAccessToken?: string;
  lastBackupAt?: number | null;
  backupReminderDays: number;
  reduceMotion?: boolean;
  schemaSeededAt: number;
}

export interface AiUsage {
  id: DateKey;
  count: number;
}
