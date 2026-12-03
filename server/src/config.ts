import path from 'node:path';

export interface Konfigurasi {
  port: number;
  host: string;
  dbPath: string;
  webDist: string;
  paketDir: string;
  /** daftar file paket (dipisah koma) yang diimpor otomatis saat database masih kosong */
  paketAwal: string[];
  zonaWaktuBawaan: string;
}

export function bacaKonfigurasi(env: NodeJS.ProcessEnv = process.env): Konfigurasi {
  const root = process.cwd();
  return {
    port: Number(env.PORT ?? 3790),
    host: env.HOST ?? '127.0.0.1',
    dbPath: env.DB_PATH ?? path.resolve(root, 'data', 'preptrack.db'),
    webDist: env.WEB_DIST ?? path.resolve(root, '..', 'web', 'dist'),
    paketDir: env.PAKET_DIR ?? path.resolve(root, '..', 'paket'),
    paketAwal: (env.PAKET_AWAL ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    zonaWaktuBawaan: env.TZ_APP ?? 'Asia/Jakarta',
  };
}
