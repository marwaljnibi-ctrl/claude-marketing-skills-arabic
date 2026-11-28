import { describe, expect, it } from 'vitest';
import { addDays, dayNumber, dayOrdinal, localToMs, toDateKey, ageLabel } from '../src/lib/date';
import { evaluateCare, fertilizerRule } from '../src/engine/care';
import { wateringAdvice } from '../src/engine/watering';
import { evaluateTemperature } from '../src/engine/temperature';
import { buildGardenDay } from '../src/engine/today';
import { buildIcs } from '../src/engine/ics';
import { SEED_SPECIES } from '../src/data/species';
import { seedBatches, DEFAULT_SETTINGS } from '../src/db/db';
import type { GardenEvent, PlantBatch, StageId } from '../src/db/types';

const sp = (id: string) => SEED_SPECIES.find((s) => s.id === id)!;
const batch = (id = 'geranium-white', patch: Partial<PlantBatch> = {}): PlantBatch => ({ ...seedBatches().find((b) => b.speciesId === id)!, ...patch });
let n = 0;
const ev = (batchId: string, type: GardenEvent['type'], at: number, details: GardenEvent['details'] = {}): GardenEvent =>
  ({ id: `e${n++}`, batchId, type, occurredAt: at, recordedAt: at, details, active: 1 });
const at = (k: string, t = '10:00') => localToMs(k, t);
const base = { settings: DEFAULT_SETTINGS };

describe('التاريخ المحلي (Asia/Dubai)', () => {
  it('يوم الزراعة هو اليوم الأول', () => {
    expect(dayNumber('2026-11-28', '2026-11-28')).toBe(1);
    expect(dayNumber('2026-11-28', '2026-12-06')).toBe(9);
    expect(dayOrdinal(1)).toBe('اليوم الأول');
    expect(dayOrdinal(2)).toBe('اليوم الثاني');
    expect(dayOrdinal(25)).toBe('اليوم 25');
  });
  it('لا يتغير اليوم بسبب UTC: 28 نوفمبر 01:00 دبي = 27 نوفمبر UTC', () => {
    const ms = Date.UTC(2026, 10, 27, 21, 0); // 01:00 في دبي يوم 28
    expect(toDateKey(ms)).toBe('2026-11-28');
    expect(toDateKey(Date.UTC(2026, 10, 28, 19, 59))).toBe('2026-11-28'); // 23:59 دبي
    expect(toDateKey(Date.UTC(2026, 10, 28, 20, 0))).toBe('2026-11-29');
  });
  it('العمر يتحدث مع تغيّر التاريخ', () => {
    expect(ageLabel(1)).toBe('زُرعت اليوم');
    expect(ageLabel(2)).toBe('منذ يوم واحد');
    expect(ageLabel(15)).toBe('أسبوعان');
    expect(addDays('2026-11-28', 4)).toBe('2026-12-02');
  });
});

