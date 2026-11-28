/**
 * خادم المساعد الزراعي (Gemini) — يعمل على الخادم فقط.
 * المفتاح يُقرأ من GEMINI_API_KEY في أسرار بيئة الاستضافة ولا يصل للمتصفح أبدًا.
 * FREE_FIRST، PAID_FALLBACK = OFF: لا نموذج بديل، ولا إعادة محاولة تلقائية عند انتهاء الحصة.
 */
import { GoogleGenAI, Type } from '@google/genai';
import { timingSafeEqual } from 'node:crypto';

export const PAID_FALLBACK = false as const;

export interface AssistantEnv {
  GEMINI_API_KEY?: string;
  HADIQATI_ACCESS_TOKEN?: string;
  GEMINI_MODEL?: string;
  GEMINI_DAILY_LIMIT?: string;
}

export interface ApiRequest {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  body: unknown;
  ip?: string;
}
export interface ApiResponse { status: number; json: unknown }

const PREFERRED = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
let modelCache: { name: string; at: number } | null = null;

/** يختار نموذج Flash مستقرًا متاحًا لهذا المفتاح بدل الاعتماد على اسم قديم */
export async function resolveModel(ai: GoogleGenAI, env: AssistantEnv): Promise<string> {
  if (env.GEMINI_MODEL) return env.GEMINI_MODEL;
  if (modelCache && Date.now() - modelCache.at < 6 * 3600_000) return modelCache.name;
  const names: string[] = [];
  try {
    const pager = await ai.models.list({ config: { pageSize: 100 } });
    for await (const m of pager) {
      const n = (m.name ?? '').replace(/^models\//, '');
      const actions = (m as { supportedActions?: string[] }).supportedActions ?? [];
      if (actions.length && !actions.includes('generateContent')) continue;
      names.push(n);
    }
  } catch {
    /* القائمة غير متاحة — نستخدم المفضل */
  }
  const stable = names.filter((n) => /flash/.test(n) && !/(preview|exp|tts|image|live|audio|thinking|embedding)/.test(n));
  let pick = PREFERRED.find((p) => names.includes(p));
  if (!pick && stable.length) {
    // أحدث إصدار Flash مستقر (غير lite أولًا لجودة تحليل الصور)
    stable.sort((a, b) => parseFloat(b.replace(/[^\d.]/g, '') || '0') - parseFloat(a.replace(/[^\d.]/g, '') || '0'));
    pick = stable.find((n) => !n.includes('lite')) ?? stable[0];
  }
  pick = pick ?? PREFERRED[0];
  modelCache = { name: pick, at: Date.now() };
  return pick;
}

// ——— حدود الاستخدام (ذاكرة المثيل؛ طبقة حماية إضافية فوق الحد اليومي في التطبيق) ———
const hits = new Map<string, number[]>();
let day = { key: '', count: 0 };

function rateLimited(ip: string, env: AssistantEnv): string | null {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (arr.length >= 6) return 'طلبات كثيرة خلال وقت قصير. حاولي بعد دقائق.';
  const k = new Date(now + 4 * 3600_000).toISOString().slice(0, 10);
  if (day.key !== k) day = { key: k, count: 0 };
  const limit = Number(env.GEMINI_DAILY_LIMIT || 20);
  if (day.count >= limit) return 'بلغ المساعد حده اليومي على الخادم. يعود غدًا.';
  arr.push(now);
  hits.set(ip, arr);
  day.count++;
  return null;
}

function safeEqual(a: string, b: string) {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

const header = (h: ApiRequest['headers'], k: string) => {
  const v = h[k] ?? h[k.toLowerCase()];
  return Array.isArray(v) ? v[0] : v;
};

export const SYSTEM_PROMPT = `أنت مساعد زراعي هادئ ودقيق داخل تطبيق «حديقتي» لمتابعة زهور منزلية في مدينة العين بالإمارات.
القواعد:
- أجب بالعربية الفصحى، باختصار ووضوح.
- لا تقدّم تشخيصًا قطعيًا من صورة واحدة: اعرض احتمالات مرتبة مع درجة الثقة.
- اذكر ما لاحظته فعلًا في الصورة أو الوصف، ولا تخترع تفاصيل لم تُذكر.
- لا تخترع حقائق عن الصنف التجاري؛ إن لم تكن متأكدًا قل ذلك.
- اقترح خطوات آمنة ولطيفة أولًا (فحص، تهوية، ضبط الري والضوء).
- لا تنصح بمبيدات أو مواد كيميائية خطرة أو خلطات منزلية عشوائية. إن احتاج الأمر علاجًا متخصصًا فانصح باستشارة مشتل موثوق.
- قل متى تحتاج صورة إضافية أو فحصًا أدق.
- لا تفترض أن النبات انتقل إلى مرحلة جديدة؛ المرحلة الفعلية هي المذكورة في السياق.
- لا تعطِ كميات ماء دقيقة بلا قياسات.
- لا تستخدم إيموجي.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: 'خلاصة من جملة أو جملتين' },
    observations: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'ما لوحظ فعلًا' },
    possibilities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { cause: { type: Type.STRING }, likelihood: { type: Type.STRING, enum: ['مرتفع', 'متوسط', 'منخفض'] }, why: { type: Type.STRING } },
        required: ['cause', 'likelihood'],
      },
    },
    confidence: { type: Type.STRING, enum: ['مرتفعة', 'متوسطة', 'منخفضة'] },
    safeSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    needMore: { type: Type.STRING, description: 'ما المعلومة أو الصورة الإضافية المفيدة، أو فارغ' },
    suggestedChecks: {
      type: Type.ARRAY,
      items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, inDays: { type: Type.NUMBER } }, required: ['title'] },
      description: 'فحوص قصيرة يمكن إضافتها إلى المهام إن وافقت المستخدمة',
    },
  },
  required: ['summary', 'possibilities', 'confidence', 'safeSteps'],
};

interface AskBody {
  question?: string;
  context?: Record<string, unknown>;
  image?: { mimeType: string; data: string } | null;
}

export async function handleAssistant(req: ApiRequest, env: AssistantEnv, deps: { ai?: GoogleGenAI } = {}): Promise<ApiResponse> {
  const configured = !!env.GEMINI_API_KEY;
  const tokenConfigured = !!env.HADIQATI_ACCESS_TOKEN;

  if (req.method === 'GET') {
    return { status: 200, json: { configured, tokenConfigured, paidFallback: PAID_FALLBACK } };
  }
  if (req.method !== 'POST') return { status: 405, json: { error: 'method' } };
  if (!configured) return { status: 503, json: { error: 'not-configured', message: 'المساعد غير متصل: لم يُضف مفتاح Gemini على الخادم.' } };
  if (!tokenConfigured) return { status: 503, json: { error: 'token-not-configured', message: 'لحماية المفتاح، أضيفي HADIQATI_ACCESS_TOKEN في أسرار الخادم.' } };

  const token = header(req.headers, 'x-hadiqati-token') ?? '';
  if (!safeEqual(token, env.HADIQATI_ACCESS_TOKEN!)) return { status: 401, json: { error: 'unauthorized', message: 'رمز الوصول غير صحيح. راجعيه في الإعدادات.' } };

  const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {}) as AskBody;
  const question = String(body.question ?? '').slice(0, 2000).trim();
  if (!question) return { status: 400, json: { error: 'empty', message: 'اكتبي سؤالك أولًا.' } };
  if (body.image && (!/^image\/(jpeg|png|webp)$/.test(body.image.mimeType) || body.image.data.length > 2_800_000)) {
    return { status: 413, json: { error: 'image', message: 'الصورة كبيرة جدًا أو بصيغة غير مدعومة.' } };
  }

  const limited = rateLimited(req.ip ?? 'anon', env);
  if (limited) return { status: 429, json: { error: 'rate', message: limited } };

  const ai = deps.ai ?? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY! });
  try {
    const model = await resolveModel(ai, env);
    const parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [
      { text: `سياق الزهرة (من سجل التطبيق، وقد تكون بعض القيم غير مسجلة):\n${JSON.stringify(body.context ?? {}, null, 1).slice(0, 6000)}` },
      { text: `السؤال: ${question}` },
    ];
    if (body.image) parts.push({ inlineData: body.image });
    const res = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.3,
        maxOutputTokens: 1400,
      },
    });
    const text = res.text ?? '';
    let answer: unknown;
    try {
      answer = JSON.parse(text);
    } catch {
      answer = { summary: text.slice(0, 1500), possibilities: [], confidence: 'منخفضة', safeSteps: [] };
    }
    return { status: 200, json: { answer, model } };
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    const status = (e as { status?: number })?.status;
    // لا نموذج بديل ولا إعادة محاولة — PAID_FALLBACK = OFF
    if (status === 429 || /RESOURCE_EXHAUSTED|quota|429/i.test(msg)) {
      return { status: 429, json: { error: 'quota', message: 'انتهت حصة Gemini المجانية حاليًا. التطبيق يعمل كالمعتاد، وجرّبي المساعد لاحقًا.' } };
    }
    if (status === 400 && /API key/i.test(msg)) return { status: 502, json: { error: 'bad-key', message: 'مفتاح Gemini غير صالح.' } };
    if (status === 403) return { status: 502, json: { error: 'forbidden', message: 'المفتاح لا يملك صلاحية لهذا النموذج.' } };
    return { status: 502, json: { error: 'upstream', message: 'تعذّر الوصول إلى المساعد الآن.' } };
  }
}
