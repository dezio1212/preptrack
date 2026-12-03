/**
 * Paket Ujian: deskripsi data sebuah ujian (tahap, komponen penilaian, pohon
 * topik, timeline, checklist, sumber latihan). Mesin aplikasi tidak mengenal
 * ujian tertentu; semua yang spesifik ada di file paket JSON.
 */
import { z } from 'zod';

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal harus YYYY-MM-DD');
const idSlug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'id hanya boleh huruf kecil, angka, dan tanda "-"');
const warna = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'warna harus format #RRGGBB');

export const pengingatSchema = z.object({
  /** Berapa hari sebelum tanggal acuan (0 = pada hari itu). */
  hari: z.number().int().min(0).max(365),
  acuan: z.enum(['mulai', 'selesai']).default('mulai'),
});
export type Pengingat = z.output<typeof pengingatSchema>;

const namaAtauObjek = z.union([
  z.string().min(1),
  z.object({ id: idSlug.optional(), nama: z.string().min(1) }),
]);

const topikInput = z.union([
  z.string().min(1),
  z.object({
    id: idSlug.optional(),
    nama: z.string().min(1),
    sub: z.array(namaAtauObjek).optional(),
  }),
]);

const komponenInput = z.object({
  id: idSlug,
  nama: z.string().min(1),
  deskripsi: z.string().optional(),
  jumlahSoal: z.number().int().positive().optional(),
  skorMin: z.number().default(0),
  skorMaks: z.number().positive(),
  /** Kelipatan skor yang valid (mis. 5 bila tiap soal benar bernilai 5). */
  step: z.number().positive().default(1),
  ambangBatas: z.number().optional(),
  topik: z.array(topikInput).default([]),
});

const tahapInput = z.object({
  id: idSlug,
  nama: z.string().min(1),
  deskripsi: z.string().optional(),
  catatan: z.string().optional(),
  /** Cara menentukan lulus/tidak pada tahap ini. */
  aturanLulus: z
    .enum(['setiap-komponen', 'total', 'setiap-komponen-dan-total', 'tanpa-ambang'])
    .default('setiap-komponen'),
  ambangTotal: z.number().optional(),
  /** Cara menghitung skor total dari skor komponen. */
  agregasi: z.enum(['jumlah', 'rata-rata']).default('jumlah'),
  faktorTotal: z.number().positive().default(1),
  pembulatanTotal: z.number().positive().optional(),
  komponen: z.array(komponenInput).min(1),
});

const jenisEventSchema = z.object({
  id: idSlug,
  label: z.string().min(1),
  warna,
  /** Pengingat bawaan untuk semua event berjenis ini. */
  pengingat: z.array(pengingatSchema).default([]),
});

const timelineInput = z.object({
  id: idSlug.optional(),
  judul: z.string().min(1),
  mulai: tanggal,
  selesai: tanggal.optional(),
  jenis: idSlug,
  catatan: z.string().optional(),
  /** Menimpa pengingat bawaan jenisnya. */
  pengingat: z.array(pengingatSchema).optional(),
});

const hitungMundurSchema = z.object({
  label: z.string().min(1),
  timelineId: idSlug,
  acuan: z.enum(['mulai', 'selesai']).default('mulai'),
});

const checklistInput = z.object({
  id: idSlug.optional(),
  grup: z.string().min(1).default('Umum'),
  label: z.string().min(1),
  tenggat: tanggal.optional(),
  catatan: z.string().optional(),
});

const tautan = z.object({ nama: z.string().min(1), url: z.string().url() });

export const paketInputSchema = z.object({
  formatVersi: z.literal(1),
  id: idSlug,
  nama: z.string().min(1),
  singkatan: z.string().min(1).max(40).optional(),
  deskripsi: z.string().optional(),
  penyelenggara: z.string().optional(),
  catatan: z.string().optional(),
  sumberResmi: z.array(tautan).default([]),
  sumberLatihan: z.array(tautan).default([]),
  tahap: z.array(tahapInput).min(1),
  jenisEvent: z.array(jenisEventSchema).default([]),
  timeline: z.array(timelineInput).default([]),
  hitungMundur: z.array(hitungMundurSchema).default([]),
  checklist: z.array(checklistInput).default([]),
  target: z
    .object({
      jamPerMinggu: z.number().nonnegative().optional(),
      tryoutPerMinggu: z.number().nonnegative().optional(),
    })
    .default({}),
});
export type PaketInput = z.input<typeof paketInputSchema>;

// ── Bentuk ternormalisasi (semua id terisi, topik selalu objek) ───────────

