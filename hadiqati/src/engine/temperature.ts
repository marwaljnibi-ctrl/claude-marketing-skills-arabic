import type { GardenEvent, PlantSpecies, Range, StageId } from '../db/types';
import { stageIndex } from '../data/stages';

export interface TempAssessment {
  kind: 'medium' | 'air';
  value: number;
  range: Range | null;
  rangeLabel: string;
  status: 'ok' | 'low' | 'high' | 'reference';
  delta: number; // الفرق عن أقرب حد
  message: string;
  /** قراءتان متتاليتان خارج النطاق */
  persistent: boolean;
  fresh: boolean;
  at: number;
}

/**
 * يفصل بين حرارة الوسط وحرارة الهواء:
 * - أثناء الإنبات: الوسط يُقارن بنطاق الإنبات؛ الهواء يُعرض كمرجع فقط.
 * - بعد الإنبات: يُقارن الهواء (والوسط) بنطاق النمو.
 */
export function evaluateTemperature(i: {
  species: PlantSpecies; stage: StageId; reading: GardenEvent; previous: GardenEvent | null; now: number;
}): TempAssessment {
  const { species, stage, reading, previous, now } = i;
  const kind = reading.details.tempKind ?? 'medium';
  const v = reading.details.valueC!;
  const germ = stageIndex(stage) === 0;
  const fresh = now - reading.occurredAt < 18 * 3600 * 1000;
  let range: Range | null;
  let rangeLabel: string;
  if (germ) {
    if (kind === 'medium') { range = species.germTempC; rangeLabel = 'نطاق الإنبات للوسط'; }
    else {
      return {
        kind, value: v, range: null, rangeLabel: 'مرجع', status: 'reference', delta: 0, persistent: false, fresh, at: reading.occurredAt,
        message: `حرارة الهواء \u2066${v}°C\u2069 — نطاق الإنبات يخص حرارة الوسط، فقيسيها مباشرة للمقارنة.`,
      };
    }
  } else {
    range = species.growTempC;
    rangeLabel = kind === 'medium' ? 'نطاق النمو (وسط)' : 'نطاق النمو (هواء)';
  }
  const status: TempAssessment['status'] = v < range.min ? 'low' : v > range.max ? 'high' : 'ok';
  const delta = status === 'low' ? +(range.min - v).toFixed(1) : status === 'high' ? +(v - range.max).toFixed(1) : 0;
  const prevOut =
    previous && previous.details.valueC != null &&
    (status === 'low' ? previous.details.valueC < range.min : status === 'high' ? previous.details.valueC > range.max : false);
  const persistent = status !== 'ok' && !!prevOut;
  const what = kind === 'medium' ? 'حرارة الوسط' : 'حرارة الهواء';
  let message: string;
  if (status === 'ok') message = 'الحرارة ضمن النطاق المناسب';
  else if (status === 'low')
    message = `${what} \u2066${v}°C\u2069 — أقل من ${rangeLabel} بـ \u2066${delta}°C\u2069.${persistent ? ' تكرر ذلك في القراءتين الأخيرتين؛ جرّبي مكانًا أدفأ.' : ' قراءة واحدة؛ أعيدي القياس لاحقًا قبل أي تغيير.'}`;
  else
    message = `${what} \u2066${v}°C\u2069 — أعلى من ${rangeLabel} بـ \u2066${delta}°C\u2069.${persistent ? ' تكرر ذلك؛ أبعديها عن الشمس المباشرة ومصادر الحرارة.' : ' قراءة واحدة؛ أعيدي القياس في وقت آخر.'}`;
  return { kind, value: v, range, rangeLabel, status, delta, message, persistent, fresh, at: reading.occurredAt };
}

export const cToF = (c: number) => Math.round((c * 9) / 5 + 32);
export const fmtTemp = (c: number, unit: 'C' | 'F' = 'C') => `\u2066${unit === 'F' ? `${cToF(c)}°F` : `${Number.isInteger(c) ? c : c.toFixed(1)}°C`}\u2069`;
