import { Link } from 'react-router';
import { formatTanggal, formatRentang, formatDurasi, namaUnit, cariTahap, type Dashboard as DataDashboard } from '@preptrack/shared';
import { useKueri } from '../api.ts';
import { useUjian } from '../konteks.tsx';
import { Kartu, Muat, PesanGalat, StatusLulus, BilahSkor, Lencana, Tautan, fmtAngka, cx } from '../ui.tsx';

function Kemajuan({ label, nilai, target, satuan }: { label: string; nilai: number; target: number | null; satuan: string }) {
  const persen = target ? Math.min(100, (nilai / target) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="angka font-medium text-slate-800">
          {fmtAngka(nilai)}
          {target ? <span className="text-slate-400"> / {fmtAngka(target)}</span> : null} {satuan}
        </span>
      </div>
      {target ? (
        <div className="mt-1.5 h-2 rounded-full bg-slate-100">
          <div className={cx('h-full rounded-full', persen >= 100 ? 'bg-emerald-500' : 'bg-indigo-500')} style={{ width: `${persen}%` }} />
        </div>
      ) : (
        <p className="mt-1 text-xs text-slate-400">Target belum diatur (menu Pengaturan)</p>
      )}
    </div>
  );
}

export default function Dashboard() {
  const ujian = useUjian();
  const q = useKueri<DataDashboard>(`/api/ujian/${ujian.id}/dashboard`, { refetchInterval: 60_000 });
  if (q.isLoading) return <Muat />;
  if (q.error || !q.data) return <PesanGalat galat={q.error} />;
  const d = q.data;
  const t = d.tryoutTerakhir;
  const tahapT = t ? cariTahap(ujian.paket, t.tahapId) : undefined;
  const tautan = [...ujian.paket.sumberResmi, ...ujian.paket.sumberLatihan];
  const targetMenit = d.minggu.target.jamPerMinggu ? d.minggu.target.jamPerMinggu * 60 : null;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-slate-500">{formatTanggal(d.hariIni, { hari: true })}</p>
        <h1 className="text-xl font-semibold text-slate-900">{ujian.paket.nama}</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {d.hitungMundur.map((h) => (
          <div key={h.label} className={cx('rounded-xl border bg-white p-4 shadow-sm', h.sisaHari <= 7 ? 'border-red-200' : 'border-slate-200')}>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{h.label}</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">
              {h.sisaHari === 0 ? 'Hari ini' : <>{h.sisaHari} <span className="text-base font-normal text-slate-500">hari lagi</span></>}
            </p>
            <p className="mt-1 text-sm text-slate-500">{formatTanggal(h.tanggal, { hari: true })}</p>
          </div>
        ))}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Streak belajar</p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {d.streak} <span className="text-base font-normal text-slate-500">hari berturut-turut</span>
          </p>
          <p className="mt-1 text-sm text-slate-500">Dihitung dari sesi belajar dan tryout</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Kartu
          className="lg:col-span-2"
          judul="Tryout terakhir"
          aksi={
            <div className="flex gap-2">
              {t && (
                <Link to={`/tryout/${t.id}`} className="text-sm text-indigo-600 hover:underline">
                  Detail
                </Link>
              )}
              <Link to="/tryout/baru" className="text-sm font-medium text-indigo-600 hover:underline">
                + Catat tryout
              </Link>
            </div>
          }
        >
          {!t || !t.hasil ? (
            <p className="text-sm text-slate-500">Belum ada tryout tercatat. Setelah mengerjakan tryout, catat skornya di sini agar perkembangan bisa dievaluasi.</p>
          ) : (
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-medium text-slate-800">{t.nama || t.sumber || 'Tryout'}</span>
                <span className="text-sm text-slate-500">
                  {tahapT?.nama} · {formatTanggal(t.tanggal)}
                  {t.sumber && t.nama ? ` · ${t.sumber}` : ''}
                </span>
                {t.hasil.total !== null && (
                  <span className="angka text-sm">
                    Total <b>{fmtAngka(t.hasil.total)}</b> / {fmtAngka(t.hasil.totalMaks)}
                  </span>
                )}
                <StatusLulus lulus={t.hasil.lulus} lengkap={t.hasil.lengkap} />
              </div>
              <div className="space-y-3">
                {t.hasil.komponen.map((k) => (
                  <div key={k.id} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 sm:grid-cols-[10rem_1fr_9rem]">
                    <span className="truncate text-sm text-slate-700" title={k.nama}>
                      {k.nama}
                    </span>
                    <BilahSkor skor={k.skor} min={k.skorMin} maks={k.skorMaks} ambang={k.ambangBatas} />
                    <span className="angka flex items-center justify-end gap-2 text-sm">
                      <b>{k.skor ?? '–'}</b>
                      {k.ambangBatas !== undefined && <span className="text-xs text-slate-500">ambang {k.ambangBatas}</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Kartu>

        <Kartu judul="Minggu ini" aksi={<span className="text-xs text-slate-500">mulai {formatTanggal(d.minggu.awal, { tahun: false })}</span>}>
          <div className="space-y-4">
            <Kemajuan label="Jam belajar (termasuk tryout)" nilai={(d.minggu.menitBelajar + d.minggu.menitTryout) / 60} target={targetMenit ? targetMenit / 60 : null} satuan="jam" />
            <Kemajuan label="Tryout" nilai={d.minggu.jumlahTryout} target={d.minggu.target.tryoutPerMinggu} satuan="kali" />
            <p className="text-xs text-slate-500">
              Sesi belajar {formatDurasi(d.minggu.menitBelajar)} · durasi tryout {formatDurasi(d.minggu.menitTryout)}
            </p>
            <Link to="/belajar" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
              + Catat sesi belajar
            </Link>
          </div>
        </Kartu>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Kartu
          className="lg:col-span-2"
          judul="Subtopik terlemah"
          aksi={
            <Link to="/evaluasi" className="text-sm text-indigo-600 hover:underline">
              Evaluasi lengkap
            </Link>
          }
        >
          {d.unitLemah.length === 0 ? (
            <p className="text-sm text-slate-500">Isi rincian jumlah salah per subtopik saat mencatat tryout. Subtopik yang paling sering salah akan muncul di sini.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.unitLemah.map((u) => (
                <li key={u.unitId} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{namaUnit(ujian.paket, u.unitId)}</p>
                    <p className="text-xs text-slate-500">
                      {u.rasioSalah !== null ? `${Math.round(u.rasioSalah * 100)}% salah` : `rata-rata ${fmtAngka(u.rataSalah)} salah per tryout`} · {u.jumlahTryout} tryout
                    </p>
                  </div>
                  {u.salahTerakhir !== null && <span className="angka text-xs text-slate-500">terakhir {u.salahTerakhir} salah</span>}
                </li>
              ))}
            </ul>
          )}
        </Kartu>

        <Kartu judul="Agenda terdekat" aksi={<Link to="/kalender" className="text-sm text-indigo-600 hover:underline">Kalender</Link>}>
          {d.agenda.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada agenda dalam 3 minggu ke depan.</p>
          ) : (
            <ul className="space-y-2.5">
              {d.agenda.map((a) => {
                const berlangsung = a.mulai <= d.hariIni;
                return (
                  <li key={a.id} className="flex gap-2.5">
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a.warna }} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug text-slate-800">{a.judul}</p>
                      <p className="text-xs text-slate-500">
                        {formatRentang(a.mulai, a.selesai)}
                        {berlangsung && (
                          <Lencana warna="kuning" className="ml-1.5">
                            sedang berlangsung
                          </Lencana>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Kartu>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Kartu
          className="lg:col-span-2"
          judul={`Checklist (${d.checklist.selesai}/${d.checklist.total} selesai)`}
          aksi={<Link to="/checklist" className="text-sm text-indigo-600 hover:underline">Lihat semua</Link>}
        >
          {d.checklist.berikutnya.length === 0 ? (
            <p className="text-sm text-slate-500">{d.checklist.total ? 'Semua item checklist selesai.' : 'Belum ada item checklist.'}</p>
          ) : (
            <ul className="space-y-2">
              {d.checklist.berikutnya.map((c) => {
                const telat = c.tenggat && c.tenggat < d.hariIni;
                return (
                  <li key={c.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="text-slate-700">
                      <span className="text-slate-400">{c.grup} · </span>
                      {c.label}
                    </span>
                    {c.tenggat && <Lencana warna={telat ? 'merah' : 'abu'}>{telat ? '⚠ lewat ' : ''}{formatTanggal(c.tenggat, { tahun: false })}</Lencana>}
                  </li>
                );
              })}
            </ul>
          )}
        </Kartu>

        <Kartu judul="Tautan penting">
          {tautan.length === 0 ? (
            <p className="text-sm text-slate-500">Tambahkan sumber resmi atau situs latihan di paket ujian (menu Materi & Penilaian → Edit JSON).</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {tautan.map((s) => (
                <li key={s.url}>
                  <Tautan href={s.url}>{s.nama} ↗</Tautan>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 border-t border-slate-100 pt-3">
            <Link to="/soal-salah" className="text-sm font-medium text-indigo-600 hover:underline">
              Ulangi soal yang pernah salah →
            </Link>
          </div>
        </Kartu>
      </div>
    </div>
  );
}
