import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { bukaDb, type Db } from '../src/db.ts';
import { buatApp } from '../src/app.ts';
import { bacaKonfigurasi } from '../src/config.ts';
import { prosesPengingat } from '../src/layanan/pengingat.ts';

const PAKET_DIR = path.resolve(import.meta.dirname, '..', '..', 'paket');
const cpns = () => JSON.parse(readFileSync(path.join(PAKET_DIR, 'cpns-2026.json'), 'utf8'));
const toefl = () => JSON.parse(readFileSync(path.join(PAKET_DIR, 'contoh-toefl-itp.json'), 'utf8'));
const ID = 'cpns-2026';
const JUMLAH_CHECKLIST = 14;

describe('API PrepTrack', () => {
  let db: Db;
  let app: FastifyInstance;

  beforeEach(async () => {
    db = bukaDb(':memory:');
    const cfg = { ...bacaKonfigurasi({}), paketDir: PAKET_DIR, dbPath: ':memory:' };
    app = await buatApp({ db, cfg });
  });

  async function impor() {
    const r = await app.inject({ method: 'POST', url: '/api/ujian', payload: cpns() });
    assert.equal(r.statusCode, 201, r.body);
    return r.json();
  }

  test('impor paket: event timeline & checklist terbentuk, ujian jadi aktif', async () => {
    await impor();
    const kal = (await app.inject({ url: `/api/kalender?dari=2026-11-01&sampai=2027-06-30&ujian=${ID}` })).json();
    assert.equal(kal.filter((i: { tipe: string }) => i.tipe === 'event').length, 15);
    const cl = (await app.inject({ url: `/api/ujian/${ID}/checklist` })).json();
    assert.equal(cl.length, JUMLAH_CHECKLIST);
    assert.equal((await app.inject({ url: '/api/pengaturan' })).json().ujianAktif, ID);
    const dua = await app.inject({ method: 'POST', url: '/api/ujian', payload: cpns() });
    assert.equal(dua.statusCode, 409);
  });

  test('tryout: hasil dihitung, skor tidak valid ditolak dengan detail', async () => {
    await impor();
    const ok = await app.inject({
      method: 'POST',
      url: `/api/ujian/${ID}/tryout`,
      payload: {
        tahapId: 'skd',
        tanggal: '2026-12-02',
        sumber: 'Tryout online',
        nama: 'TO 1',
        durasiMenit: 100,
        skor: { twk: 90, tiu: 75, tkp: 170 },
        rincian: { 'skd.tiu.numerik.deret-angka': { salah: 3, soal: 4 }, 'skd.twk.nasionalisme': { salah: 0 } },
      },
    });
    assert.equal(ok.statusCode, 201, ok.body);
    const t = ok.json();
    assert.equal(t.hasil.total, 335);
    assert.equal(t.hasil.lulus, false);
    assert.deepEqual(Object.keys(t.rincian), ['skd.tiu.numerik.deret-angka']);

    const salah = await app.inject({
      method: 'POST',
      url: `/api/ujian/${ID}/tryout`,
      payload: { tahapId: 'skd', tanggal: '2026-12-02', skor: { twk: 91 }, rincian: { 'skd.tidak.ada': { salah: 1 } } },
    });
    assert.equal(salah.statusCode, 400);
    assert.equal(salah.json().detail.length, 2);

    const dash = (await app.inject({ url: `/api/ujian/${ID}/dashboard` })).json();
    assert.equal(dash.tryoutTerakhir.id, t.id);
    assert.equal(dash.unitLemah[0].unitId, 'skd.tiu.numerik.deret-angka');
    const ev = (await app.inject({ url: `/api/ujian/${ID}/evaluasi?tahap=skd` })).json();
    assert.equal(ev.statistik.find((s: { id: string }) => s.id === 'tiu').persenLulus, 0);
  });

  test('soal salah: opsi dinormalisasi dan divalidasi', async () => {
    await impor();
    const s = await app.inject({
      method: 'POST',
      url: `/api/ujian/${ID}/soal-salah`,
      payload: {
        tahapId: 'skd',
        komponenId: 'tiu',
        unitId: 'skd.tiu.numerik.deret-angka',
        soal: '2, 4, 8, 16, ...',
        opsi: { A: '18', B: '24', C: '32', D: '30', E: '20' },
        jawabanBenar: 'c',
        jawabanSaya: 'b',
      },
    });
    assert.equal(s.statusCode, 201, s.body);
    assert.equal(s.json().jawabanBenar, 'C');
    assert.equal(s.json().jawabanSaya, 'B');

    const satuOpsi = await app.inject({
      method: 'POST',
      url: `/api/ujian/${ID}/soal-salah`,
      payload: { tahapId: 'skd', komponenId: 'tiu', soal: 'x', opsi: { A: '1' }, jawabanBenar: 'A' },
    });
    assert.equal(satuOpsi.statusCode, 400);
    const unitSalah = await app.inject({
      method: 'POST',
      url: `/api/ujian/${ID}/soal-salah`,
      payload: { tahapId: 'skd', komponenId: 'twk', unitId: 'skd.tiu.numerik.deret-angka', soal: 'x', jawabanBenar: 'y' },
    });
    assert.equal(unitSalah.statusCode, 400);
  });

  test('pengingat: H-7 batas pendaftaran muncul sekali pada 14 Des 07:00 WIB', async () => {
    await impor();
    const sekarang = new Date('2026-12-14T00:05:00Z');
    const kirim: string[] = [];
    const n = await prosesPengingat(db, { zona: 'Asia/Jakarta', jam: '07:00', sekarang, kirim: async (x) => void kirim.push(x.judul) });
    assert.ok(kirim.includes('7 hari lagi berakhir: Pendaftaran'), JSON.stringify(kirim));
    assert.equal(n, kirim.length);
    const ulang = await prosesPengingat(db, { zona: 'Asia/Jakarta', jam: '07:00', sekarang });
    assert.equal(ulang, 0);
    const notif = (await app.inject({ url: '/api/notifikasi' })).json();
    assert.equal(notif.belumDibaca, n);
  });

  test('event paket yang diubah pengguna tidak ditimpa saat paket disinkronkan', async () => {
    await impor();
    const kal = (await app.inject({ url: `/api/kalender?dari=2027-02-01&sampai=2027-02-28&ujian=${ID}` })).json();
    const skd = kal.find((i: { judul: string }) => i.judul === 'Pelaksanaan SKD/Selkom');
    const e = (await app.inject({ url: `/api/event/${skd.refId}` })).json();
    const ubah = await app.inject({ method: 'PUT', url: `/api/event/${e.id}`, payload: { ...e, jam: '07:30', ujianId: ID } });
    assert.equal(ubah.statusCode, 200, ubah.body);
    const p = cpns();
    p.timeline.find((t: { id: string }) => t.id === 'pelaksanaan-skd').mulai = '2027-02-03';
    await app.inject({ method: 'PUT', url: `/api/ujian/${ID}/paket`, payload: p });
    const setelah = (await app.inject({ url: `/api/event/${e.id}` })).json();
    assert.equal(setelah.mulai, '2027-02-02');
    assert.equal(setelah.jam, '07:30');

    const hapus = await app.inject({ method: 'DELETE', url: `/api/event/${e.id}` });
    assert.equal(hapus.statusCode, 204);
    await app.inject({ method: 'PUT', url: `/api/ujian/${ID}/paket`, payload: p });
    const kal2 = (await app.inject({ url: `/api/kalender?dari=2027-02-01&sampai=2027-02-28&ujian=${ID}` })).json();
    assert.ok(!kal2.some((i: { judul: string }) => i.judul === 'Pelaksanaan SKD/Selkom'));
  });

  test('mesin generik: ujian kedua (TOEFL) berdampingan dengan CPNS', async () => {
    await impor();
    const r = await app.inject({ method: 'POST', url: '/api/ujian', payload: toefl() });
    assert.equal(r.statusCode, 201, r.body);
    const t = await app.inject({
      method: 'POST',
      url: '/api/ujian/contoh-toefl-itp/tryout',
      payload: { tahapId: 'itp', tanggal: '2027-01-10', skor: { listening: 55, structure: 56, reading: 54 } },
    });
    assert.equal(t.json().hasil.total, 550);
    assert.equal(t.json().hasil.lulus, true);
    const kal = (await app.inject({ url: '/api/kalender?dari=2027-06-01&sampai=2027-06-30' })).json();
    assert.ok(kal.some((i: { judul: string }) => i.judul === '[TOEFL ITP] Hari tes'));
    assert.equal((await app.inject({ url: '/api/ujian' })).json().length, 2);
  });

  test('ekspor iCalendar memuat event dan pengingat', async () => {
    await impor();
    const r = await app.inject({ url: `/api/ujian/${ID}/kalender.ics` });
    assert.equal(r.statusCode, 200);
    assert.equal((r.body.match(/BEGIN:VEVENT/g) ?? []).length, 15);
    assert.match(r.body, /DTSTART;VALUE=DATE:20261127\r\nDTEND;VALUE=DATE:20261222/);
    assert.match(r.body, /TRIGGER;VALUE=DATE-TIME:20261214T000000Z/);
  });

  test('cadangan → pulihkan menghasilkan data yang sama', async () => {
    await impor();
    await app.inject({ method: 'POST', url: `/api/ujian/${ID}/sesi`, payload: { tanggal: '2026-12-03', durasiMenit: 90, tahapId: 'skd', komponenId: 'twk' } });
    const cadangan = (await app.inject({ url: '/api/cadangan' })).json();
    await app.inject({ method: 'DELETE', url: `/api/ujian/${ID}?konfirmasi=${ID}` });
    assert.equal((await app.inject({ url: '/api/ujian' })).json().length, 0);
    const tolak = await app.inject({ method: 'POST', url: '/api/pulihkan', payload: cadangan });
    assert.equal(tolak.statusCode, 400);
    const r = await app.inject({ method: 'POST', url: '/api/pulihkan?konfirmasi=TIMPA', payload: cadangan });
    assert.equal(r.statusCode, 200, r.body);
    assert.equal((await app.inject({ url: `/api/ujian/${ID}/sesi` })).json().length, 1);
    assert.equal((await app.inject({ url: `/api/ujian/${ID}/checklist` })).json().length, JUMLAH_CHECKLIST);
  });
});
