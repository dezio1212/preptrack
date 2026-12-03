import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export type Db = DatabaseSync;
type Param = SQLInputValue;
type Row = Record<string, SQLInputValue>;

const MIGRASI: string[] = [
  `
  CREATE TABLE ujian (
    id TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    singkatan TEXT,
    status TEXT NOT NULL DEFAULT 'aktif',
    paket TEXT NOT NULL,
    target TEXT NOT NULL DEFAULT '{}',
    dibuat TEXT NOT NULL,
    diubah TEXT NOT NULL
  );

  CREATE TABLE event (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ujian_id TEXT REFERENCES ujian(id) ON DELETE CASCADE,
    sumber TEXT NOT NULL DEFAULT 'manual',
    kunci_sumber TEXT,
    judul TEXT NOT NULL,
    deskripsi TEXT NOT NULL DEFAULT '',
    jenis TEXT NOT NULL,
    mulai TEXT NOT NULL,
    selesai TEXT NOT NULL,
    jam TEXT,
    selesai_ditandai INTEGER NOT NULL DEFAULT 0,
    pengingat TEXT NOT NULL DEFAULT '[]',
    diubah_pengguna INTEGER NOT NULL DEFAULT 0,
    disembunyikan INTEGER NOT NULL DEFAULT 0,
    dibuat TEXT NOT NULL,
    diubah TEXT NOT NULL,
    UNIQUE (ujian_id, kunci_sumber)
  );
  CREATE INDEX event_tanggal ON event (mulai, selesai);

  CREATE TABLE tryout (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ujian_id TEXT NOT NULL REFERENCES ujian(id) ON DELETE CASCADE,
    tahap_id TEXT NOT NULL,
    tanggal TEXT NOT NULL,
    sumber TEXT NOT NULL DEFAULT '',
    nama TEXT NOT NULL DEFAULT '',
    durasi_menit INTEGER,
    skor TEXT NOT NULL DEFAULT '{}',
    rincian TEXT NOT NULL DEFAULT '{}',
    catatan TEXT NOT NULL DEFAULT '',
    dibuat TEXT NOT NULL,
    diubah TEXT NOT NULL
  );
  CREATE INDEX tryout_ujian ON tryout (ujian_id, tanggal);

  CREATE TABLE soal_salah (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ujian_id TEXT NOT NULL REFERENCES ujian(id) ON DELETE CASCADE,
    tryout_id INTEGER REFERENCES tryout(id) ON DELETE SET NULL,
    tahap_id TEXT NOT NULL,
    komponen_id TEXT NOT NULL,
    unit_id TEXT,
    soal TEXT NOT NULL,
    opsi TEXT NOT NULL DEFAULT '{}',
    jawaban_benar TEXT NOT NULL,
    jawaban_saya TEXT NOT NULL DEFAULT '',
    pembahasan TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'baru',
    dibuat TEXT NOT NULL,
    diubah TEXT NOT NULL
  );

  CREATE TABLE sesi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ujian_id TEXT NOT NULL REFERENCES ujian(id) ON DELETE CASCADE,
    tanggal TEXT NOT NULL,
    durasi_menit INTEGER NOT NULL,
    tahap_id TEXT,
    komponen_id TEXT,
    unit_id TEXT,
    sumber TEXT NOT NULL DEFAULT '',
    pemahaman INTEGER,
    catatan TEXT NOT NULL DEFAULT '',
    dibuat TEXT NOT NULL,
    diubah TEXT NOT NULL
  );
  CREATE INDEX sesi_ujian ON sesi (ujian_id, tanggal);

  CREATE TABLE checklist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ujian_id TEXT NOT NULL REFERENCES ujian(id) ON DELETE CASCADE,
    sumber TEXT NOT NULL DEFAULT 'manual',
    kunci_sumber TEXT,
    grup TEXT NOT NULL DEFAULT 'Umum',
    label TEXT NOT NULL,
    tenggat TEXT,
    catatan TEXT NOT NULL DEFAULT '',
    selesai INTEGER NOT NULL DEFAULT 0,
    urutan INTEGER NOT NULL DEFAULT 0,
    dibuat TEXT NOT NULL,
    diubah TEXT NOT NULL,
    UNIQUE (ujian_id, kunci_sumber)
  );

  CREATE TABLE catatan_mingguan (
    ujian_id TEXT NOT NULL REFERENCES ujian(id) ON DELETE CASCADE,
    awal TEXT NOT NULL,
    catatan TEXT NOT NULL DEFAULT '',
    diubah TEXT NOT NULL,
    PRIMARY KEY (ujian_id, awal)
  );

  CREATE TABLE notifikasi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kunci TEXT NOT NULL UNIQUE,
    ujian_id TEXT REFERENCES ujian(id) ON DELETE CASCADE,
    event_id INTEGER REFERENCES event(id) ON DELETE CASCADE,
    waktu TEXT NOT NULL,
    judul TEXT NOT NULL,
    isi TEXT NOT NULL DEFAULT '',
    dibaca INTEGER NOT NULL DEFAULT 0,
    dikirim INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE langganan_push (
    endpoint TEXT PRIMARY KEY,
    kunci TEXT NOT NULL,
    dibuat TEXT NOT NULL
  );

  CREATE TABLE pengaturan (
    kunci TEXT PRIMARY KEY,
    nilai TEXT NOT NULL
  );
  `,
];

export function bukaDb(dbPath: string): Db {
  if (dbPath !== ':memory:') mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  const versi = Number((db.prepare('PRAGMA user_version').get() as Row).user_version);
  for (let i = versi; i < MIGRASI.length; i++) {
    transaksi(db, () => {
      db.exec(MIGRASI[i]);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
  return db;
}

export function transaksi<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const hasil = fn();
    db.exec('COMMIT');
    return hasil;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function semua<T = Row>(db: Db, sql: string, ...params: Param[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function satu<T = Row>(db: Db, sql: string, ...params: Param[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function jalankan(db: Db, sql: string, ...params: Param[]): { changes: number; id: number } {
  const r = db.prepare(sql).run(...params);
  return { changes: Number(r.changes), id: Number(r.lastInsertRowid) };
}

export function sekarangIso(): string {
  return new Date().toISOString();
}

export function json<T>(teks: unknown, cadangan: T): T {
  if (typeof teks !== 'string') return cadangan;
  try {
    return JSON.parse(teks) as T;
  } catch {
    return cadangan;
  }
}
