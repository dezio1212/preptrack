import { useState } from 'react';
import { formatTanggal, type UjianRingkas, type StatusUjian } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useKonteks } from '../konteks.tsx';
import { JudulHalaman, Kartu, Tombol, AreaTeks, Pilih, PesanGalat, Lencana } from '../ui.tsx';

interface PaketBawaan {
  file: string;
  id: string;
  nama: string;
  sudahDiimpor: boolean;
}
interface HasilValidasi {
  ok: boolean;
  galat: string[];
  ringkasan: { id: string; nama: string; tahap: number; timeline: number; checklist: number; sudahAda: boolean } | null;
}

function ImporPaket() {
  const [teks, setTeks] = useState('');
  const [hasil, setHasil] = useState<HasilValidasi | null>(null);
  const [galatJson, setGalatJson] = useState<string | null>(null);
  const bawaan = useKueri<PaketBawaan[]>('/api/paket-bawaan');
  const imporBawaan = useMutasi((file: string) => api.post(`/api/paket-bawaan/${file}/impor`));
  const impor = useMutasi((p: { data: unknown; perbarui: boolean; id: string }) => (p.perbarui ? api.put(`/api/ujian/${p.id}/paket`, p.data) : api.post('/api/ujian', p.data)), {
    sukses: () => {
      setTeks('');
      setHasil(null);
    },
  });

  const urai = () => {
    try {
      setGalatJson(null);
      return JSON.parse(teks) as unknown;
    } catch (e) {
      setGalatJson(`JSON tidak valid: ${(e as Error).message}`);
      return undefined;
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Kartu judul="Paket tersedia">
        <p className="mb-3 text-xs text-slate-500">Paket dari folder <code>paket/</code> aplikasi.</p>
        <ul className="divide-y divide-slate-100">
          {(bawaan.data ?? []).map((p) => (
            <li key={p.file} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{p.nama}</p>
                <p className="text-xs text-slate-500">{p.file}</p>
              </div>
              {p.sudahDiimpor ? (
                <Lencana warna="hijau">✓ sudah diimpor</Lencana>
              ) : (
                <Tombol kecil disabled={imporBawaan.isPending} onClick={() => imporBawaan.mutate(p.file)}>
                  Impor
                </Tombol>
              )}
            </li>
          ))}
          {(bawaan.data ?? []).length === 0 && <li className="py-3 text-sm text-slate-500">Tidak ada paket di folder.</li>}
        </ul>
        <PesanGalat galat={imporBawaan.error} />
      </Kartu>

      <Kartu judul="Impor paket dari file / teks JSON">
        <div className="space-y-3">
          <input
            type="file"
            accept="application/json,.json"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                setTeks(await f.text());
                setHasil(null);
              }
            }}
          />
          <AreaTeks rows={6} spellCheck={false} className="font-mono text-xs" placeholder='{"formatVersi": 1, "id": "...", ...}' value={teks} onChange={(e) => { setTeks(e.target.value); setHasil(null); }} />
          {galatJson && <p className="text-sm text-red-600">{galatJson}</p>}
          {hasil && !hasil.ok && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <p className="mb-1 text-sm font-medium">Paket tidak valid</p>
              <ul className="list-disc pl-5">
                {hasil.galat.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          )}
          {hasil?.ok && hasil.ringkasan && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              ✓ <b>{hasil.ringkasan.nama}</b>: {hasil.ringkasan.tahap} tahap, {hasil.ringkasan.timeline} agenda timeline, {hasil.ringkasan.checklist} item checklist.
              {hasil.ringkasan.sudahAda && <p className="mt-1 text-amber-800">Ujian dengan id ini sudah ada. Mengimpor akan memperbarui paketnya (data tryout & belajar tetap).</p>}
            </div>
          )}
          <PesanGalat galat={impor.error} />
          <div className="flex justify-end gap-2">
            <Tombol
              varian="kedua"
              disabled={!teks.trim()}
              onClick={async () => {
                const d = urai();
                if (d !== undefined) setHasil(await api.post<HasilValidasi>('/api/ujian/validasi', d));
              }}
            >
              Validasi
            </Tombol>
            <Tombol
              disabled={!hasil?.ok || impor.isPending}
              onClick={() => {
                const d = urai();
                if (d !== undefined && hasil?.ringkasan) impor.mutate({ data: d, perbarui: hasil.ringkasan.sudahAda, id: hasil.ringkasan.id });
              }}
            >
              {hasil?.ringkasan?.sudahAda ? 'Perbarui paket' : 'Impor'}
            </Tombol>
          </div>
        </div>
      </Kartu>
    </div>
  );
}

function BarisUjian({ u, aktif }: { u: UjianRingkas; aktif: boolean }) {
  const { gantiUjian } = useKonteks();
  const ubahStatus = useMutasi((status: StatusUjian) => api.patch(`/api/ujian/${u.id}`, { status }));
  const hapus = useMutasi(() => api.del(`/api/ujian/${u.id}?konfirmasi=${encodeURIComponent(u.id)}`));
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-800">
          {u.nama} {aktif && <Lencana warna="biru">sedang dibuka</Lencana>}
        </p>
        <p className="text-xs text-slate-500">
          id: {u.id} · diperbarui {formatTanggal(u.diubah.slice(0, 10))}
        </p>
      </div>
      <Pilih className="w-32" value={u.status} onChange={(e) => ubahStatus.mutate(e.target.value as StatusUjian)} aria-label="Status ujian">
        <option value="aktif">Aktif</option>
        <option value="selesai">Selesai</option>
        <option value="arsip">Arsip</option>
      </Pilih>
      {!aktif && (
        <Tombol kecil varian="kedua" onClick={() => gantiUjian(u.id)}>
          Buka
        </Tombol>
      )}
      <a href={`/api/ujian/${u.id}/paket`}>
        <Tombol kecil varian="kedua">Ekspor paket</Tombol>
      </a>
      <Tombol
        kecil
        varian="hantu"
        className="text-red-600"
        onClick={() => {
          const ketik = prompt(`Menghapus ujian akan menghapus SEMUA tryout, sesi belajar, soal, checklist, dan agendanya.\n\nKetik id ujian untuk konfirmasi:\n${u.id}`);
          if (ketik === u.id) hapus.mutate(undefined);
        }}
      >
        Hapus
      </Tombol>
      <div className="w-full">
        <PesanGalat galat={ubahStatus.error ?? hapus.error} />
      </div>
    </li>
  );
}

export default function Ujian({ sambutan }: { sambutan?: boolean }) {
  const { daftar, ujian } = useKonteks();
  return (
    <div className="space-y-5">
      <JudulHalaman
        judul={sambutan ? 'Selamat datang di PrepTrack' : 'Kelola ujian'}
        sub={
          sambutan
            ? 'Mulai dengan mengimpor paket ujian. Paket berisi tahap, komponen penilaian, topik, timeline, dan checklist.'
            : 'Satu aplikasi untuk banyak ujian. Ujian yang sudah lewat bisa diarsipkan tanpa kehilangan riwayat.'
        }
      />
      {daftar.length > 0 && (
        <Kartu judul="Ujian">
          <ul className="divide-y divide-slate-100">
            {daftar.map((u) => (
              <BarisUjian key={u.id} u={u} aktif={u.id === ujian?.id} />
            ))}
          </ul>
        </Kartu>
      )}
      <ImporPaket />
      <p className="text-xs text-slate-500">
        Ujian baru? Siapkan file paket JSON dengan format yang sama seperti contoh di folder <code>paket/</code>, atau minta Claude membuatkannya dari pengumuman/jadwal resmi.
      </p>
    </div>
  );
}
