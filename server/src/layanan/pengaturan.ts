import type { Pengaturan } from '@preptrack/shared';
import { type Db, satu, jalankan, json } from '../db.ts';

export function bacaNilai<T>(db: Db, kunci: string, cadangan: T): T {
  const r = satu<{ nilai: string }>(db, 'SELECT nilai FROM pengaturan WHERE kunci = ?', kunci);
  return r ? json<T>(r.nilai, cadangan) : cadangan;
}

export function simpanNilai(db: Db, kunci: string, nilai: unknown): void {
  jalankan(
    db,
    'INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai',
    kunci,
    JSON.stringify(nilai),
  );
}

export function bacaPengaturan(db: Db, zonaBawaan: string): Pengaturan {
  return {
    zonaWaktu: bacaNilai(db, 'zonaWaktu', zonaBawaan),
    jamPengingat: bacaNilai(db, 'jamPengingat', '07:00'),
    ujianAktif: bacaNilai<string | null>(db, 'ujianAktif', null),
  };
}

export function simpanPengaturan(db: Db, p: Partial<Pengaturan>): void {
  for (const [k, v] of Object.entries(p)) {
    if (v !== undefined) simpanNilai(db, k, v);
  }
}
