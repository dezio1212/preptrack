import {
  JENIS_EVENT_MESIN,
  WARNA_ENTRI,
  tambahHari,
  waktuZonaKeUtc,
  formatDurasi,
  labelSingkat,
  type ItemKalender,
  type Paket,
  type Pengingat,
} from '@preptrack/shared';
import { type Db, semua, json } from '../db.ts';
import { keEvent, type BarisEvent } from './data.ts';
import { ambilUjian } from './ujian.ts';

interface UjianRingan {
  id: string;
  paket: Paket;
}

function ujianTerlihat(db: Db, ujianId?: string): UjianRingan[] {
  const baris = ujianId
    ? semua<{ id: string; paket: string }>(db, 'SELECT id, paket FROM ujian WHERE id = ?', ujianId)
    : semua<{ id: string; paket: string }>(db, "SELECT id, paket FROM ujian WHERE status != 'arsip'");
  return baris.map((b) => ({ id: b.id, paket: json<Paket>(b.paket, null as unknown as Paket) }));
}

export function warnaJenis(paket: Paket | undefined, jenis: string): string {
  return (
    paket?.jenisEvent.find((j) => j.id === jenis)?.warna ??
    JENIS_EVENT_MESIN.find((j) => j.id === jenis)?.warna ??
    '#64748b'
  );
}

export function itemKalender(db: Db, opsi: { dari: string; sampai: string; ujianId?: string }): ItemKalender[] {
  const ujian = ujianTerlihat(db, opsi.ujianId);
  const peta = new Map(ujian.map((u) => [u.id, u]));
  const ids = ujian.map((u) => u.id);
  const tanda = ids.map(() => '?').join(',') || "''";
  const banyakUjian = ids.length > 1;
  const awalan = (id: string | null) => (banyakUjian && id ? `[${labelSingkat(peta.get(id)!.paket)}] ` : '');
  const hasil: ItemKalender[] = [];

  const events = semua<BarisEvent>(
    db,
    `SELECT * FROM event WHERE disembunyikan = 0 AND mulai <= ? AND selesai >= ? AND (ujian_id IS NULL OR ujian_id IN (${tanda}))
     ORDER BY mulai`,
    opsi.sampai,
    opsi.dari,
    ...ids,
  );
  for (const r of events) {
    const e = keEvent(r);
    hasil.push({
      id: `event-${e.id}`,
      tipe: 'event',
      refId: e.id,
      ujianId: e.ujianId,
      judul: awalan(e.ujianId) + e.judul,
      mulai: e.mulai,
      selesai: e.selesai,
      jam: e.jam,
      jenis: e.jenis,
      warna: warnaJenis(e.ujianId ? peta.get(e.ujianId)?.paket : undefined, e.jenis),
      selesaiDitandai: e.selesaiDitandai,
    });
  }

  if (ids.length) {
    const tryouts = semua<{ id: number; ujian_id: string; tanggal: string; nama: string; sumber: string }>(
      db,
      `SELECT id, ujian_id, tanggal, nama, sumber FROM tryout WHERE ujian_id IN (${tanda}) AND tanggal BETWEEN ? AND ?`,
      ...ids,
      opsi.dari,
      opsi.sampai,
    );
    for (const t of tryouts) {
      hasil.push({
        id: `tryout-${t.id}`,
        tipe: 'tryout',
        refId: t.id,
        ujianId: t.ujian_id,
        judul: `${awalan(t.ujian_id)}Tryout: ${t.nama || t.sumber || 'tanpa nama'}`,
        mulai: t.tanggal,
        selesai: t.tanggal,
        jam: null,
        jenis: 'tryout',
        warna: WARNA_ENTRI.tryout,
        selesaiDitandai: true,
      });
    }

    const sesi = semua<{ ujian_id: string; tanggal: string; menit: number; jumlah: number }>(
      db,
      `SELECT ujian_id, tanggal, SUM(durasi_menit) AS menit, COUNT(*) AS jumlah FROM sesi
       WHERE ujian_id IN (${tanda}) AND tanggal BETWEEN ? AND ? GROUP BY ujian_id, tanggal`,
      ...ids,
      opsi.dari,
      opsi.sampai,
    );
    for (const s of sesi) {
      hasil.push({
        id: `sesi-${s.ujian_id}-${s.tanggal}`,
        tipe: 'sesi',
        refId: s.tanggal,
        ujianId: s.ujian_id,
        judul: `${awalan(s.ujian_id)}Belajar ${formatDurasi(Number(s.menit))}${Number(s.jumlah) > 1 ? ` (${s.jumlah} sesi)` : ''}`,
        mulai: s.tanggal,
        selesai: s.tanggal,
        jam: null,
        jenis: 'sesi',
        warna: WARNA_ENTRI.sesi,
        selesaiDitandai: true,
      });
    }
  }
  return hasil;
}

// ── Ekspor iCalendar ──────────────────────────────────────────────────────

function escIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function lipat(baris: string): string {
  const out: string[] = [];
  let sisa = baris;
  while (Buffer.byteLength(sisa, 'utf8') > 74) {
    let n = 74;
    while (Buffer.byteLength(sisa.slice(0, n), 'utf8') > 74) n--;
    out.push(sisa.slice(0, n));
    sisa = ' ' + sisa.slice(n);
  }
  out.push(sisa);
  return out.join('\r\n');
}

const tglIcs = (t: string) => t.replace(/-/g, '');
const utcIcs = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function eksporIcs(db: Db, ujianId: string, zona: string, jamPengingat: string): string {
  const ujian = ambilUjian(db, ujianId);
  const baris = semua<BarisEvent>(db, 'SELECT * FROM event WHERE ujian_id = ? AND disembunyikan = 0 ORDER BY mulai', ujianId);
  const stamp = utcIcs(new Date());
  const isi: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PrepTrack//ID',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escIcs(labelSingkat(ujian.paket))}`,
    `X-WR-TIMEZONE:${zona}`,
  ];
  for (const r of baris) {
    const e = keEvent(r);
    const jenis = ujian.paket.jenisEvent.find((j) => j.id === e.jenis)?.label ?? e.jenis;
    isi.push(
      'BEGIN:VEVENT',
      `UID:preptrack-${ujianId}-${e.id}@preptrack.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${tglIcs(e.mulai)}`,
      `DTEND;VALUE=DATE:${tglIcs(tambahHari(e.selesai, 1))}`,
      `SUMMARY:${escIcs(`[${labelSingkat(ujian.paket)}] ${e.judul}`)}`,
      `CATEGORIES:${escIcs(jenis)}`,
    );
    if (e.deskripsi) isi.push(`DESCRIPTION:${escIcs(e.deskripsi)}`);
    for (const p of e.pengingat as Pengingat[]) {
      const acuan = p.acuan === 'selesai' ? e.selesai : e.mulai;
      const waktu = waktuZonaKeUtc(tambahHari(acuan, -p.hari), e.jam ?? jamPengingat, zona);
      isi.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs(e.judul)}`, `TRIGGER;VALUE=DATE-TIME:${utcIcs(waktu)}`, 'END:VALARM');
    }
    isi.push('END:VEVENT');
  }
  isi.push('END:VCALENDAR');
  return isi.map(lipat).join('\r\n') + '\r\n';
}
