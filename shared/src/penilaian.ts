import type { Paket, Tahap, Unit } from './paket.ts';

export type SkorKomponen = Record<string, number | null | undefined>;

export interface HasilKomponen {
  id: string;
  nama: string;
  skor: number | null;
  skorMin: number;
  skorMaks: number;
  ambangBatas?: number;
  /** null bila komponen tak punya ambang batas atau skor belum diisi */
  lulus: boolean | null;
  /** skor - ambangBatas (negatif = kurang) */
  selisih: number | null;
  persen: number | null;
}

export interface HasilTahap {
  tahapId: string;
  komponen: HasilKomponen[];
  lengkap: boolean;
  total: number | null;
  totalMaks: number;
  ambangTotal?: number;
  lulusTotal: boolean | null;
  /** keputusan akhir sesuai aturanLulus; null = tak bisa ditentukan */
  lulus: boolean | null;
}

function agregat(tahap: Tahap, nilai: number[]): number {
  const dasar = tahap.agregasi === 'rata-rata' ? nilai.reduce((a, b) => a + b, 0) / nilai.length : nilai.reduce((a, b) => a + b, 0);
  let hasil = dasar * tahap.faktorTotal;
  if (tahap.pembulatanTotal) hasil = Math.round(hasil / tahap.pembulatanTotal) * tahap.pembulatanTotal;
  return Math.round(hasil * 100) / 100;
}

export function nilaiTahap(tahap: Tahap, skor: SkorKomponen): HasilTahap {
  const komponen: HasilKomponen[] = tahap.komponen.map((k) => {
    const s = skor[k.id];
    const ada = typeof s === 'number' && Number.isFinite(s);
    const lulus = ada && k.ambangBatas !== undefined ? s >= k.ambangBatas : null;
    return {
      id: k.id,
      nama: k.nama,
      skor: ada ? s : null,
      skorMin: k.skorMin,
      skorMaks: k.skorMaks,
      ambangBatas: k.ambangBatas,
      lulus,
      selisih: ada && k.ambangBatas !== undefined ? s - k.ambangBatas : null,
      persen: ada ? Math.round(((s - k.skorMin) / (k.skorMaks - k.skorMin)) * 1000) / 10 : null,
    };
  });
  const lengkap = komponen.every((k) => k.skor !== null);
  const total = lengkap ? agregat(tahap, komponen.map((k) => k.skor as number)) : null;
  const totalMaks = agregat(tahap, tahap.komponen.map((k) => k.skorMaks));
  const lulusTotal = total !== null && tahap.ambangTotal !== undefined ? total >= tahap.ambangTotal : null;

  const berAmbang = komponen.filter((k) => k.ambangBatas !== undefined);
  const semuaKomponen = berAmbang.length === 0 ? null : berAmbang.some((k) => k.lulus === null) ? null : berAmbang.every((k) => k.lulus);

  let lulus: boolean | null = null;
  switch (tahap.aturanLulus) {
    case 'setiap-komponen':
      lulus = semuaKomponen;
      break;
    case 'total':
      lulus = lulusTotal;
      break;
    case 'setiap-komponen-dan-total':
      lulus = semuaKomponen === null || lulusTotal === null ? null : semuaKomponen && lulusTotal;
      break;
    case 'tanpa-ambang':
      lulus = null;
  }
  return { tahapId: tahap.id, komponen, lengkap, total, totalMaks, ambangTotal: tahap.ambangTotal, lulusTotal, lulus };
}

/** Validasi skor terhadap definisi komponen. Mengembalikan daftar galat. */
export function periksaSkor(tahap: Tahap, skor: SkorKomponen): string[] {
  const galat: string[] = [];
  for (const [id, s] of Object.entries(skor)) {
    const k = tahap.komponen.find((x) => x.id === id);
    if (!k) {
      galat.push(`komponen "${id}" tidak ada di tahap ${tahap.nama}`);
      continue;
    }
    if (s === null || s === undefined) continue;
    if (s < k.skorMin || s > k.skorMaks) galat.push(`${k.nama}: skor harus antara ${k.skorMin} dan ${k.skorMaks}`);
    const kelipatan = (s - k.skorMin) / k.step;
    if (Math.abs(kelipatan - Math.round(kelipatan)) > 1e-9) galat.push(`${k.nama}: skor harus kelipatan ${k.step}`);
  }
  return galat;
}

// ── Analisis kelemahan per unit materi ────────────────────────────────────

export interface RincianUnit {
  salah: number;
  soal?: number;
}

export interface TryoutUntukAnalisis {
  tahapId: string;
  tanggal: string;
  rincian: Record<string, RincianUnit>;
}

export interface AnalisisUnit {
  unitId: string;
  komponenId: string;
  jalur: string[];
  totalSalah: number;
  /** total soal bila tercatat di semua entri; null bila tidak */
  totalSoal: number | null;
  /** rasio salah (0..1) bila jumlah soal tercatat */
  rasioSalah: number | null;
  rataSalah: number;
  jumlahTryout: number;
  /** salah per tryout pada tryout terbaru (untuk melihat tren) */
  salahTerakhir: number | null;
}

/**
 * Peringkat unit dari yang paling lemah. Bila jumlah soal tercatat, urutan
 * memakai rasio salah; bila tidak, memakai rata-rata salah per tryout.
 */
export function analisisUnit(units: Unit[], tryouts: TryoutUntukAnalisis[]): AnalisisUnit[] {
  const urut = [...tryouts].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const hasil: AnalisisUnit[] = [];
  for (const u of units) {
    let totalSalah = 0;
    let totalSoal = 0;
    let soalLengkap = true;
    let jumlah = 0;
    let terakhir: number | null = null;
    for (const t of urut) {
      if (t.tahapId !== u.tahapId) continue;
      const r = t.rincian[u.id];
      if (!r) continue;
      jumlah++;
      totalSalah += r.salah;
      if (r.soal) totalSoal += r.soal;
      else soalLengkap = false;
      terakhir = r.salah;
    }
    if (jumlah === 0) continue;
    const punyaSoal = soalLengkap && totalSoal > 0;
    hasil.push({
      unitId: u.id,
      komponenId: u.komponenId,
      jalur: u.jalur,
      totalSalah,
      totalSoal: punyaSoal ? totalSoal : null,
      rasioSalah: punyaSoal ? totalSalah / totalSoal : null,
      rataSalah: totalSalah / jumlah,
      jumlahTryout: jumlah,
      salahTerakhir: terakhir,
    });
  }
  return hasil.sort((a, b) => {
    if (a.rasioSalah !== null && b.rasioSalah !== null && a.rasioSalah !== b.rasioSalah) return b.rasioSalah - a.rasioSalah;
    return b.rataSalah - a.rataSalah || b.totalSalah - a.totalSalah;
  });
}

export function namaUnit(paket: Paket, unitId: string): string {
  const [tahapId, komponenId, topikId, subId] = unitId.split('.');
  const t = paket.tahap.find((x) => x.id === tahapId);
  const k = t?.komponen.find((x) => x.id === komponenId);
  const tp = k?.topik.find((x) => x.id === topikId);
  if (!k || !tp) return unitId;
  const s = subId ? tp.sub.find((x) => x.id === subId) : undefined;
  return [k.nama, tp.nama, s?.nama].filter(Boolean).join(' › ');
}
