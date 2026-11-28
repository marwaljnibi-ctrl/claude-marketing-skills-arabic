/**
 * محرك العناية — قواعد محلية بالكامل، بلا إنترنت وبلا ذكاء اصطناعي.
 * المدخلات: الصنف + الدفعة + سجل الأحداث الفعّالة + اليوم + الإعدادات.
 * المخرجات: مهام اليوم، تحذيرات، ما يُتجنب، توقعات، وحالة القياسات.
 * المرحلة لا تُستنتج من الأيام أبدًا: تُقرأ من batch.currentStage المؤكدة.
 */
import type {
  AppSettings, GardenEvent, LightLevel, Moisture, PlantBatch, PlantSpecies, StageId, TaskState,
} from '../db/types';
import { stageDef, nextStage, stageIndex } from '../data/stages';
import type { Phase } from '../data/care';
import { addDays, dayNumber, diffDays, localMinutes, localToMs, toDateKey, type DateKey } from '../lib/date';
import { evaluateTemperature, type TempAssessment } from './temperature';
import { wateringAdvice, type WateringAdvice } from './watering';

export type TaskKind =
  | 'moisture' | 'temperature' | 'light' | 'photo' | 'stage-check' | 'germ-count' | 'fertilize-review'
  | 'transplant-review' | 'water' | 'drainage' | 'stretch-check' | 'soil-fertilizer' | 'ventilation' | 'custom';

export type Slot = 'am' | 'pm' | 'day';

export interface CareTask {
  /** مفتاح القاعدة لكل دفعة */
  ruleKey: string;
  /** معرّف المثيل اليومي — حتمي، لذلك التوليد idempotent */
  id: string;
  /** مفتاح لتجميع المهام المتشابهة بين الزهور */
  group: string;
  kind: TaskKind;
  priority: 'attention' | 'check';
  slot: Slot;
  batchId: string;
  title: string;
  body?: string;
  /** هل اكتملت بقياس مسجل أو بحالة محفوظة */
  done: boolean;
  doneNote?: string;
  /** للمهام المرتبطة بمرحلة */
  stage?: StageId;
}

export interface Expectation {
  kind: 'germination' | 'flowering' | 'next-stage';
  label: string;
  from?: DateKey;
  to?: DateKey;
  confidence: PlantSpecies['confidence'];
  note?: string;
}

export interface CareReport {
  day: number;
  phase: Phase;
  tasks: CareTask[];
  warnings: { level: 'attention' | 'info'; text: string }[];
  avoid: string[];
  noAction: string[];
  expected: Expectation[];
  germinationDelayed: boolean;
  watering: WateringAdvice | null;
  temperature: { medium: TempAssessment | null; air: TempAssessment | null };
  lastMoisture: GardenEvent | null;
  lastWater: GardenEvent | null;
  lastFertilize: GardenEvent | null;
  lastPhotoAt: number | null;
  lastLight: LightLevel | null;
  fertilizer: { allowed: boolean; message: string };
}

export interface CareInput {
  species: PlantSpecies;
  batch: PlantBatch;
  events: GardenEvent[]; // أحداث هذه الدفعة
  photoTimes?: number[];
  today: DateKey;
  now: number;
  settings: Pick<AppSettings, 'eveningTime' | 'morningTime' | 'photoReminder' | 'photoEveryDays'>;
  taskStates?: Map<string, TaskState>;
}

const latest = (evs: GardenEvent[], pred: (e: GardenEvent) => boolean) => {
  let r: GardenEvent | null = null;
  for (const e of evs) if (pred(e) && (!r || e.occurredAt > r.occurredAt)) r = e;
  return r;
};

/** بداية الفترة المسائية: قبل موعد التذكير المسائي بساعتين */
export function pmStartMinutes(eveningTime: string) {
  const [h, m] = eveningTime.split(':').map(Number);
  return Math.max(12 * 60, h * 60 + m - 120);
}

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function taskId(ruleKey: string, dateKey: DateKey, slot: Slot) {
  return `${ruleKey}|${dateKey}|${slot}`;
}

