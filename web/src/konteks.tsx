import { createContext, useContext, type ReactNode } from 'react';
import { hariIni, type Pengaturan, type UjianDetail, type UjianRingkas } from '@preptrack/shared';
import { api, useKueri, useMutasi } from './api.ts';

interface NilaiKonteks {
  pengaturan: Pengaturan | undefined;
  daftar: UjianRingkas[];
  ujian: UjianDetail | null;
  memuat: boolean;
  gantiUjian: (id: string) => void;
}

const Konteks = createContext<NilaiKonteks | null>(null);

export function PenyediaUjian({ children }: { children: ReactNode }) {
  const pengaturan = useKueri<Pengaturan>('/api/pengaturan');
  const daftar = useKueri<UjianRingkas[]>('/api/ujian');
  const idAktif = pengaturan.data?.ujianAktif ?? null;
  const ujian = useKueri<UjianDetail>(idAktif ? `/api/ujian/${idAktif}` : null);
  const ganti = useMutasi((id: string) => api.put('/api/pengaturan', { ujianAktif: id }));

  return (
    <Konteks.Provider
      value={{
        pengaturan: pengaturan.data,
        daftar: daftar.data ?? [],
        ujian: ujian.data ?? null,
        memuat: pengaturan.isLoading || daftar.isLoading || (!!idAktif && ujian.isLoading),
        gantiUjian: (id) => ganti.mutate(id),
      }}
    >
      {children}
    </Konteks.Provider>
  );
}

export function useKonteks(): NilaiKonteks {
  const k = useContext(Konteks);
  if (!k) throw new Error('useKonteks di luar PenyediaUjian');
  return k;
}

/** Tanggal hari ini (YYYY-MM-DD) menurut zona waktu di Pengaturan. */
export function useHariIni(): string {
  const { pengaturan } = useKonteks();
  return hariIni(pengaturan?.zonaWaktu ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/** Untuk halaman yang hanya dirender bila ada ujian aktif (dijamin oleh Layout). */
export function useUjian(): UjianDetail {
  const { ujian } = useKonteks();
  if (!ujian) throw new Error('Tidak ada ujian aktif');
  return ujian;
}
