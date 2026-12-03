import {
  tryoutInputSchema,
  soalSalahInputSchema,
  sesiInputSchema,
  eventInputSchema,
  checklistInputSchema,
  nilaiTahap,
  periksaSkor,
  cariTahap,
  cariKomponen,
  daftarUnit,
  JENIS_EVENT_MESIN,
  type Tryout,
  type SoalSalah,
  type Sesi,
  type EventKalender,
  type ChecklistItem,
  type CatatanMingguan,
  type Paket,
  type Pengingat,
} from '@preptrack/shared';
import type { z } from 'zod';
import { type Db, semua, satu, jalankan, sekarangIso, json } from '../db.ts';
import { ambilUjian, GalatPengguna } from './ujian.ts';

function urai<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
  const r = schema.safeParse(body);
  if (!r.success) {
    throw new GalatPengguna(
      'Data tidak valid',
      400,
      r.error.issues.map((i) => `${i.path.join('.') || '(data)'}: ${i.message}`),
    );
  }
  return r.data;
}

function wajibAda<T>(nilai: T | undefined, apa: string): T {
  if (nilai === undefined) throw new GalatPengguna(`${apa} tidak ditemukan`, 404);
  return nilai;
}

// ── Tryout ────────────────────────────────────────────────────────────────

interface BarisTryout {
  id: number;
  ujian_id: string;
  tahap_id: string;
  tanggal: string;
  sumber: string;
  nama: string;
  durasi_menit: number | null;
  skor: string;
  rincian: string;
  catatan: string;
  jumlah_soal_salah?: number;
}

function keTryout(r: BarisTryout, paket: Paket): Tryout {
  const skor = json<Record<string, number | null>>(r.skor, {});
  const tahap = cariTahap(paket, r.tahap_id);
  return {
    id: r.id,
    ujianId: r.ujian_id,
    tahapId: r.tahap_id,
    tanggal: r.tanggal,
    sumber: r.sumber,
    nama: r.nama,
    durasiMenit: r.durasi_menit,
    skor,
    rincian: json(r.rincian, {}),
    catatan: r.catatan,
    hasil: tahap ? nilaiTahap(tahap, skor) : null,
    jumlahSoalSalah: Number(r.jumlah_soal_salah ?? 0),
  };
}

const SQL_TRYOUT = `SELECT t.*, (SELECT COUNT(*) FROM soal_salah s WHERE s.tryout_id = t.id) AS jumlah_soal_salah FROM tryout t`;

export function daftarTryout(db: Db, ujianId: string, tahapId?: string): Tryout[] {
  const { paket } = ambilUjian(db, ujianId);
  const baris = tahapId
    ? semua<BarisTryout>(db, `${SQL_TRYOUT} WHERE t.ujian_id = ? AND t.tahap_id = ? ORDER BY t.tanggal DESC, t.id DESC`, ujianId, tahapId)
    : semua<BarisTryout>(db, `${SQL_TRYOUT} WHERE t.ujian_id = ? ORDER BY t.tanggal DESC, t.id DESC`, ujianId);
  return baris.map((r) => keTryout(r, paket));
}

export function ambilTryout(db: Db, id: number): Tryout {
  const r = wajibAda(satu<BarisTryout>(db, `${SQL_TRYOUT} WHERE t.id = ?`, id), 'Tryout');
  return keTryout(r, ambilUjian(db, r.ujian_id).paket);
}

function validasiTryout(paket: Paket, d: z.output<typeof tryoutInputSchema>): void {
  const tahap = cariTahap(paket, d.tahapId);
  if (!tahap) throw new GalatPengguna(`Tahap "${d.tahapId}" tidak ada di paket`);
  const galat = periksaSkor(tahap, d.skor);
  const unitValid = new Set(daftarUnit(paket, d.tahapId).map((u) => u.id));
  for (const [unitId, r] of Object.entries(d.rincian)) {
    if (!unitValid.has(unitId)) galat.push(`subtopik "${unitId}" tidak ada di tahap ${tahap.nama}`);
    if (r.soal !== undefined && r.salah > r.soal) galat.push(`subtopik "${unitId}": jumlah salah melebihi jumlah soal`);
  }
  if (galat.length) throw new GalatPengguna('Data tryout tidak valid', 400, galat);
}

