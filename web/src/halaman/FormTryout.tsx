import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { daftarUnit, nilaiTahap, periksaSkor, type Tryout, type TryoutInput, type Komponen } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useUjian, useHariIni } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Input, Pilih, AreaTeks, Bidang, PesanGalat, Muat, StatusLulus, fmtAngka } from '../ui.tsx';

type Rincian = Record<string, { salah: string; soal: string }>;

/** Perkiraan jumlah salah/kosong bila skor = (benar × step) dan skorMin 0. */
function perkiraanSalah(k: Komponen, skor: number | null): number | null {
  if (skor === null || !k.jumlahSoal || k.skorMin !== 0 || k.step * k.jumlahSoal !== k.skorMaks) return null;
  return k.jumlahSoal - skor / k.step;
}

function FormIsi({ awal, idTryout }: { awal: Tryout | null; idTryout: number | null }) {
  const ujian = useUjian();
  const hari = useHariIni();
  const navigasi = useNavigate();
  const [cari] = useSearchParams();
  const [tahapId, setTahapId] = useState(awal?.tahapId ?? cari.get('tahap') ?? ujian.paket.tahap[0].id);
  const tahap = ujian.paket.tahap.find((t) => t.id === tahapId) ?? ujian.paket.tahap[0];
  const [tanggal, setTanggal] = useState(awal?.tanggal ?? hari);
  const [sumber, setSumber] = useState(awal?.sumber ?? ujian.paket.sumberLatihan[0]?.nama ?? '');
  const [nama, setNama] = useState(awal?.nama ?? '');
  const [durasi, setDurasi] = useState(awal?.durasiMenit?.toString() ?? '');
  const [catatan, setCatatan] = useState(awal?.catatan ?? '');
  const [skor, setSkor] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(awal?.skor ?? {}).map(([k, v]) => [k, v === null ? '' : String(v)])),
  );
  const [rincian, setRincian] = useState<Rincian>(() =>
    Object.fromEntries(Object.entries(awal?.rincian ?? {}).map(([k, v]) => [k, { salah: String(v.salah), soal: v.soal ? String(v.soal) : '' }])),
  );
  const [bukaRincian, setBukaRincian] = useState<Record<string, boolean>>({});

  const units = useMemo(() => daftarUnit(ujian.paket, tahap.id), [ujian.paket, tahap.id]);
  const skorAngka = Object.fromEntries(tahap.komponen.map((k) => [k.id, skor[k.id] === undefined || skor[k.id] === '' ? null : Number(skor[k.id])]));
  const hasil = nilaiTahap(tahap, skorAngka);
  const galatSkor = periksaSkor(tahap, skorAngka);

  const simpan = useMutasi(
    (b: TryoutInput) => (idTryout ? api.put<Tryout>(`/api/tryout/${idTryout}`, b) : api.post<Tryout>(`/api/ujian/${ujian.id}/tryout`, b)),
    { sukses: (t) => navigasi(`/tryout/${t.id}`) },
  );

  const kirim = () => {
    const r: TryoutInput['rincian'] = {};
    for (const u of units) {
      const v = rincian[u.id];
      if (!v || (v.salah === '' && v.soal === '')) continue;
      r[u.id] = { salah: Number(v.salah || 0), ...(v.soal ? { soal: Number(v.soal) } : {}) };
    }
    simpan.mutate({ tahapId: tahap.id, tanggal, sumber, nama, durasiMenit: durasi ? Number(durasi) : null, skor: skorAngka, rincian: r, catatan });
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        kirim();
      }}
    >
      <Kartu judul="Informasi tryout">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ujian.paket.tahap.length > 1 && (
            <Bidang label="Tahap">
              <Pilih value={tahap.id} onChange={(e) => setTahapId(e.target.value)} disabled={!!idTryout}>
                {ujian.paket.tahap.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nama}
                  </option>
                ))}
              </Pilih>
            </Bidang>
          )}
          <Bidang label="Tanggal">
            <Input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </Bidang>
          <Bidang label="Sumber / platform">
            <Input list="daftar-sumber" value={sumber} onChange={(e) => setSumber(e.target.value)} placeholder="mis. nama platform" />
            <datalist id="daftar-sumber">
              {ujian.paket.sumberLatihan.map((s) => (
                <option key={s.nama} value={s.nama} />
              ))}
            </datalist>
          </Bidang>
          <Bidang label="Nama paket tryout">
            <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="mis. Tryout Akbar 3" />
          </Bidang>
          <Bidang label="Durasi (menit)">
            <Input type="number" min={0} value={durasi} onChange={(e) => setDurasi(e.target.value)} />
          </Bidang>
        </div>
      </Kartu>

      {tahap.catatan && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{tahap.catatan}</p>}

      <Kartu
        judul="Skor"
        aksi={
          <div className="flex items-center gap-3 text-sm">
            {hasil.total !== null && (
              <span className="angka">
                Total <b>{fmtAngka(hasil.total)}</b> / {fmtAngka(hasil.totalMaks)}
              </span>
            )}
            <StatusLulus lulus={hasil.lulus} lengkap={hasil.lengkap} />
          </div>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tahap.komponen.map((k) => {
            const h = hasil.komponen.find((x) => x.id === k.id)!;
            return (
              <Bidang
                key={k.id}
                label={k.nama}
                petunjuk={
                  <span className="flex flex-wrap items-center gap-1.5">
                    maks {k.skorMaks}
                    {k.step !== 1 && ` · kelipatan ${k.step}`}
                    {k.ambangBatas !== undefined && ` · ambang ${k.ambangBatas}`}
                    {h.skor !== null && k.ambangBatas !== undefined && <StatusLulus lulus={h.lulus} selisih={h.selisih} />}
                  </span>
                }
              >
                <Input type="number" min={k.skorMin} max={k.skorMaks} step={k.step} value={skor[k.id] ?? ''} onChange={(e) => setSkor((s) => ({ ...s, [k.id]: e.target.value }))} className="angka text-lg font-semibold" />
              </Bidang>
            );
          })}
        </div>
        {galatSkor.length > 0 && <p className="mt-3 text-sm text-red-600">{galatSkor.join(' · ')}</p>}
      </Kartu>

      <Kartu judul="Rincian salah per subtopik" aksi={<span className="text-xs text-slate-500">Opsional, tapi membuat evaluasi kelemahan jauh lebih tajam</span>}>
        <div className="space-y-3">
          {tahap.komponen.map((k) => {
            const milik = units.filter((u) => u.komponenId === k.id);
            if (!milik.length) return null;
            const totalSalah = milik.reduce((a, u) => a + Number(rincian[u.id]?.salah || 0), 0);
            const perkiraan = perkiraanSalah(k, skorAngka[k.id]);
            const terbuka = bukaRincian[k.id] ?? true;
            return (
              <div key={k.id} className="rounded-lg border border-slate-200">
                <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left" onClick={() => setBukaRincian((b) => ({ ...b, [k.id]: !terbuka }))}>
                  <span className="text-sm font-medium text-slate-700">
                    {terbuka ? '▾' : '▸'} {k.nama}
                  </span>
                  <span className="angka text-xs text-slate-500">
                    tercatat {totalSalah} salah{perkiraan !== null ? ` · perkiraan dari skor: ${perkiraan} salah/kosong` : ''}
                  </span>
                </button>
                {terbuka && (
                  <div className="grid gap-x-6 gap-y-1.5 border-t border-slate-100 px-3 py-2.5 md:grid-cols-2">
                    {milik.map((u) => (
                      <div key={u.id} className="flex items-center gap-2 text-sm">
                        <span className="min-w-0 flex-1 truncate text-slate-700" title={u.jalur.join(' › ')}>
                          {u.jalur.join(' › ')}
                        </span>
                        <Input
                          type="number"
                          min={0}
                          aria-label={`Salah ${u.jalur.join(' ')}`}
                          placeholder="salah"
                          className="angka w-20 py-1"
                          value={rincian[u.id]?.salah ?? ''}
                          onChange={(e) => setRincian((r) => ({ ...r, [u.id]: { salah: e.target.value, soal: r[u.id]?.soal ?? '' } }))}
                        />
                        <span className="text-xs text-slate-400">dari</span>
                        <Input
                          type="number"
                          min={1}
                          aria-label={`Jumlah soal ${u.jalur.join(' ')}`}
                          placeholder="soal"
                          className="angka w-20 py-1"
                          value={rincian[u.id]?.soal ?? ''}
                          onChange={(e) => setRincian((r) => ({ ...r, [u.id]: { salah: r[u.id]?.salah ?? '', soal: e.target.value } }))}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <p className="text-xs text-slate-500">"Dari … soal" opsional. Bila diisi, kelemahan dihitung sebagai persentase salah (lebih akurat); bila kosong, dipakai rata-rata jumlah salah.</p>
        </div>
      </Kartu>

      <Kartu judul="Catatan evaluasi">
        <AreaTeks rows={4} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Apa yang membuat salah? Kehabisan waktu di bagian mana? Strategi untuk tryout berikutnya?" />
      </Kartu>

      <PesanGalat galat={simpan.error} />
      <div className="flex justify-end gap-2">
        <Tombol varian="kedua" onClick={() => navigasi(-1)}>
          Batal
        </Tombol>
        <Tombol type="submit" disabled={simpan.isPending || galatSkor.length > 0}>
          {idTryout ? 'Simpan perubahan' : 'Simpan tryout'}
        </Tombol>
      </div>
    </form>
  );
}

export default function FormTryout() {
  const { id } = useParams();
  const idTryout = id ? Number(id) : null;
  const q = useKueri<Tryout>(idTryout ? `/api/tryout/${idTryout}` : null);
  return (
    <div>
      <JudulHalaman judul={idTryout ? 'Ubah tryout' : 'Catat tryout'} sub="Isi skor sesuai hasil di platform tryout. Total dan status ambang batas dihitung otomatis." />
      {idTryout && q.isLoading ? <Muat /> : idTryout && q.error ? <PesanGalat galat={q.error} /> : <FormIsi awal={q.data ?? null} idTryout={idTryout} />}
    </div>
  );
}
