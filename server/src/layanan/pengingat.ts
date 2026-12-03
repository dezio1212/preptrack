import {
  tambahHari,
  hariIni,
  waktuZonaKeUtc,
  formatTanggal,
  labelSingkat,
  type EventKalender,
  type Notifikasi,
  type PengingatMendatang,
  type Paket,
} from '@preptrack/shared';
import { type Db, semua, jalankan, satu, json } from '../db.ts';
import { keEvent, type BarisEvent } from './data.ts';

/** Batas keterlambatan: pengingat yang terlewat lebih dari ini tidak dikirim lagi. */
const BATAS_TERLAMBAT_MS = 36 * 3600 * 1000;

export interface JadwalPengingat {
  kunci: string;
  waktu: Date;
  judul: string;
  isi: string;
}

export function jadwalPengingat(e: EventKalender, zona: string, jamBawaan: string, label?: string): JadwalPengingat[] {
  const awalan = label ? `[${label}] ` : '';
  return e.pengingat.map((p) => {
    const acuan = p.acuan === 'selesai' ? e.selesai : e.mulai;
    const waktu = waktuZonaKeUtc(tambahHari(acuan, -p.hari), e.jam ?? jamBawaan, zona);
    const tgl = formatTanggal(acuan, { hari: true });
    let judul: string;
    let isi: string;
    if (p.acuan === 'selesai' && e.selesai !== e.mulai) {
      judul = p.hari === 0 ? `Hari terakhir: ${e.judul}` : `${p.hari} hari lagi berakhir: ${e.judul}`;
      isi = `${awalan}Batas akhir ${tgl}.`;
    } else {
      judul = p.hari === 0 ? `Hari ini: ${e.judul}` : `H-${p.hari}: ${e.judul}`;
      isi = `${awalan}${p.hari === 0 ? 'Dimulai hari ini' : `Dimulai ${tgl}`}${e.jam ? ` pukul ${e.jam}` : ''}.`;
    }
    return { kunci: `${e.id}:${p.acuan}:${p.hari}:${acuan}`, waktu, judul, isi };
  });
}

interface BarisEventLabel extends BarisEvent {
  paket_ujian: string | null;
}

function eventBerpengingat(db: Db, zona: string): Array<{ e: EventKalender; label?: string }> {
  const kemarin = tambahHari(hariIni(zona), -2);
  return semua<BarisEventLabel>(
    db,
    `SELECT e.*, u.paket AS paket_ujian FROM event e LEFT JOIN ujian u ON u.id = e.ujian_id
     WHERE e.disembunyikan = 0 AND e.selesai_ditandai = 0 AND e.pengingat != '[]' AND e.selesai >= ?
       AND (e.ujian_id IS NULL OR u.status != 'arsip')`,
    kemarin,
  ).map((r) => {
    const paket = r.paket_ujian ? json<Paket | null>(r.paket_ujian, null) : null;
    return { e: keEvent(r), label: paket ? labelSingkat(paket) : undefined };
  });
}

export type PengirimPush = (n: { judul: string; isi: string; url: string; tag: string }) => Promise<void>;

/** Buat notifikasi untuk pengingat yang jatuh tempo; kirim push untuk yang baru. */
export async function prosesPengingat(
  db: Db,
  opsi: { zona: string; jam: string; kirim?: PengirimPush; sekarang?: Date },
): Promise<number> {
  const kini = opsi.sekarang ?? new Date();
  let jumlah = 0;
  for (const { e, label } of eventBerpengingat(db, opsi.zona)) {
    for (const j of jadwalPengingat(e, opsi.zona, opsi.jam, label)) {
      const selisih = kini.getTime() - j.waktu.getTime();
      if (selisih < 0 || selisih > BATAS_TERLAMBAT_MS) continue;
      const r = jalankan(
        db,
        `INSERT OR IGNORE INTO notifikasi (kunci, ujian_id, event_id, waktu, judul, isi) VALUES (?, ?, ?, ?, ?, ?)`,
        j.kunci,
        e.ujianId,
        e.id,
        j.waktu.toISOString(),
        j.judul,
        j.isi,
      );
      if (r.changes === 0) continue;
      jumlah++;
      if (opsi.kirim) {
        try {
          await opsi.kirim({ judul: j.judul, isi: j.isi, url: '/kalender', tag: j.kunci });
          jalankan(db, 'UPDATE notifikasi SET dikirim = 1 WHERE id = ?', r.id);
        } catch {
          // Gagal kirim push tidak menggagalkan notifikasi di aplikasi.
        }
      }
    }
  }
  return jumlah;
}

export function pengingatMendatang(db: Db, opsi: { zona: string; jam: string; hari: number; sekarang?: Date }): PengingatMendatang[] {
  const kini = opsi.sekarang ?? new Date();
  const batas = kini.getTime() + opsi.hari * 86_400_000;
  const hasil: PengingatMendatang[] = [];
  for (const { e, label } of eventBerpengingat(db, opsi.zona)) {
    for (const j of jadwalPengingat(e, opsi.zona, opsi.jam, label)) {
      const t = j.waktu.getTime();
      if (t >= kini.getTime() && t <= batas) {
        hasil.push({ eventId: e.id, ujianId: e.ujianId, judul: j.judul, isi: j.isi, waktu: j.waktu.toISOString() });
      }
    }
  }
  return hasil.sort((a, b) => a.waktu.localeCompare(b.waktu));
}

interface BarisNotif {
  id: number;
  ujian_id: string | null;
  event_id: number | null;
  waktu: string;
  judul: string;
  isi: string;
  dibaca: number;
}

export function daftarNotifikasi(db: Db, batas = 50): { item: Notifikasi[]; belumDibaca: number } {
  const item = semua<BarisNotif>(db, 'SELECT * FROM notifikasi ORDER BY waktu DESC, id DESC LIMIT ?', batas).map((r) => ({
    id: r.id,
    ujianId: r.ujian_id,
    eventId: r.event_id,
    waktu: r.waktu,
    judul: r.judul,
    isi: r.isi,
    dibaca: !!r.dibaca,
  }));
  const belumDibaca = Number(satu<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM notifikasi WHERE dibaca = 0')?.n ?? 0);
  return { item, belumDibaca };
}

export function tandaiNotifikasiDibaca(db: Db, id?: number): void {
  if (id === undefined) jalankan(db, 'UPDATE notifikasi SET dibaca = 1 WHERE dibaca = 0');
  else jalankan(db, 'UPDATE notifikasi SET dibaca = 1 WHERE id = ?', id);
}
