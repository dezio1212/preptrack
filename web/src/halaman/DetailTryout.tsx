import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { formatTanggal, formatDurasi, cariTahap, daftarUnit, type Tryout, type SoalSalah } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useUjian } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Muat, PesanGalat, StatusLulus, BilahSkor, Modal, fmtAngka } from '../ui.tsx';
import { FormSoal, KartuSoal } from '../komponen/Soal.tsx';

export default function DetailTryout() {
  const ujian = useUjian();
  const { id } = useParams();
  const navigasi = useNavigate();
  const q = useKueri<Tryout>(`/api/tryout/${id}`);
  const soal = useKueri<SoalSalah[]>(`/api/ujian/${ujian.id}/soal-salah?tryout=${id}`);
  const [form, setForm] = useState<{ awal?: SoalSalah } | null>(null);
  const hapus = useMutasi(() => api.del(`/api/tryout/${id}`), { sukses: () => navigasi('/tryout') });

  if (q.isLoading) return <Muat />;
  if (q.error || !q.data) return <PesanGalat galat={q.error} />;
  const t = q.data;
  const tahap = cariTahap(ujian.paket, t.tahapId);
  const units = daftarUnit(ujian.paket, t.tahapId);
  const rincian = units
    .filter((u) => t.rincian[u.id])
    .map((u) => ({ u, r: t.rincian[u.id] }))
    .sort((a, b) => b.r.salah - a.r.salah);

  return (
    <div className="space-y-5">
      <JudulHalaman
        judul={t.nama || t.sumber || `Tryout #${t.id}`}
        sub={[tahap?.nama, formatTanggal(t.tanggal, { hari: true }), t.nama ? t.sumber : '', t.durasiMenit ? formatDurasi(t.durasiMenit) : ''].filter(Boolean).join(' · ')}
        aksi={
          <>
            <Link to="/tryout">
              <Tombol varian="hantu">← Daftar</Tombol>
            </Link>
            <Link to={`/tryout/${t.id}/ubah`}>
              <Tombol varian="kedua">Ubah</Tombol>
            </Link>
            <Tombol varian="hantu" className="text-red-600" onClick={() => confirm('Hapus tryout ini? Soal salah yang terkait tetap tersimpan.') && hapus.mutate(undefined)}>
              Hapus
            </Tombol>
          </>
        }
      />
      <PesanGalat galat={hapus.error} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Kartu
          className="lg:col-span-2"
          judul="Skor"
          aksi={
            t.hasil && (
              <div className="flex items-center gap-3 text-sm">
                {t.hasil.total !== null && (
                  <span className="angka">
                    Total <b>{fmtAngka(t.hasil.total)}</b> / {fmtAngka(t.hasil.totalMaks)}
                  </span>
                )}
                <StatusLulus lulus={t.hasil.lulus} lengkap={t.hasil.lengkap} />
              </div>
            )
          }
        >
          <div className="space-y-3">
            {t.hasil?.komponen.map((k) => (
              <div key={k.id} className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 sm:grid-cols-[12rem_1fr_12rem]">
                <span className="truncate text-sm text-slate-700" title={k.nama}>
                  {k.nama}
                </span>
                <BilahSkor skor={k.skor} min={k.skorMin} maks={k.skorMaks} ambang={k.ambangBatas} />
                <span className="angka flex items-center justify-end gap-2 text-sm">
                  <b>{k.skor ?? '–'}</b>
                  <span className="text-slate-400">/ {k.skorMaks}</span>
                  {k.ambangBatas !== undefined && k.skor !== null && <StatusLulus lulus={k.lulus} selisih={k.selisih} />}
                </span>
              </div>
            ))}
          </div>
        </Kartu>
        <Kartu judul="Catatan evaluasi">
          {t.catatan ? <p className="whitespace-pre-wrap text-sm text-slate-700">{t.catatan}</p> : <p className="text-sm text-slate-500">Belum ada catatan.</p>}
        </Kartu>
      </div>

      <Kartu judul="Rincian salah per subtopik">
        {rincian.length === 0 ? (
          <p className="text-sm text-slate-500">
            Rincian belum diisi.{' '}
            <Link to={`/tryout/${t.id}/ubah`} className="text-indigo-600 hover:underline">
              Isi sekarang
            </Link>
          </p>
        ) : (
          <table className="angka w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-1.5">Subtopik</th>
                <th className="py-1.5 text-right">Salah</th>
                <th className="py-1.5 text-right">Dari</th>
                <th className="py-1.5 text-right">% salah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rincian.map(({ u, r }) => (
                <tr key={u.id}>
                  <td className="py-1.5 text-slate-700">{[tahap?.komponen.find((k) => k.id === u.komponenId)?.nama, ...u.jalur].join(' › ')}</td>
                  <td className="py-1.5 text-right font-medium">{r.salah}</td>
                  <td className="py-1.5 text-right text-slate-500">{r.soal ?? '–'}</td>
                  <td className="py-1.5 text-right">{r.soal ? `${Math.round((r.salah / r.soal) * 100)}%` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kartu>

      <Kartu
        judul={`Soal yang salah (${soal.data?.length ?? 0})`}
        aksi={
          <Tombol kecil onClick={() => setForm({})}>
            + Tambah soal salah
          </Tombol>
        }
      >
        <p className="mb-2 text-xs text-slate-500">Catat soal yang salah beserta pembahasannya, lalu ulangi di halaman Soal Salah sampai paham.</p>
        {(soal.data ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada soal salah dicatat untuk tryout ini.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {soal.data!.map((s) => (
              <KartuSoal key={s.id} s={s} ubah={() => setForm({ awal: s })} />
            ))}
          </ul>
        )}
      </Kartu>

      <Modal buka={!!form} tutup={() => setForm(null)} judul={form?.awal ? 'Ubah soal salah' : 'Tambah soal salah'} lebar="max-w-2xl">
        {form && <FormSoal awal={form.awal} tryoutId={t.id} tahapIdAwal={t.tahapId} selesai={() => setForm(null)} />}
      </Modal>
    </div>
  );
}
