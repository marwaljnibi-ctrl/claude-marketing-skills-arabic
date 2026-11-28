import { chromium, devices } from 'playwright';
const base = process.env.BASE || 'http://localhost:4173';
const out = process.env.OUT || 'screenshots/tmp';
const when = process.env.WHEN || '2026-11-28T10:30:00+04:00';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: Number(process.env.DSF || 1), locale: 'ar-AE', timezoneId: 'Asia/Dubai' });
const p = await ctx.newPage();
const errs = [];
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
p.on('pageerror', (e) => errs.push(String(e)));
await p.clock.setFixedTime(new Date(when));
await p.goto(base + '/#/today');
await p.waitForSelector('text=حديقتي');
await p.waitForTimeout(800);
const routes = (process.env.ROUTES || 'today,flowers,flower/batch-vinca-tartoo,calendar,journal,settings').split(',');
for (const r of routes) {
  await p.goto(base + '/#/' + r);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/${r.replace(/\//g, '_')}.png`, fullPage: process.env.FULL !== '0' });
}
console.log('errors:', JSON.stringify(errs));
await b.close();
