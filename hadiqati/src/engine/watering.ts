import type { GardenEvent, PlantSpecies, StageId } from '../db/types';
import { stageIndex } from '../data/stages';

export interface WateringAdvice {
  level: 'ok' | 'attention' | 'unknown';
  action: 'none' | 'water' | 'mist' | 'drain' | 'check';
  title: string;
  text: string;
  /** وقت القراءة التي بُنيت عليها التوصية */
  basedOn: number | null;
}

const STALE_MS = 14 * 3600 * 1000;

/**
 * توصية الري مبنية على آخر فحص رطوبة فعلي — لا تُستنتج الرطوبة من مرور الأيام.
 * لا كميات بالملليلتر.
 */
export function wateringAdvice(i: {
  species: PlantSpecies; stage: StageId; lastMoisture: GardenEvent | null; lastWater: GardenEvent | null; now: number;
}): WateringAdvice {
  const { species, stage, lastMoisture, lastWater, now } = i;
  if (!lastMoisture || now - lastMoisture.occurredAt > STALE_MS) {
    return {
      level: 'unknown', action: 'check', basedOn: lastMoisture?.occurredAt ?? null,
      title: 'الرطوبة لم تُفحص اليوم', text: 'افحصي الوسط قبل أي ري.',
    };
  }
  const state = lastMoisture.details.moisture!;
  const wateredAfter = !!lastWater && lastWater.occurredAt > lastMoisture.occurredAt;
  const germ = stageIndex(stage) <= stageIndex('sprouted');
  const fam = species.family;
  const base = { basedOn: lastMoisture.occurredAt };

  if (state === 'saturated') {
    return {
      ...base, level: 'attention', action: 'drain', title: 'الوسط مشبع بالماء',
      text: fam === 'vinca'
        ? 'لا تضيفي ماء. الفينكا حساسة جدًا للبلل: أفرغي الماء الراكد وحسّني التهوية.'
        : 'لا تضيفي ماء. تأكدي من عدم وجود ماء راكد في قاع الصينية أو الأصيص.',
    };
  }
  if (state === 'moist') {
    return { ...base, level: 'ok', action: 'none', title: 'لا حاجة إلى الري الآن', text: 'الرطوبة مناسبة. افحصي مجددًا لاحقًا.' };
  }
  if (wateredAfter) {
    return { ...base, level: 'ok', action: 'none', title: 'سُقيت بعد آخر فحص', text: 'افحصي الرطوبة مرة أخرى في الموعد القادم.' };
  }
  if (state === 'drying') {
    if (germ) {
      return {
        ...base, level: 'attention', action: 'water', title: 'رطّبي الوسط برفق',
        text: fam === 'impatiens'
          ? 'حافظي على رطوبة سطح البذرة: رذاذ خفيف دون إغراق.'
          : 'رذاذ خفيف أو ري من الأسفل للحفاظ على رطوبة الإنبات. تذكري أن الفيرميكوليت قد يكون رطبًا تحت السطح.',
      };
    }
    if (fam === 'vinca' || fam === 'geranium') {
      return {
        ...base, level: 'ok', action: 'none', title: 'يمكن الانتظار قليلًا',
        text: fam === 'vinca' ? 'الفينكا تفضّل جفافًا خفيفًا للسطح بين الريّات.' : 'الجيرانيوم يحب جفاف السطح قليلًا قبل الري التالي.',
      };
    }
    return { ...base, level: 'attention', action: 'water', title: 'ري خفيف مناسب', text: 'الإمباتينس يحب رطوبة متوازنة؛ ري خفيف الآن.' };
  }
  // dry
  return {
    ...base, level: 'attention', action: 'water', title: 'اسقي الآن برفق',
    text: germ ? 'الوسط جاف: ري لطيف من الأسفل أو رذاذ حتى يرطب، دون ترك ماء راكد.' : 'ري عميق لطيف حتى يخرج الزائد من فتحات التصريف.',
  };
}