export function evaluateCare(input: CareInput): CareReport {
  const { species, batch, today, now, settings } = input;
  const events = input.events.filter((e) => e.active === 1 && e.batchId === batch.id);
  const states = input.taskStates ?? new Map<string, TaskState>();
  const stage = batch.currentStage;
  const sd = stageDef(stage);
  const phase = sd.phase;
  const day = dayNumber(batch.sowingDate, today);
  const daysInStage = diffDays(toDateKey(batch.stageStartedAt), today);
  const ended = !!batch.endedAt;

  const lastMoisture = latest(events, (e) => e.type === 'moisture');
  const lastWater = latest(events, (e) => e.type === 'water');
  const lastFertilize = latest(events, (e) => e.type === 'fertilize');
  const lastLightEv = latest(events, (e) => e.type === 'light');
  const photoTimes = [
    ...(input.photoTimes ?? []),
    ...events.filter((e) => e.type === 'photo').map((e) => e.occurredAt),
  ];
  const lastPhotoAt = photoTimes.length ? Math.max(...photoTimes) : null;

  const tasks: CareTask[] = [];
  const warnings: CareReport['warnings'] = [];
  const avoid: string[] = [];
  const noAction: string[] = [];
  const expected: Expectation[] = [];

  const pmStart = pmStartMinutes(settings.eveningTime);
  const nowMin = localMinutes(now);
  const isPm = nowMin >= pmStart;
  const pmStartMs = localToMs(today, hhmm(pmStart));
  const dayStartMs = localToMs(today, '00:00');
  const hasEventIn = (type: GardenEvent['type'], from: number, to: number, pred: (e: GardenEvent) => boolean = () => true) =>
    events.some((e) => e.type === type && e.occurredAt >= from && e.occurredAt < to && pred(e));

  const push = (t: Omit<CareTask, 'id' | 'done' | 'batchId'> & { doneByEvent?: boolean; doneNote?: string }) => {
    const id = taskId(t.ruleKey, today, t.slot);
    const st = states.get(id);
    if (st?.status === 'dismissed') return;
    if (st?.status === 'snoozed' && st.snoozedUntil && st.snoozedUntil > now) return;
    const { doneByEvent, ...rest } = t;
    tasks.push({ ...rest, id, batchId: batch.id, done: !!doneByEvent || st?.status === 'done', doneNote: st?.result ?? t.doneNote });
  };

  // ——— التوقعات (منفصلة تمامًا عن الواقع المسجل) ———
  const germFrom = addDays(batch.sowingDate, species.germDays.min - 1);
  const germTo = addDays(batch.sowingDate, species.germDays.max - 1);
  if (stage === 'sown') {
    expected.push({ kind: 'germination', label: 'نافذة الإنبات المتوقعة', from: germFrom, to: germTo, confidence: 'home-estimate' });
  }
  if (stageIndex(stage) < stageIndex('first-flower')) {
    if (species.flowerDays) {
      expected.push({
        kind: 'flowering', label: 'الإزهار المتوقع تقريبًا',
        from: addDays(batch.sowingDate, species.flowerDays.min), to: addDays(batch.sowingDate, species.flowerDays.max),
        confidence: species.confidence, note: 'بحسب العبوة — تقدير لا موعد',
      });
    } else if (species.flowerWindow) {
      expected.push({
        kind: 'flowering', label: 'الإزهار المتوقع تقريبًا', from: species.flowerWindow.from, to: species.flowerWindow.to,
        confidence: species.confidence, note: 'نافذة تقريبية من البيانات الأولية',
      });
    }
  }
  const nxt = nextStage(stage);
  if (nxt) expected.push({ kind: 'next-stage', label: `${nxt.name} هو الحدث التالي المتوقع`, confidence: 'general' });

  if (ended) {
    return {
      day, phase, tasks: [], warnings: [], avoid: [], noAction: ['انتهت هذه التجربة — السجل محفوظ'], expected: [],
      germinationDelayed: false, watering: null, temperature: { medium: null, air: null },
      lastMoisture, lastWater, lastFertilize, lastPhotoAt, lastLight: lastLightEv?.details.light ?? batch.light ?? null,
      fertilizer: { allowed: false, message: 'انتهت التجربة' },
    };
  }

  if (day <= 0) {
    return {
      day, phase, tasks: [], warnings: [{ level: 'info', text: 'تبدأ الرحلة يوم الزراعة.' }], avoid: [], noAction: [], expected,
      germinationDelayed: false, watering: null, temperature: { medium: null, air: null },
      lastMoisture, lastWater, lastFertilize, lastPhotoAt, lastLight: batch.light ?? null,
      fertilizer: { allowed: false, message: 'لا تسميد قبل الإنبات' },
    };
  }

  // ——— الرطوبة والري ———
  const watering = wateringAdvice({ species, stage, lastMoisture, lastWater, now });
  const germPhase = stage === 'sown' || stage === 'sprouted';
  const nm = species.arabicName;

  if (germPhase) {
    const amDone = hasEventIn('moisture', dayStartMs, pmStartMs);
    const pmDone = hasEventIn('moisture', pmStartMs, dayStartMs + 86400000);
    push({
      ruleKey: `moisture:${batch.id}`, group: `moisture|${batch.location}|am`, kind: 'moisture', priority: 'check', slot: 'am',
      title: 'فحص رطوبة الوسط', body: 'صباحي', doneByEvent: amDone || (isPm && pmDone),
    });
    if (isPm) {
      push({
        ruleKey: `moisture:${batch.id}`, group: `moisture|${batch.location}|pm`, kind: 'moisture', priority: 'check', slot: 'pm',
        title: 'فحص رطوبة الوسط', body: 'مسائي', doneByEvent: pmDone,
      });
    }
  } else {
    const done = hasEventIn('moisture', dayStartMs, dayStartMs + 86400000);
    push({
      ruleKey: `moisture:${batch.id}`, group: `moisture|${batch.location}|day`, kind: 'moisture', priority: 'check', slot: 'day',
      title: 'فحص الرطوبة قبل الري', doneByEvent: done,
    });
  }

  if (watering) {
    if (watering.level === 'attention') {
      const sinceReading = lastMoisture ? lastMoisture.occurredAt : 0;
      const watered = lastWater && lastWater.occurredAt > sinceReading;
      if (watering.action === 'drain') {
        push({ ruleKey: `drainage:${batch.id}`, group: `drainage|${batch.location}`, kind: 'drainage', priority: 'attention', slot: 'day', title: 'تحقّقي من التصريف', body: watering.text, doneByEvent: false });
      } else if (watering.action === 'water' && !watered) {
        push({ ruleKey: `water:${batch.id}`, group: `water|${batch.location}`, kind: 'water', priority: 'attention', slot: 'day', title: watering.title, body: watering.text, doneByEvent: false });
      }
    } else if (watering.action === 'none') {
      noAction.push(watering.title);
    }
  }

  // ——— الحرارة ———
  const tMedium = latest(events, (e) => e.type === 'temperature' && e.details.tempKind === 'medium');
  const tAir = latest(events, (e) => e.type === 'temperature' && e.details.tempKind === 'air');
  const prevMedium = events
    .filter((e) => e.type === 'temperature' && e.details.tempKind === 'medium' && e !== tMedium)
    .sort((a, b) => b.occurredAt - a.occurredAt)[0];
  const medium = tMedium ? evaluateTemperature({ species, stage, reading: tMedium, previous: prevMedium ?? null, now }) : null;
  const air = tAir ? evaluateTemperature({ species, stage, reading: tAir, previous: null, now }) : null;
  if (medium && medium.status !== 'ok' && medium.fresh) warnings.push({ level: medium.persistent ? 'attention' : 'info', text: medium.message });
  if (air && air.status !== 'ok' && air.status !== 'reference' && air.fresh) warnings.push({ level: 'info', text: air.message });

  if (stage === 'sown') {
    push({
      ruleKey: `temp:${batch.id}`, group: `temp|${batch.location}`, kind: 'temperature', priority: 'check', slot: 'day',
      title: 'تسجيل حرارة الوسط', body: `النطاق \u2066${species.germTempC.min}–${species.germTempC.max}°C\u2069`,
      doneByEvent: hasEventIn('temperature', dayStartMs, dayStartMs + 86400000, (e) => e.details.tempKind === 'medium'),
    });
  }

  // ——— الضوء ———
  if (stage === 'sown' && species.germNeedsLight) {
    push({
      ruleKey: `light:${batch.id}`, group: `light-germ|${batch.id}`, kind: 'light', priority: 'check', slot: 'day',
      title: `التأكد من إضاءة ${nm}`, body: 'ضوء غير مباشر يساعد إنباتها، دون دفن البذور.',
      doneByEvent: hasEventIn('light', dayStartMs, dayStartMs + 86400000),
    });
  }
  if (stage === 'sprouted' || stage === 'cotyledons') {
    push({
      ruleKey: `light:${batch.id}`, group: `light-seedling|${batch.location}`, kind: 'light', priority: 'check', slot: 'day',
      title: 'إضاءة قوية للبادرات', body: 'ضوء ساطع غير حارق يمنع استطالة الساق.',
      doneByEvent: hasEventIn('light', dayStartMs, dayStartMs + 86400000),
    });
  }

  // ——— متابعة المراحل (أسئلة فقط، لا انتقال تلقائي) ———
  let germinationDelayed = false;
  if (stage === 'sown') {
    const dayIdx = day; // اليوم 1 = يوم الزراعة
    if (dayIdx >= species.germDays.min) {
      germinationDelayed = dayIdx > species.germDays.max;
      push({
        ruleKey: `stage-check:${batch.id}:sprouted`, group: `stage-check|sprouted`, kind: 'stage-check', stage: 'sprouted',
        priority: germinationDelayed ? 'attention' : 'check', slot: 'day',
        title: 'هل ظهرت أول بادرة؟', body: germinationDelayed ? 'الإنبات متأخر عن التوقع' : undefined,
      });
    }
    if (germinationDelayed) {
      warnings.push({
        level: 'attention',
        text: `الإنبات متأخر عن التوقع (${species.germDays.min}–${species.germDays.max} يومًا). هذا لا يعني الفشل؛ راجعي حرارة الوسط والرطوبة والضوء، فبعض البذور تحتاج وقتًا أطول في الظروف المنزلية.`,
      });
    }
    avoid.push('لا تسميد قبل الإنبات', 'لا نقل إلى أصيص الآن', 'لا شمس ظهيرة مباشرة على الصينية');
    noAction.push('لا حاجة إلى التسميد الآن');
  }

  if (stage === 'sprouted') {
    if (daysInStage >= 1) {
      push({ ruleKey: `stage-check:${batch.id}:cotyledons`, group: 'stage-check|cotyledons', kind: 'stage-check', stage: 'cotyledons', priority: 'check', slot: 'day', title: 'هل انفتحت الورقتان الفلقيتان؟' });
    }
    const allUp = batch.seedCount != null && batch.germinatedCount >= batch.seedCount;
    if (!allUp && daysInStage % 2 === 1) {
      push({ ruleKey: `germ-count:${batch.id}`, group: `germ-count|${batch.id}`, kind: 'germ-count', priority: 'check', slot: 'day', title: 'هل ظهرت بادرات أخرى؟', body: `المسجّل حتى الآن: ${batch.germinatedCount}` });
    }
  }
  if (stage === 'sprouted' || stage === 'cotyledons') {
    if (daysInStage % 3 === 2) {
      push({ ruleKey: `stretch:${batch.id}`, group: `stretch|${batch.location}`, kind: 'stretch-check', priority: 'check', slot: 'day', title: 'فحص استطالة الساق', body: 'ساق طويلة رفيعة مائلة تعني حاجة لضوء أقوى.' });
    }
    avoid.push('لا سماد مركز للبادرات', 'لا ماء راكد حول الساق');
    noAction.push('لا حاجة إلى التسميد الآن');
  }
  if (stage === 'cotyledons' && daysInStage >= 4) {
    push({ ruleKey: `stage-check:${batch.id}:true-leaves`, group: 'stage-check|true-leaves', kind: 'stage-check', stage: 'true-leaves', priority: 'check', slot: 'day', title: 'هل ظهرت أول ورقة حقيقية؟' });
  }

  // ——— التسميد ———
  const fertilizer = fertilizerRule({ stage, batch, lastFertilize, today });
  if (fertilizer.review) {
    push({
      ruleKey: `fert:${batch.id}`, group: `fert|${stage}`, kind: 'fertilize-review', priority: 'check', slot: 'day',
      title: 'مراجعة الحاجة إلى سماد مخفف', body: fertilizer.message,
    });
  } else if (stageIndex(stage) >= stageIndex('true-leaves')) {
    noAction.push(fertilizer.message);
  }
  if (fertilizer.askSoil) {
    push({ ruleKey: `soil-fert:${batch.id}`, group: `soil-fert|${batch.id}`, kind: 'soil-fertilizer', priority: 'check', slot: 'day', title: 'هل التربة الجديدة تحتوي سمادًا؟', body: 'إجابة واحدة تضبط تذكيرات التسميد.' });
  }

  // ——— النقل ———
  if (stage === 'true-leaves' && daysInStage >= 7 && daysInStage % 3 === 1) {
    push({ ruleKey: `transplant-review:${batch.id}`, group: 'transplant-review', kind: 'transplant-review', priority: 'check', slot: 'day', title: 'مراجعة جاهزية النقل', body: '2–4 أوراق حقيقية، وجذور تمسك الوسط، وساق متماسكة.' });
  }
  if (stage === 'seedling-ready') {
    push({ ruleKey: `transplant-review:${batch.id}`, group: 'transplant-review', kind: 'transplant-review', priority: 'check', slot: 'day', title: 'الشتلة جاهزة — هل نقلتِها؟', stage: 'transplanted' });
  }
  if (stageIndex(stage) < stageIndex('seedling-ready')) avoid.push('لا نقل قبل تماسك الجذور');
  if (stage === 'transplanted' && daysInStage <= 3) {
    push({ ruleKey: `drain-after:${batch.id}`, group: 'drain-after', kind: 'drainage', priority: 'check', slot: 'day', title: 'مراجعة الري والصرف بعد النقل', body: 'تأكدي من خروج الماء الزائد من فتحات الأصيص.' });
  }
  if (stage === 'transplanted' && daysInStage >= 7) {
    push({ ruleKey: `stage-check:${batch.id}:established`, group: 'stage-check|established', kind: 'stage-check', stage: 'established', priority: 'check', slot: 'day', title: 'هل استقرت الشتلة وبدأت تنمو؟' });
  }
  if (stage === 'established' && daysInStage >= 14 && daysInStage % 4 === 0) {
    push({ ruleKey: `stage-check:${batch.id}:bud`, group: 'stage-check|bud', kind: 'stage-check', stage: 'bud', priority: 'check', slot: 'day', title: 'هل ظهر أول برعم؟' });
  }
  if (stage === 'bud' && daysInStage >= 3 && daysInStage % 2 === 1) {
    push({ ruleKey: `stage-check:${batch.id}:first-flower`, group: 'stage-check|first-flower', kind: 'stage-check', stage: 'first-flower', priority: 'check', slot: 'day', title: 'هل تفتحت أول زهرة؟' });
  }

  // ——— الصور (اختياري) ———
  if (settings.photoReminder) {
    const since = lastPhotoAt ? diffDays(toDateKey(lastPhotoAt), today) : day - 1;
    if (since >= settings.photoEveryDays) {
      push({ ruleKey: `photo:${batch.id}`, group: 'photo', kind: 'photo', priority: 'check', slot: 'day', title: 'صورة لرحلتها', body: lastPhotoAt ? `مرّت ${since} أيام منذ آخر صورة` : 'لا توجد صورة بعد' });
    }
  }

  return {
    day, phase, tasks, warnings, avoid: [...new Set([...avoid, ...sd.mistakes.slice(0, 1)])], noAction: [...new Set(noAction)], expected,
    germinationDelayed, watering, temperature: { medium, air }, lastMoisture, lastWater, lastFertilize, lastPhotoAt,
    lastLight: lastLightEv?.details.light ?? batch.light ?? null, fertilizer: { allowed: fertilizer.allowed, message: fertilizer.message },
  };
}

