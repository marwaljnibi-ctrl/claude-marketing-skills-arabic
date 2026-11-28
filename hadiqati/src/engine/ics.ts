import type { AppSettings, PlantBatch, PlantSpecies } from '../db/types';
import { addDays, type DateKey } from '../lib/date';
import { stageIndex } from '../data/stages';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const dt = (k: DateKey, hhmm: string) => `${k.replace(/-/g, '')}T${hhmm.replace(':', '')}00`;
const d = (k: DateKey) => k.replace(/-/g, '');

/** يطوي الأسطر الطويلة وفق RFC 5545 (75 ثُمانية) */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let curLen = 0;
  for (const ch of line) {
    const l = new TextEncoder().encode(ch).length;
    if (curLen + l > (out.length ? 74 : 75)) { out.push(cur); cur = ''; curLen = 0; }
    cur += ch; curLen += l;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export interface IcsOptions {
  checks: boolean;
  forecasts: boolean;
  days: number;
}

/**
 * ملف تقويم لتقويم الآيفون: يصل التنبيه حتى والتطبيق مغلق لأن التقويم هو من يرسله.
 * - فحوص صباحية/مسائية متكررة ما دامت زهور في مرحلة الإنبات.
 * - التوقعات تُصدَّر كأحداث يوم كامل موسومة بأنها «توقع».
 */
export function buildIcs(i: {
  batches: PlantBatch[]; species: Map<string, PlantSpecies>; settings: AppSettings; today: DateKey; opts: IcsOptions; stamp: number;
}): string {
  const { batches, species, settings, today, opts } = i;
  const stampStr = new Date(i.stamp).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L: string[] = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hadiqati//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:حديقتي', 'X-WR-TIMEZONE:Asia/Dubai',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Dubai', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0400', 'TZOFFSETTO:+0400', 'TZNAME:GST', 'END:STANDARD', 'END:VTIMEZONE',
  ];
  const active = batches.filter((b) => !b.archived && !b.endedAt);
  const germinating = active.filter((b) => stageIndex(b.currentStage) <= 1);
  const growing = active.filter((b) => stageIndex(b.currentStage) > 1);

  const ev = (uid: string, start: string, summary: string, desc: string, extra: string[] = [], alarm = true) => {
    L.push('BEGIN:VEVENT', `UID:${uid}@hadiqati`, `DTSTAMP:${stampStr}`, start, fold(`SUMMARY:${esc(summary)}`), fold(`DESCRIPTION:${esc(desc)}`), ...extra);
    if (alarm) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(summary)}`), 'TRIGGER:PT0M', 'END:VALARM');
    L.push('END:VEVENT');
  };

  if (opts.checks) {
    const until = d(addDays(today, opts.days));
    if (germinating.length) {
      const names = germinating.map((b) => species.get(b.speciesId)?.arabicName ?? '').join('، ');
      for (const [slot, time, label] of [['am', settings.morningTime, 'الصباحي'], ['pm', settings.eveningTime, 'المسائي']] as const) {
        ev(`check-${slot}-${today}`, `DTSTART;TZID=Asia/Dubai:${dt(today, time)}`, `حديقتي · الفحص ${label}`, `رطوبة الوسط وحرارته: ${names}`,
          ['DURATION:PT10M', `RRULE:FREQ=DAILY;UNTIL=${until}T235959Z`]);
      }
    }
    if (growing.length) {
      const names = growing.map((b) => species.get(b.speciesId)?.arabicName ?? '').join('، ');
      ev(`check-day-${today}`, `DTSTART;TZID=Asia/Dubai:${dt(today, settings.morningTime)}`, 'حديقتي · فحص الرطوبة قبل الري', names,
        ['DURATION:PT10M', `RRULE:FREQ=DAILY;UNTIL=${until}T235959Z`]);
    }
  }

  if (opts.forecasts) {
    for (const b of active) {
      const sp = species.get(b.speciesId);
      if (!sp) continue;
      if (b.currentStage === 'sown') {
        ev(`germ-${b.id}`, `DTSTART;VALUE=DATE:${d(addDays(b.sowingDate, sp.germDays.min - 1))}`, `توقع: إنبات ${sp.arabicName}`,
          'نافذة تقديرية وليست موعدًا مؤكدًا.', [`DTEND;VALUE=DATE:${d(addDays(b.sowingDate, sp.germDays.max))}`, 'TRANSP:TRANSPARENT'], false);
      }
      if (stageIndex(b.currentStage) < stageIndex('first-flower')) {
        const from = sp.flowerDays ? addDays(b.sowingDate, sp.flowerDays.min) : sp.flowerWindow?.from;
        const to = sp.flowerDays ? addDays(b.sowingDate, sp.flowerDays.max) : sp.flowerWindow?.to;
        if (from && to) {
          ev(`flower-${b.id}`, `DTSTART;VALUE=DATE:${d(from)}`, `توقع: إزهار ${sp.arabicName}`, 'نافذة تقريبية من البيانات الأولية.',
            [`DTEND;VALUE=DATE:${d(addDays(to, 1))}`, 'TRANSP:TRANSPARENT'], false);
        }
      }
    }
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
