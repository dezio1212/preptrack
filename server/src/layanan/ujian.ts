import {
  normalisasiPaket,
  targetSchema,
  type Paket,
  type StatusUjian,
  type Target,
  type UjianDetail,
  type UjianRingkas,
} from '@preptrack/shared';
import { type Db, semua, satu, jalankan, transaksi, sekarangIso, json } from '../db.ts';

export class GalatPengguna extends Error {
  constructor(
    pesan: string,
    public readonly status = 400,
    public readonly detail?: string[],
  ) {
    super(pesan);
  }
}

interface BarisUjian {
  id: string;
  nama: string;
  singkatan: string | null;
  status: StatusUjian;
  paket: string;
  target: string;
  dibuat: string;
  diubah: string;
}

function keRingkas(r: BarisUjian): UjianRingkas {
  return { id: r.id, nama: r.nama, singkatan: r.singkatan, status: r.status, dibuat: r.dibuat, diubah: r.diubah };
}

function keDetail(r: BarisUjian): UjianDetail {
  return {
    ...keRingkas(r),
    paket: json<Paket>(r.paket, null as unknown as Paket),
    target: targetSchema.parse(json(r.target, {})),
  };
}

export function daftarUjian(db: Db): UjianRingkas[] {
  return semua<BarisUjian>(
    db,
    `SELECT * FROM ujian ORDER BY CASE status WHEN 'aktif' THEN 0 WHEN 'selesai' THEN 1 ELSE 2 END, diubah DESC`,
  ).map(keRingkas);
}

export function ambilUjian(db: Db, id: string): UjianDetail {
  const r = satu<BarisUjian>(db, 'SELECT * FROM ujian WHERE id = ?', id);
  if (!r) throw new GalatPengguna(`Ujian "${id}" tidak ditemukan`, 404);
  return keDetail(r);
}

export function adaUjian(db: Db, id: string): boolean {
  return !!satu(db, 'SELECT 1 AS x FROM ujian WHERE id = ?', id);
}

export function validasiPaket(input: unknown): Paket {
  const hasil = normalisasiPaket(input);
  if (!hasil.ok) throw new GalatPengguna('Paket ujian tidak valid', 400, hasil.galat);
  return hasil.paket;
}

/** Impor paket baru. Bila id sudah ada dan `timpa` false → 409. */
export function imporPaket(db: Db, input: unknown, opsi: { timpa?: boolean } = {}): UjianDetail {
  const paket = validasiPaket(input);
  return transaksi(db, () => {
    const ada = satu<BarisUjian>(db, 'SELECT * FROM ujian WHERE id = ?', paket.id);
    const kini = sekarangIso();
    if (ada && !opsi.timpa) throw new GalatPengguna(`Ujian dengan id "${paket.id}" sudah ada`, 409);
    if (ada) {
      jalankan(
        db,
        'UPDATE ujian SET nama = ?, singkatan = ?, paket = ?, diubah = ? WHERE id = ?',
        paket.nama,
        paket.singkatan ?? null,
        JSON.stringify(paket),
        kini,
        paket.id,
      );
    } else {
      const target: Target = targetSchema.parse({
        jamPerMinggu: paket.target.jamPerMinggu ?? null,
        tryoutPerMinggu: paket.target.tryoutPerMinggu ?? null,
      });
      jalankan(
        db,
        'INSERT INTO ujian (id, nama, singkatan, status, paket, target, dibuat, diubah) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        paket.id,
        paket.nama,
        paket.singkatan ?? null,
        'aktif',
        JSON.stringify(paket),
        JSON.stringify(target),
        kini,
        kini,
      );
    }
    sinkronPaket(db, paket);
    return ambilUjian(db, paket.id);
  });
}

export function perbaruiPaket(db: Db, id: string, input: unknown): UjianDetail {
  const paket = validasiPaket(input);
  if (paket.id !== id) throw new GalatPengguna('id paket tidak boleh diubah', 400);
  ambilUjian(db, id);
  return imporPaket(db, paket, { timpa: true });
}

export function ubahUjian(db: Db, id: string, ubah: { status?: StatusUjian; target?: unknown }): UjianDetail {
  ambilUjian(db, id);
  const kini = sekarangIso();
  if (ubah.status) jalankan(db, 'UPDATE ujian SET status = ?, diubah = ? WHERE id = ?', ubah.status, kini, id);
  if (ubah.target !== undefined) {
    const t = targetSchema.safeParse(ubah.target);
    if (!t.success) throw new GalatPengguna('Target tidak valid', 400, t.error.issues.map((i) => i.message));
    jalankan(db, 'UPDATE ujian SET target = ?, diubah = ? WHERE id = ?', JSON.stringify(t.data), kini, id);
  }
  return ambilUjian(db, id);
}

export function hapusUjian(db: Db, id: string): void {
  ambilUjian(db, id);
  jalankan(db, 'DELETE FROM ujian WHERE id = ?', id);
}

/**
 * Selaraskan event & checklist bersumber paket. Event yang sudah diubah
 * pengguna tidak ditimpa; item checklist yang sudah ada tidak diubah.
 */
function sinkronPaket(db: Db, paket: Paket): void {
  const kini = sekarangIso();
  const jenis = new Map(paket.jenisEvent.map((j) => [j.id, j]));
  const kunciAktif = new Set<string>();

  for (const item of paket.timeline) {
    const kunci = `timeline:${item.id}`;
    kunciAktif.add(kunci);
    const pengingat = JSON.stringify(item.pengingat ?? jenis.get(item.jenis)?.pengingat ?? []);
    const ada = satu<{ id: number; diubah_pengguna: number }>(
      db,
      'SELECT id, diubah_pengguna FROM event WHERE ujian_id = ? AND kunci_sumber = ?',
      paket.id,
      kunci,
    );
    if (!ada) {
      jalankan(
        db,
        `INSERT INTO event (ujian_id, sumber, kunci_sumber, judul, deskripsi, jenis, mulai, selesai, pengingat, dibuat, diubah)
         VALUES (?, 'paket', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        paket.id,
        kunci,
        item.judul,
        item.catatan ?? '',
        item.jenis,
        item.mulai,
        item.selesai,
        pengingat,
        kini,
        kini,
      );
    } else if (!ada.diubah_pengguna) {
      jalankan(
        db,
        'UPDATE event SET judul = ?, deskripsi = ?, jenis = ?, mulai = ?, selesai = ?, pengingat = ?, diubah = ? WHERE id = ?',
        item.judul,
        item.catatan ?? '',
        item.jenis,
        item.mulai,
        item.selesai,
        pengingat,
        kini,
        ada.id,
      );
    }
  }
  for (const e of semua<{ id: number; kunci_sumber: string; diubah_pengguna: number }>(
    db,
    "SELECT id, kunci_sumber, diubah_pengguna FROM event WHERE ujian_id = ? AND sumber = 'paket'",
    paket.id,
  )) {
    if (!kunciAktif.has(e.kunci_sumber) && !e.diubah_pengguna) jalankan(db, 'DELETE FROM event WHERE id = ?', e.id);
  }

  paket.checklist.forEach((c, i) => {
    jalankan(
      db,
      `INSERT OR IGNORE INTO checklist (ujian_id, sumber, kunci_sumber, grup, label, tenggat, catatan, urutan, dibuat, diubah)
       VALUES (?, 'paket', ?, ?, ?, ?, ?, ?, ?, ?)`,
      paket.id,
      `checklist:${c.id}`,
      c.grup,
      c.label,
      c.tenggat ?? null,
      c.catatan ?? '',
      i,
      kini,
      kini,
    );
  });
}
