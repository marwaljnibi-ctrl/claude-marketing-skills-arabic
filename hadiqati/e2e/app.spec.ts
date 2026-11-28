import { test, expect, devices, type Page } from '@playwright/test';

const DAY1 = new Date('2026-11-28T10:30:00+04:00');
const errors: string[] = [];

async function start(page: Page, when = DAY1) {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('/api/assistant') && errors.push(m.text()));
  await page.clock.setFixedTime(when);
  await page.goto('/#/today');
  await expect(page.getByRole('heading', { name: 'حديقتي' })).toBeVisible();
}

async function jpeg(page: Page) {
  const p = await page.context().newPage();
  await p.setContent('<div style="width:300px;height:300px;background:linear-gradient(#c2447a,#dce9df)"></div>');
  const buf = await p.screenshot({ type: 'jpeg', clip: { x: 0, y: 0, width: 300, height: 300 } });
  await p.close();
  return buf;
}

test('أول تشغيل: خمس زهور واليوم الأول وثلاث مهام', async ({ page }) => {
  await start(page);
  await expect(page.getByText('اليوم الأول من حديقتك')).toBeVisible();
  await expect(page.getByText('خمس رحلات صغيرة بدأت اليوم')).toBeVisible();
  await expect(page.locator('[data-testid^="flower-card-"]')).toHaveCount(5);
  await expect(page.getByTestId('task-summary')).toContainText('لديك 3 مهام اليوم');
  await page.reload();
  await expect(page.locator('[data-testid^="flower-card-"]')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('المتابعة اليومية: فحص الرطوبة في نقرتين', async ({ page }) => {
  await start(page);
  const t0 = Date.now();
  await page.getByText('فحص رطوبة الصينية الصباحي').click();
  await page.getByTestId('moist-moist').click();
  await expect(page.getByText('لا حاجة إلى الري الآن').first()).toBeVisible();
  await page.getByRole('button', { name: 'تم', exact: true }).click();
  await expect(page.getByTestId('task-summary')).toContainText('لديك مهمتان اليوم');
  expect(Date.now() - t0).toBeLessThan(30_000);
});

test('تأكيد أول بادرة يغير المرحلة ويبقى بعد التحديث، ولا يؤثر في غيرها', async ({ page }) => {
  await start(page, new Date('2026-12-02T09:00:00+04:00'));
  await page.getByTestId('flower-card-vinca-tattoo-raspberry').click();
  await expect(page.getByText('اليوم الخامس من رحلة زهرتك')).toBeVisible();
  await page.getByRole('button', { name: 'ظهرت بادرة' }).first().click();
  await page.getByRole('button', { name: 'نعم، ظهرت' }).click();
  await expect(page.getByText('أول بادرة').first()).toBeVisible();
  await page.reload();
  await expect(page.locator('p', { hasText: /^أول بادرة$/ }).first()).toBeVisible();
  await page.goto('/#/flowers');
  await expect(page.getByTestId('flower-row-vinca-tattoo-raspberry')).toContainText('أول بادرة');
  await expect(page.getByTestId('flower-row-geranium-white')).toContainText('بذرة مزروعة');
  await page.goto('/#/journal');
  await expect(page.getByText('ظهور أول بادرة')).toBeVisible();
});

test('العمر يتحدث مع التاريخ: اليوم التاسع', async ({ page }) => {
  await start(page, new Date('2026-12-06T12:00:00+04:00'));
  await expect(page.getByText('اليوم التاسع من حديقتك')).toBeVisible();
  await expect(page.getByText('ما زلنا ننتظر أول بادرة')).toBeVisible();
});

test('الصور تُحفظ وتظهر بعد التحديث ومرتبطة بالزهرة الصحيحة', async ({ page }) => {
  await start(page);
  await page.goto('/#/flower/batch-impatiens-solarscape');
  await page.getByRole('button', { name: 'أول صورة لرحلتها' }).click();
  await page.getByTestId('photo-input').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await jpeg(page) });
  await page.getByRole('button', { name: 'حفظ', exact: true }).click();
  await expect(page.getByText('صورة زهرتي الفعلية')).toBeVisible();
  await page.reload();
  await expect(page.getByText('صورة زهرتي الفعلية')).toBeVisible();
  await page.goto('/#/flower/batch-geranium-white');
  await expect(page.getByText('رسم مرجعي للزهرة المتوقعة')).toBeVisible();
  // عرض كامل الشاشة
  await page.goto('/#/flower/batch-impatiens-solarscape');
  await page.getByRole('button', { name: 'عرض الصورة' }).first().click();
  await expect(page.getByRole('dialog', { name: 'عارض الصور' })).toBeVisible();
});

test('النسخ الاحتياطي: تصدير ثم استيراد', async ({ page }) => {
  await start(page);
  await page.goto('/#/settings');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /تصدير نسخة كاملة/ }).click();
  const file = await dl;
  const path = await file.path();
  await expect(page.getByText(/اكتملت النسخة/)).toBeVisible();
  await page.getByTestId('import-input').setInputFiles(path!);
  await expect(page.getByText('النسخة صالحة')).toBeVisible();
  await page.getByRole('button', { name: 'دمج النسخة' }).click();
  await expect(page.getByText(/اكتمل الاستيراد/)).toBeVisible();
});

test('المساعد غير متصل لا يعطل التطبيق', async ({ page }) => {
  await start(page);
  await page.goto('/#/flower/batch-geranium-white');
  await page.getByRole('button', { name: 'اسألي المساعد' }).click();
  await expect(page.getByText('غير متصل').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /إرسال إلى المساعد/ })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.goto('/#/today');
  await expect(page.getByTestId('task-summary')).toBeVisible();
});

test('يعمل دون اتصال بعد التثبيت', async ({ page, context }) => {
  await start(page);
  await page.waitForFunction(async () => !!(await navigator.serviceWorker?.ready));
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('اليوم الأول من حديقتك')).toBeVisible();
  await page.goto('/#/calendar');
  await expect(page.getByRole('heading', { name: 'التقويم' })).toBeVisible();
  await context.setOffline(false);
});

test('manifest صالح للتثبيت', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.name).toBe('حديقتي');
  expect(m.display).toBe('standalone');
  expect(m.dir).toBe('rtl');
  expect(m.icons.some((i: { sizes: string }) => i.sizes === '512x512')).toBe(true);
  expect((await request.get('/icons/apple-touch-icon.png')).ok()).toBe(true);
});

for (const [name, dev] of [['iPhone SE', devices['iPhone SE']], ['iPhone 15 Pro Max', devices['iPhone 15 Pro Max']]] as const) {
  test.describe(name, () => {
    test.use({ viewport: dev.viewport, deviceScaleFactor: dev.deviceScaleFactor, isMobile: true, hasTouch: true });
    test(`لا تمرير أفقي واتجاه RTL على ${name}`, async ({ page }) => {
      await start(page);
      for (const r of ['today', 'flowers', 'flower/batch-geranium-white', 'calendar', 'journal', 'settings', 'experiments']) {
        await page.goto('/#/' + r);
        await page.waitForTimeout(250);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over, r).toBeLessThanOrEqual(0);
        expect(await page.evaluate(() => getComputedStyle(document.body).direction)).toBe('rtl');
      }
      expect(errors).toEqual([]);
    });
  });
}