/** Buang rincian kosong (salah 0 tanpa jumlah soal) agar data tetap ringkas. */
function rapikanRincian(r: Record<string, { salah: number; soal?: number }>) {
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v.salah > 0 || v.soal !== undefined));
}

export function buatTryout(db: Db, ujianId: string, body: unknown): Tryout {
  const { paket } = ambilUjian(db, ujianId);
  const d = urai(tryoutInputSchema, body);
  validasiTryout(paket, d);
  const kini = sekarangIso();
  const { id } = jalankan(
    db,
    `INSERT INTO tryout (ujian_id, tahap_id, tanggal, sumber, nama, durasi_menit, skor, rincian, catatan, dibuat, diubah)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ujianId,
    d.tahapId,
    d.tanggal,
    d.sumber,
    d.nama,
    d.durasiMenit,
    JSON.stringify(d.skor),
    JSON.stringify(rapikanRincian(d.rincian)),
    d.catatan,
    kini,
    kini,
  );
  return ambilTryout(db, id);
}

export function ubahTryout(db: Db, id: number, body: unknown): Tryout {
  const lama = ambilTryout(db, id);
  const { paket } = ambilUjian(db, lama.ujianId);
  const d = urai(tryoutInputSchema, body);
  validasiTryout(paket, d);
  jalankan(
    db,
    `UPDATE tryout SET tahap_id = ?, tanggal = ?, sumber = ?, nama = ?, durasi_menit = ?, skor = ?, rincian = ?, catatan = ?, diubah = ? WHERE id = ?`,
    d.tahapId,
    d.tanggal,
    d.sumber,
    d.nama,
    d.durasiMenit,
    JSON.stringify(d.skor),
    JSON.stringify(rapikanRincian(d.rincian)),
    d.catatan,
    sekarangIso(),
    id,
  );
  return ambilTryout(db, id);
}

export function hapusTryout(db: Db, id: number): void {
  ambilTryout(db, id);
  jalankan(db, 'DELETE FROM tryout WHERE id = ?', id);
}

// ── Soal salah ────────────────────────────────────────────────────────────

interface BarisSoal {
  id: number;
  ujian_id: string;
  tryout_id: number | null;
  tahap_id: string;
  komponen_id: string;
  unit_id: string | null;
  soal: string;
  opsi: string;
  jawaban_benar: string;
  jawaban_saya: string;
  pembahasan: string;
  status: 'baru' | 'paham';
  dibuat: string;
}

function keSoal(r: BarisSoal): SoalSalah {
  return {
    id: r.id,
    ujianId: r.ujian_id,
    tryoutId: r.tryout_id,
    tahapId: r.tahap_id,
    komponenId: r.komponen_id,
    unitId: r.unit_id,
    soal: r.soal,
    opsi: json(r.opsi, {}),
    jawabanBenar: r.jawaban_benar,
    jawabanSaya: r.jawaban_saya,
    pembahasan: r.pembahasan,
    status: r.status,
    dibuat: r.dibuat,
  };
}

export function daftarSoalSalah(db: Db, ujianId: string, filter: { tryoutId?: number } = {}): SoalSalah[] {
  ambilUjian(db, ujianId);
  const baris =
    filter.tryoutId !== undefined
      ? semua<BarisSoal>(db, 'SELECT * FROM soal_salah WHERE ujian_id = ? AND tryout_id = ? ORDER BY id DESC', ujianId, filter.tryoutId)
      : semua<BarisSoal>(db, 'SELECT * FROM soal_salah WHERE ujian_id = ? ORDER BY id DESC', ujianId);
  return baris.map(keSoal);
}

export function ambilSoalSalah(db: Db, id: number): SoalSalah {
  return keSoal(wajibAda(satu<BarisSoal>(db, 'SELECT * FROM soal_salah WHERE id = ?', id), 'Soal'));
}

function validasiSoal(db: Db, paket: Paket, ujianId: string, d: z.output<typeof soalSalahInputSchema>): void {
  if (!cariKomponen(paket, d.tahapId, d.komponenId)) throw new GalatPengguna('Komponen tidak ada di paket');
  const opsi = Object.entries(d.opsi).filter(([, v]) => v.trim());
  d.opsi = Object.fromEntries(opsi);
  if (opsi.length === 1) throw new GalatPengguna('Isi minimal 2 opsi jawaban, atau kosongkan semua opsi untuk soal isian');
  if (opsi.length >= 2) {
    d.jawabanBenar = d.jawabanBenar.trim().toUpperCase();
    if (!d.opsi[d.jawabanBenar]) throw new GalatPengguna('Jawaban benar harus berupa huruf salah satu opsi yang terisi (mis. "C")');
    d.jawabanSaya = d.jawabanSaya.trim().toUpperCase();
  }
  if (d.unitId && !daftarUnit(paket, d.tahapId).some((u) => u.id === d.unitId && u.komponenId === d.komponenId)) {
    throw new GalatPengguna('Subtopik tidak cocok dengan komponen');
  }
  if (d.tryoutId !== null) {
    const t = satu<{ ujian_id: string }>(db, 'SELECT ujian_id FROM tryout WHERE id = ?', d.tryoutId);
    if (!t || t.ujian_id !== ujianId) throw new GalatPengguna('Tryout tidak ditemukan pada ujian ini');
  }
}

export function buatSoalSalah(db: Db, ujianId: string, body: unknown): SoalSalah {
  const { paket } = ambilUjian(db, ujianId);
  const d = urai(soalSalahInputSchema, body);
  validasiSoal(db, paket, ujianId, d);
  const kini = sekarangIso();
  const { id } = jalankan(
    db,
    `INSERT INTO soal_salah (ujian_id, tryout_id, tahap_id, komponen_id, unit_id, soal, opsi, jawaban_benar, jawaban_saya, pembahasan, status, dibuat, diubah)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ujianId,
    d.tryoutId,
    d.tahapId,
    d.komponenId,
    d.unitId,
    d.soal,
    JSON.stringify(d.opsi),
    d.jawabanBenar,
    d.jawabanSaya,
    d.pembahasan,
    d.status,
    kini,
    kini,
  );
  return ambilSoalSalah(db, id);
}

