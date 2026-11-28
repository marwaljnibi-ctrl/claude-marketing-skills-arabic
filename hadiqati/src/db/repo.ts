import { db } from './db';
import type {
  CustomTask, EventDetails, EventType, Experiment, GardenEvent, LightLevel, Moisture, Photo, PlantBatch,
  PlantSpecies, StageId, TaskState, TempKind,
} from './types';
import { stageIndex } from '../data/stages';
import { localToMs, todayKey } from '../lib/date';

export const uid = (p = 'id') =>
  `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** يعيد حساب الحالة المشتقة للدفعة من سجل الأحداث الفعّالة (المصدر الوحيد للحقيقة) */
export async function recomputeBatch(batchId: string): Promise<PlantBatch | undefined> {
  const batch = await db.batches.get(batchId);
  if (!batch) return;
  const evs = (await db.events.where('batchId').equals(batchId).toArray())
    .filter((e) => e.active === 1)
    .sort((a, b) => a.occurredAt - b.occurredAt);

  const stageEvs = evs.filter((e) => e.type === 'stage' && e.details.stage);
  let current: GardenEvent | undefined;
  for (const e of stageEvs) {
    if (!current || stageIndex(e.details.stage!) >= stageIndex(current.details.stage!)) current = e;
  }
  const sprouted = stageEvs.filter((e) => e.details.stage === 'sprouted');
  const counts = evs.filter((e) => (e.type === 'germ-count' || (e.type === 'stage' && e.details.stage === 'sprouted')) && typeof e.details.count === 'number');
  const lastCount = counts[counts.length - 1];
  const transplant = [...stageEvs].reverse().find((e) => e.details.stage === 'transplanted');
  const end = [...evs].reverse().find((e) => e.type === 'end');

  const next: PlantBatch = {
    ...batch,
    currentStage: (current?.details.stage ?? 'sown') as StageId,
    stageStartedAt: current?.occurredAt ?? batch.stageStartedAt,
    firstGerminationAt: sprouted[0]?.occurredAt ?? null,
    germinatedCount: lastCount ? lastCount.details.count! : sprouted.length ? 1 : 0,
    germCountUpdatedAt: lastCount?.occurredAt ?? (sprouted[0]?.occurredAt ?? null),
    transplant: transplant
      ? { potSize: transplant.details.potSize, soil: transplant.details.soil, soilHasFertilizer: transplant.details.soilHasFertilizer ?? null }
      : undefined,
    endedAt: end?.occurredAt ?? null,
    endReason: end?.details.reason ?? null,
  };
  await db.batches.put(next);
  return next;
}

interface AddEventInput {
  batchId: string;
  type: EventType;
  occurredAt?: number;
  details?: EventDetails;
  notes?: string;
  photoIds?: string[];
}

export async function addEvent(input: AddEventInput): Promise<GardenEvent> {
  const now = Date.now();
  const ev: GardenEvent = {
    id: uid('ev'),
    batchId: input.batchId,
    type: input.type,
    occurredAt: input.occurredAt ?? now,
    recordedAt: now,
    details: input.details ?? {},
    notes: input.notes?.trim() || undefined,
    photoIds: input.photoIds,
    active: 1,
    undoneAt: null,
  };
  await db.events.add(ev);
  if (['stage', 'germ-count', 'end'].includes(ev.type)) await recomputeBatch(ev.batchId);
  return ev;
}

export async function addEventToMany(batchIds: string[], input: Omit<AddEventInput, 'batchId'>) {
  const out: GardenEvent[] = [];
  await db.transaction('rw', db.events, db.batches, async () => {
    for (const id of batchIds) out.push(await addEvent({ ...input, batchId: id }));
  });
  return out;
}

/** تأكيد الوصول لمرحلة — لا يحدث أبدًا تلقائيًا */
export async function confirmStage(
  batchId: string, stage: StageId, opts: { occurredAt?: number; notes?: string; count?: number; extra?: EventDetails } = {},
) {
  return db.transaction('rw', db.events, db.batches, () =>
    addEvent({
      batchId, type: 'stage', occurredAt: opts.occurredAt, notes: opts.notes,
      details: { stage, ...(opts.count != null ? { count: opts.count } : {}), ...(opts.extra ?? {}) },
    }),
  );
}

export async function updateGermCount(batchId: string, count: number, occurredAt?: number) {
  return db.transaction('rw', db.events, db.batches, () =>
    addEvent({ batchId, type: 'germ-count', occurredAt, details: { count } }),
  );
}

/** تراجع لطيف: لا حذف، فقط تعليم الحدث بأنه مُلغى */
export async function undoEvent(eventId: string) {
  await db.transaction('rw', db.events, db.batches, async () => {
    const ev = await db.events.get(eventId);
    if (!ev) return;
    await db.events.update(eventId, { active: 0, undoneAt: Date.now() });
    await recomputeBatch(ev.batchId);
  });
}

export async function restoreEvent(eventId: string) {
  await db.transaction('rw', db.events, db.batches, async () => {
    const ev = await db.events.get(eventId);
    if (!ev) return;
    await db.events.update(eventId, { active: 1, undoneAt: null });
    await recomputeBatch(ev.batchId);
  });
}

export async function editEvent(eventId: string, patch: { occurredAt?: number; notes?: string; details?: EventDetails }) {
  await db.transaction('rw', db.events, db.batches, async () => {
    const ev = await db.events.get(eventId);
    if (!ev) return;
    await db.events.update(eventId, {
      ...(patch.occurredAt != null ? { occurredAt: patch.occurredAt } : {}),
      ...(patch.notes != null ? { notes: patch.notes } : {}),
      ...(patch.details ? { details: { ...ev.details, ...patch.details } } : {}),
      editedAt: Date.now(),
    });
    await recomputeBatch(ev.batchId);
  });
}

export const recordMoisture = (batchIds: string[], moisture: Moisture, occurredAt?: number, notes?: string) =>
  addEventToMany(batchIds, { type: 'moisture', occurredAt, details: { moisture }, notes });

export const recordTemperature = (batchIds: string[], valueC: number, tempKind: TempKind, occurredAt?: number) =>
  addEventToMany(batchIds, { type: 'temperature', occurredAt, details: { valueC, tempKind } });

export const recordWater = (batchIds: string[], d: { method?: string; amount?: string; notes?: string; occurredAt?: number }) =>
  addEventToMany(batchIds, { type: 'water', occurredAt: d.occurredAt, details: { method: d.method, amount: d.amount }, notes: d.notes });

export const recordFertilize = (batchIds: string[], d: { product: string; concentration?: string; amount?: string; notes?: string; occurredAt?: number }) =>
  addEventToMany(batchIds, { type: 'fertilize', occurredAt: d.occurredAt, details: { product: d.product, concentration: d.concentration, amount: d.amount }, notes: d.notes });

export async function recordLight(batchIds: string[], light: LightLevel, hours?: number, occurredAt?: number) {
  await addEventToMany(batchIds, { type: 'light', occurredAt, details: { light, hours } });
  await db.batches.where('id').anyOf(batchIds).modify({ light });
}

export async function recordTransplant(
  batchId: string,
  d: { occurredAt?: number; potSize?: string; soil?: string; soilHasFertilizer?: boolean | null; notes?: string; photoIds?: string[] },
) {
  const ev = await confirmStage(batchId, 'transplanted', {
    occurredAt: d.occurredAt, notes: d.notes,
    extra: { potSize: d.potSize, soil: d.soil, soilHasFertilizer: d.soilHasFertilizer ?? null },
  });
  if (d.photoIds?.length) await db.events.update(ev.id, { photoIds: d.photoIds });
  await db.batches.update(batchId, { location: d.potSize ? `أصيص ${d.potSize}` : 'أصيص', medium: d.soil || 'تربة أصص' });
  return ev;
}

export const addNote = (batchId: string, type: 'note' | 'problem' | 'recovery', notes: string, occurredAt?: number, photoIds?: string[]) =>
  addEvent({ batchId, type, notes, occurredAt, photoIds });

export async function endBatch(batchId: string, reason: string) {
  return db.transaction('rw', db.events, db.batches, () => addEvent({ batchId, type: 'end', details: { reason }, notes: reason }));
}

export async function setArchived(batchId: string, archived: boolean) {
  await db.batches.update(batchId, { archived });
}

export async function addBatch(input: {
  speciesId: string; sowingDate: string; customName?: string; seedCount?: number | null; location?: string; medium?: string;
}) {
  const id = uid('batch');
  const order = (await db.batches.count()) + 1;
  const sownAt = localToMs(input.sowingDate, '09:00');
  const batch: PlantBatch = {
    id, speciesId: input.speciesId, customName: input.customName?.trim() || undefined, sowingDate: input.sowingDate,
    seedCount: input.seedCount ?? null, germinatedCount: 0, currentStage: 'sown', stageStartedAt: sownAt,
    location: input.location || 'صينية الإنبات', medium: input.medium || 'Vermiculite', light: 'indirect',
    archived: false, createdAt: Date.now(), order,
  };
  await db.transaction('rw', db.batches, db.events, async () => {
    await db.batches.add(batch);
    await addEvent({ batchId: id, type: 'stage', occurredAt: sownAt, details: { stage: 'sown' }, notes: 'بذرة مزروعة — انتظار الإنبات' });
  });
  return id;
}

export async function updateBatch(batchId: string, patch: Partial<Pick<PlantBatch, 'customName' | 'seedCount' | 'location' | 'medium' | 'sowingDate'>>) {
  await db.batches.update(batchId, patch);
}

export async function addSpecies(s: Omit<PlantSpecies, 'id' | 'createdAt' | 'custom'>) {
  const id = uid('sp');
  await db.species.add({ ...s, id, custom: true, createdAt: Date.now() });
  return id;
}

export async function updateSpecies(id: string, patch: Partial<PlantSpecies>) {
  await db.species.update(id, patch);
}

// ———— الصور ————

export interface ProcessedImage { blob: Blob; thumb: Blob; width: number; height: number }

export async function processImage(file: Blob, maxSide = 2400, thumbSide = 520): Promise<ProcessedImage> {
  const bitmap = await createImageBitmap(file);
  const draw = async (side: number, q: number) => {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('تعذّر معالجة الصورة'))), 'image/jpeg', q));
    return { blob, w, h };
  };
  const full = await draw(maxSide, 0.88);
  const th = await draw(thumbSide, 0.78);
  bitmap.close?.();
  return { blob: full.blob, thumb: th.blob, width: full.w, height: full.h };
}

export async function addPhoto(
  batchId: string, img: ProcessedImage, opts: { capturedAt?: number; caption?: string; eventId?: string; asEvent?: boolean } = {},
) {
  const id = uid('ph');
  const capturedAt = opts.capturedAt ?? Date.now();
  const photo: Photo = {
    id, batchId, eventId: opts.eventId ?? null, capturedAt, createdAt: Date.now(),
    blob: img.blob, thumb: img.thumb, width: img.width, height: img.height, caption: opts.caption,
  };
  await db.transaction('rw', db.photos, db.events, db.batches, async () => {
    await db.photos.add(photo);
    if (opts.asEvent !== false && !opts.eventId) {
      const ev = await addEvent({ batchId, type: 'photo', occurredAt: capturedAt, photoIds: [id], notes: opts.caption });
      await db.photos.update(id, { eventId: ev.id });
    } else if (opts.eventId) {
      const ev = await db.events.get(opts.eventId);
      if (ev) await db.events.update(ev.id, { photoIds: [...(ev.photoIds ?? []), id] });
    }
  });
  return id;
}

export async function deletePhoto(photoId: string) {
  await db.transaction('rw', db.photos, db.events, db.batches, async () => {
    const p = await db.photos.get(photoId);
    if (!p) return;
    await db.photos.delete(photoId);
    if (p.eventId) {
      const ev = await db.events.get(p.eventId);
      if (ev) {
        const left = (ev.photoIds ?? []).filter((x) => x !== photoId);
        if (ev.type === 'photo' && left.length === 0 && !ev.notes) await db.events.delete(ev.id);
        else await db.events.update(ev.id, { photoIds: left });
      }
    }
    const b = await db.batches.get(p.batchId);
    if (b?.coverPhotoId === photoId) await db.batches.update(b.id, { coverPhotoId: null });
  });
}

export async function setCover(batchId: string, photoId: string | null) {
  await db.batches.update(batchId, { coverPhotoId: photoId });
}

export async function updateCaption(photoId: string, caption: string) {
  await db.photos.update(photoId, { caption });
}

// ———— المهام ————

export async function setTaskState(id: string, ruleKey: string, dateKey: string, status: TaskState['status'], extra: Partial<TaskState> = {}) {
  await db.taskStates.put({ id, ruleKey, dateKey, status, completedAt: status === 'done' ? Date.now() : null, ...extra });
}

export async function clearTaskState(id: string) {
  await db.taskStates.delete(id);
}

export async function addCustomTask(t: Omit<CustomTask, 'id' | 'createdAt' | 'status'>) {
  const id = uid('ct');
  await db.customTasks.add({ ...t, id, status: 'open', createdAt: Date.now() });
  return id;
}

export async function completeCustomTask(id: string, done = true) {
  await db.customTasks.update(id, { status: done ? 'done' : 'open', completedAt: done ? Date.now() : null });
}

// ———— التجارب ————

export async function saveExperiment(e: Omit<Experiment, 'id' | 'createdAt' | 'archived'> & { id?: string; archived?: boolean }) {
  const id = e.id ?? uid('exp');
  const prev = e.id ? await db.experiments.get(e.id) : undefined;
  await db.experiments.put({ archived: false, createdAt: prev?.createdAt ?? Date.now(), ...prev, ...e, id });
  return id;
}

export async function deleteExperiment(id: string) {
  await db.experiments.delete(id);
}

// ———— المساعد ————

export async function aiUsedToday(): Promise<number> {
  return (await db.aiUsage.get(todayKey()))?.count ?? 0;
}

export async function incrementAiUsage() {
  const k = todayKey();
  const cur = (await db.aiUsage.get(k))?.count ?? 0;
  await db.aiUsage.put({ id: k, count: cur + 1 });
}
