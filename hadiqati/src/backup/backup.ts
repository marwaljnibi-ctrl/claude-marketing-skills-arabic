import { strFromU8, strToU8, unzip, zip, type Unzipped } from 'fflate';
import { db } from '../db/db';
import type { Photo } from '../db/types';

export const BACKUP_FORMAT = 'hadiqati-backup';
export const BACKUP_VERSION = 1;

const TABLES = ['species', 'batches', 'events', 'taskStates', 'customTasks', 'experiments', 'settings', 'aiUsage'] as const;
type TableName = (typeof TABLES)[number];

interface PhotoMeta extends Omit<Photo, 'blob' | 'thumb'> { file: string; thumbFile: string; type: string }

export interface BackupManifest {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: number;
  counts: Record<string, number>;
  tables: Record<TableName, unknown[]>;
  photos: PhotoMeta[];
}

const blobToU8 = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

export async function exportBackup(): Promise<{ blob: Blob; manifest: BackupManifest }> {
  const tables = {} as Record<TableName, unknown[]>;
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  const photos = await db.photos.toArray();
  const files: Record<string, Uint8Array> = {};
  const metas: PhotoMeta[] = [];
  for (const p of photos) {
    const { blob, thumb, ...meta } = p;
    const file = `photos/${p.id}.jpg`;
    const thumbFile = `thumbs/${p.id}.jpg`;
    files[file] = await blobToU8(blob);
    files[thumbFile] = await blobToU8(thumb);
    metas.push({ ...meta, file, thumbFile, type: blob.type || 'image/jpeg' });
  }
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: Date.now(),
    counts: { ...Object.fromEntries(TABLES.map((t) => [t, tables[t].length])), photos: photos.length },
    tables, photos: metas,
  };
  files['hadiqati.json'] = strToU8(JSON.stringify(manifest));
  const data = await new Promise<Uint8Array>((res, rej) =>
    // الصور JPEG مضغوطة أصلًا — نخزنها دون ضغط إضافي لتسريع العملية
    zip(files, { level: 0 }, (err, out) => (err ? rej(err) : res(out))),
  );
  const blob = new Blob([data as BlobPart], { type: 'application/zip' });
  return { blob, manifest };
}

export interface ParsedBackup {
  manifest: BackupManifest;
  files: Unzipped;
}

export class BackupError extends Error {}

export async function parseBackup(file: Blob): Promise<ParsedBackup> {
  const buf = await blobToU8(file);
  const files = await new Promise<Unzipped>((res, rej) => unzip(buf, (err, out) => (err ? rej(new BackupError('الملف ليس نسخة احتياطية صالحة (ZIP تالف).')) : res(out))));
  const raw = files['hadiqati.json'];
  if (!raw) throw new BackupError('لا يحتوي الملف على بيانات حديقتي.');
  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(strFromU8(raw));
  } catch {
    throw new BackupError('بيانات النسخة غير مقروءة.');
  }
  if (manifest.format !== BACKUP_FORMAT) throw new BackupError('هذا الملف ليس نسخة من حديقتي.');
  if (manifest.version > BACKUP_VERSION) throw new BackupError('النسخة من إصدار أحدث من التطبيق. حدّثي التطبيق أولًا.');
  for (const t of TABLES) if (!Array.isArray(manifest.tables?.[t])) throw new BackupError(`جدول ناقص في النسخة: ${t}`);
  const batchIds = new Set((manifest.tables.batches as { id: string }[]).map((b) => b.id));
  for (const p of manifest.photos ?? []) {
    if (!files[p.file]) throw new BackupError('صورة مفقودة داخل النسخة.');
    if (!batchIds.has(p.batchId)) throw new BackupError('صورة مرتبطة بزهرة غير موجودة.');
  }
  return { manifest, files };
}

/**
 * replace: يستبدل كل البيانات الحالية.
 * merge: يضيف السجلات غير الموجودة فقط، ولا يكتب فوق أي سجل حالي.
 */
export async function applyBackup(parsed: ParsedBackup, mode: 'replace' | 'merge') {
  const { manifest, files } = parsed;
  const photoRows: Photo[] = manifest.photos.map(({ file, thumbFile, type, ...meta }) => ({
    ...meta,
    blob: new Blob([files[file] as BlobPart], { type }),
    thumb: new Blob([(files[thumbFile] ?? files[file]) as BlobPart], { type }),
  }));
  const allTables = [...TABLES.map((t) => db.table(t)), db.photos];
  await db.transaction('rw', allTables, async () => {
    if (mode === 'replace') {
      for (const t of allTables) await t.clear();
      for (const t of TABLES) await db.table(t).bulkPut(manifest.tables[t]);
      await db.photos.bulkPut(photoRows);
    } else {
      for (const t of TABLES) {
        if (t === 'settings') continue;
        const table = db.table(t);
        const rows = manifest.tables[t] as { id: string }[];
        const existing = new Set((await table.bulkGet(rows.map((r) => r.id))).filter(Boolean).map((r) => (r as { id: string }).id));
        await table.bulkAdd(rows.filter((r) => !existing.has(r.id)));
      }
      const existingPh = new Set((await db.photos.bulkGet(photoRows.map((p) => p.id))).filter(Boolean).map((p) => p!.id));
      await db.photos.bulkAdd(photoRows.filter((p) => !existingPh.has(p.id)));
    }
  });
  return { photos: photoRows.length, events: manifest.tables.events.length };
}

export async function markBackupDone() {
  await db.settings.update('app', { lastBackupAt: Date.now() });
}