export function ubahSoalSalah(db: Db, id: number, body: unknown): SoalSalah {
  const lama = ambilSoalSalah(db, id);
  const { paket } = ambilUjian(db, lama.ujianId);
  const d = urai(soalSalahInputSchema, body);
  validasiSoal(db, paket, lama.ujianId, d);
  jalankan(
    db,
    `UPDATE soal_salah SET tryout_id = ?, tahap_id = ?, komponen_id = ?, unit_id = ?, soal = ?, opsi = ?, jawaban_benar = ?,
       jawaban_saya = ?, pembahasan = ?, status = ?, diubah = ? WHERE id = ?`,
    d.tryoutId,
    d.tahapId,
    d.komponenId,
    d.unitId,
    d.soal,
    JSON.stringify(d.opsi),
    d.jawabanBenar,
    d.jawabanSaya,
    d.pembahasan,
    d.status,
    sekarangIso(),
    id,
  );
  return ambilSoalSalah(db, id);
}

export function hapusSoalSalah(db: Db, id: number): void {
  ambilSoalSalah(db, id);
  jalankan(db, 'DELETE FROM soal_salah WHERE id = ?', id);
}

// ── Sesi belajar ──────────────────────────────────────────────────────────

interface BarisSesi {
  id: number;
  ujian_id: string;
  tanggal: string;
  durasi_menit: number;
  tahap_id: string | null;
  komponen_id: string | null;
  unit_id: string | null;
  sumber: string;
  pemahaman: number | null;
  catatan: string;
}

