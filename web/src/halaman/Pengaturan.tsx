import { useEffect, useState } from 'react';
import type { Pengaturan as TPengaturan, Target } from '@preptrack/shared';
import { api, useMutasi } from '../api.ts';
import { useKonteks } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, Input, Bidang, PesanGalat, Lencana } from '../ui.tsx';
import { aktifkanPush, matikanPush, statusPush, type StatusPush } from '../notifikasi.ts';

function KartuNotifikasi() {
  const [status, setStatus] = useState<StatusPush | null>(null);
  const [galat, setGalat] = useState<unknown>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const muatStatus = () => statusPush().then(setStatus);
  useEffect(() => void muatStatus(), []);
  const jalankan = async (fn: () => Promise<void>, sukses: string) => {
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      await fn();
      setPesan(sukses);
    } catch (e) {
      setGalat(e);
    } finally {
      setSibuk(false);
      void muatStatus();
    }
  };
  return (
    <Kartu judul="Notifikasi desktop">
      <p className="mb-3 text-sm text-slate-600">
        Pengingat dikirim sebagai notifikasi Windows walau tab PrepTrack ditutup, selama Chrome berjalan. Pengingat juga selalu muncul di ikon lonceng.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {status === 'aktif' && <Lencana warna="hijau">✓ Aktif di browser ini</Lencana>}
        {status === 'nonaktif' && <Lencana>Belum aktif</Lencana>}
        {status === 'ditolak' && <Lencana warna="merah">✗ Diblokir browser</Lencana>}
        {status === 'tidak-didukung' && <Lencana warna="merah">✗ Browser tidak mendukung</Lencana>}
        {status !== 'aktif' && status !== 'tidak-didukung' && (
          <Tombol disabled={sibuk} onClick={() => jalankan(aktifkanPush, 'Notifikasi aktif.')}>
            Aktifkan notifikasi
          </Tombol>
        )}
        {status === 'aktif' && (
          <>
            <Tombol varian="kedua" disabled={sibuk} onClick={() => jalankan(async () => void (await api.post('/api/push/uji')), 'Notifikasi uji dikirim, cek pojok layar.')}>
              Kirim notifikasi uji
            </Tombol>
            <Tombol varian="hantu" disabled={sibuk} onClick={() => jalankan(matikanPush, 'Notifikasi dimatikan untuk browser ini.')}>
              Matikan
            </Tombol>
          </>
        )}
      </div>
      {status === 'ditolak' && <p className="mt-2 text-xs text-slate-500">Buka ikon gembok di address bar → Notifikasi → Izinkan, lalu muat ulang halaman.</p>}
      {pesan && <p className="mt-2 text-sm text-emerald-700">{pesan}</p>}
      <div className="mt-2">
        <PesanGalat galat={galat} />
      </div>
    </Kartu>
  );
}

function KartuUmum({ p }: { p: TPengaturan }) {
  const [zona, setZona] = useState(p.zonaWaktu);
  const [jam, setJam] = useState(p.jamPengingat);
  const simpan = useMutasi((b: Partial<TPengaturan>) => api.put('/api/pengaturan', b));
  return (
    <Kartu judul="Umum">
      <div className="grid gap-3 sm:grid-cols-2">
        <Bidang label="Zona waktu" petunjuk="Nama zona IANA, mis. Asia/Jakarta, Asia/Makassar, Asia/Jayapura">
          <Input value={zona} onChange={(e) => setZona(e.target.value)} />
        </Bidang>
        <Bidang label="Jam pengingat harian" petunjuk="Pengingat agenda tanpa jam dikirim pada jam ini">
          <Input type="time" value={jam} onChange={(e) => setJam(e.target.value)} />
        </Bidang>
      </div>
      <PesanGalat galat={simpan.error} />
      <div className="mt-3 flex items-center justify-end gap-3">
        {simpan.isSuccess && <span className="text-xs text-emerald-700">✓ Tersimpan</span>}
        <Tombol disabled={simpan.isPending || (zona === p.zonaWaktu && jam === p.jamPengingat)} onClick={() => simpan.mutate({ zonaWaktu: zona, jamPengingat: jam })}>
          Simpan
        </Tombol>
      </div>
    </Kartu>
  );
}

