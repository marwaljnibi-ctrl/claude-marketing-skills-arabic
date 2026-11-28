import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from '../src/db/db';
import * as repo from '../src/db/repo';
import { applyBackup, exportBackup, parseBackup, BackupError } from '../src/backup/backup';
import { localToMs } from '../src/lib/date';

let db = resetDb('t0');
let i = 0;
beforeEach(async () => {
  db = resetDb(`test-${i++}`);
  await db.open();
});

const img = (s: string): repo.ProcessedImage => ({ blob: new Blob([`full-${s}`], { type: 'image/jpeg' }), thumb: new Blob([`thumb-${s}`], { type: 'image/jpeg' }), width: 10, height: 10 });

describe('التخزين المحلي', () => {
  it('أول تشغيل ينشئ الأصناف الخمسة مرة واحدة بتاريخ 28 نوفمبر', async () => {
    expect(await db.species.count()).toBe(5);
    expect(await db.batches.count()).toBe(5);
    const bs = await db.batches.toArray();
    expect(new Set(bs.map((b) => b.sowingDate))).toEqual(new Set(['2026-11-28']));
    expect(bs.every((b) => b.currentStage === 'sown')).toBe(true);
    // إعادة الفتح لا تكرر البيانات
    const name = db.name;
    db.close();
    db = resetDb(name);
    await db.open();
    expect(await db.batches.count()).toBe(5);
    expect(await db.events.count()).toBe(5);
  });

  it('تسجيل أول بادرة يغيّر المرحلة والسجل، ولا يؤثر في بقية الأصناف', async () => {
    const id = 'batch-vinca-tattoo-raspberry';
    await repo.confirmStage(id, 'sprouted', { occurredAt: localToMs('2026-12-02', '08:00'), count: 1 });
    const b = (await db.batches.get(id))!;
    expect(b.currentStage).toBe('sprouted');
    expect(b.germinatedCount).toBe(1);
    expect(b.firstGerminationAt).toBe(localToMs('2026-12-02', '08:00'));
    const others = (await db.batches.toArray()).filter((x) => x.id !== id);
    expect(others.every((x) => x.currentStage === 'sown' && x.germinatedCount === 0)).toBe(true);
    // بادرات إضافية لا تلغي تاريخ أول بادرة
    await repo.updateGermCount(id, 4, localToMs('2026-12-04'));
    const b2 = (await db.batches.get(id))!;
    expect(b2.germinatedCount).toBe(4);
    expect(b2.firstGerminationAt).toBe(localToMs('2026-12-02', '08:00'));
  });

  it('التراجع عن مرحلة لا يفسد السجل', async () => {
    const id = 'batch-geranium-white';
    const e1 = await repo.confirmStage(id, 'sprouted');
    const e2 = await repo.confirmStage(id, 'cotyledons');
    await repo.undoEvent(e2.id);
    expect((await db.batches.get(id))!.currentStage).toBe('sprouted');
    expect((await db.events.get(e2.id))!.active).toBe(0); // محفوظ كمُلغى
    await repo.undoEvent(e1.id);
    expect((await db.batches.get(id))!.currentStage).toBe('sown');
    await repo.restoreEvent(e2.id);
    expect((await db.batches.get(id))!.currentStage).toBe('cotyledons');
  });

  it('تصحيح تاريخ حدث سابق يعيد حساب المرحلة', async () => {
    const id = 'batch-geranium-white';
    const e = await repo.confirmStage(id, 'sprouted');
    await repo.editEvent(e.id, { occurredAt: localToMs('2026-12-01', '07:00') });
    expect((await db.batches.get(id))!.stageStartedAt).toBe(localToMs('2026-12-01', '07:00'));
  });

  it('تسجيل الري يحفظ التاريخ، والقياسات لعدة زهور', async () => {
    const t = localToMs('2026-11-29', '20:15');
    await repo.recordWater(['batch-geranium-white'], { method: 'من الأسفل', occurredAt: t });
    const w = await db.events.where('type').equals('water').first();
    expect(w!.occurredAt).toBe(t);
    await repo.recordMoisture(['batch-geranium-white', 'batch-vinca-tattoo-raspberry'], 'moist');
    expect(await db.events.where('type').equals('moisture').count()).toBe(2);
  });

  it('الصور تُحفظ ومرتبطة بالزهرة الصحيحة، والحذف يحدّث الغلاف', async () => {
    const id = 'batch-impatiens-solarscape';
    const pid = await repo.addPhoto(id, img('a'));
    await repo.setCover(id, pid);
    const p = (await db.photos.get(pid))!;
    expect(p.batchId).toBe(id);
    expect(await p.blob.text()).toBe('full-a');
    const ev = await db.events.get(p.eventId!);
    expect(ev!.type).toBe('photo');
    await repo.deletePhoto(pid);
    expect((await db.batches.get(id))!.coverPhotoId).toBeNull();
    expect(await db.photos.count()).toBe(0);
  });

  it('دفعة جديدة من الصنف نفسه لها سجل مستقل', async () => {
    const id = await repo.addBatch({ speciesId: 'geranium-white', sowingDate: '2026-12-10', customName: 'التجربة B', seedCount: 6 });
    const b = (await db.batches.get(id))!;
    expect(b.currentStage).toBe('sown');
    expect(b.seedCount).toBe(6);
    expect(await db.batches.where('speciesId').equals('geranium-white').count()).toBe(2);
  });

  it('نهاية الرحلة لا تحذف التاريخ', async () => {
    const id = 'batch-geranium-breakaway-red';
    await repo.recordWater([id], {});
    const e = await repo.endBatch(id, 'ذبلت الشتلة');
    expect((await db.batches.get(id))!.endReason).toBe('ذبلت الشتلة');
    expect(await db.events.where('batchId').equals(id).count()).toBe(3);
    await repo.undoEvent(e.id);
    expect((await db.batches.get(id))!.endedAt).toBeNull();
  });
});

describe('النسخ الاحتياطي', () => {
  it('التصدير ثم الاستيراد (استبدال) يعيد السجلات والصور', async () => {
    await repo.confirmStage('batch-vinca-tattoo-raspberry', 'sprouted', { count: 2 });
    const pid = await repo.addPhoto('batch-vinca-tattoo-raspberry', img('x'));
    const { blob, manifest } = await exportBackup();
    expect(manifest.counts.photos).toBe(1);
    const fresh = resetDb(`restore-${i++}`);
    await fresh.open();
    await repo.recordWater(['batch-geranium-white'], {}); // بيانات محلية ستُستبدل
    const parsed = await parseBackup(blob);
    await applyBackup(parsed, 'replace');
    expect((await fresh.batches.get('batch-vinca-tattoo-raspberry'))!.currentStage).toBe('sprouted');
    const p = (await fresh.photos.get(pid))!;
    expect(await p.blob.text()).toBe('full-x');
    expect(await p.thumb.text()).toBe('thumb-x');
    expect(await fresh.events.where('type').equals('water').count()).toBe(0);
  });

  it('الدمج لا يكتب فوق السجلات الحالية', async () => {
    const { blob } = await exportBackup();
    await repo.confirmStage('batch-geranium-white', 'sprouted');
    await applyBackup(await parseBackup(blob), 'merge');
    expect((await db.batches.get('batch-geranium-white'))!.currentStage).toBe('sprouted');
  });

  it('يرفض ملفًا غير صالح قبل تطبيقه', async () => {
    await expect(parseBackup(new Blob(['not a zip']))).rejects.toBeInstanceOf(BackupError);
  });
});
