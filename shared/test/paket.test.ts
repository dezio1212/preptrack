import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalisasiPaket,
  daftarUnit,
  nilaiTahap,
  periksaSkor,
  analisisUnit,
  namaUnit,
  type Paket,
} from '../src/index.ts';

function muat(nama: string): Paket {
  const raw = JSON.parse(readFileSync(new URL(`../../paket/${nama}`, import.meta.url), 'utf8'));
  const hasil = normalisasiPaket(raw);
  if (!hasil.ok) throw new Error(hasil.galat.join('\n'));
  return hasil.paket;
}

test('paket CPNS valid dan memuat 15 tahap timeline', () => {
  const p = muat('cpns-2026.json');
  assert.equal(p.timeline.length, 15);
  assert.equal(p.timeline.filter((t) => t.jenis === 'tes').length, 3);
  assert.deepEqual(p.tahap.map((t) => t.id), ['skd']);
});

test('unit SKD: 5 + 10 + 6 subtopik', () => {
  const p = muat('cpns-2026.json');
  const units = daftarUnit(p, 'skd');
  assert.equal(units.length, 21);
  assert.ok(units.some((u) => u.id === 'skd.tiu.numerik.deret-angka'));
  assert.equal(namaUnit(p, 'skd.tiu.numerik.deret-angka'), 'TIU › Numerik › Deret Angka');
});

test('penilaian SKD: lulus hanya bila setiap komponen ≥ ambang batas', () => {
  const skd = muat('cpns-2026.json').tahap[0];
  const lulus = nilaiTahap(skd, { twk: 65, tiu: 80, tkp: 166 });
  assert.equal(lulus.total, 311);
  assert.equal(lulus.totalMaks, 550);
  assert.equal(lulus.lulus, true);

  const gagal = nilaiTahap(skd, { twk: 150, tiu: 175, tkp: 165 });
  assert.equal(gagal.lulus, false);
  assert.equal(gagal.komponen[2].selisih, -1);

  const belum = nilaiTahap(skd, { twk: 100 });
  assert.equal(belum.lengkap, false);
  assert.equal(belum.total, null);
  assert.equal(belum.lulus, null);
});

test('validasi skor: rentang dan kelipatan', () => {
  const skd = muat('cpns-2026.json').tahap[0];
  assert.deepEqual(periksaSkor(skd, { twk: 90, tiu: 100, tkp: 170 }), []);
  assert.equal(periksaSkor(skd, { twk: 92 }).length, 1);
  assert.equal(periksaSkor(skd, { tiu: 180 }).length, 1);
  assert.equal(periksaSkor(skd, { xyz: 1 }).length, 1);
});

test('mesin generik: paket TOEFL ITP (agregasi berfaktor & ambang total)', () => {
  const p = muat('contoh-toefl-itp.json');
  const itp = p.tahap[0];
  const h = nilaiTahap(itp, { listening: 55, structure: 56, reading: 54 });
  assert.equal(h.total, 550);
  assert.equal(h.lulus, true);
  assert.equal(h.totalMaks, 677);
  assert.equal(daftarUnit(p).length, 10);
});

test('paket tidak valid menghasilkan galat yang terbaca', () => {
  const hasil = normalisasiPaket({
    formatVersi: 1,
    id: 'Salah ID',
    nama: 'x',
    tahap: [{ id: 'a', nama: 'A', komponen: [{ id: 'k', nama: 'K', skorMaks: 10, ambangBatas: 20 }] }],
    timeline: [{ judul: 'X', mulai: '2027-01-02', selesai: '2027-01-01', jenis: 'tidak-ada' }],
  });
  assert.equal(hasil.ok, false);
  if (!hasil.ok) assert.ok(hasil.galat.some((g) => g.startsWith('id:')));

  const hasil2 = normalisasiPaket({
    formatVersi: 1,
    id: 'ok',
    nama: 'x',
    tahap: [{ id: 'a', nama: 'A', komponen: [{ id: 'k', nama: 'K', skorMaks: 10, ambangBatas: 20 }] }],
    timeline: [{ judul: 'X', mulai: '2027-01-02', selesai: '2027-01-01', jenis: 'tidak-ada' }],
  });
  assert.equal(hasil2.ok, false);
  if (!hasil2.ok) {
    assert.ok(hasil2.galat.some((g) => g.includes('ambangBatas')));
    assert.ok(hasil2.galat.some((g) => g.includes('selesai sebelum')));
    assert.ok(hasil2.galat.some((g) => g.includes('tidak ada di jenisEvent')));
  }
});

test('analisis unit: urut dari rasio salah tertinggi', () => {
  const p = muat('cpns-2026.json');
  const units = daftarUnit(p, 'skd');
  const hasil = analisisUnit(units, [
    { tahapId: 'skd', tanggal: '2026-12-01', rincian: { 'skd.tiu.numerik.deret-angka': { salah: 3, soal: 4 }, 'skd.twk.nasionalisme': { salah: 1, soal: 6 } } },
    { tahapId: 'skd', tanggal: '2026-12-03', rincian: { 'skd.tiu.numerik.deret-angka': { salah: 2, soal: 4 }, 'skd.twk.nasionalisme': { salah: 0, soal: 6 } } },
  ]);
  assert.equal(hasil[0].unitId, 'skd.tiu.numerik.deret-angka');
  assert.equal(hasil[0].rasioSalah, 5 / 8);
  assert.equal(hasil[0].salahTerakhir, 2);
  assert.equal(hasil.length, 2);
});
