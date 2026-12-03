/** Skema input API + tipe data yang dipakai bersama server dan web. */
import { z } from 'zod';
import { pengingatSchema, type Paket, type Pengingat } from './paket.ts';
import type { HasilTahap, AnalisisUnit, RincianUnit } from './penilaian.ts';

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal harus YYYY-MM-DD');
const jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'format jam harus HH:MM');

/** Jenis event bawaan mesin (berlaku untuk semua ujian). */
export const JENIS_EVENT_MESIN = [
  { id: 'pribadi', label: 'Pribadi', warna: '#475569' },
  { id: 'rencana-belajar', label: 'Rencana belajar', warna: '#059669' },
  { id: 'rencana-tryout', label: 'Rencana tryout', warna: '#7c3aed' },
] as const;

export const WARNA_ENTRI = {
  tryout: '#7c3aed',
  sesi: '#059669',
} as const;

export const tryoutInputSchema = z.object({
  tahapId: z.string().min(1),
  tanggal,
  sumber: z.string().max(200).default(''),
  nama: z.string().max(200).default(''),
  durasiMenit: z.number().int().nonnegative().nullable().default(null),
  skor: z.record(z.string(), z.number().nullable()),
  rincian: z
    .record(
      z.string(),
      z.object({
        salah: z.number().int().nonnegative(),
        soal: z.number().int().positive().optional(),
      }),
    )
    .default({}),
  catatan: z.string().max(5000).default(''),
});
export type TryoutInput = z.input<typeof tryoutInputSchema>;

export const soalSalahInputSchema = z.object({
  tryoutId: z.number().int().nullable().default(null),
  tahapId: z.string().min(1),
  komponenId: z.string().min(1),
  unitId: z.string().nullable().default(null),
  soal: z.string().min(1, 'teks soal wajib diisi').max(20000),
  opsi: z.record(z.string().regex(/^[A-J]$/), z.string()).default({}),
  jawabanBenar: z.string().min(1, 'jawaban benar wajib diisi').max(2000),
  jawabanSaya: z.string().max(2000).default(''),
  pembahasan: z.string().max(20000).default(''),
  status: z.enum(['baru', 'paham']).default('baru'),
});
export type SoalSalahInput = z.input<typeof soalSalahInputSchema>;

export const sesiInputSchema = z.object({
  tanggal,
  durasiMenit: z.number().int().positive().max(24 * 60),
  tahapId: z.string().nullable().default(null),
  komponenId: z.string().nullable().default(null),
  unitId: z.string().nullable().default(null),
  sumber: z.string().max(200).default(''),
  pemahaman: z.number().int().min(1).max(5).nullable().default(null),
  catatan: z.string().max(5000).default(''),
});
export type SesiInput = z.input<typeof sesiInputSchema>;

export const eventInputSchema = z.object({
  ujianId: z.string().nullable().default(null),
  judul: z.string().min(1).max(300),
  deskripsi: z.string().max(5000).default(''),
  jenis: z.string().min(1),
  mulai: tanggal,
  selesai: tanggal.optional(),
  jam: jam.nullable().default(null),
  selesaiDitandai: z.boolean().default(false),
  pengingat: z.array(pengingatSchema).default([]),
});
export type EventInput = z.input<typeof eventInputSchema>;

export const checklistInputSchema = z.object({
  grup: z.string().min(1).max(100).default('Umum'),
  label: z.string().min(1).max(500),
  tenggat: tanggal.nullable().default(null),
  catatan: z.string().max(2000).default(''),
  selesai: z.boolean().default(false),
});
export type ChecklistInput = z.input<typeof checklistInputSchema>;

export const targetSchema = z.object({
  jamPerMinggu: z.number().nonnegative().nullable().default(null),
  tryoutPerMinggu: z.number().nonnegative().nullable().default(null),
  skorTarget: z.record(z.string(), z.number()).default({}),
});
export type Target = z.output<typeof targetSchema>;

export const pengaturanSchema = z.object({
  zonaWaktu: z.string().min(1),
  jamPengingat: jam,
  ujianAktif: z.string().nullable(),
});
export type Pengaturan = z.output<typeof pengaturanSchema>;

