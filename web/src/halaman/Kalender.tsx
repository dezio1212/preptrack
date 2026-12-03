import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import idLocale from '@fullcalendar/core/locales/id';
import type { EventClickArg, DatesSetArg } from '@fullcalendar/core';
import type { DateClickArg } from '@fullcalendar/interaction';
import { tambahHari, JENIS_EVENT_MESIN, WARNA_ENTRI, type ItemKalender, type EventKalender, type EventInput, type Pengingat, type PengingatMendatang } from '@preptrack/shared';
import { api, useKueri, useMutasi } from '../api.ts';
import { useUjian, useHariIni } from '../konteks.tsx';
import { JudulHalaman, Kartu, Modal, Tombol, Input, Pilih, AreaTeks, Bidang, PesanGalat, Lencana } from '../ui.tsx';

type FormEvent = Required<Pick<EventInput, 'judul' | 'deskripsi' | 'jenis' | 'mulai' | 'selesaiDitandai'>> & {
  ujianId: string | null;
  selesai: string;
  jam: string;
  pengingat: Pengingat[];
};

function EditorPengingat({ nilai, ubah }: { nilai: Pengingat[]; ubah: (p: Pengingat[]) => void }) {
  return (
    <div className="space-y-2">
      {nilai.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-sm">
          <Input type="number" min={0} max={365} className="w-20" value={p.hari} onChange={(e) => ubah(nilai.map((x, j) => (j === i ? { ...x, hari: Math.max(0, Number(e.target.value)) } : x)))} />
          <span className="text-slate-600">hari sebelum</span>
          <Pilih className="w-36" value={p.acuan} onChange={(e) => ubah(nilai.map((x, j) => (j === i ? { ...x, acuan: e.target.value as Pengingat['acuan'] } : x)))}>
            <option value="mulai">tanggal mulai</option>
            <option value="selesai">tanggal selesai</option>
          </Pilih>
          <Tombol varian="hantu" kecil onClick={() => ubah(nilai.filter((_, j) => j !== i))} aria-label="Hapus pengingat">
            ✕
          </Tombol>
        </div>
      ))}
      <Tombol varian="kedua" kecil onClick={() => ubah([...nilai, { hari: 1, acuan: 'mulai' }])}>
        + Tambah pengingat
      </Tombol>
    </div>
  );
}

