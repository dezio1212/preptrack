import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { pengaturanSchema, hariIni, awalMinggu, tambahHari, type StatusUjian } from '@preptrack/shared';
import type { Konfigurasi } from './config.ts';
import { type Db, semua, jalankan, transaksi } from './db.ts';
import * as ujian from './layanan/ujian.ts';
import * as data from './layanan/data.ts';
import { itemKalender, eksporIcs } from './layanan/kalender.ts';
import { buatDashboard, buatEvaluasi } from './layanan/ringkasan.ts';
import { bacaPengaturan, simpanPengaturan } from './layanan/pengaturan.ts';
import { daftarNotifikasi, tandaiNotifikasiDibaca, pengingatMendatang } from './layanan/pengingat.ts';
import { siapkanVapid, simpanLangganan, hapusLangganan, kirimKeSemua, jumlahLangganan } from './layanan/push.ts';

const { GalatPengguna } = ujian;

export interface Konteks {
  db: Db;
  cfg: Konfigurasi;
}

type P = { id: string };
const angka = (s: string): number => {
  const n = Number(s);
  if (!Number.isInteger(n) || n <= 0) throw new GalatPengguna('id tidak valid', 400);
  return n;
};
const tgl = (s: unknown, nama: string): string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new GalatPengguna(`Parameter ${nama} harus YYYY-MM-DD`);
  return s;
};

const TABEL_CADANGAN = ['ujian', 'event', 'tryout', 'soal_salah', 'sesi', 'checklist', 'catatan_mingguan', 'notifikasi', 'pengaturan'] as const;

