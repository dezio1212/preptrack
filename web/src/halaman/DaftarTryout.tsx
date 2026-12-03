import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatTanggal, formatDurasi, type Tryout } from '@preptrack/shared';
import { useKueri } from '../api.ts';
import { useUjian } from '../konteks.tsx';
import { JudulHalaman, Kosong, Muat, PesanGalat, Tombol, StatusLulus, cx, fmtAngka } from '../ui.tsx';

export default function DaftarTryout() {
  const ujian = useUjian();
  const navigasi = useNavigate();
  const [tahapId, setTahapId] = useState(ujian.paket.tahap[0].id);
  const tahap = ujian.paket.tahap.find((t) => t.id === tahapId)!;
  const q = useKueri<Tryout[]>(`/api/ujian/${ujian.id}/tryout?tahap=${tahapId}`);

  return (
    <div>
      <JudulHalaman
        judul="Tryout"
        sub="Riwayat skor tryout. Klik baris untuk melihat rincian dan soal yang salah."
        aksi={<Tombol onClick={() => navigasi(`/tryout/baru?tahap=${tahapId}`)}>+ Catat tryout</Tombol>}
      />
      {ujian.paket.tahap.length > 1 && (
        <div className="mb-4 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm sm:inline-flex">
          {ujian.paket.tahap.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTahapId(t.id)}
              className={cx('rounded-md px-3 py-1.5 font-medium', t.id === tahapId ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
            >
              {t.nama}
            </button>
          ))}
        </div>
      )}
      {tahap.catatan && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{tahap.catatan}</p>}
      <PesanGalat galat={q.error} />
      {q.isLoading ? (
        <Muat />
      ) : (q.data ?? []).length === 0 ? (
        <Kosong
          judul={`Belum ada tryout ${tahap.nama}`}
          isi="Catat setiap tryout yang Anda kerjakan, termasuk jumlah salah per subtopik, agar kelemahan bisa terlihat."
          aksi={<Tombol onClick={() => navigasi(`/tryout/baru?tahap=${tahapId}`)}>Catat tryout pertama</Tombol>}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="angka w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Tanggal</th>
                <th className="px-4 py-2.5">Tryout</th>
                {tahap.komponen.map((k) => (
                  <th key={k.id} className="px-3 py-2.5 text-right" title={k.nama}>
                    {k.nama.length > 14 ? k.nama.slice(0, 12) + '…' : k.nama}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Soal salah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {q.data!.map((t) => (
                <tr key={t.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigasi(`/tryout/${t.id}`)}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{formatTanggal(t.tanggal)}</td>
                  <td className="px-4 py-2.5">
                    <Link to={`/tryout/${t.id}`} className="font-medium text-slate-800 hover:text-indigo-600" onClick={(e) => e.stopPropagation()}>
                      {t.nama || t.sumber || `Tryout #${t.id}`}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {[t.nama ? t.sumber : '', t.durasiMenit ? formatDurasi(t.durasiMenit) : ''].filter(Boolean).join(' · ')}
                    </p>
                  </td>
                  {t.hasil?.komponen.map((k) => (
                    <td key={k.id} className={cx('px-3 py-2.5 text-right', k.lulus === false && 'font-semibold text-red-600')}>
                      {k.skor ?? '–'}
                      {k.lulus === false && <span className="sr-only"> (di bawah ambang)</span>}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right font-semibold">{t.hasil?.total !== null && t.hasil ? fmtAngka(t.hasil.total) : '–'}</td>
                  <td className="px-4 py-2.5">
                    <StatusLulus lulus={t.hasil?.lulus ?? null} lengkap={t.hasil?.lengkap ?? false} />
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{t.jumlahSoalSalah || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
