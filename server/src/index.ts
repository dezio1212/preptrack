import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { bacaKonfigurasi } from './config.ts';
import { bukaDb } from './db.ts';
import { buatApp } from './app.ts';
import { daftarUjian, imporPaket } from './layanan/ujian.ts';
import { bacaPengaturan, simpanPengaturan } from './layanan/pengaturan.ts';
import { prosesPengingat } from './layanan/pengingat.ts';
import { siapkanVapid, kirimKeSemua } from './layanan/push.ts';

async function utama() {
  const cfg = bacaKonfigurasi();
  const db = bukaDb(cfg.dbPath);
  const peng = () => bacaPengaturan(db, cfg.zonaWaktuBawaan);

  // Paket awal hanya diimpor saat database masih kosong.
  if (daftarUjian(db).length === 0) {
    for (const file of cfg.paketAwal) {
      const jalur = path.join(cfg.paketDir, file);
      if (!existsSync(jalur)) {
        console.warn(`[preptrack] paket awal tidak ditemukan: ${jalur}`);
        continue;
      }
      const u = imporPaket(db, JSON.parse(readFileSync(jalur, 'utf8')));
      if (!peng().ujianAktif) simpanPengaturan(db, { ujianAktif: u.id });
      console.log(`[preptrack] paket awal diimpor: ${u.nama}`);
    }
  }

  siapkanVapid(db);
  const app = await buatApp({ db, cfg }, { logger: process.env.LOG_HTTP === '1', layaniWeb: true });
  await app.listen({ port: cfg.port, host: cfg.host });
  console.log(`[preptrack] berjalan di http://${cfg.host}:${cfg.port}`);

  const cekPengingat = async () => {
    try {
      const p = peng();
      const n = await prosesPengingat(db, { zona: p.zonaWaktu, jam: p.jamPengingat, kirim: (x) => kirimKeSemua(db, x).then(() => undefined) });
      if (n) console.log(`[preptrack] ${n} pengingat dibuat`);
    } catch (e) {
      console.error('[preptrack] gagal memproses pengingat', e);
    }
  };
  await cekPengingat();
  setInterval(cekPengingat, 60_000);

  const tutup = async () => {
    await app.close();
    db.close();
    process.exit(0);
  };
  process.on('SIGTERM', tutup);
  process.on('SIGINT', tutup);
}

utama().catch((e) => {
  console.error('[preptrack] gagal start', e);
  process.exit(1);
});