function ModalEvent({ awal, idEvent, sumberPaket, tutup }: { awal: FormEvent; idEvent: number | null; sumberPaket: boolean; tutup: () => void }) {
  const ujian = useUjian();
  const [f, setF] = useState<FormEvent>(awal);
  const set = <K extends keyof FormEvent>(k: K, v: FormEvent[K]) => setF((x) => ({ ...x, [k]: v }));
  const jenisTersedia = [...(f.ujianId ? ujian.paket.jenisEvent : []), ...JENIS_EVENT_MESIN];
  const simpan = useMutasi(
    (b: EventInput) => (idEvent ? api.put(`/api/event/${idEvent}`, b) : api.post('/api/event', b)),
    { sukses: tutup },
  );
  const hapus = useMutasi(() => api.del(`/api/event/${idEvent}`), { sukses: tutup });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        simpan.mutate({ ...f, selesai: f.selesai || f.mulai, jam: f.jam || null });
      }}
    >
      {sumberPaket && (
        <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
          Event ini berasal dari timeline paket ujian. Setelah Anda mengubahnya, pembaruan paket tidak akan menimpa perubahan Anda.
        </p>
      )}
      <Bidang label="Judul">
        <Input required value={f.judul} onChange={(e) => set('judul', e.target.value)} autoFocus />
      </Bidang>
      <div className="grid grid-cols-2 gap-3">
        {!sumberPaket && (
          <Bidang label="Terkait ujian">
            <Pilih
              value={f.ujianId ?? ''}
              onChange={(e) => {
                const v = e.target.value || null;
                setF((x) => ({ ...x, ujianId: v, jenis: !v && !JENIS_EVENT_MESIN.some((j) => j.id === x.jenis) ? 'pribadi' : x.jenis }));
              }}
            >
              <option value={ujian.id}>{ujian.paket.singkatan ?? ujian.paket.nama}</option>
              <option value="">Umum (tidak terkait ujian)</option>
            </Pilih>
          </Bidang>
        )}
        <Bidang label="Jenis">
          <Pilih value={f.jenis} onChange={(e) => set('jenis', e.target.value)}>
            {jenisTersedia.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </Pilih>
        </Bidang>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Bidang label="Mulai">
          <Input type="date" required value={f.mulai} onChange={(e) => set('mulai', e.target.value)} />
        </Bidang>
        <Bidang label="Selesai">
          <Input type="date" min={f.mulai} value={f.selesai} onChange={(e) => set('selesai', e.target.value)} />
        </Bidang>
        <Bidang label="Jam (opsional)">
          <Input type="time" value={f.jam} onChange={(e) => set('jam', e.target.value)} />
        </Bidang>
      </div>
      <Bidang label="Catatan">
        <AreaTeks value={f.deskripsi} onChange={(e) => set('deskripsi', e.target.value)} />
      </Bidang>
      <Bidang label="Pengingat" petunjuk="Dikirim pada jam pengingat (Pengaturan), atau pada jam event bila diisi.">
        <EditorPengingat nilai={f.pengingat} ubah={(p) => set('pengingat', p)} />
      </Bidang>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.selesaiDitandai} onChange={(e) => set('selesaiDitandai', e.target.checked)} />
        Tandai sudah selesai (pengingat berhenti)
      </label>
      <PesanGalat galat={simpan.error ?? hapus.error} />
      <div className="flex justify-between gap-2 pt-1">
        {idEvent ? (
          <Tombol varian="hantu" className="text-red-600" onClick={() => confirm(sumberPaket ? 'Sembunyikan event ini dari kalender?' : 'Hapus event ini?') && hapus.mutate(undefined)}>
            {sumberPaket ? 'Sembunyikan' : 'Hapus'}
          </Tombol>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Tombol varian="kedua" onClick={tutup}>
            Batal
          </Tombol>
          <Tombol type="submit" disabled={simpan.isPending}>
            Simpan
          </Tombol>
        </div>
      </div>
    </form>
  );
}

const TIPE = [
  { id: 'event', label: 'Timeline & agenda' },
  { id: 'tryout', label: 'Tryout', warna: WARNA_ENTRI.tryout },
  { id: 'sesi', label: 'Sesi belajar', warna: WARNA_ENTRI.sesi },
] as const;