export interface Subtopik {
  id: string;
  nama: string;
}
export interface Topik {
  id: string;
  nama: string;
  sub: Subtopik[];
}
export interface Komponen {
  id: string;
  nama: string;
  deskripsi?: string;
  jumlahSoal?: number;
  skorMin: number;
  skorMaks: number;
  step: number;
  ambangBatas?: number;
  topik: Topik[];
}
export type AturanLulus = 'setiap-komponen' | 'total' | 'setiap-komponen-dan-total' | 'tanpa-ambang';
export interface Tahap {
  id: string;
  nama: string;
  deskripsi?: string;
  catatan?: string;
  aturanLulus: AturanLulus;
  ambangTotal?: number;
  agregasi: 'jumlah' | 'rata-rata';
  faktorTotal: number;
  pembulatanTotal?: number;
  komponen: Komponen[];
}
export interface JenisEvent {
  id: string;
  label: string;
  warna: string;
  pengingat: Pengingat[];
}
export interface TimelineItem {
  id: string;
  judul: string;
  mulai: string;
  selesai: string;
  jenis: string;
  catatan?: string;
  pengingat?: Pengingat[];
}
export interface HitungMundur {
  label: string;
  timelineId: string;
  acuan: 'mulai' | 'selesai';
}
export interface ChecklistTemplate {
  id: string;
  grup: string;
  label: string;
  tenggat?: string;
  catatan?: string;
}
export interface Tautan {
  nama: string;
  url: string;
}
export interface Paket {
  formatVersi: 1;
  id: string;
  nama: string;
  singkatan?: string;
  deskripsi?: string;
  penyelenggara?: string;
  catatan?: string;
  sumberResmi: Tautan[];
  sumberLatihan: Tautan[];
  tahap: Tahap[];
  jenisEvent: JenisEvent[];
  timeline: TimelineItem[];
  hitungMundur: HitungMundur[];
  checklist: ChecklistTemplate[];
  target: { jamPerMinggu?: number; tryoutPerMinggu?: number };
}

/** Satuan terkecil materi (subtopik, atau topik bila tak punya subtopik). */
export interface Unit {
  /** id unik di seluruh paket: tahap.komponen.topik[.sub] */
  id: string;
  tahapId: string;
  komponenId: string;
  topikId: string;
  /** Nama bertingkat, mis. ["Numerik", "Deret Angka"] */
  jalur: string[];
}

export function slugify(teks: string): string {
  const s = teks
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'item';
}

function unikkan(id: string, terpakai: Set<string>): string {
  let hasil = id;
  let n = 2;
  while (terpakai.has(hasil)) hasil = `${id}-${n++}`;
  terpakai.add(hasil);
  return hasil;
}

export type HasilNormalisasi = { ok: true; paket: Paket } | { ok: false; galat: string[] };

