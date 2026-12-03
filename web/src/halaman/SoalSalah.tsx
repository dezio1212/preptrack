import { useState } from 'react';
import type { SoalSalah as TSoal } from '@preptrack/shared';
import { useKueri } from '../api.ts';
import { useUjian } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Muat, PesanGalat, Modal, Pilih, Kosong, Lencana } from '../ui.tsx';
import { FormSoal, KartuSoal } from '../komponen/Soal.tsx';

export default function SoalSalah() {
  const ujian = useUjian();
  const q = useKueri<TSoal[]>(`/api/ujian/${ujian.id}/soal-salah`);
  const [komponen, setKomponen] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState<{ awal?: TSoal } | null>(null);

  const semuaKomponen = ujian.paket.tahap.flatMap((t) => t.komponen.map((k) => ({ kunci: `${t.id}/${k.id}`, nama: ujian.paket.tahap.length > 1 ? `${t.nama} · ${k.nama}` : k.nama })));
  const daftar = (q.data ?? []).filter((s) => (!komponen || `${s.tahapId}/${s.komponenId}` === komponen) && (!status || s.status === status));
  const belumPaham = (q.data ?? []).filter((s) => s.status === 'baru').length;

  return (
    <div>
      <JudulHalaman
        judul="Soal salah"
        sub="Bank soal yang pernah salah. Ulangi sampai paham, lalu tandai sebagai sudah paham."
        aksi={<Tombol onClick={() => setForm({})}>+ Tambah soal</Tombol>}
      />
      <Kartu className="mb-5">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Pilih className="w-56" value={komponen} onChange={(e) => setKomponen(e.target.value)} aria-label="Filter komponen">
            <option value="">Semua komponen</option>
            {semuaKomponen.map((k) => (
              <option key={k.kunci} value={k.kunci}>
                {k.nama}
              </option>
            ))}
          </Pilih>
          <Pilih className="w-44" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="">Semua status</option>
            <option value="baru">Belum paham</option>
            <option value="paham">Sudah paham</option>
          </Pilih>
          <div className="ml-auto">
            {belumPaham > 0 ? <Lencana warna="kuning">{belumPaham} belum paham</Lencana> : (q.data ?? []).length > 0 && <Lencana warna="hijau">✓ semua sudah paham</Lencana>}
          </div>
        </div>
      </Kartu>
      <PesanGalat galat={q.error} />
      {q.isLoading ? (
        <Muat />
      ) : daftar.length === 0 ? (
        <Kosong judul="Belum ada soal" isi="Tambahkan soal yang salah dari halaman detail tryout, atau langsung dari sini." />
      ) : (
        <Kartu>
          <ul className="divide-y divide-slate-100">
            {daftar.map((s) => (
              <KartuSoal key={s.id} s={s} ubah={() => setForm({ awal: s })} />
            ))}
          </ul>
        </Kartu>
      )}
      <Modal buka={!!form} tutup={() => setForm(null)} judul={form?.awal ? 'Ubah soal' : 'Tambah soal salah'} lebar="max-w-2xl">
        {form && <FormSoal awal={form.awal} tryoutId={null} selesai={() => setForm(null)} />}
      </Modal>
    </div>
  );
}