/** قاعدة التسميد: لا تسميد قبل الأوراق الحقيقية، ولا تكرار بعد سماد حديث أو تربة مسمّدة */
export function fertilizerRule(i: { stage: StageId; batch: PlantBatch; lastFertilize: GardenEvent | null; today: DateKey }) {
  const { stage, batch, lastFertilize, today } = i;
  const idx = stageIndex(stage);
  if (idx < stageIndex('true-leaves')) {
    return { allowed: false, review: false, askSoil: false, message: 'لا حاجة إلى التسميد الآن' };
  }
  const sinceFert = lastFertilize ? diffDays(toDateKey(lastFertilize.occurredAt), today) : Infinity;
  if (sinceFert < 14) {
    return { allowed: false, review: false, askSoil: false, message: `سُمّدت قبل ${sinceFert === 0 ? 'اليوم' : sinceFert + ' يوم'} — لا حاجة لتسميد جديد الآن` };
  }
  if (idx >= stageIndex('transplanted')) {
    const tStarted = toDateKey(batch.stageStartedAt);
    const sinceTransplant = stage === 'transplanted' ? diffDays(tStarted, today) : 99;
    const has = batch.transplant?.soilHasFertilizer;
    if (has == null && stage === 'transplanted') {
      return { allowed: false, review: false, askSoil: true, message: 'نحتاج معرفة إن كانت التربة الجديدة مسمّدة' };
    }
    if (has === true && sinceTransplant < 28 && stage === 'transplanted') {
      return { allowed: false, review: false, askSoil: false, message: 'التربة الجديدة تحتوي سمادًا — يُؤجَّل التسميد الإضافي' };
    }
    if (stage === 'transplanted' && sinceTransplant < 7) {
      return { allowed: false, review: false, askSoil: false, message: 'امنحيها أسبوعًا للتكيف قبل أي تسميد' };
    }
  }
  return {
    allowed: true, review: true, askSoil: false,
    message: 'ابدئي بجرعة مخففة وفق ملصق السماد إن بدت بحاجة إليها.',
  };
}

export const MOISTURE_LABEL: Record<Moisture, string> = {
  saturated: 'مشبع', moist: 'رطب', drying: 'بدأ يجف', dry: 'جاف',
};
