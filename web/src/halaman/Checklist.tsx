import { useState } from 'react';
import { formatTanggal, selisihHari, type ChecklistItem, type ChecklistInput } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useUjian, useHariIni } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Input, Bidang, PesanGalat, Muat, Lencana, cx } from '../ui.tsx';

function FormItem({ awal, grupList, selesai }: { awal?: ChecklistItem; grupList: string[]; selesai: () => void }) {
  const ujian = useUjian();
  const [grup, setGrup] = useState(awal?.grup ?? grupList[0] ?? 'Umum');
  const [label, setLabel] = useState(awal?.label ?? '');
  const [tenggat, setTenggat] = useState(awal?.tenggat ?? '');
  const [catatan, setCatatan] = useState(awal?.catatan ?? '');
  const simpan = useMutasi(
    (b: ChecklistInput) => (awal ? api.put(`/api/checklist/${awal.id}`, b) : api.post(`/api/ujian/${ujian.id}/checklist`, b)),
    {
      sukses: () => {
        setLabel('');
        setCatatan('');
        selesai();
      },
    },
  );
  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-[10rem_1fr_10rem_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        simpan.mutate({ grup, label, tenggat: tenggat || null, catatan, selesai: awal?.selesai ?? false });
      }}
    >
      <Bidang label="Grup">
        <Input list="grup-checklist" value={grup} onChange={(e) => setGrup(e.target.value)} required />
        <datalist id="grup-checklist">
          {grupList.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </Bidang>
      <Bidang label="Item">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} required placeholder="mis. Legalisir ijazah" autoFocus={!!awal} />
      </Bidang>
      <Bidang label="Tenggat">
        <Input type="date" value={tenggat} onChange={(e) => setTenggat(e.target.value)} />
      </Bidang>
      <div className="flex gap-2">
        {awal && (
          <Tombol varian="kedua" onClick={selesai}>
            Batal
          </Tombol>
        )}
        <Tombol type="submit" disabled={simpan.isPending}>
          {awal ? 'Simpan' : 'Tambah'}
        </Tombol>
      </div>
      <Bidang label="Catatan (opsional)" className="sm:col-span-4">
        <Input value={catatan} onChange={(e) => setCatatan(e.target.value)} />
      </Bidang>
      <div className="sm:col-span-4">
        <PesanGalat galat={simpan.error} />
      </div>
    </form>
  );
}

export default function Checklist() {
  const ujian = useUjian();
  const hari = useHariIni();
  const q = useKueri<ChecklistItem[]>(`/api/ujian/${ujian.id}/checklist`);
  const [ubah, setUbah] = useState<number | null>(null);
  const [sembunyikanSelesai, setSembunyikanSelesai] = useState(false);
  const centang = useMutasi((c: ChecklistItem) => api.put(`/api/checklist/${c.id}`, { ...c, selesai: !c.selesai }));
  const hapus = useMutasi((id: number) => api.del(`/api/checklist/${id}`));

  if (q.isLoading) return <Muat />;
  const items = q.data ?? [];
  const grupList = [...new Set(items.map((i) => i.grup))];
  const selesai = items.filter((i) => i.selesai).length;

  return (
    <div className="space-y-5">
      <JudulHalaman judul="Checklist" sub={`${selesai} dari ${items.length} selesai`} aksi={
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={sembunyikanSelesai} onChange={(e) => setSembunyikanSelesai(e.target.checked)} />
          Sembunyikan yang selesai
        </label>
      } />
      {items.length > 0 && (
        <div className="h-2 rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(selesai / items.length) * 100}%` }} />
        </div>
      )}
      <PesanGalat galat={q.error ?? centang.error ?? hapus.error} />
      {grupList.map((g) => {
        const milik = items.filter((i) => i.grup === g && (!sembunyikanSelesai || !i.selesai));
        if (!milik.length) return null;
        return (
          <Kartu key={g} judul={g} aksi={<span className="text-xs text-slate-500">{items.filter((i) => i.grup === g && i.selesai).length}/{items.filter((i) => i.grup === g).length}</span>} isiClassName="p-0">
            <ul className="divide-y divide-slate-100">
              {milik.map((c) => {
                const sisa = c.tenggat ? selisihHari(hari, c.tenggat) : null;
                return ubah === c.id ? (
                  <li key={c.id} className="p-4">
                    <FormItem awal={c} grupList={grupList} selesai={() => setUbah(null)} />
                  </li>
                ) : (
                  <li key={c.id} className="flex items-start gap-3 px-4 py-2.5">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={c.selesai} onChange={() => centang.mutate(c)} aria-label={c.label} />
                    <div className="min-w-0 flex-1">
                      <p className={cx('text-sm', c.selesai ? 'text-slate-400 line-through' : 'text-slate-800')}>{c.label}</p>
                      {c.catatan && <p className="text-xs text-slate-500">{c.catatan}</p>}
                    </div>
                    {c.tenggat && !c.selesai && (
                      <Lencana warna={sisa! < 0 ? 'merah' : sisa! <= 3 ? 'kuning' : 'abu'}>
                        {sisa! < 0 ? `⚠ lewat ${-sisa!} hari` : sisa === 0 ? 'hari ini' : `${formatTanggal(c.tenggat, { tahun: false })} · ${sisa} hari`}
                      </Lencana>
                    )}
                    <div className="flex gap-1">
                      <Tombol kecil varian="hantu" onClick={() => setUbah(c.id)}>
                        Ubah
                      </Tombol>
                      <Tombol kecil varian="hantu" className="text-red-600" onClick={() => confirm('Hapus item ini?') && hapus.mutate(c.id)}>
                        Hapus
                      </Tombol>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Kartu>
        );
      })}
      <Kartu judul="Tambah item">
        <FormItem grupList={grupList} selesai={() => undefined} />
      </Kartu>
    </div>
  );
}
