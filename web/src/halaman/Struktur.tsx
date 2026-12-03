import { useState } from 'react';
import type { Paket, Komponen, Topik, UjianDetail } from '@preptrack/shared';
import { api, useMutasi } from '../api.ts';
import { useUjian } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Input, AreaTeks, Bidang, PesanGalat, cx } from '../ui.tsx';

type TopikDraf = Omit<Topik, 'id' | 'sub'> & { id?: string; sub: Array<{ id?: string; nama: string }> };
type KomponenDraf = Omit<Komponen, 'topik'> & { topik: TopikDraf[] };

const salin = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function EditorTopik({ topik, ubah }: { topik: TopikDraf[]; ubah: (t: TopikDraf[]) => void }) {
  const [baru, setBaru] = useState('');
  const set = (i: number, t: TopikDraf) => ubah(topik.map((x, j) => (j === i ? t : x)));
  return (
    <div className="space-y-2">
      {topik.map((t, i) => (
        <div key={t.id ?? `baru-${i}`} className="rounded-lg border border-slate-200 p-2">
          <div className="flex items-center gap-2">
            <Input value={t.nama} onChange={(e) => set(i, { ...t, nama: e.target.value })} className="py-1.5 font-medium" aria-label="Nama topik" />
            <Tombol kecil varian="hantu" onClick={() => set(i, { ...t, sub: [...t.sub, { nama: 'Subtopik baru' }] })}>
              + sub
            </Tombol>
            <Tombol kecil varian="hantu" className="text-red-600" onClick={() => confirm(`Hapus topik "${t.nama}"? Data lama yang merujuk topik ini tetap tersimpan tapi tidak ditampilkan.`) && ubah(topik.filter((_, j) => j !== i))}>
              Hapus
            </Tombol>
          </div>
          {t.sub.length > 0 && (
            <div className="mt-2 space-y-1.5 border-l-2 border-slate-100 pl-4">
              {t.sub.map((s, k) => (
                <div key={s.id ?? `sb-${k}`} className="flex items-center gap-2">
                  <Input value={s.nama} onChange={(e) => set(i, { ...t, sub: t.sub.map((x, m) => (m === k ? { ...x, nama: e.target.value } : x)) })} className="py-1 text-sm" aria-label="Nama subtopik" />
                  <Tombol kecil varian="hantu" className="text-red-600" onClick={() => set(i, { ...t, sub: t.sub.filter((_, m) => m !== k) })} aria-label="Hapus subtopik">
                    ✕
                  </Tombol>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="flex gap-2">
        <Input value={baru} onChange={(e) => setBaru(e.target.value)} placeholder="Topik baru…" className="py-1.5" onKeyDown={(e) => {
          if (e.key === 'Enter' && baru.trim()) {
            e.preventDefault();
            ubah([...topik, { nama: baru.trim(), sub: [] }]);
            setBaru('');
          }
        }} />
        <Tombol kecil varian="kedua" disabled={!baru.trim()} onClick={() => {
          ubah([...topik, { nama: baru.trim(), sub: [] }]);
          setBaru('');
        }}>
          Tambah
        </Tombol>
      </div>
    </div>
  );
}

function angkaAtauKosong(v: string): number | undefined {
  return v === '' ? undefined : Number(v);
}

function EditorKomponen({ k, ubah }: { k: KomponenDraf; ubah: (k: KomponenDraf) => void }) {
  return (
    <Kartu judul={<span>{k.nama} <span className="font-normal text-slate-400">· id: {k.id}</span></span>}>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Bidang label="Nama" className="sm:col-span-3 lg:col-span-2">
          <Input value={k.nama} onChange={(e) => ubah({ ...k, nama: e.target.value })} />
        </Bidang>
        <Bidang label="Jumlah soal">
          <Input type="number" min={1} value={k.jumlahSoal ?? ''} onChange={(e) => ubah({ ...k, jumlahSoal: angkaAtauKosong(e.target.value) })} />
        </Bidang>
        <Bidang label="Skor min / maks">
          <div className="flex gap-1">
            <Input type="number" value={k.skorMin} onChange={(e) => ubah({ ...k, skorMin: Number(e.target.value) })} />
            <Input type="number" value={k.skorMaks} onChange={(e) => ubah({ ...k, skorMaks: Number(e.target.value) })} />
          </div>
        </Bidang>
        <Bidang label="Kelipatan skor">
          <Input type="number" min={0.01} step="any" value={k.step} onChange={(e) => ubah({ ...k, step: Number(e.target.value) })} />
        </Bidang>
        <Bidang label="Ambang batas" petunjuk="kosong = tanpa ambang">
          <Input type="number" value={k.ambangBatas ?? ''} onChange={(e) => ubah({ ...k, ambangBatas: angkaAtauKosong(e.target.value) })} />
        </Bidang>
      </div>
      <div className="mt-4">
        <p className="mb-2 text-xs font-medium text-slate-600">Topik & subtopik</p>
        <EditorTopik topik={k.topik} ubah={(topik) => ubah({ ...k, topik })} />
      </div>
    </Kartu>
  );
}

function EditorJson({ ujian }: { ujian: UjianDetail }) {
  const [teks, setTeks] = useState(() => JSON.stringify(ujian.paket, null, 2));
  const [hasil, setHasil] = useState<{ ok: boolean; galat: string[] } | null>(null);
  const simpan = useMutasi((p: unknown) => api.put(`/api/ujian/${ujian.id}/paket`, p), { sukses: () => setHasil({ ok: true, galat: [] }) });
  const urai = (): unknown => {
    try {
      return JSON.parse(teks);
    } catch (e) {
      setHasil({ ok: false, galat: [`JSON tidak valid: ${(e as Error).message}`] });
      return undefined;
    }
  };
  return (
    <Kartu judul="Edit paket (JSON lanjutan)">
      <p className="mb-2 text-xs text-slate-500">
        Untuk mengubah timeline, jenis event, hitung mundur, sumber latihan, dan aturan penilaian. Event kalender yang sudah Anda ubah manual tidak ditimpa.
      </p>
      <AreaTeks rows={18} spellCheck={false} className="font-mono text-xs" value={teks} onChange={(e) => setTeks(e.target.value)} />
      {hasil?.ok && <p className="mt-2 text-sm text-emerald-700">✓ Paket valid{simpan.isSuccess ? ' dan tersimpan' : ''}.</p>}
      {hasil && !hasil.ok && (
        <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <p className="font-medium">Paket tidak valid</p>
          <ul className="mt-1 list-disc pl-5 text-xs">
            {hasil.galat.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </div>
      )}
      <PesanGalat galat={simpan.error} />
      <div className="mt-3 flex justify-end gap-2">
        <Tombol varian="kedua" onClick={async () => {
          const p = urai();
          if (p === undefined) return;
          setHasil(await api.post<{ ok: boolean; galat: string[] }>('/api/ujian/validasi', p));
        }}>
          Validasi
        </Tombol>
        <Tombol onClick={() => {
          const p = urai();
          if (p !== undefined) simpan.mutate(p);
        }} disabled={simpan.isPending}>
          Simpan JSON
        </Tombol>
      </div>
    </Kartu>
  );
}

export default function Struktur() {
  const ujian = useUjian();
  const [draf, setDraf] = useState<Paket>(() => salin(ujian.paket));
  const [tahapId, setTahapId] = useState(ujian.paket.tahap[0].id);
  const [json, setJson] = useState(false);
  const ti = draf.tahap.findIndex((t) => t.id === tahapId);
  const tahap = draf.tahap[ti];
  const berubah = JSON.stringify(draf) !== JSON.stringify(ujian.paket);
  const simpan = useMutasi((p: Paket) => api.put<UjianDetail>(`/api/ujian/${ujian.id}/paket`, p), { sukses: (u) => setDraf(salin(u.paket)) });

  const ubahTahap = (t: Paket['tahap'][number]) => setDraf((d) => ({ ...d, tahap: d.tahap.map((x, j) => (j === ti ? t : x)) }));

  return (
    <div className="space-y-5">
      <JudulHalaman
        judul="Materi & penilaian"
        sub="Struktur komponen, skor, ambang batas, dan pohon topik untuk ujian aktif. Ganti nama aman: data lama tetap terhubung."
        aksi={
          <>
            <Tombol varian="kedua" onClick={() => setJson((j) => !j)}>
              {json ? 'Tutup editor JSON' : 'Edit JSON lanjutan'}
            </Tombol>
            {berubah && (
              <Tombol varian="kedua" onClick={() => setDraf(salin(ujian.paket))}>
                Batalkan perubahan
              </Tombol>
            )}
            <Tombol disabled={!berubah || simpan.isPending} onClick={() => simpan.mutate(draf)}>
              Simpan
            </Tombol>
          </>
        }
      />
      <PesanGalat galat={simpan.error} />
      {simpan.isSuccess && !berubah && <p className="text-sm text-emerald-700">✓ Tersimpan.</p>}
      {json ? (
        <EditorJson key={ujian.diubah} ujian={ujian} />
      ) : (
        <>
          {draf.tahap.length > 1 && (
            <div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
              {draf.tahap.map((t) => (
                <button key={t.id} type="button" onClick={() => setTahapId(t.id)} className={cx('rounded-md px-3 py-1.5 font-medium', t.id === tahapId ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}>
                  {t.nama}
                </button>
              ))}
            </div>
          )}
          <Kartu judul={`Tahap ${tahap.nama}`}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Bidang label="Nama tahap">
                <Input value={tahap.nama} onChange={(e) => ubahTahap({ ...tahap, nama: e.target.value })} />
              </Bidang>
              <Bidang label="Aturan lulus">
                <Input readOnly value={`${tahap.aturanLulus}${tahap.ambangTotal !== undefined ? ` (ambang total ${tahap.ambangTotal})` : ''} · total = ${tahap.agregasi}`} className="bg-slate-50 text-slate-500" />
              </Bidang>
              <Bidang label="Catatan tahap" className="sm:col-span-2" petunjuk="Mis. status draf materi atau sumber referensi.">
                <AreaTeks rows={2} value={tahap.catatan ?? ''} onChange={(e) => ubahTahap({ ...tahap, catatan: e.target.value || undefined })} />
              </Bidang>
            </div>
          </Kartu>
          {tahap.komponen.map((k, ki) => (
            <EditorKomponen
              key={k.id}
              k={k as KomponenDraf}
              ubah={(baru) => ubahTahap({ ...tahap, komponen: tahap.komponen.map((x, j) => (j === ki ? (baru as Komponen) : x)) })}
            />
          ))}
        </>
      )}
    </div>
  );
}
