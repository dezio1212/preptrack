import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hariIni, tambahHari, selisihHari, awalMinggu, waktuZonaKeUtc, formatRentang, formatTanggal } from '../src/index.ts';

test('aritmetika tanggal', () => {
  assert.equal(tambahHari('2026-12-31', 1), '2027-01-01');
  assert.equal(selisihHari('2026-12-03', '2027-02-02'), 61);
  assert.equal(selisihHari('2026-12-03', '2026-12-21'), 18);
  assert.equal(awalMinggu('2026-12-03'), '2026-11-30'); // Kamis → Senin
  assert.equal(awalMinggu('2026-12-06'), '2026-11-30'); // Minggu → Senin sebelumnya
});

test('zona waktu Asia/Jakarta (UTC+7)', () => {
  assert.equal(waktuZonaKeUtc('2026-12-21', '07:00', 'Asia/Jakarta').toISOString(), '2026-12-21T00:00:00.000Z');
  assert.equal(hariIni('Asia/Jakarta', new Date('2026-12-03T18:30:00Z')), '2026-12-04');
});

test('format Indonesia', () => {
  assert.equal(formatTanggal('2026-12-03', { hari: true }), 'Kam, 3 Des 2026');
  assert.equal(formatRentang('2026-11-25', '2026-12-09'), '25 Nov – 9 Des 2026');
  assert.equal(formatRentang('2027-02-02', '2027-02-21'), '2 – 21 Feb 2027');
});
