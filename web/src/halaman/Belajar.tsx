import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { formatTanggal, formatDurasi, namaUnit, cariKomponen, awalMinggu, tambahHari, type Sesi, type SesiInput } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useUjian, useHariIni } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Input, AreaTeks, Bidang, PesanGalat, Muat, Kosong, Lencana, cx } from '../ui.tsx';
import { PilihMateri, type NilaiMateri } from '../komponen/PilihMateri.tsx';

const PEMAHAMAN = ['', 'Belum paham', 'Sedikit paham', 'Cukup paham', 'Paham', 'Sangat paham'];

function FormSesi({ awal, selesai }: { awal?: Sesi; selesai: () => void }) {
  const ujian = useUjian();
  const hari = useHariIni();
  const [tanggal, setTanggal] = useState(awal?.tanggal ?? hari);
  const [durasi, setDurasi] = useState(awal?.durasiMenit?.toString() ?? '60');
  const [materi, setMateri] = useState<NilaiMateri>({
    tahapId: awal?.tahapId ?? ujian.paket.tahap[0].id,
    komponenId: awal?.komponenId ?? null,
    unitId: awal?.unitId ?? null,
  });
  const [sumber, setSumber] = useState(awal?.sumber ?? ujian.paket.sumberLatihan[0]?.nama ?? '');
  const [pemahaman, setPemahaman] = useState<number | null>(awal?.pemahaman ?? null);
  const [catatan, setCatatan] = useState(awal?.catatan ?? '');
  const simpan = useMutasi((b: SesiInput) => (awal ? api.put(`/api/sesi/${awal.id}`, b) : api.post(`/api/ujian/${ujian.id}/sesi`, b)), {
    sukses: () => {
      if (!awal) {
        setCatatan('');
        setPemahaman(null);
      }
      selesai();
    },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        simpan.mutate({ tanggal, durasiMenit: Number(durasi), ...materi, sumber, pemahaman, catatan });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Bidang label="Tanggal">
          <Input type="date" required value={tanggal} max={hari} onChange={(e) => setTanggal(e.target.value)} />
        </Bidang>
        <Bidang label="Durasi (menit)">
          <div className="flex gap-1.5">
            <Input type="number" min={1} max={1440} required value={durasi} onChange={(e) => setDurasi(e.target.value)} className="angka" />
            {[30, 60, 90].map((m) => (
              <Tombol key={m} kecil varian={Number(durasi) === m ? 'utama' : 'kedua'} onClick={() => setDurasi(String(m))}>
                {m}
              </Tombol>
            ))}
          </div>
        </Bidang>
        <Bidang label="Sumber">
          <Input list="sumber-belajar" value={sumber} onChange={(e) => setSumber(e.target.value)} placeholder="video, modul, latihan soal…" />
          <datalist id="sumber-belajar">
            {[...ujian.paket.sumberLatihan.map((s) => s.nama), 'Video', 'Modul/Buku', 'Latihan soal'].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Bidang>
        <Bidang label="Tingkat pemahaman">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                title={PEMAHAMAN[n]}
                onClick={() => setPemahaman(pemahaman === n ? null : n)}
                className={cx('h-9 flex-1 rounded-lg border text-sm font-medium', pemahaman === n ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}
              >
                {n}
              </button>
            ))}
          </div>
        </Bidang>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <PilihMateri nilai={materi} ubah={setMateri} />
      </div>
      <Bidang label="Catatan">
        <AreaTeks rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Apa yang dipelajari, bagian yang masih membingungkan…" />
      </Bidang>
      <PesanGalat galat={simpan.error} />
      <div className="flex justify-end gap-2">
        {awal && (
          <Tombol varian="kedua" onClick={selesai}>
            Batal
          </Tombol>
        )}
        <Tombol type="submit" disabled={simpan.isPending}>
          {awal ? 'Simpan perubahan' : 'Catat sesi'}
        </Tombol>
      </div>
    </form>
  );
}

export default function Belajar() {
  const ujian = useUjian();
  const hari = useHariIni();
  const [cari] = useSearchParams();
  const sorot = cari.get('tanggal');
  const q = useKueri<Sesi[]>(`/api/ujian/${ujian.id}/sesi`);
  const [ubah, setUbah] = useState<number | null>(null);
  const hapus = useMutasi((id: number) => api.del(`/api/sesi/${id}`));

  const awal = awalMinggu(hari);
  const mingguIni = (q.data ?? []).filter((s) => s.tanggal >= awal && s.tanggal <= tambahHari(awal, 6)).reduce((a, s) => a + s.durasiMenit, 0);
  const perTanggal = new Map<string, Sesi[]>();
  for (const s of q.data ?? []) perTanggal.set(s.tanggal, [...(perTanggal.get(s.tanggal) ?? []), s]);

  return (
    <div className="space-y-5">
      <JudulHalaman judul="Log belajar" sub={`Minggu ini: ${formatDurasi(mingguIni)}${ujian.target.jamPerMinggu ? ` dari target ${ujian.target.jamPerMinggu} jam` : ''}`} />
      <Kartu judul="Catat sesi belajar">
        <FormSesi selesai={() => undefined} />
      </Kartu>
      <PesanGalat galat={q.error ?? hapus.error} />
      {q.isLoading ? (
        <Muat />
      ) : perTanggal.size === 0 ? (
        <Kosong judul="Belum ada sesi belajar" isi="Catat setiap sesi belajar agar jam belajar mingguan dan streak terlihat di dashboard." />
      ) : (
        <div className="space-y-4">
          {[...perTanggal.entries()].map(([tgl, daftar]) => (
            <Kartu
              key={tgl}
              className={cx(sorot === tgl && 'ring-2 ring-indigo-300')}
              judul={formatTanggal(tgl, { hari: true })}
              aksi={<span className="angka text-sm text-slate-500">{formatDurasi(daftar.reduce((a, s) => a + s.durasiMenit, 0))}</span>}
              isiClassName="p-0"
            >
              <ul className="divide-y divide-slate-100">
                {daftar.map((s) =>
                  ubah === s.id ? (
                    <li key={s.id} className="p-4">
                      <FormSesi awal={s} selesai={() => setUbah(null)} />
                    </li>
                  ) : (
                    <li key={s.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                      <span className="angka w-20 shrink-0 text-sm font-medium text-slate-700">{formatDurasi(s.durasiMenit)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-800">
                          {s.unitId
                            ? namaUnit(ujian.paket, s.unitId)
                            : s.komponenId && s.tahapId
                              ? cariKomponen(ujian.paket, s.tahapId, s.komponenId)?.nama
                              : ujian.paket.tahap.find((t) => t.id === s.tahapId)?.nama ?? 'Umum'}
                          {s.sumber && <span className="text-slate-500"> · {s.sumber}</span>}
                        </p>
                        {s.catatan && <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-500">{s.catatan}</p>}
                      </div>
                      {s.pemahaman && <Lencana warna={s.pemahaman >= 4 ? 'hijau' : s.pemahaman <= 2 ? 'merah' : 'kuning'}>{PEMAHAMAN[s.pemahaman]}</Lencana>}
                      <div className="flex gap-1">
                        <Tombol kecil varian="hantu" onClick={() => setUbah(s.id)}>
                          Ubah
                        </Tombol>
                        <Tombol kecil varian="hantu" className="text-red-600" onClick={() => confirm('Hapus sesi ini?') && hapus.mutate(s.id)}>
                          Hapus
                        </Tombol>
                      </div>
                    </li>
                  ),
                )}
              </ul>
            </Kartu>
          ))}
        </div>
      )}
    </div>
  );
}
