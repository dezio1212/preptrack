import { useEffect, useState } from 'react';
import { Chart as GrafikReact } from 'react-chartjs-2';
import type { ChartData } from 'chart.js';
import { formatTanggal, namaUnit, awalMinggu, type Evaluasi as DataEvaluasi, type CatatanMingguan } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useUjian, useHariIni } from '../konteks.tsx';
import { JudulHalaman, Kartu, Muat, PesanGalat, Kosong, Tombol, AreaTeks, cx, fmtAngka } from '../ui.tsx';
import { WARNA, garisAcuan, seriGaris, opsiDasar, labelGarisAcuan } from '../grafik.ts';

function Angka({ label, nilai, sub }: { label: string; nilai: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{nilai}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

function CatatanEvaluasi({ ujianId }: { ujianId: string }) {
  const hari = useHariIni();
  const awal = awalMinggu(hari);
  const q = useKueri<CatatanMingguan[]>(`/api/ujian/${ujianId}/catatan-mingguan`);
  const ini = q.data?.find((c) => c.awal === awal);
  const [teks, setTeks] = useState('');
  useEffect(() => setTeks(ini?.catatan ?? ''), [ini?.catatan]);
  const simpan = useMutasi((catatan: string) => api.put(`/api/ujian/${ujianId}/catatan-mingguan/${awal}`, { catatan }));
  const lalu = (q.data ?? []).filter((c) => c.awal !== awal && c.catatan.trim());
  return (
    <Kartu judul={`Catatan evaluasi minggu ini (mulai ${formatTanggal(awal, { tahun: false })})`}>
      <AreaTeks
        rows={4}
        value={teks}
        onChange={(e) => setTeks(e.target.value)}
        placeholder="Apa yang berjalan baik minggu ini? Apa yang perlu diubah? Fokus minggu depan?"
      />
      <div className="mt-2 flex items-center justify-end gap-3">
        {simpan.isSuccess && teks === (ini?.catatan ?? '') && <span className="text-xs text-emerald-700">✓ Tersimpan</span>}
        <Tombol kecil disabled={simpan.isPending || teks === (ini?.catatan ?? '')} onClick={() => simpan.mutate(teks)}>
          Simpan catatan
        </Tombol>
      </div>
      <PesanGalat galat={simpan.error} />
      {lalu.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
          {lalu.slice(0, 8).map((c) => (
            <div key={c.awal}>
              <p className="text-xs font-medium text-slate-500">Minggu {formatTanggal(c.awal)}</p>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{c.catatan}</p>
            </div>
          ))}
        </div>
      )}
    </Kartu>
  );
}

export default function Evaluasi() {
  const ujian = useUjian();
  const [tahapId, setTahapId] = useState(ujian.paket.tahap[0].id);
  const tahap = ujian.paket.tahap.find((t) => t.id === tahapId)!;
  const q = useKueri<DataEvaluasi>(`/api/ujian/${ujian.id}/evaluasi?tahap=${tahapId}`);

  const isi = () => {
    if (q.isLoading) return <Muat />;
    if (q.error || !q.data) return <PesanGalat galat={q.error} />;
    const e = q.data;
    const label = e.tren.map((t) => formatTanggal(t.tanggal, { tahun: false }));
    const targetMenit = e.target.jamPerMinggu ? e.target.jamPerMinggu : null;

    const dataTotal: ChartData<'line'> = {
      labels: label,
      datasets: [
        seriGaris('Total skor', e.tren.map((t) => t.total)),
        ...(e.total.ambangTotal !== undefined ? [garisAcuan(`Ambang ${fmtAngka(e.total.ambangTotal)}`, e.total.ambangTotal, label.length)] : []),
        ...(e.total.target !== undefined ? [garisAcuan(`Target ${fmtAngka(e.total.target)}`, e.total.target, label.length, [2, 3])] : []),
      ] as ChartData<'line'>['datasets'],
    };

    const dataMinggu: ChartData<'bar'> = {
      labels: e.mingguan.map((m) => formatTanggal(m.awal, { tahun: false })),
      datasets: [
        { type: 'bar', label: 'Sesi belajar', data: e.mingguan.map((m) => Math.round((m.menitBelajar / 60) * 10) / 10), backgroundColor: WARNA.seri[0], borderColor: WARNA.permukaan, borderWidth: 1, borderRadius: 2, maxBarThickness: 28 },
        { type: 'bar', label: 'Tryout', data: e.mingguan.map((m) => Math.round((m.menitTryout / 60) * 10) / 10), backgroundColor: WARNA.seri[1], borderColor: WARNA.permukaan, borderWidth: 1, borderRadius: 4, maxBarThickness: 28 },
        ...(targetMenit ? [garisAcuan(`Target ${fmtAngka(targetMenit)} jam`, targetMenit, e.mingguan.length)] : []),
      ] as ChartData<'bar'>['datasets'],
    };

    const maksUnit = Math.max(1, ...e.unit.map((u) => u.rasioSalah ?? u.rataSalah));
    const totalMenitKomp = e.perKomponen.reduce((a, p) => a + p.menit, 0);

    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Angka label="Jumlah tryout" nilai={String(e.tren.length)} />
          <Angka label="Rata-rata total" nilai={e.total.rata !== null ? fmtAngka(e.total.rata) : '–'} sub={`dari ${fmtAngka(e.total.totalMaks)}`} />
          <Angka label="Terbaik" nilai={e.total.terbaik !== null ? fmtAngka(e.total.terbaik) : '–'} />
          <Angka label="Terakhir" nilai={e.total.terakhir !== null ? fmtAngka(e.total.terakhir) : '–'} />
          <Angka label="Target" nilai={e.total.target !== undefined ? fmtAngka(e.total.target) : '–'} sub={e.total.target === undefined ? 'atur di Pengaturan' : undefined} />
        </div>

        {e.tren.length === 0 ? (
          <Kosong judul={`Belum ada tryout ${tahap.nama}`} isi="Grafik perkembangan akan muncul setelah ada tryout tercatat." />
        ) : (
          <>
            <Kartu judul="Perkembangan total skor">
              <div className="h-64">
                <GrafikReact type="line" data={dataTotal} options={opsiDasar() as never} plugins={[labelGarisAcuan]} />
              </div>
            </Kartu>

            <div className={cx('grid gap-5', tahap.komponen.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2')}>
              {tahap.komponen.map((k) => {
                const d: ChartData<'line'> = {
                  labels: label,
                  datasets: [
                    seriGaris(k.nama, e.tren.map((t) => t.skor[k.id] ?? null)),
                    ...(k.ambangBatas !== undefined ? [garisAcuan(`Ambang ${k.ambangBatas}`, k.ambangBatas, label.length)] : []),
                  ] as ChartData<'line'>['datasets'],
                };
                return (
                  <Kartu key={k.id} judul={k.nama}>
                    <div className="h-44">
                      <GrafikReact type="line" data={d} options={opsiDasar({ min: k.skorMin, max: k.skorMaks }) as never} plugins={[labelGarisAcuan]} />
                    </div>
                  </Kartu>
                );
              })}
            </div>

            <Kartu judul="Statistik per komponen" isiClassName="p-0">
              <table className="angka w-full text-sm">
                <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Komponen</th>
                    <th className="px-3 py-2 text-right">Rata-rata</th>
                    <th className="px-3 py-2 text-right">Terbaik</th>
                    <th className="px-3 py-2 text-right">Terakhir</th>
                    <th className="px-3 py-2 text-right">Ambang</th>
                    <th className="px-3 py-2 text-right">Selisih rata-rata</th>
                    <th className="px-4 py-2 text-right">Tryout lolos ambang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {e.statistik.map((s) => {
                    const selisih = s.rata !== null && s.ambangBatas !== undefined ? s.rata - s.ambangBatas : null;
                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-2 font-medium text-slate-700">{s.nama}</td>
                        <td className="px-3 py-2 text-right">{s.rata !== null ? fmtAngka(s.rata) : '–'}</td>
                        <td className="px-3 py-2 text-right">{s.terbaik ?? '–'}</td>
                        <td className="px-3 py-2 text-right">{s.terakhir ?? '–'}</td>
                        <td className="px-3 py-2 text-right text-slate-500">{s.ambangBatas ?? '–'}</td>
                        <td className={cx('px-3 py-2 text-right', selisih !== null && (selisih < 0 ? 'text-red-600' : 'text-emerald-700'))}>
                          {selisih !== null ? `${selisih >= 0 ? '+' : '−'}${fmtAngka(Math.abs(selisih))}` : '–'}
                        </td>
                        <td className="px-4 py-2 text-right">{s.persenLulus !== null ? `${s.persenLulus}%` : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Kartu>
          </>
        )}

        <Kartu judul="Subtopik dari yang paling lemah" aksi={<span className="text-xs text-slate-500">dari rincian salah per subtopik</span>}>
          {e.unit.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada rincian salah per subtopik pada tryout {tahap.nama}.</p>
          ) : (
            <table className="angka w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-1.5">Subtopik</th>
                  <th className="w-1/3 py-1.5" />
                  <th className="py-1.5 text-right">Ukuran</th>
                  <th className="py-1.5 text-right">Total salah</th>
                  <th className="py-1.5 text-right">Terakhir</th>
                  <th className="py-1.5 text-right">Tryout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {e.unit.map((u) => {
                  const nilai = u.rasioSalah ?? u.rataSalah;
                  return (
                    <tr key={u.unitId}>
                      <td className="py-2 pr-3 text-slate-700">{namaUnit(ujian.paket, u.unitId)}</td>
                      <td className="py-2 pr-3">
                        <div className="h-2 rounded-full bg-slate-100">
                          <div className="h-full rounded-full" style={{ width: `${(nilai / (u.rasioSalah !== null ? 1 : maksUnit)) * 100}%`, background: WARNA.seri[0] }} />
                        </div>
                      </td>
                      <td className="py-2 text-right font-medium">{u.rasioSalah !== null ? `${Math.round(u.rasioSalah * 100)}% salah` : `${fmtAngka(u.rataSalah)}/tryout`}</td>
                      <td className="py-2 text-right">{u.totalSalah}</td>
                      <td className="py-2 text-right">{u.salahTerakhir ?? '–'}</td>
                      <td className="py-2 text-right text-slate-500">{u.jumlahTryout}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Kartu>

        <div className="grid gap-5 lg:grid-cols-3">
          <Kartu className="lg:col-span-2" judul="Jam belajar per minggu (12 minggu)">
            <div className="h-60">
              <GrafikReact type="bar" data={dataMinggu} options={opsiDasar({ legenda: true, tumpuk: true, satuanY: 'jam' }) as never} plugins={[labelGarisAcuan]} />
            </div>
          </Kartu>
          <Kartu judul="Distribusi waktu belajar">
            {e.perKomponen.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada sesi belajar.</p>
            ) : (
              <ul className="space-y-2.5">
                {e.perKomponen.map((p) => {
                  const nama = p.komponenId ? tahap.komponen.find((k) => k.id === p.komponenId)?.nama ?? p.komponenId : 'Umum / tanpa komponen';
                  const persen = totalMenitKomp ? (p.menit / totalMenitKomp) * 100 : 0;
                  return (
                    <li key={p.komponenId ?? 'umum'}>
                      <div className="flex justify-between text-sm">
                        <span className="truncate text-slate-700">{nama}</span>
                        <span className="angka text-slate-600">
                          {fmtAngka(p.menit / 60)} jam · {Math.round(persen)}%
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div className="h-full rounded-full" style={{ width: `${persen}%`, background: WARNA.seri[0] }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Kartu>
        </div>

        <CatatanEvaluasi ujianId={ujian.id} />
      </div>
    );
  };

  return (
    <div>
      <JudulHalaman judul="Evaluasi" sub="Perkembangan skor, kelemahan per subtopik, dan konsistensi belajar." />
      {ujian.paket.tahap.length > 1 && (
        <div className="mb-4 inline-flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
          {ujian.paket.tahap.map((t) => (
            <button key={t.id} type="button" onClick={() => setTahapId(t.id)} className={cx('rounded-md px-3 py-1.5 font-medium', t.id === tahapId ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>
              {t.nama}
            </button>
          ))}
        </div>
      )}
      {isi()}
    </div>
  );
}
