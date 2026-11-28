// يولّد أيقونات PNG وشاشات البدء من icon.svg عبر Chromium المثبت
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium' });
const p = await b.newPage();
async function shot(w, h, html, out) {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<html><body style="margin:0">${html}</body></html>`);
  await p.screenshot({ path: out, omitBackground: false });
}
const icon = (s, pad = 0) => `<div style="width:${s}px;height:${s}px;background:#FBF7F0;display:grid;place-items:center"><div style="width:${s - pad * 2}px;height:${s - pad * 2}px">${svg.replace('<svg ', `<svg width="${s - pad * 2}" height="${s - pad * 2}" `)}</div></div>`;
await shot(192, 192, icon(192), 'public/icons/icon-192.png');
await shot(512, 512, icon(512), 'public/icons/icon-512.png');
await shot(512, 512, icon(512, 52), 'public/icons/icon-maskable-512.png');
await shot(180, 180, icon(180), 'public/icons/apple-touch-icon.png');
for (const [w, h] of [[750, 1334], [1170, 2532], [1179, 2556], [1290, 2796], [1320, 2868]]) {
  const s = Math.round(w * 0.26);
  await shot(w, h, `<div style="width:${w}px;height:${h}px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:-apple-system,system-ui,sans-serif">
    <div style="width:${s}px;height:${s}px;border-radius:${s * 0.225}px;overflow:hidden">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</div>
    <div dir="rtl" style="margin-top:${s * 0.22}px;font-size:${w * 0.06}px;font-weight:700;color:#262626">حديقتي</div></div>`, `public/splash/splash-${w}x${h}.png`);
}
await b.close();
console.log('ok');
