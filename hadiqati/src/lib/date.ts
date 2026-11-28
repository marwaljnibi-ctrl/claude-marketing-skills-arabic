/**
 * أدوات التاريخ المحلي.
 * كل «تواريخ اليوم» تُخزن كسلسلة YYYY-MM-DD بحسب المنطقة الزمنية Asia/Dubai،
 * حتى لا يغيّر تحويل UTC يوم الزراعة.
 */
export const TIMEZONE = 'Asia/Dubai';

export type DateKey = string; // YYYY-MM-DD

const partsFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parts(d: Date) {
  const o: Record<string, string> = {};
  for (const p of partsFmt.formatToParts(d)) o[p.type] = p.value;
  return o;
}

/** مفتاح اليوم المحلي لتاريخ معين */
export function toDateKey(d: Date | number | string): DateKey {
  const date = d instanceof Date ? d : new Date(d);
  const p = parts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** الدقائق منذ منتصف الليل محليًا */
export function localMinutes(d: Date | number = Date.now()): number {
  const p = parts(d instanceof Date ? d : new Date(d));
  return Number(p.hour) * 60 + Number(p.minute);
}

export function nowMs(): number {
  return Date.now();
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

function keyToUTC(key: DateKey): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** الفرق بالأيام بين مفتاحين (b - a) */
export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((keyToUTC(b) - keyToUTC(a)) / 86400000);
}

export function addDays(key: DateKey, n: number): DateKey {
  const t = keyToUTC(key) + n * 86400000;
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** رقم اليوم في الرحلة: يوم الزراعة = 1. قبل الزراعة يعطي <= 0 */
export function dayNumber(sowingDate: DateKey, today: DateKey = todayKey()): number {
  return diffDays(sowingDate, today) + 1;
}

/** تحويل تاريخ محلي + وقت (HH:MM) إلى طابع زمني (Dubai = UTC+4 بلا توقيت صيفي) */
export function localToMs(key: DateKey, hhmm = '12:00'): number {
  const [h, m] = hhmm.split(':').map(Number);
  return keyToUTC(key) + (h * 60 + m - 4 * 60) * 60000;
}

export function msToLocalInput(ms: number): string {
  const p = parts(new Date(ms));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function localInputToMs(v: string): number {
  const [date, time] = v.split('T');
  return localToMs(date, time || '12:00');
}

const ORDINALS_F = [
  '', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر',
  'الثامن عشر', 'التاسع عشر', 'العشرون',
];

/** «اليوم الأول» … «اليوم العشرون»، ثم «اليوم 21» */
export function dayOrdinal(n: number): string {
  if (n >= 1 && n < ORDINALS_F.length) return `اليوم ${ORDINALS_F[n]}`;
  return `اليوم ${n}`;
}

/** صيغة عددية عربية صحيحة: يوم، يومان، أيام، يومًا */
export function countAr(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 0) return `0 ${few}`;
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}
export const daysAr = (n: number) => countAr(n, 'يوم واحد', 'يومان', 'أيام', 'يومًا');
export const weeksAr = (n: number) => countAr(n, 'أسبوع واحد', 'أسبوعان', 'أسابيع', 'أسبوعًا');

export function ageLabel(day: number): string {
  if (day <= 0) return 'لم تبدأ بعد';
  const elapsed = day - 1;
  if (elapsed < 7) return elapsed === 0 ? 'زُرعت اليوم' : `منذ ${daysAr(elapsed)}`;
  const w = Math.floor(elapsed / 7);
  const r = elapsed % 7;
  return r === 0 ? `${weeksAr(w)}` : `${weeksAr(w)} و${daysAr(r)}`;
}

const longFmt = new Intl.DateTimeFormat('ar-AE-u-nu-latn', {
  timeZone: TIMEZONE, weekday: 'long', day: 'numeric', month: 'long',
});
const shortFmt = new Intl.DateTimeFormat('ar-AE-u-nu-latn', {
  timeZone: TIMEZONE, day: 'numeric', month: 'long',
});
const fullFmt = new Intl.DateTimeFormat('ar-AE-u-nu-latn', {
  timeZone: TIMEZONE, day: 'numeric', month: 'long', year: 'numeric',
});
const timeFmt = new Intl.DateTimeFormat('ar-AE-u-nu-latn', {
  timeZone: TIMEZONE, hour: 'numeric', minute: '2-digit',
});
const monthFmt = new Intl.DateTimeFormat('ar-AE-u-nu-latn', {
  timeZone: TIMEZONE, month: 'long', year: 'numeric',
});

const keyDate = (k: DateKey) => new Date(localToMs(k, '12:00'));
export const fmtLong = (k: DateKey) => longFmt.format(keyDate(k));
export const fmtShort = (k: DateKey) => shortFmt.format(keyDate(k));
export const fmtFull = (k: DateKey) => fullFmt.format(keyDate(k));
export const fmtMonth = (k: DateKey) => monthFmt.format(keyDate(k));
export const fmtTime = (ms: number) => timeFmt.format(new Date(ms));
export const fmtDateTime = (ms: number) => `${shortFmt.format(new Date(ms))}، ${timeFmt.format(new Date(ms))}`;

/** وصف نسبي هادئ: اليوم، أمس، قبل 3 أيام */
export function relativeDay(ms: number, today: DateKey = todayKey()): string {
  const d = diffDays(toDateKey(ms), today);
  if (d <= 0) return 'اليوم';
  if (d === 1) return 'أمس';
  if (d === 2) return 'قبل يومين';
  return `قبل ${daysAr(d)}`;
}

export function greeting(minutes = localMinutes()): string {
  if (minutes < 5 * 60) return 'مساء الخير';
  if (minutes < 12 * 60) return 'صباح الخير';
  if (minutes < 17 * 60) return 'طاب يومك';
  return 'مساء الخير';
}
