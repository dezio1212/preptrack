import {
  hariIni,
  tambahHari,
  selisihHari,
  awalMinggu,
  daftarUnit,
  analisisUnit,
  cariTahap,
  nilaiTahap,
  type Dashboard,
  type Evaluasi,
  type StatistikKomponen,
} from '@preptrack/shared';
import { type Db, semua, satu } from '../db.ts';
import { ambilUjian, GalatPengguna } from './ujian.ts';
import { daftarTryout, daftarChecklist } from './data.ts';
import { itemKalender } from './kalender.ts';

function rata(nilai: number[]): number | null {
  return nilai.length ? Math.round((nilai.reduce((a, b) => a + b, 0) / nilai.length) * 10) / 10 : null;
}

function menitDalamRentang(db: Db, ujianId: string, dari: string, sampai: string) {
  const sesi = Number(
    satu<{ m: number | null }>(db, 'SELECT SUM(durasi_menit) AS m FROM sesi WHERE ujian_id = ? AND tanggal BETWEEN ? AND ?', ujianId, dari, sampai)?.m ?? 0,
  );
  const t = satu<{ m: number | null; n: number }>(
    db,
    'SELECT SUM(durasi_menit) AS m, COUNT(*) AS n FROM tryout WHERE ujian_id = ? AND tanggal BETWEEN ? AND ?',
    ujianId,
    dari,
    sampai,
  );
  return { menitBelajar: sesi, menitTryout: Number(t?.m ?? 0), jumlahTryout: Number(t?.n ?? 0) };
}

function hitungStreak(db: Db, ujianId: string, hari: string): number {
  const aktif = new Set(
    semua<{ tanggal: string }>(
      db,
      `SELECT tanggal FROM sesi WHERE ujian_id = ?
       UNION SELECT tanggal FROM tryout WHERE ujian_id = ?`,
      ujianId,
      ujianId,
    ).map((r) => r.tanggal),
  );
  // Streak tetap hidup sampai hari ini berakhir walau hari ini belum ada aktivitas.
  let t = aktif.has(hari) ? hari : tambahHari(hari, -1);
  let n = 0;
  while (aktif.has(t)) {
    n++;
    t = tambahHari(t, -1);
  }
  return n;
}

export function buatDashboard(db: Db, ujianId: string, zona: string): Dashboard {
  const ujian = ambilUjian(db, ujianId);
  const hari = hariIni(zona);

  const hitungMundur = ujian.paket.hitungMundur.flatMap((h) => {
    const e = satu<{ mulai: string; selesai: string }>(
      db,
      'SELECT mulai, selesai FROM event WHERE ujian_id = ? AND kunci_sumber = ? AND disembunyikan = 0',
      ujianId,
      `timeline:${h.timelineId}`,
    );
    if (!e) return [];
    const tanggal = h.acuan === 'selesai' ? e.selesai : e.mulai;
    const sisaHari = selisihHari(hari, tanggal);
    return sisaHari >= 0 ? [{ label: h.label, tanggal, sisaHari }] : [];
  });

  const tryouts = daftarTryout(db, ujianId);
  const awal = awalMinggu(hari);
  const agenda = itemKalender(db, { dari: hari, sampai: tambahHari(hari, 21), ujianId })
    .filter((i) => i.tipe === 'event' && !i.selesaiDitandai)
    .sort((a, b) => a.mulai.localeCompare(b.mulai))
    .slice(0, 6);

  const checklist = daftarChecklist(db, ujianId);
  const berikutnya = checklist
    .filter((c) => !c.selesai)
    .sort((a, b) => (a.tenggat ?? '9999').localeCompare(b.tenggat ?? '9999') || a.urutan - b.urutan)
    .slice(0, 4);

  return {
    hariIni: hari,
    hitungMundur,
    tryoutTerakhir: tryouts[0] ?? null,
    minggu: { awal, ...menitDalamRentang(db, ujianId, awal, tambahHari(awal, 6)), target: ujian.target },
    streak: hitungStreak(db, ujianId, hari),
    agenda,
    unitLemah: analisisUnit(daftarUnit(ujian.paket), tryouts).slice(0, 5),
    checklist: { total: checklist.length, selesai: checklist.filter((c) => c.selesai).length, berikutnya },
  };
}

export function buatEvaluasi(db: Db, ujianId: string, tahapId: string, zona: string): Evaluasi {
  const ujian = ambilUjian(db, ujianId);
  const tahap = cariTahap(ujian.paket, tahapId);
  if (!tahap) throw new GalatPengguna(`Tahap "${tahapId}" tidak ada`, 404);
  const tryouts = daftarTryout(db, ujianId, tahapId).reverse(); // urut naik
  const hari = hariIni(zona);

  const statistik: StatistikKomponen[] = tahap.komponen.map((k) => {
    const nilai = tryouts.map((t) => t.skor[k.id]).filter((s): s is number => typeof s === 'number');
    const lulus = k.ambangBatas !== undefined ? nilai.filter((s) => s >= k.ambangBatas!).length : null;
    return {
      id: k.id,
      nama: k.nama,
      skorMaks: k.skorMaks,
      ambangBatas: k.ambangBatas,
      rata: rata(nilai),
      terbaik: nilai.length ? Math.max(...nilai) : null,
      terakhir: nilai.length ? nilai[nilai.length - 1] : null,
      persenLulus: lulus !== null && nilai.length ? Math.round((lulus / nilai.length) * 100) : null,
    };
  });

  const totals = tryouts.map((t) => t.hasil?.total).filter((s): s is number => typeof s === 'number');
  const awalIni = awalMinggu(hari);
  const mingguan = Array.from({ length: 12 }, (_, i) => {
    const awal = tambahHari(awalIni, -7 * (11 - i));
    return { awal, ...menitDalamRentang(db, ujianId, awal, tambahHari(awal, 6)) };
  });

  const perKomponen = semua<{ komponen_id: string | null; menit: number }>(
    db,
    `SELECT komponen_id, SUM(durasi_menit) AS menit FROM sesi WHERE ujian_id = ? AND (tahap_id = ? OR tahap_id IS NULL)
     GROUP BY komponen_id ORDER BY menit DESC`,
    ujianId,
    tahapId,
  ).map((r) => ({ komponenId: r.komponen_id, menit: Number(r.menit) }));

  return {
    tahapId,
    tren: tryouts.map((t) => ({
      id: t.id,
      tanggal: t.tanggal,
      nama: t.nama || t.sumber || `Tryout #${t.id}`,
      skor: t.skor,
      total: t.hasil?.total ?? null,
      lulus: t.hasil?.lulus ?? null,
    })),
    statistik,
    total: {
      rata: rata(totals),
      terbaik: totals.length ? Math.max(...totals) : null,
      terakhir: totals.length ? totals[totals.length - 1] : null,
      totalMaks: nilaiTahap(tahap, {}).totalMaks,
      ambangTotal: tahap.ambangTotal,
      target: ujian.target.skorTarget[tahapId],
    },
    unit: analisisUnit(daftarUnit(ujian.paket, tahapId), tryouts),
    mingguan,
    perKomponen,
    target: ujian.target,
  };
}