export default function Kalender() {
  const ujian = useUjian();
  const hari = useHariIni();
  const navigasi = useNavigate();
  const [rentang, setRentang] = useState<{ dari: string; sampai: string } | null>(null);
  const [semuaUjian, setSemuaUjian] = useState(false);
  const [tampil, setTampil] = useState<Record<string, boolean>>({ event: true, tryout: true, sesi: true });
  const [modal, setModal] = useState<{ awal: FormEvent; id: number | null; paket: boolean } | null>(null);
  const [galatBuka, setGalatBuka] = useState<unknown>(null);

  const q = useKueri<ItemKalender[]>(rentang ? `/api/kalender?dari=${rentang.dari}&sampai=${rentang.sampai}${semuaUjian ? '' : `&ujian=${ujian.id}`}` : null);
  const mendatang = useKueri<PengingatMendatang[]>('/api/pengingat/mendatang?hari=14');

  const events = useMemo(
    () =>
      (q.data ?? [])
        .filter((i) => tampil[i.tipe])
        .map((i) => {
          const allDay = !i.jam || i.mulai !== i.selesai;
          return {
            id: i.id,
            title: i.judul,
            start: allDay ? i.mulai : `${i.mulai}T${i.jam}`,
            end: allDay ? tambahHari(i.selesai, 1) : undefined,
            allDay,
            backgroundColor: i.warna,
            borderColor: i.warna,
            classNames: i.tipe === 'event' && i.selesaiDitandai ? ['ev-selesai'] : [],
            extendedProps: { item: i },
          };
        }),
    [q.data, tampil],
  );

  const bukaBaru = (tgl: string) =>
    setModal({
      id: null,
      paket: false,
      awal: { judul: '', deskripsi: '', jenis: 'rencana-belajar', mulai: tgl, selesai: tgl, jam: '', selesaiDitandai: false, ujianId: ujian.id, pengingat: [{ hari: 0, acuan: 'mulai' }] },
    });

  const klik = async (arg: EventClickArg) => {
    const i = arg.event.extendedProps.item as ItemKalender;
    if (i.tipe === 'tryout') return navigasi(`/tryout/${i.refId}`);
    if (i.tipe === 'sesi') return navigasi(`/belajar?tanggal=${i.refId}`);
    try {
      const e = await api.get<EventKalender>(`/api/event/${i.refId}`);
      setModal({
        id: e.id,
        paket: e.sumber === 'paket',
        awal: { judul: e.judul, deskripsi: e.deskripsi, jenis: e.jenis, mulai: e.mulai, selesai: e.selesai, jam: e.jam ?? '', selesaiDitandai: e.selesaiDitandai, ujianId: e.ujianId, pengingat: e.pengingat },
      });
    } catch (err) {
      setGalatBuka(err);
    }
  };

  const legenda = [...ujian.paket.jenisEvent, ...JENIS_EVENT_MESIN];

  return (
    <div>
      <JudulHalaman
        judul="Kalender"
        sub="Timeline resmi, agenda pribadi, tryout, dan sesi belajar dalam satu tampilan."
        aksi={
          <>
            <a href={`/api/ujian/${ujian.id}/kalender.ics`}>
              <Tombol varian="kedua">Ekspor .ics</Tombol>
            </a>
            <Tombol onClick={() => bukaBaru(hari)}>+ Tambah agenda</Tombol>
          </>
        }
      />
      <PesanGalat galat={q.error ?? galatBuka} />
      <div className="grid gap-5 xl:grid-cols-[1fr_18rem]">
        <Kartu>
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {TIPE.map((t) => (
              <label key={t.id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={tampil[t.id]} onChange={(e) => setTampil((x) => ({ ...x, [t.id]: e.target.checked }))} />
                {'warna' in t && <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.warna }} aria-hidden />}
                {t.label}
              </label>
            ))}
            <label className="ml-auto flex items-center gap-1.5 text-slate-600">
              <input type="checkbox" checked={semuaUjian} onChange={(e) => setSemuaUjian(e.target.checked)} />
              Tampilkan semua ujian
            </label>
          </div>
          <FullCalendar
            plugins={[dayGridPlugin, listPlugin, interactionPlugin]}
            locale={idLocale}
            initialView="dayGridMonth"
            headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,listMonth' }}
            buttonText={{ listMonth: 'Daftar' }}
            height="auto"
            dayMaxEvents={4}
            events={events}
            datesSet={(a: DatesSetArg) => setRentang({ dari: a.startStr.slice(0, 10), sampai: tambahHari(a.endStr.slice(0, 10), -1) })}
            dateClick={(a: DateClickArg) => bukaBaru(a.dateStr.slice(0, 10))}
            eventClick={klik}
          />
        </Kartu>
        <div className="space-y-5">
          <Kartu judul="Keterangan warna">
            <ul className="space-y-1.5 text-sm">
              {legenda.map((j) => (
                <li key={j.id} className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded" style={{ background: j.warna }} aria-hidden />
                  {j.label}
                </li>
              ))}
            </ul>
          </Kartu>
          <Kartu judul="Pengingat 14 hari ke depan">
            {(mendatang.data ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">Tidak ada pengingat terjadwal.</p>
            ) : (
              <ul className="space-y-2.5">
                {mendatang.data!.slice(0, 12).map((p, i) => (
                  <li key={i} className="text-sm">
                    <p className="font-medium leading-snug text-slate-800">{p.judul}</p>
                    <p className="text-xs text-slate-500">
                      <Lencana className="mr-1">{new Date(p.waktu).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Lencana>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Kartu>
        </div>
      </div>
      <Modal buka={!!modal} tutup={() => setModal(null)} judul={modal?.id ? 'Ubah agenda' : 'Agenda baru'}>
        {modal && <ModalEvent awal={modal.awal} idEvent={modal.id} sumberPaket={modal.paket} tutup={() => setModal(null)} />}
      </Modal>
    </div>
  );
}