function keSesi(r: BarisSesi): Sesi {
  return {
    id: r.id,
    ujianId: r.ujian_id,
    tanggal: r.tanggal,
    durasiMenit: r.durasi_menit,
    tahapId: r.tahap_id,
    komponenId: r.komponen_id,
    unitId: r.unit_id,
    sumber: r.sumber,
    pemahaman: r.pemahaman,
    catatan: r.catatan,
  };
}

export function daftarSesi(db: Db, ujianId: string, rentang: { dari?: string; sampai?: string } = {}): Sesi[] {
  ambilUjian(db, ujianId);
  return semua<BarisSesi>(
    db,
    'SELECT * FROM sesi WHERE ujian_id = ? AND tanggal >= ? AND tanggal <= ? ORDER BY tanggal DESC, id DESC',
    ujianId,
    rentang.dari ?? '0000-00-00',
    rentang.sampai ?? '9999-99-99',
  ).map(keSesi);
}

function validasiSesi(paket: Paket, d: z.output<typeof sesiInputSchema>): void {
  if (d.tahapId && !cariTahap(paket, d.tahapId)) throw new GalatPengguna('Tahap tidak ada di paket');
  if (d.komponenId && (!d.tahapId || !cariKomponen(paket, d.tahapId, d.komponenId))) throw new GalatPengguna('Komponen tidak ada di paket');
  if (d.unitId && !daftarUnit(paket, d.tahapId ?? undefined).some((u) => u.id === d.unitId)) throw new GalatPengguna('Subtopik tidak ada di paket');
}