describe('محرك العناية', () => {
  it('لا تنتقل المرحلة تلقائيًا مع مرور الأيام', () => {
    const b = batch();
    const r = evaluateCare({ ...base, species: sp('geranium-white'), batch: b, events: [], today: '2027-03-01', now: at('2027-03-01') });
    expect(b.currentStage).toBe('sown');
    expect(r.germinationDelayed).toBe(true);
    expect(r.warnings.some((w) => w.text.includes('الإنبات متأخر عن التوقع'))).toBe(true);
    expect(r.tasks.find((t) => t.kind === 'stage-check')?.stage).toBe('sprouted');
  });
  it('لا يظهر تسميد للبذرة المزروعة حديثًا', () => {
    const r = evaluateCare({ ...base, species: sp('vinca-tattoo-raspberry'), batch: batch('vinca-tattoo-raspberry'), events: [], today: '2026-11-28', now: at('2026-11-28') });
    expect(r.tasks.some((t) => t.kind === 'fertilize-review')).toBe(false);
    expect(r.fertilizer.allowed).toBe(false);
    expect(r.noAction).toContain('لا حاجة إلى التسميد الآن');
  });
  it('مهام الإنبات: رطوبة صباحية + حرارة الوسط، ومهمة مسائية بعد 18:00', () => {
    const morning = evaluateCare({ ...base, species: sp('geranium-white'), batch: batch(), events: [], today: '2026-11-28', now: at('2026-11-28', '10:30') });
    expect(morning.tasks.filter((t) => t.kind === 'moisture').map((t) => t.slot)).toEqual(['am']);
    expect(morning.tasks.some((t) => t.kind === 'temperature')).toBe(true);
    const evening = evaluateCare({ ...base, species: sp('geranium-white'), batch: batch(), events: [], today: '2026-11-28', now: at('2026-11-28', '20:10') });
    expect(evening.tasks.filter((t) => t.kind === 'moisture').map((t) => t.slot)).toEqual(['am', 'pm']);
  });
  it('الإمباتينس وحدها تحصل على فحص ضوء الإنبات', () => {
    const imp = evaluateCare({ ...base, species: sp('impatiens-solarscape'), batch: batch('impatiens-solarscape'), events: [], today: '2026-11-28', now: at('2026-11-28') });
    const ger = evaluateCare({ ...base, species: sp('geranium-white'), batch: batch(), events: [], today: '2026-11-28', now: at('2026-11-28') });
    expect(imp.tasks.some((t) => t.kind === 'light')).toBe(true);
    expect(ger.tasks.some((t) => t.kind === 'light')).toBe(false);
  });
  it('الرطوبة المسجلة تكمل المهمة وتؤثر في توصية الري', () => {
    const b = batch();
    const e = ev(b.id, 'moisture', at('2026-11-28', '10:05'), { moisture: 'moist' });
    const r = evaluateCare({ ...base, species: sp('geranium-white'), batch: b, events: [e], today: '2026-11-28', now: at('2026-11-28', '10:10') });
    expect(r.tasks.find((t) => t.kind === 'moisture')!.done).toBe(true);
    expect(r.watering!.title).toBe('لا حاجة إلى الري الآن');
    const dry = evaluateCare({ ...base, species: sp('geranium-white'), batch: b, events: [{ ...e, details: { moisture: 'saturated' } }], today: '2026-11-28', now: at('2026-11-28', '10:10') });
    expect(dry.watering!.action).toBe('drain');
    expect(dry.tasks.some((t) => t.kind === 'drainage' && t.priority === 'attention')).toBe(true);
  });
  it('لا يستنتج الرطوبة من الأيام: بلا فحص تبقى الحالة غير معروفة', () => {
    const a = wateringAdvice({ species: sp('vinca-tattoo-raspberry'), stage: 'sown', lastMoisture: null, lastWater: null, now: Date.now() });
    expect(a.level).toBe('unknown');
    expect(a.title).toBe('الرطوبة لم تُفحص اليوم');
  });
  it('القاعدة تختلف بحسب الصنف بعد الإنبات', () => {
    const m = ev('x', 'moisture', 1000, { moisture: 'drying' });
    const v = wateringAdvice({ species: sp('vinca-tattoo-raspberry'), stage: 'cotyledons', lastMoisture: m, lastWater: null, now: 2000 });
    const i = wateringAdvice({ species: sp('impatiens-solarscape'), stage: 'cotyledons', lastMoisture: m, lastWater: null, now: 2000 });
    expect(v.action).toBe('none');
    expect(i.action).toBe('water');
  });
  it('قراءة حرارة خارج النطاق تعطي تنبيهًا، وتصبح مستمرة بعد قراءتين', () => {
    const s = sp('vinca-tattoo-raspberry');
    const r1 = ev('x', 'temperature', 2000, { valueC: 20, tempKind: 'medium' });
    const a = evaluateTemperature({ species: s, stage: 'sown', reading: r1, previous: null, now: 3000 });
    expect(a.status).toBe('low');
    expect(a.delta).toBe(4);
    expect(a.persistent).toBe(false);
    const b2 = evaluateTemperature({ species: s, stage: 'sown', reading: r1, previous: ev('x', 'temperature', 1000, { valueC: 21, tempKind: 'medium' }), now: 3000 });
    expect(b2.persistent).toBe(true);
    const ok = evaluateTemperature({ species: s, stage: 'sown', reading: ev('x', 'temperature', 2000, { valueC: 25, tempKind: 'medium' }), previous: null, now: 3000 });
    expect(ok.message).toBe('الحرارة ضمن النطاق المناسب');
  });
  it('لا تختلط حرارة الهواء بحرارة الوسط أثناء الإنبات', () => {
    const air = evaluateTemperature({ species: sp('vinca-tattoo-raspberry'), stage: 'sown', reading: ev('x', 'temperature', 1, { valueC: 18, tempKind: 'air' }), previous: null, now: 2 });
    expect(air.status).toBe('reference');
    const b = batch('vinca-tattoo-raspberry');
    const r = evaluateCare({ ...base, species: sp('vinca-tattoo-raspberry'), batch: b, events: [ev(b.id, 'temperature', at('2026-11-28'), { valueC: 18, tempKind: 'air' })], today: '2026-11-28', now: at('2026-11-28', '11:00') });
    expect(r.temperature.medium).toBeNull();
    expect(r.tasks.find((t) => t.kind === 'temperature')!.done).toBe(false); // قراءة الهواء لا تكمل مهمة الوسط
  });
  it('التسميد بعد النقل يراعي التربة المسمدة', () => {
    const tr = (soilHasFertilizer: boolean | null, stage: StageId = 'transplanted') => batch('geranium-white', { currentStage: stage, stageStartedAt: at('2027-01-10'), transplant: { soilHasFertilizer } });
    expect(fertilizerRule({ stage: 'transplanted', batch: tr(true), lastFertilize: null, today: '2027-01-25' }).review).toBe(false);
    expect(fertilizerRule({ stage: 'transplanted', batch: tr(null), lastFertilize: null, today: '2027-01-12' }).askSoil).toBe(true);
    expect(fertilizerRule({ stage: 'transplanted', batch: tr(false), lastFertilize: null, today: '2027-01-20' }).review).toBe(true);
    expect(fertilizerRule({ stage: 'true-leaves', batch: batch(), lastFertilize: ev('x', 'fertilize', at('2027-01-01'), {}), today: '2027-01-05' }).review).toBe(false);
    expect(fertilizerRule({ stage: 'cotyledons', batch: batch(), lastFertilize: null, today: '2027-01-05' }).allowed).toBe(false);
  });
  it('توليد المهام idempotent: المعرفات حتمية', () => {
    const args = { ...base, species: sp('geranium-white'), batch: batch(), events: [], today: '2026-11-29', now: at('2026-11-29') };
    expect(evaluateCare(args).tasks.map((t) => t.id)).toEqual(evaluateCare(args).tasks.map((t) => t.id));
  });
  it('تجميع المهام بين الزهور: 3 مهام في اليوم الأول', () => {
    const bs = seedBatches();
    const day = buildGardenDay({ batches: bs, species: new Map(SEED_SPECIES.map((s) => [s.id, s])), events: [], photos: [], taskStates: [], customTasks: [], settings: DEFAULT_SETTINGS, today: '2026-11-28', now: at('2026-11-28', '10:30') });
    expect(day.openCount).toBe(3);
    const moist = day.checks.find((g) => g.kind === 'moisture')!;
    expect(moist.batchIds).toHaveLength(5);
  });
});

describe('تصدير التقويم ICS', () => {
  it('يحتوي فحوصًا متكررة وتوقعات موسومة', () => {
    const text = buildIcs({ batches: seedBatches(), species: new Map(SEED_SPECIES.map((s) => [s.id, s])), settings: DEFAULT_SETTINGS, today: '2026-11-28', opts: { checks: true, forecasts: true, days: 14 }, stamp: 0 });
    expect(text).toContain('BEGIN:VCALENDAR');
    expect(text).toContain('RRULE:FREQ=DAILY;UNTIL=20261212');
    expect(text).toContain('DTSTART;TZID=Asia/Dubai:20261128T100000');
    expect(text).toContain('BEGIN:VALARM');
    expect(text.match(/SUMMARY:توقع/g)!.length).toBe(10);
  });
});
