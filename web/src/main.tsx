import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import { PenyediaUjian } from './konteks.tsx';
import { Layout } from './Layout.tsx';
import { daftarkanServiceWorker } from './notifikasi.ts';
import Dashboard from './halaman/Dashboard.tsx';
import Kalender from './halaman/Kalender.tsx';
import DaftarTryout from './halaman/DaftarTryout.tsx';
import FormTryout from './halaman/FormTryout.tsx';
import DetailTryout from './halaman/DetailTryout.tsx';
import SoalSalah from './halaman/SoalSalah.tsx';
import Belajar from './halaman/Belajar.tsx';
import Evaluasi from './halaman/Evaluasi.tsx';
import Checklist from './halaman/Checklist.tsx';
import Struktur from './halaman/Struktur.tsx';
import Ujian from './halaman/Ujian.tsx';
import Pengaturan from './halaman/Pengaturan.tsx';

const qc = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: true, staleTime: 10_000, retry: 1 } },
});

daftarkanServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <PenyediaUjian>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="kalender" element={<Kalender />} />
              <Route path="tryout" element={<DaftarTryout />} />
              <Route path="tryout/baru" element={<FormTryout />} />
              <Route path="tryout/:id" element={<DetailTryout />} />
              <Route path="tryout/:id/ubah" element={<FormTryout />} />
              <Route path="soal-salah" element={<SoalSalah />} />
              <Route path="belajar" element={<Belajar />} />
              <Route path="evaluasi" element={<Evaluasi />} />
              <Route path="checklist" element={<Checklist />} />
              <Route path="struktur" element={<Struktur />} />
              <Route path="ujian" element={<Ujian />} />
              <Route path="pengaturan" element={<Pengaturan />} />
              <Route path="*" element={<Dashboard />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PenyediaUjian>
    </QueryClientProvider>
  </StrictMode>,
);
