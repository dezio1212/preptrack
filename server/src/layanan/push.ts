import webpush from 'web-push';
import { type Db, semua, jalankan, sekarangIso } from '../db.ts';
import { bacaNilai, simpanNilai } from './pengaturan.ts';
import { GalatPengguna } from './ujian.ts';

interface KunciVapid {
  publicKey: string;
  privateKey: string;
}

/** Kunci VAPID dibuat sekali lalu disimpan di database (tidak perlu konfigurasi manual). */
export function siapkanVapid(db: Db): KunciVapid {
  let kunci = bacaNilai<KunciVapid | null>(db, 'vapid', null);
  if (!kunci) {
    kunci = webpush.generateVAPIDKeys();
    simpanNilai(db, 'vapid', kunci);
  }
  webpush.setVapidDetails('https://preptrack.localhost', kunci.publicKey, kunci.privateKey);
  return kunci;
}

export function simpanLangganan(db: Db, body: unknown): void {
  const b = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!b || typeof b.endpoint !== 'string' || !/^https:\/\//.test(b.endpoint) || typeof b.keys?.p256dh !== 'string' || typeof b.keys?.auth !== 'string') {
    throw new GalatPengguna('Data langganan push tidak valid');
  }
  jalankan(
    db,
    'INSERT INTO langganan_push (endpoint, kunci, dibuat) VALUES (?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET kunci = excluded.kunci',
    b.endpoint,
    JSON.stringify({ p256dh: b.keys.p256dh, auth: b.keys.auth }),
    sekarangIso(),
  );
}

export function hapusLangganan(db: Db, endpoint: string): void {
  jalankan(db, 'DELETE FROM langganan_push WHERE endpoint = ?', endpoint);
}

export function jumlahLangganan(db: Db): number {
  return semua(db, 'SELECT endpoint FROM langganan_push').length;
}

export async function kirimKeSemua(db: Db, n: { judul: string; isi: string; url: string; tag: string }): Promise<number> {
  const daftar = semua<{ endpoint: string; kunci: string }>(db, 'SELECT endpoint, kunci FROM langganan_push');
  let terkirim = 0;
  const payload = JSON.stringify({ title: n.judul, body: n.isi, url: n.url, tag: n.tag });
  for (const l of daftar) {
    try {
      await webpush.sendNotification({ endpoint: l.endpoint, keys: JSON.parse(l.kunci) }, payload, { TTL: 24 * 3600 });
      terkirim++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) hapusLangganan(db, l.endpoint);
    }
  }
  if (daftar.length > 0 && terkirim === 0) throw new Error('Push gagal ke semua perangkat');
  return terkirim;
}