export type StatusUjian = 'aktif' | 'selesai' | 'arsip';

// ── DTO keluaran ──────────────────────────────────────────────────────────

export interface UjianRingkas {
  id: string;
  nama: string;
  singkatan: string | null;
  status: StatusUjian;
  dibuat: string;
  diubah: string;
}

export interface UjianDetail extends UjianRingkas {
  paket: Paket;
  target: Target;
}

export interface Tryout {
  id: number;
  ujianId: string;
  tahapId: string;
  tanggal: string;
  sumber: string;
  nama: string;
  durasiMenit: number | null;
  skor: Record<string, number | null>;
  rincian: Record<string, RincianUnit>;
  catatan: string;
  hasil: HasilTahap | null;
  jumlahSoalSalah: number;
}

export interface SoalSalah {
  id: number;
  ujianId: string;
  tryoutId: number | null;
  tahapId: string;
  komponenId: string;
  unitId: string | null;
  soal: string;
  opsi: Record<string, string>;
  jawabanBenar: string;
  jawabanSaya: string;
  pembahasan: string;
  status: 'baru' | 'paham';
  dibuat: string;
}

export interface Sesi {
  id: number;
  ujianId: string;
  tanggal: string;
  durasiMenit: number;
  tahapId: string | null;
  komponenId: string | null;
  unitId: string | null;
  sumber: string;
  pemahaman: number | null;
  catatan: string;
}

export interface EventKalender {
  id: number;
  ujianId: string | null;
  sumber: 'paket' | 'manual';
  kunciSumber: string | null;
  judul: string;
  deskripsi: string;
  jenis: string;
  mulai: string;
  selesai: string;
  jam: string | null;
  selesaiDitandai: boolean;
  pengingat: Pengingat[];
}

export interface ItemKalender {
  id: string;
  tipe: 'event' | 'tryout' | 'sesi';
  refId: number | string;
  ujianId: string | null;
  judul: string;
  mulai: string;
  selesai: string;
  jam: string | null;
  jenis: string;
  warna: string;
  selesaiDitandai: boolean;
}

export interface ChecklistItem {
  id: number;
  ujianId: string;
  grup: string;
  label: string;
  tenggat: string | null;
  catatan: string;
  selesai: boolean;
  urutan: number;
}

export interface Notifikasi {
  id: number;
  ujianId: string | null;
  eventId: number | null;
  waktu: string;
  judul: string;
  isi: string;
  dibaca: boolean;
}

export interface PengingatMendatang {
  eventId: number;
  ujianId: string | null;
  judul: string;
  isi: string;
  waktu: string;
}

export interface HitungMundurItem {
  label: string;
  tanggal: string;
  sisaHari: number;
}

export interface Dashboard {
  hariIni: string;
  hitungMundur: HitungMundurItem[];
  tryoutTerakhir: Tryout | null;
  minggu: {
    awal: string;
    menitBelajar: number;
    menitTryout: number;
    jumlahTryout: number;
    target: Target;
  };
  streak: number;
  agenda: ItemKalender[];
  unitLemah: AnalisisUnit[];
  checklist: { total: number; selesai: number; berikutnya: ChecklistItem[] };
}

export interface StatistikKomponen {
  id: string;
  nama: string;
  skorMaks: number;
  ambangBatas?: number;
  rata: number | null;
  terbaik: number | null;
  terakhir: number | null;
  persenLulus: number | null;
}

export interface Evaluasi {
  tahapId: string;
  tren: Array<{ id: number; tanggal: string; nama: string; skor: Record<string, number | null>; total: number | null; lulus: boolean | null }>;
  statistik: StatistikKomponen[];
  total: { rata: number | null; terbaik: number | null; terakhir: number | null; totalMaks: number; ambangTotal?: number; target?: number };
  unit: AnalisisUnit[];
  mingguan: Array<{ awal: string; menitBelajar: number; menitTryout: number; jumlahTryout: number }>;
  perKomponen: Array<{ komponenId: string | null; menit: number }>;
  target: Target;
}

export interface CatatanMingguan {
  awal: string;
  catatan: string;
}
