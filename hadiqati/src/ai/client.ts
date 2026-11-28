import { db, getSettings } from '../db/db';
import { aiUsedToday, incrementAiUsage } from '../db/repo';
import type { GardenEvent, PlantBatch, PlantSpecies, Photo } from '../db/types';
import { stageDef } from '../data/stages';
import { dayNumber, fmtDateTime, todayKey } from '../lib/date';
import { MOISTURE_LABEL } from '../engine/care';

export interface AssistantStatus { reachable: boolean; configured: boolean; tokenConfigured: boolean }

export async function fetchAssistantStatus(): Promise<AssistantStatus> {
  try {
    const r = await fetch('/api/assistant', { method: 'GET', cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return { reachable: false, configured: false, tokenConfigured: false };
    const j = await r.json();
    return { reachable: true, configured: !!j.configured, tokenConfigured: !!j.tokenConfigured };
  } catch {
    return { reachable: false, configured: false, tokenConfigured: false };
  }
}

export interface AssistantAnswer {
  summary: string;
  observations?: string[];
  possibilities: { cause: string; likelihood: string; why?: string }[];
  confidence: string;
  safeSteps: string[];
  needMore?: string;
  suggestedChecks?: { title: string; inDays?: number }[];
}

/** سياق منظم من السجل المحلي — يُعرض للمستخدمة قبل الإرسال */
export function buildContext(sp: PlantSpecies, b: PlantBatch, events: GardenEvent[], includeReadings: boolean) {
  const act = events.filter((e) => e.batchId === b.id && e.active === 1).sort((a, c) => c.occurredAt - a.occurredAt);
  const last = (t: GardenEvent['type']) => act.find((e) => e.type === t);
  const ctx: Record<string, unknown> = {
    الصنف: `${sp.arabicName} (${sp.englishName})`,
    الاسم_العلمي: sp.scientificName,
    المرحلة_الفعلية_المؤكدة: stageDef(b.currentStage).name,
    تاريخ_الزراعة: b.sowingDate,
    اليوم_منذ_الزراعة: dayNumber(b.sowingDate, todayKey()),
    وسط_الزراعة: b.medium,
    المكان: b.location,
    عدد_البادرات: b.germinatedCount,
    المدينة: 'العين، الإمارات',
    نطاق_حرارة_الإنبات: `${sp.germTempC.min}-${sp.germTempC.max}°C (بيانات أولية)`,
  };
  if (includeReadings) {
    const w = last('water'); const f = last('fertilize'); const m = last('moisture'); const l = last('light');
    const temps = act.filter((e) => e.type === 'temperature').slice(0, 3);
    ctx.آخر_ري = w ? fmtDateTime(w.occurredAt) : 'غير مسجل';
    ctx.آخر_تسميد = f ? `${fmtDateTime(f.occurredAt)} ${f.details.product ?? ''}` : 'غير مسجل';
    ctx.آخر_رطوبة = m ? `${MOISTURE_LABEL[m.details.moisture!]} — ${fmtDateTime(m.occurredAt)}` : 'غير مسجلة';
    ctx.الإضاءة = l?.details.light ?? b.light ?? 'غير مسجلة';
    ctx.قراءات_الحرارة = temps.length ? temps.map((t) => `${t.details.valueC}°C ${t.details.tempKind === 'air' ? 'هواء' : 'وسط'} — ${fmtDateTime(t.occurredAt)}`) : 'غير مسجلة';
    if (b.transplant) ctx.النقل = b.transplant;
    const notes = act.filter((e) => e.type === 'problem' || e.type === 'note').slice(0, 3).map((e) => e.notes);
    if (notes.length) ctx.ملاحظات_حديثة = notes;
  }
  return ctx;
}

async function toJpegBase64(blob: Blob, max = 1280): Promise<{ mimeType: string; data: string }> {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/jpeg', 0.85);
  return { mimeType: 'image/jpeg', data: url.split(',')[1] };
}

export class AssistantError extends Error {
  constructor(message: string, public code: string) { super(message); }
}

export async function askAssistant(i: { question: string; context: Record<string, unknown>; photo?: Pick<Photo, 'blob'> | Blob | null }): Promise<AssistantAnswer> {
  const settings = await getSettings();
  if ((await aiUsedToday()) >= settings.aiDailyLimit) {
    throw new AssistantError(`بلغتِ الحد اليومي (${settings.aiDailyLimit}). يمكن تعديله من الإعدادات.`, 'limit');
  }
  if (!navigator.onLine) throw new AssistantError('لا يوجد اتصال بالإنترنت. باقي التطبيق يعمل دون اتصال.', 'offline');
  const image = i.photo ? await toJpegBase64(i.photo instanceof Blob ? i.photo : i.photo.blob) : null;
  let r: Response;
  try {
    r = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hadiqati-token': settings.aiAccessToken ?? '' },
      body: JSON.stringify({ question: i.question, context: i.context, image }),
    });
  } catch {
    throw new AssistantError('تعذّر الوصول إلى الخادم.', 'network');
  }
  let j: { answer?: AssistantAnswer; error?: string; message?: string } = {};
  try {
    j = await r.json();
  } catch {
    throw new AssistantError('المساعد غير متصل على هذا الخادم.', 'unavailable');
  }
  if (!r.ok || !j.answer) throw new AssistantError(j.message ?? 'تعذّر الحصول على إجابة.', j.error ?? 'error');
  await incrementAiUsage();
  return j.answer;
}

export { db };
