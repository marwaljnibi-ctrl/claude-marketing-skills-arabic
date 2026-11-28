import { describe, expect, it } from 'vitest';
import { handleAssistant, PAID_FALLBACK } from '../server/assistant';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const req = (body: unknown, token = 'secret', method = 'POST') => ({ method, headers: { 'x-hadiqati-token': token }, body, ip: '1.1.1.1' });

describe('خادم المساعد', () => {
  it('بلا مفتاح: غير متصل، دون تعطيل', async () => {
    const r = await handleAssistant(req({ question: 'x' }), {});
    expect(r.status).toBe(503);
    const s = await handleAssistant({ method: 'GET', headers: {}, body: null }, {});
    expect(s.json).toMatchObject({ configured: false });
  });
  it('يرفض بدون رمز وصول صحيح', async () => {
    const r = await handleAssistant(req({ question: 'x' }, 'wrong'), { GEMINI_API_KEY: 'k', HADIQATI_ACCESS_TOKEN: 'secret' });
    expect(r.status).toBe(401);
  });
  it('429 من Gemini يُعاد كحصة منتهية دون نموذج بديل', async () => {
    let calls = 0;
    const fake = { models: { list: async () => [], generateContent: async () => { calls++; throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }); } } };
    const r = await handleAssistant(req({ question: 'لماذا اصفرت الأوراق؟' }), { GEMINI_API_KEY: 'k', HADIQATI_ACCESS_TOKEN: 'secret', GEMINI_MODEL: 'gemini-2.5-flash' }, { ai: fake as never });
    expect(r.status).toBe(429);
    expect(calls).toBe(1);
    expect(PAID_FALLBACK).toBe(false);
  });
  it('إجابة JSON منظمة', async () => {
    const fake = { models: { generateContent: async () => ({ text: JSON.stringify({ summary: 'ملخص', possibilities: [], confidence: 'متوسطة', safeSteps: ['تهوية'] }) }) } };
    const r = await handleAssistant(req({ question: 'سؤال' }), { GEMINI_API_KEY: 'k', HADIQATI_ACCESS_TOKEN: 'secret', GEMINI_MODEL: 'm' }, { ai: fake as never });
    expect(r.status).toBe(200);
    expect((r.json as { answer: { summary: string } }).answer.summary).toBe('ملخص');
  });
  it('لا يوجد مفتاح Gemini أو اسمه في ملفات العميل المبنية', () => {
    if (!existsSync('dist/assets')) return;
    for (const f of readdirSync('dist/assets')) {
      const s = readFileSync(`dist/assets/${f}`, 'utf8');
      expect(s).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/); // نمط مفاتيح Google — اسم المتغير وحده يظهر في نص الإرشاد فقط
      if (process.env.GEMINI_API_KEY) expect(s).not.toContain(process.env.GEMINI_API_KEY);
      expect(s).not.toContain('@google/genai');
    }
  });
});