/** Validasi + normalisasi paket. Mengembalikan daftar galat yang mudah dibaca. */
export function normalisasiPaket(input: unknown): HasilNormalisasi {
  const parsed = paketInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      galat: parsed.error.issues.map((i) => `${i.path.join('.') || '(akar)'}: ${i.message}`),
    };
  }
  const p = parsed.data;
  const galat: string[] = [];

  const idTahap = new Set<string>();
  const tahap: Tahap[] = p.tahap.map((t, ti) => {
    if (idTahap.has(t.id)) galat.push(`tahap.${ti}.id: id "${t.id}" dipakai lebih dari sekali`);
    idTahap.add(t.id);
    const idKomponen = new Set<string>();
    const komponen: Komponen[] = t.komponen.map((k, ki) => {
      const jalur = `tahap.${ti}.komponen.${ki}`;
      if (idKomponen.has(k.id)) galat.push(`${jalur}.id: id "${k.id}" dipakai lebih dari sekali`);
      idKomponen.add(k.id);
      if (k.skorMaks <= k.skorMin) galat.push(`${jalur}: skorMaks harus lebih besar dari skorMin`);
      if (k.ambangBatas !== undefined && (k.ambangBatas < k.skorMin || k.ambangBatas > k.skorMaks)) {
        galat.push(`${jalur}.ambangBatas: harus di antara skorMin dan skorMaks`);
      }
      const idTopik = new Set<string>();
      const topik: Topik[] = k.topik.map((tp) => {
        const obj = typeof tp === 'string' ? { nama: tp } : tp;
        const id = unikkan(obj.id ?? slugify(obj.nama), idTopik);
        const idSub = new Set<string>();
        const sub: Subtopik[] = ('sub' in obj && obj.sub ? obj.sub : []).map((s) => {
          const so = typeof s === 'string' ? { nama: s } : s;
          return { id: unikkan(so.id ?? slugify(so.nama), idSub), nama: so.nama };
        });
        return { id, nama: obj.nama, sub };
      });
      return {
        id: k.id,
        nama: k.nama,
        deskripsi: k.deskripsi,
        jumlahSoal: k.jumlahSoal,
        skorMin: k.skorMin,
        skorMaks: k.skorMaks,
        step: k.step,
        ambangBatas: k.ambangBatas,
        topik,
      };
    });
    const butuhTotal = t.aturanLulus === 'total' || t.aturanLulus === 'setiap-komponen-dan-total';
    if (butuhTotal && t.ambangTotal === undefined) {
      galat.push(`tahap.${ti}.ambangTotal: wajib diisi untuk aturanLulus "${t.aturanLulus}"`);
    }
    return {
      id: t.id,
      nama: t.nama,
      deskripsi: t.deskripsi,
      catatan: t.catatan,
      aturanLulus: t.aturanLulus,
      ambangTotal: t.ambangTotal,
      agregasi: t.agregasi,
      faktorTotal: t.faktorTotal,
      pembulatanTotal: t.pembulatanTotal,
      komponen,
    };
  });

  const idJenis = new Set<string>();
  for (const [i, j] of p.jenisEvent.entries()) {
    if (idJenis.has(j.id)) galat.push(`jenisEvent.${i}.id: id "${j.id}" dipakai lebih dari sekali`);
    idJenis.add(j.id);
  }

  const idTimeline = new Set<string>();
  const timeline: TimelineItem[] = p.timeline.map((t, i) => {
    const id = t.id ?? slugify(t.judul);
    if (idTimeline.has(id)) galat.push(`timeline.${i}.id: id "${id}" dipakai lebih dari sekali`);
    idTimeline.add(id);
    const selesai = t.selesai ?? t.mulai;
    if (selesai < t.mulai) galat.push(`timeline.${i}: tanggal selesai sebelum tanggal mulai`);
    if (!idJenis.has(t.jenis)) galat.push(`timeline.${i}.jenis: jenis "${t.jenis}" tidak ada di jenisEvent`);
    return { id, judul: t.judul, mulai: t.mulai, selesai, jenis: t.jenis, catatan: t.catatan, pengingat: t.pengingat };
  });

  for (const [i, h] of p.hitungMundur.entries()) {
    if (!idTimeline.has(h.timelineId)) {
      galat.push(`hitungMundur.${i}.timelineId: "${h.timelineId}" tidak ada di timeline`);
    }
  }

  const idChecklist = new Set<string>();
  const checklist: ChecklistTemplate[] = p.checklist.map((c) => ({
    id: unikkan(c.id ?? slugify(`${c.grup}-${c.label}`), idChecklist),
    grup: c.grup,
    label: c.label,
    tenggat: c.tenggat,
    catatan: c.catatan,
  }));

  if (galat.length) return { ok: false, galat };

  return {
    ok: true,
    paket: {
      formatVersi: 1,
      id: p.id,
      nama: p.nama,
      singkatan: p.singkatan,
      deskripsi: p.deskripsi,
      penyelenggara: p.penyelenggara,
      catatan: p.catatan,
      sumberResmi: p.sumberResmi,
      sumberLatihan: p.sumberLatihan,
      tahap,
      jenisEvent: p.jenisEvent,
      timeline,
      hitungMundur: p.hitungMundur,
      checklist,
      target: p.target,
    },
  };
}

/** Semua unit materi terkecil dalam paket (opsional: satu tahap saja). */
export function daftarUnit(paket: Paket, tahapId?: string): Unit[] {
  const hasil: Unit[] = [];
  for (const t of paket.tahap) {
    if (tahapId && t.id !== tahapId) continue;
    for (const k of t.komponen) {
      for (const tp of k.topik) {
        if (tp.sub.length === 0) {
          hasil.push({ id: `${t.id}.${k.id}.${tp.id}`, tahapId: t.id, komponenId: k.id, topikId: tp.id, jalur: [tp.nama] });
        } else {
          for (const s of tp.sub) {
            hasil.push({
              id: `${t.id}.${k.id}.${tp.id}.${s.id}`,
              tahapId: t.id,
              komponenId: k.id,
              topikId: tp.id,
              jalur: [tp.nama, s.nama],
            });
          }
        }
      }
    }
  }
  return hasil;
}

export function cariTahap(paket: Paket, tahapId: string): Tahap | undefined {
  return paket.tahap.find((t) => t.id === tahapId);
}

export function cariKomponen(paket: Paket, tahapId: string, komponenId: string): Komponen | undefined {
  return cariTahap(paket, tahapId)?.komponen.find((k) => k.id === komponenId);
}

export function labelSingkat(paket: Pick<Paket, 'singkatan' | 'nama'>): string {
  return paket.singkatan ?? paket.nama;
}