export function buatSesi(db: Db, ujianId: string, body: unknown): Sesi {
  const { paket } = ambilUjian(db, ujianId);
  const d = urai(sesiInputSchema, body);
  validasiSesi(paket, d);
  const kini = sekarangIso();
  const { id } = jalankan(
    db,
    `INSERT INTO sesi (ujian_id, tanggal, durasi_menit, tahap_id, komponen_id, unit_id, sumber, pemahaman, catatan, dibuat, diubah)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ujianId,
    d.tanggal,
    d.durasiMenit,
    d.tahapId,
    d.komponenId,
    d.unitId,
    d.sumber,
    d.pemahaman,
    d.catatan,
    kini,
    kini,
  );
  return keSesi(satu<BarisSesi>(db, 'SELECT * FROM sesi WHERE id = ?', id)!);
}

export function ubahSesi(db: Db, id: number, body: unknown): Sesi {
  const lama = wajibAda(satu<BarisSesi>(db, 'SELECT * FROM sesi WHERE id = ?', id), 'Sesi');
  const { paket } = ambilUjian(db, lama.ujian_id);
  const d = urai(sesiInputSchema, body);
  validasiSesi(paket, d);
  jalankan(
    db,
    `UPDATE sesi SET tanggal = ?, durasi_menit = ?, tahap_id = ?, komponen_id = ?, unit_id = ?, sumber = ?, pemahaman = ?, catatan = ?, diubah = ? WHERE id = ?`,
    d.tanggal,
    d.durasiMenit,
    d.tahapId,
    d.komponenId,
    d.unitId,
    d.sumber,
    d.pemahaman,
    d.catatan,
    sekarangIso(),
    id,
  );
  return keSesi(satu<BarisSesi>(db, 'SELECT * FROM sesi WHERE id = ?', id)!);
}

export function hapusSesi(db: Db, id: number): void {
  wajibAda(satu(db, 'SELECT id FROM sesi WHERE id = ?', id), 'Sesi');
  jalankan(db, 'DELETE FROM sesi WHERE id = ?', id);
}

// ── Event kalender ────────────────────────────────────────────────────────

export interface BarisEvent {
  id: number;
  ujian_id: string | null;
  sumber: 'paket' | 'manual';
  kunci_sumber: string | null;
  judul: string;
  deskripsi: string;
  jenis: string;
  mulai: string;
  selesai: string;
  jam: string | null;
  selesai_ditandai: number;
  pengingat: string;
}

export function keEvent(r: BarisEvent): EventKalender {
  return {
    id: r.id,
    ujianId: r.ujian_id,
    sumber: r.sumber,
    kunciSumber: r.kunci_sumber,
    judul: r.judul,
    deskripsi: r.deskripsi,
    jenis: r.jenis,
    mulai: r.mulai,
    selesai: r.selesai,
    jam: r.jam,
    selesaiDitandai: !!r.selesai_ditandai,
    pengingat: json<Pengingat[]>(r.pengingat, []),
  };
}

export function ambilEvent(db: Db, id: number): EventKalender {
  return keEvent(wajibAda(satu<BarisEvent>(db, 'SELECT * FROM event WHERE id = ? AND disembunyikan = 0', id), 'Event'));
}

function validasiEvent(db: Db, d: z.output<typeof eventInputSchema>): void {
  const mesin = JENIS_EVENT_MESIN.some((j) => j.id === d.jenis);
  if (d.ujianId) {
    const { paket } = ambilUjian(db, d.ujianId);
    if (!mesin && !paket.jenisEvent.some((j) => j.id === d.jenis)) throw new GalatPengguna(`Jenis event "${d.jenis}" tidak dikenal`);
  } else if (!mesin) {
    throw new GalatPengguna(`Jenis event "${d.jenis}" tidak dikenal`);
  }
  if (d.selesai && d.selesai < d.mulai) throw new GalatPengguna('Tanggal selesai sebelum tanggal mulai');
}

export function buatEvent(db: Db, body: unknown): EventKalender {
  const d = urai(eventInputSchema, body);
  validasiEvent(db, d);
  const kini = sekarangIso();
  const { id } = jalankan(
    db,
    `INSERT INTO event (ujian_id, sumber, judul, deskripsi, jenis, mulai, selesai, jam, selesai_ditandai, pengingat, dibuat, diubah)
     VALUES (?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    d.ujianId,
    d.judul,
    d.deskripsi,
    d.jenis,
    d.mulai,
    d.selesai ?? d.mulai,
    d.jam,
    d.selesaiDitandai ? 1 : 0,
    JSON.stringify(d.pengingat),
    kini,
    kini,
  );
  return ambilEvent(db, id);
}

export function ubahEvent(db: Db, id: number, body: unknown): EventKalender {
  const lama = ambilEvent(db, id);
  const d = urai(eventInputSchema, body);
  if (lama.sumber === 'paket') d.ujianId = lama.ujianId;
  validasiEvent(db, d);
  jalankan(
    db,
    `UPDATE event SET ujian_id = ?, judul = ?, deskripsi = ?, jenis = ?, mulai = ?, selesai = ?, jam = ?, selesai_ditandai = ?, pengingat = ?,
       diubah_pengguna = CASE WHEN sumber = 'paket' THEN 1 ELSE diubah_pengguna END, diubah = ? WHERE id = ?`,
    d.ujianId,
    d.judul,
    d.deskripsi,
    d.jenis,
    d.mulai,
    d.selesai ?? d.mulai,
    d.jam,
    d.selesaiDitandai ? 1 : 0,
    JSON.stringify(d.pengingat),
    sekarangIso(),
    id,
  );
  return ambilEvent(db, id);
}

/** Tandai selesai/belum tanpa menganggap event paket "diubah pengguna". */
export function tandaiEvent(db: Db, id: number, selesai: boolean): EventKalender {
  ambilEvent(db, id);
  jalankan(db, 'UPDATE event SET selesai_ditandai = ?, diubah = ? WHERE id = ?', selesai ? 1 : 0, sekarangIso(), id);
  return ambilEvent(db, id);
}

export function hapusEvent(db: Db, id: number): void {
  const e = ambilEvent(db, id);
  // Event paket disembunyikan (bukan dihapus) agar tidak muncul lagi saat paket disinkronkan.
  if (e.sumber === 'paket') jalankan(db, 'UPDATE event SET disembunyikan = 1, diubah_pengguna = 1 WHERE id = ?', id);
  else jalankan(db, 'DELETE FROM event WHERE id = ?', id);
}

// ── Checklist ─────────────────────────────────────────────────────────────

interface BarisChecklist {
  id: number;
  ujian_id: string;
  grup: string;
  label: string;
  tenggat: string | null;
  catatan: string;
  selesai: number;
  urutan: number;
}

function keChecklist(r: BarisChecklist): ChecklistItem {
  return {
    id: r.id,
    ujianId: r.ujian_id,
    grup: r.grup,
    label: r.label,
    tenggat: r.tenggat,
    catatan: r.catatan,
    selesai: !!r.selesai,
    urutan: r.urutan,
  };
}

export function daftarChecklist(db: Db, ujianId: string): ChecklistItem[] {
  ambilUjian(db, ujianId);
  return semua<BarisChecklist>(db, 'SELECT * FROM checklist WHERE ujian_id = ? ORDER BY urutan, id', ujianId).map(keChecklist);
}

export function buatChecklist(db: Db, ujianId: string, body: unknown): ChecklistItem {
  ambilUjian(db, ujianId);
  const d = urai(checklistInputSchema, body);
  const kini = sekarangIso();
  const urutan = Number(satu<{ m: number | null }>(db, 'SELECT MAX(urutan) AS m FROM checklist WHERE ujian_id = ?', ujianId)?.m ?? -1) + 1;
  const { id } = jalankan(
    db,
    `INSERT INTO checklist (ujian_id, grup, label, tenggat, catatan, selesai, urutan, dibuat, diubah) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ujianId,
    d.grup,
    d.label,
    d.tenggat,
    d.catatan,
    d.selesai ? 1 : 0,
    urutan,
    kini,
    kini,
  );
  return keChecklist(satu<BarisChecklist>(db, 'SELECT * FROM checklist WHERE id = ?', id)!);
}

export function ubahChecklist(db: Db, id: number, body: unknown): ChecklistItem {
  wajibAda(satu(db, 'SELECT id FROM checklist WHERE id = ?', id), 'Item checklist');
  const d = urai(checklistInputSchema, body);
  jalankan(
    db,
    'UPDATE checklist SET grup = ?, label = ?, tenggat = ?, catatan = ?, selesai = ?, diubah = ? WHERE id = ?',
    d.grup,
    d.label,
    d.tenggat,
    d.catatan,
    d.selesai ? 1 : 0,
    sekarangIso(),
    id,
  );
  return keChecklist(satu<BarisChecklist>(db, 'SELECT * FROM checklist WHERE id = ?', id)!);
}

export function hapusChecklist(db: Db, id: number): void {
  wajibAda(satu(db, 'SELECT id FROM checklist WHERE id = ?', id), 'Item checklist');
  jalankan(db, 'DELETE FROM checklist WHERE id = ?', id);
}

// ── Catatan evaluasi mingguan ─────────────────────────────────────────────

export function daftarCatatanMingguan(db: Db, ujianId: string): CatatanMingguan[] {
  ambilUjian(db, ujianId);
  return semua<CatatanMingguan>(db, 'SELECT awal, catatan FROM catatan_mingguan WHERE ujian_id = ? ORDER BY awal DESC', ujianId);
}

export function simpanCatatanMingguan(db: Db, ujianId: string, awal: string, catatan: string): CatatanMingguan {
  ambilUjian(db, ujianId);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(awal)) throw new GalatPengguna('Format tanggal minggu tidak valid');
  if (catatan.length > 20000) throw new GalatPengguna('Catatan terlalu panjang');
  jalankan(
    db,
    `INSERT INTO catatan_mingguan (ujian_id, awal, catatan, diubah) VALUES (?, ?, ?, ?)
     ON CONFLICT(ujian_id, awal) DO UPDATE SET catatan = excluded.catatan, diubah = excluded.diubah`,
    ujianId,
    awal,
    catatan,
    sekarangIso(),
  );
  return { awal, catatan };
}