function KartuTarget() {
  const { ujian } = useKonteks();
  const [jam, setJam] = useState('');
  const [tryout, setTryout] = useState('');
  const [skor, setSkor] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!ujian) return;
    setJam(ujian.target.jamPerMinggu?.toString() ?? '');
    setTryout(ujian.target.tryoutPerMinggu?.toString() ?? '');
    setSkor(Object.fromEntries(Object.entries(ujian.target.skorTarget).map(([k, v]) => [k, String(v)])));
  }, [ujian]);
  const simpan = useMutasi((t: Target) => api.patch(`/api/ujian/${ujian!.id}`, { target: t }));
  if (!ujian) return null;
  return (
    <Kartu judul={`Target · ${ujian.paket.singkatan ?? ujian.paket.nama}`}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Bidang label="Jam belajar per minggu">
          <Input type="number" min={0} value={jam} onChange={(e) => setJam(e.target.value)} />
        </Bidang>
        <Bidang label="Tryout per minggu">
          <Input type="number" min={0} value={tryout} onChange={(e) => setTryout(e.target.value)} />
        </Bidang>
        {ujian.paket.tahap.map((t) => (
          <Bidang key={t.id} label={`Target skor total ${t.nama}`}>
            <Input type="number" min={0} value={skor[t.id] ?? ''} onChange={(e) => setSkor((s) => ({ ...s, [t.id]: e.target.value }))} />
          </Bidang>
        ))}
      </div>
      <PesanGalat galat={simpan.error} />
      <div className="mt-3 flex items-center justify-end gap-3">
        {simpan.isSuccess && <span className="text-xs text-emerald-700">✓ Tersimpan</span>}
        <Tombol
          disabled={simpan.isPending}
          onClick={() =>
            simpan.mutate({
              jamPerMinggu: jam === '' ? null : Number(jam),
              tryoutPerMinggu: tryout === '' ? null : Number(tryout),
              skorTarget: Object.fromEntries(Object.entries(skor).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])),
            })
          }
        >
          Simpan target
        </Tombol>
      </div>
    </Kartu>
  );
}

function KartuCadangan() {
  const [file, setFile] = useState<File | null>(null);
  const pulihkan = useMutasi(async (f: File) => api.post('/api/pulihkan?konfirmasi=TIMPA', JSON.parse(await f.text())));
  return (
    <Kartu judul="Cadangan data">
      <p className="mb-3 text-sm text-slate-600">Data tersimpan di volume Docker. Unduh cadangan berkala, terutama sebelum memperbarui aplikasi.</p>
      <div className="flex flex-wrap items-center gap-3">
        <a href="/api/cadangan">
          <Tombol>Unduh cadangan (.json)</Tombol>
        </a>
        <input type="file" accept=".json,application/json" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <Tombol
          varian="bahaya"
          disabled={!file || pulihkan.isPending}
          onClick={() => file && confirm('Pulihkan dari cadangan? SEMUA data saat ini akan diganti isi file cadangan.') && pulihkan.mutate(file)}
        >
          Pulihkan
        </Tombol>
      </div>
      {pulihkan.isSuccess && <p className="mt-2 text-sm text-emerald-700">✓ Data dipulihkan.</p>}
      <div className="mt-2">
        <PesanGalat galat={pulihkan.error} />
      </div>
    </Kartu>
  );
}

export default function Pengaturan() {
  const { pengaturan } = useKonteks();
  if (!pengaturan) return null;
  return (
    <div className="space-y-5">
      <JudulHalaman judul="Pengaturan" />
      <KartuNotifikasi />
      <KartuTarget />
      <KartuUmum p={pengaturan} />
      <KartuCadangan />
    </div>
  );
}
