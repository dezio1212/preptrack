import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { labelSingkat, type Notifikasi } from '@preptrack/shared';
import { api, useKueri, useMutasi } from './api.ts';
import { useKonteks } from './konteks.tsx';
import { cx, Muat } from './ui.tsx';
import Ujian from './halaman/Ujian.tsx';

const MENU = [
  { ke: '/', label: 'Dashboard', ikon: '◧' },
  { ke: '/kalender', label: 'Kalender', ikon: '▦' },
  { ke: '/tryout', label: 'Tryout', ikon: '✎' },
  { ke: '/soal-salah', label: 'Soal Salah', ikon: '✗' },
  { ke: '/belajar', label: 'Log Belajar', ikon: '◷' },
  { ke: '/evaluasi', label: 'Evaluasi', ikon: '↗' },
  { ke: '/checklist', label: 'Checklist', ikon: '☑' },
  { ke: '/struktur', label: 'Materi & Penilaian', ikon: '☰' },
];
const MENU_BAWAH = [
  { ke: '/ujian', label: 'Kelola Ujian', ikon: '⊞' },
  { ke: '/pengaturan', label: 'Pengaturan', ikon: '⚙' },
];

function waktuRelatif(iso: string): string {
  const menit = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (menit < 1) return 'baru saja';
  if (menit < 60) return `${menit} mnt lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return `${Math.round(jam / 24)} hari lalu`;
}

function Lonceng() {
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigasi = useNavigate();
  const q = useKueri<{ item: Notifikasi[]; belumDibaca: number }>('/api/notifikasi', { refetchInterval: 60_000 });
  const bacaSemua = useMutasi(() => api.post('/api/notifikasi/baca-semua'));
  const baca = useMutasi((id: number) => api.post(`/api/notifikasi/${id}/baca`));

  useEffect(() => {
    const f = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setBuka(false);
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, []);

  const n = q.data?.belumDibaca ?? 0;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        aria-label={`Notifikasi${n ? `, ${n} belum dibaca` : ''}`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {n > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{n > 99 ? '99+' : n}</span>}
      </button>
      {buka && (
        <div className="absolute right-0 z-40 mt-2 w-96 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="text-sm font-semibold">Notifikasi</span>
            {n > 0 && (
              <button type="button" className="text-xs text-indigo-600 hover:underline" onClick={() => bacaSemua.mutate(undefined)}>
                Tandai semua dibaca
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {(q.data?.item ?? []).length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">Belum ada notifikasi.</li>}
            {(q.data?.item ?? []).map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  className={cx('block w-full px-4 py-2.5 text-left hover:bg-slate-50', !x.dibaca && 'bg-indigo-50/60')}
                  onClick={() => {
                    if (!x.dibaca) baca.mutate(x.id);
                    setBuka(false);
                    navigasi('/kalender');
                  }}
                >
                  <p className="text-sm font-medium text-slate-800">{x.judul}</p>
                  <p className="text-xs text-slate-500">{x.isi}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{waktuRelatif(x.waktu)}</p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ItemMenu({ ke, label, ikon }: { ke: string; label: string; ikon: string }) {
  return (
    <NavLink
      to={ke}
      end={ke === '/'}
      className={({ isActive }) =>
        cx('flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')
      }
    >
      <span className="w-4 text-center text-base leading-none opacity-80" aria-hidden>
        {ikon}
      </span>
      {label}
    </NavLink>
  );
}

export function Layout() {
  const { daftar, ujian, memuat, gantiUjian } = useKonteks();
  const lokasi = useLocation();
  const halamanBebas = lokasi.pathname === '/ujian' || lokasi.pathname === '/pengaturan';

  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-4 md:flex">
        <div className="mb-5 flex items-center gap-2 px-2">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <div>
            <p className="font-semibold leading-tight text-slate-900">PrepTrack</p>
            <p className="text-[11px] leading-tight text-slate-500">Persiapan ujian</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5">
          {MENU.map((m) => (
            <ItemMenu key={m.ke} {...m} />
          ))}
        </nav>
        <nav className="flex flex-col gap-0.5 border-t border-slate-100 pt-3">
          {MENU_BAWAH.map((m) => (
            <ItemMenu key={m.ke} {...m} />
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur md:px-6">
          <label className="flex min-w-0 items-center gap-2 text-sm">
            <span className="hidden text-slate-500 sm:inline">Ujian aktif</span>
            <select
              className="min-w-0 max-w-[26rem] truncate rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
              value={ujian?.id ?? ''}
              onChange={(e) => gantiUjian(e.target.value)}
              disabled={daftar.length === 0}
            >
              {daftar.length === 0 && <option value="">Belum ada ujian</option>}
              {daftar
                .filter((u) => u.status !== 'arsip' || u.id === ujian?.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nama}
                    {u.status !== 'aktif' ? ` (${u.status})` : ''}
                  </option>
                ))}
            </select>
          </label>
          <div className="ml-auto flex items-center gap-1">
            <Lonceng />
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1.5 md:hidden">
          {[...MENU, ...MENU_BAWAH].map((m) => (
            <NavLink key={m.ke} to={m.ke} end={m.ke === '/'} className={({ isActive }) => cx('whitespace-nowrap rounded-md px-2.5 py-1 text-xs', isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600')}>
              {m.label}
            </NavLink>
          ))}
        </nav>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6">
          {memuat ? <Muat /> : !ujian && !halamanBebas ? <Ujian sambutan /> : <Outlet key={ujian ? labelSingkat(ujian.paket) + ujian.id : 'kosong'} />}
        </main>
      </div>
    </div>
  );
}