export function daftarkanRute(app: FastifyInstance, ctx: Konteks): void {
  const { db, cfg } = ctx;
  const peng = () => bacaPengaturan(db, cfg.zonaWaktuBawaan);

  app.get('/api/kesehatan', async () => ({ ok: true }));

  // ── Pengaturan ──────────────────────────────────────────────────────────
  app.get('/api/pengaturan', async () => peng());
  app.put('/api/pengaturan', async (req) => {
    const r = pengaturanSchema.partial().safeParse(req.body);
    if (!r.success) throw new GalatPengguna('Pengaturan tidak valid', 400, r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
    if (r.data.zonaWaktu) {
      try {
        hariIni(r.data.zonaWaktu);
      } catch {
        throw new GalatPengguna(`Zona waktu "${r.data.zonaWaktu}" tidak dikenal`);
      }
    }
    if (r.data.ujianAktif) ujian.ambilUjian(db, r.data.ujianAktif);
    simpanPengaturan(db, r.data);
    return peng();
  });

  // ── Ujian & paket ───────────────────────────────────────────────────────
  app.get('/api/ujian', async () => ujian.daftarUjian(db));
  app.post('/api/ujian', async (req, reply) => {
    const u = ujian.imporPaket(db, req.body);
    if (!peng().ujianAktif) simpanPengaturan(db, { ujianAktif: u.id });
    return reply.status(201).send(u);
  });
  app.post('/api/ujian/validasi', async (req) => {
    try {
      const p = ujian.validasiPaket(req.body);
      return { ok: true, galat: [], ringkasan: { id: p.id, nama: p.nama, tahap: p.tahap.length, timeline: p.timeline.length, checklist: p.checklist.length, sudahAda: ujian.adaUjian(db, p.id) } };
    } catch (e) {
      if (e instanceof GalatPengguna) return { ok: false, galat: e.detail ?? [e.message], ringkasan: null };
      throw e;
    }
  });
  app.get<{ Params: P }>('/api/ujian/:id', async (req) => ujian.ambilUjian(db, req.params.id));
  app.patch<{ Params: P; Body: { status?: StatusUjian; target?: unknown } }>('/api/ujian/:id', async (req) => {
    const b = req.body ?? {};
    if (b.status && !['aktif', 'selesai', 'arsip'].includes(b.status)) throw new GalatPengguna('Status tidak valid');
    return ujian.ubahUjian(db, req.params.id, b);
  });
  app.put<{ Params: P }>('/api/ujian/:id/paket', async (req) => ujian.perbaruiPaket(db, req.params.id, req.body));
  app.get<{ Params: P }>('/api/ujian/:id/paket', async (req, reply) => {
    const u = ujian.ambilUjian(db, req.params.id);
    reply.header('content-disposition', `attachment; filename="${u.id}.json"`);
    return u.paket;
  });
  app.delete<{ Params: P; Querystring: { konfirmasi?: string } }>('/api/ujian/:id', async (req, reply) => {
    if (req.query.konfirmasi !== req.params.id) throw new GalatPengguna('Konfirmasi penghapusan tidak cocok');
    ujian.hapusUjian(db, req.params.id);
    if (peng().ujianAktif === req.params.id) simpanPengaturan(db, { ujianAktif: ujian.daftarUjian(db)[0]?.id ?? null });
    return reply.status(204).send();
  });

  app.get('/api/paket-bawaan', async () => {
    if (!existsSync(cfg.paketDir)) return [];
    return readdirSync(cfg.paketDir)
      .filter((f) => /^[a-z0-9-]+\.json$/.test(f))
      .flatMap((file) => {
        try {
          const p = JSON.parse(readFileSync(path.join(cfg.paketDir, file), 'utf8'));
          return [{ file, id: String(p.id), nama: String(p.nama), sudahDiimpor: ujian.adaUjian(db, String(p.id)) }];
        } catch {
          return [];
        }
      });
  });
  app.post<{ Params: { file: string } }>('/api/paket-bawaan/:file/impor', async (req, reply) => {
    const { file } = req.params;
    if (!/^[a-z0-9-]+\.json$/.test(file)) throw new GalatPengguna('Nama file tidak valid');
    const jalur = path.join(cfg.paketDir, file);
    if (!existsSync(jalur)) throw new GalatPengguna('Paket tidak ditemukan', 404);
    const u = ujian.imporPaket(db, JSON.parse(readFileSync(jalur, 'utf8')));
    if (!peng().ujianAktif) simpanPengaturan(db, { ujianAktif: u.id });
    return reply.status(201).send(u);
  });

  // ── Tryout & soal salah ─────────────────────────────────────────────────
  app.get<{ Params: P; Querystring: { tahap?: string } }>('/api/ujian/:id/tryout', async (req) => data.daftarTryout(db, req.params.id, req.query.tahap));
  app.post<{ Params: P }>('/api/ujian/:id/tryout', async (req, reply) => reply.status(201).send(data.buatTryout(db, req.params.id, req.body)));
  app.get<{ Params: P }>('/api/tryout/:id', async (req) => data.ambilTryout(db, angka(req.params.id)));
  app.put<{ Params: P }>('/api/tryout/:id', async (req) => data.ubahTryout(db, angka(req.params.id), req.body));
  app.delete<{ Params: P }>('/api/tryout/:id', async (req, reply) => {
    data.hapusTryout(db, angka(req.params.id));
    return reply.status(204).send();
  });

  app.get<{ Params: P; Querystring: { tryout?: string } }>('/api/ujian/:id/soal-salah', async (req) =>
    data.daftarSoalSalah(db, req.params.id, req.query.tryout ? { tryoutId: angka(req.query.tryout) } : {}),
  );
  app.post<{ Params: P }>('/api/ujian/:id/soal-salah', async (req, reply) => reply.status(201).send(data.buatSoalSalah(db, req.params.id, req.body)));
  app.put<{ Params: P }>('/api/soal-salah/:id', async (req) => data.ubahSoalSalah(db, angka(req.params.id), req.body));
  app.delete<{ Params: P }>('/api/soal-salah/:id', async (req, reply) => {
    data.hapusSoalSalah(db, angka(req.params.id));
    return reply.status(204).send();
  });

  // ── Sesi belajar ────────────────────────────────────────────────────────
  app.get<{ Params: P; Querystring: { dari?: string; sampai?: string } }>('/api/ujian/:id/sesi', async (req) =>
    data.daftarSesi(db, req.params.id, { dari: req.query.dari, sampai: req.query.sampai }),
  );
  app.post<{ Params: P }>('/api/ujian/:id/sesi', async (req, reply) => reply.status(201).send(data.buatSesi(db, req.params.id, req.body)));
  app.put<{ Params: P }>('/api/sesi/:id', async (req) => data.ubahSesi(db, angka(req.params.id), req.body));
  app.delete<{ Params: P }>('/api/sesi/:id', async (req, reply) => {
    data.hapusSesi(db, angka(req.params.id));
    return reply.status(204).send();
  });

  // ── Kalender & event ────────────────────────────────────────────────────
  app.get<{ Querystring: { dari?: string; sampai?: string; ujian?: string } }>('/api/kalender', async (req) =>
    itemKalender(db, { dari: tgl(req.query.dari, 'dari'), sampai: tgl(req.query.sampai, 'sampai'), ujianId: req.query.ujian || undefined }),
  );
  app.get<{ Params: P }>('/api/event/:id', async (req) => data.ambilEvent(db, angka(req.params.id)));
  app.post('/api/event', async (req, reply) => reply.status(201).send(data.buatEvent(db, req.body)));
  app.put<{ Params: P }>('/api/event/:id', async (req) => data.ubahEvent(db, angka(req.params.id), req.body));
  app.post<{ Params: P; Body: { selesai?: boolean } }>('/api/event/:id/tandai', async (req) =>
    data.tandaiEvent(db, angka(req.params.id), req.body?.selesai !== false),
  );
  app.delete<{ Params: P }>('/api/event/:id', async (req, reply) => {
    data.hapusEvent(db, angka(req.params.id));
    return reply.status(204).send();
  });
  app.get<{ Params: P }>('/api/ujian/:id/kalender.ics', async (req, reply) => {
    const p = peng();
    reply.header('content-type', 'text/calendar; charset=utf-8');
    reply.header('content-disposition', `attachment; filename="${req.params.id}.ics"`);
    return eksporIcs(db, req.params.id, p.zonaWaktu, p.jamPengingat);
  });

  // ── Checklist ───────────────────────────────────────────────────────────
  app.get<{ Params: P }>('/api/ujian/:id/checklist', async (req) => data.daftarChecklist(db, req.params.id));
  app.post<{ Params: P }>('/api/ujian/:id/checklist', async (req, reply) => reply.status(201).send(data.buatChecklist(db, req.params.id, req.body)));
  app.put<{ Params: P }>('/api/checklist/:id', async (req) => data.ubahChecklist(db, angka(req.params.id), req.body));
  app.delete<{ Params: P }>('/api/checklist/:id', async (req, reply) => {
    data.hapusChecklist(db, angka(req.params.id));
    return reply.status(204).send();
  });

  // ── Ringkasan & evaluasi ────────────────────────────────────────────────
  app.get<{ Params: P }>('/api/ujian/:id/dashboard', async (req) => buatDashboard(db, req.params.id, peng().zonaWaktu));
  app.get<{ Params: P; Querystring: { tahap?: string } }>('/api/ujian/:id/evaluasi', async (req) => {
    const u = ujian.ambilUjian(db, req.params.id);
    return buatEvaluasi(db, u.id, req.query.tahap ?? u.paket.tahap[0].id, peng().zonaWaktu);
  });
  app.get<{ Params: P }>('/api/ujian/:id/catatan-mingguan', async (req) => data.daftarCatatanMingguan(db, req.params.id));
  app.put<{ Params: { id: string; awal: string }; Body: { catatan?: string } }>('/api/ujian/:id/catatan-mingguan/:awal', async (req) =>
    data.simpanCatatanMingguan(db, req.params.id, awalMinggu(tgl(req.params.awal, 'awal')), String(req.body?.catatan ?? '')),
  );

  // ── Notifikasi & pengingat ──────────────────────────────────────────────
  app.get('/api/notifikasi', async () => daftarNotifikasi(db));
  app.post('/api/notifikasi/baca-semua', async () => {
    tandaiNotifikasiDibaca(db);
    return daftarNotifikasi(db);
  });
  app.post<{ Params: P }>('/api/notifikasi/:id/baca', async (req) => {
    tandaiNotifikasiDibaca(db, angka(req.params.id));
    return daftarNotifikasi(db);
  });
  app.get<{ Querystring: { hari?: string } }>('/api/pengingat/mendatang', async (req) => {
    const p = peng();
    return pengingatMendatang(db, { zona: p.zonaWaktu, jam: p.jamPengingat, hari: Math.min(Number(req.query.hari ?? 30) || 30, 365) });
  });
  app.get('/api/push/kunci', async () => ({ publicKey: siapkanVapid(db).publicKey, langganan: jumlahLangganan(db) }));
  app.post('/api/push/langganan', async (req, reply) => {
    simpanLangganan(db, req.body);
    return reply.status(201).send({ ok: true });
  });
  app.post<{ Body: { endpoint?: string } }>('/api/push/berhenti', async (req) => {
    if (req.body?.endpoint) hapusLangganan(db, req.body.endpoint);
    return { ok: true };
  });
  app.post('/api/push/uji', async () => {
    const n = await kirimKeSemua(db, { judul: 'PrepTrack', isi: 'Notifikasi uji berhasil. Pengingat akan muncul seperti ini.', url: '/', tag: 'uji' });
    return { terkirim: n };
  });

  // ── Cadangan ────────────────────────────────────────────────────────────
  app.get('/api/cadangan', async (_req, reply) => {
    const isi: Record<string, unknown[]> = {};
    for (const t of TABEL_CADANGAN) isi[t] = semua(db, `SELECT * FROM ${t}`);
    isi.pengaturan = (isi.pengaturan as Array<{ kunci: string }>).filter((r) => r.kunci !== 'vapid');
    reply.header('content-disposition', `attachment; filename="preptrack-cadangan-${hariIni(peng().zonaWaktu)}.json"`);
    return { aplikasi: 'preptrack', versi: 1, dibuat: new Date().toISOString(), tabel: isi };
  });
  app.post<{ Querystring: { konfirmasi?: string }; Body: { aplikasi?: string; versi?: number; tabel?: Record<string, Array<Record<string, unknown>>> } }>(
    '/api/pulihkan',
    async (req) => {
      if (req.query.konfirmasi !== 'TIMPA') throw new GalatPengguna('Konfirmasi pemulihan tidak cocok');
      const b = req.body;
      if (b?.aplikasi !== 'preptrack' || b.versi !== 1 || !b.tabel) throw new GalatPengguna('File cadangan tidak dikenali');
      transaksi(db, () => {
        for (const t of [...TABEL_CADANGAN].reverse()) jalankan(db, t === 'pengaturan' ? "DELETE FROM pengaturan WHERE kunci != 'vapid'" : `DELETE FROM ${t}`);
        for (const t of TABEL_CADANGAN) {
          const kolomValid = new Set(semua<{ name: string }>(db, `PRAGMA table_info(${t})`).map((c) => c.name));
          for (const baris of b.tabel![t] ?? []) {
            if (t === 'pengaturan' && baris.kunci === 'vapid') continue;
            const kolom = Object.keys(baris).filter((k) => kolomValid.has(k));
            if (!kolom.length) continue;
            jalankan(
              db,
              `INSERT INTO ${t} (${kolom.join(',')}) VALUES (${kolom.map(() => '?').join(',')})`,
              ...kolom.map((k) => baris[k] as string | number | null),
            );
          }
        }
      });
      return { ok: true };
    },
  );

  // Rentang minggu (dipakai web untuk label)
  app.get('/api/minggu-ini', async () => {
    const h = hariIni(peng().zonaWaktu);
    const awal = awalMinggu(h);
    return { hariIni: h, awal, akhir: tambahHari(awal, 6) };
  });
}
