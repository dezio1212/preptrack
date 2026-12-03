import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { GalatApi } from './api.ts';

export function cx(...k: Array<string | false | null | undefined>): string {
  return k.filter(Boolean).join(' ');
}

export function Kartu({ judul, aksi, children, className, isiClassName }: { judul?: ReactNode; aksi?: ReactNode; children: ReactNode; className?: string; isiClassName?: string }) {
  return (
    <section className={cx('rounded-xl border border-slate-200 bg-white shadow-sm', className)}>
      {(judul || aksi) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-700">{judul}</h2>
          {aksi}
        </header>
      )}
      <div className={cx('p-4', isiClassName)}>{children}</div>
    </section>
  );
}

type Varian = 'utama' | 'kedua' | 'bahaya' | 'hantu';
const GAYA_TOMBOL: Record<Varian, string> = {
  utama: 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-indigo-300',
  kedua: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:text-slate-400',
  bahaya: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
  hantu: 'text-slate-600 hover:bg-slate-100 disabled:text-slate-300',
};

export function Tombol({ varian = 'utama', kecil, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { varian?: Varian; kecil?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed',
        kecil ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm',
        GAYA_TOMBOL[varian],
        className,
      )}
    />
  );
}

const GAYA_INPUT =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50';

/** Lebar penuh kecuali className sudah menentukan lebar sendiri (hindari w-full vs w-20 bertabrakan). */
function gayaInput(className?: string): string {
  return cx(GAYA_INPUT, /(^|\s)w-/.test(className ?? '') ? 'shrink-0' : 'w-full', className);
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={gayaInput(className)} />;
}

export function Pilih({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={gayaInput(cx('pr-8', className))}>
      {children}
    </select>
  );
}

export function AreaTeks({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={gayaInput(className)} />;
}

export function Bidang({ label, petunjuk, children, className }: { label: ReactNode; petunjuk?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {petunjuk && <span className="mt-1 block text-xs text-slate-500">{petunjuk}</span>}
    </label>
  );
}

export function Modal({ buka, tutup, judul, children, lebar = 'max-w-lg' }: { buka: boolean; tutup: () => void; judul: ReactNode; children: ReactNode; lebar?: string }) {
  useEffect(() => {
    if (!buka) return;
    const f = (e: KeyboardEvent) => e.key === 'Escape' && tutup();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [buka, tutup]);
  if (!buka) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16" onMouseDown={tutup}>
      <div className={cx('w-full rounded-xl bg-white shadow-xl', lebar)} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-semibold text-slate-800">{judul}</h2>
          <button type="button" onClick={tutup} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Tutup">
            ✕
          </button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Lencana({ warna = 'abu', children, className }: { warna?: 'abu' | 'hijau' | 'merah' | 'kuning' | 'biru' | 'ungu'; children: ReactNode; className?: string }) {
  const g = {
    abu: 'bg-slate-100 text-slate-700',
    hijau: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    merah: 'bg-red-50 text-red-700 ring-1 ring-red-200',
    kuning: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    biru: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
    ungu: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
  }[warna];
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', g, className)}>{children}</span>;
}

/** Status lulus/tidak: selalu ikon + teks, tidak hanya warna. */
export function StatusLulus({ lulus, selisih, lengkap = true }: { lulus: boolean | null; selisih?: number | null; lengkap?: boolean }) {
  if (lulus === null) return <Lencana>{lengkap ? '— tanpa ambang batas' : '◷ skor belum lengkap'}</Lencana>;
  if (lulus) return <Lencana warna="hijau">✓ Lolos{selisih != null && selisih > 0 ? ` +${fmtAngka(selisih)}` : ''}</Lencana>;
  return <Lencana warna="merah">✗ Kurang {selisih != null ? fmtAngka(-selisih) : ''}</Lencana>;
}

export function Kosong({ judul, isi, aksi }: { judul: string; isi?: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="font-medium text-slate-700">{judul}</p>
      {isi && <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{isi}</p>}
      {aksi && <div className="mt-4">{aksi}</div>}
    </div>
  );
}

export function JudulHalaman({ judul, sub, aksi }: { judul: string; sub?: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{judul}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
    </div>
  );
}

export function PesanGalat({ galat }: { galat: unknown }) {
  if (!galat) return null;
  const pesan = galat instanceof Error ? galat.message : String(galat);
  const detail = galat instanceof GalatApi ? galat.detail : [];
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
      <p className="font-medium">{pesan}</p>
      {detail.length > 0 && (
        <ul className="mt-1 list-disc pl-5 text-xs">
          {detail.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Muat({ teks = 'Memuat…' }: { teks?: string }) {
  return <div className="py-10 text-center text-sm text-slate-500">{teks}</div>;
}

/** Bilah skor dengan penanda ambang batas. */
export function BilahSkor({ skor, min, maks, ambang }: { skor: number | null; min: number; maks: number; ambang?: number }) {
  const pos = (v: number) => Math.max(0, Math.min(100, ((v - min) / (maks - min)) * 100));
  const lolos = skor !== null && (ambang === undefined || skor >= ambang);
  return (
    <div className="relative h-2.5 w-full rounded-full bg-slate-100" aria-hidden>
      {skor !== null && <div className={cx('h-full rounded-full', lolos ? 'bg-indigo-500' : 'bg-red-500')} style={{ width: `${pos(skor)}%` }} />}
      {ambang !== undefined && <div className="absolute -top-1 h-4.5 w-0.5 bg-slate-700" style={{ left: `calc(${pos(ambang)}% - 1px)` }} title={`Ambang batas ${ambang}`} />}
    </div>
  );
}

export function fmtAngka(n: number, desimal = 1): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: desimal }).format(n);
}

export function Tautan({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
      {children}
    </a>
  );
}
