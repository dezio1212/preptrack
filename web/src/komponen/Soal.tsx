import { useMemo, useState } from 'react';
import { daftarUnit, namaUnit, cariKomponen, type SoalSalah, type SoalSalahInput } from '@preptrack/shared';
import { api, useMutasi } from '../api.ts';
import { useUjian } from '../konteks.tsx';
import { Tombol, Input, Pilih, AreaTeks, Bidang, PesanGalat, Lencana, cx } from '../ui.tsx';

const HURUF = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

export function FormSoal({ awal, tryoutId, tahapIdAwal, selesai }: { awal?: SoalSalah; tryoutId: number | null; tahapIdAwal?: string; selesai: () => void }) {
  const ujian = useUjian();
  const [tahapId, setTahapId] = useState(awal?.tahapId ?? tahapIdAwal ?? ujian.paket.tahap[0].id);
  const tahap = ujian.paket.tahap.find((t) => t.id === tahapId)!;
  const [komponenId, setKomponenId] = useState(awal?.komponenId ?? tahap.komponen[0].id);
  const [unitId, setUnitId] = useState(awal?.unitId ?? '');
  const [soal, setSoal] = useState(awal?.soal ?? '');
  const [jumlahOpsi, setJumlahOpsi] = useState(Math.max(5, Object.keys(awal?.opsi ?? {}).length));
  const [opsi, setOpsi] = useState<Record<string, string>>(awal?.opsi ?? {});
  const [benar, setBenar] = useState(awal?.jawabanBenar ?? '');
  const [saya, setSaya] = useState(awal?.jawabanSaya ?? '');
  const [pembahasan, setPembahasan] = useState(awal?.pembahasan ?? '');
  const units = useMemo(() => daftarUnit(ujian.paket, tahapId).filter((u) => u.komponenId === komponenId), [ujian.paket, tahapId, komponenId]);
  const terisi = HURUF.slice(0, jumlahOpsi).filter((h) => opsi[h]?.trim());
  const pakaiOpsi = terisi.length >= 2;

  const simpan = useMutasi(
    (b: SoalSalahInput) => (awal ? api.put(`/api/soal-salah/${awal.id}`, b) : api.post(`/api/ujian/${ujian.id}/soal-salah`, b)),
    { sukses: selesai },
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        simpan.mutate({
          tryoutId: awal ? awal.tryoutId : tryoutId,
          tahapId,
          komponenId,
          unitId: unitId || null,
          soal,
          opsi: Object.fromEntries(terisi.map((h) => [h, opsi[h]])),
          jawabanBenar: benar,
          jawabanSaya: saya,
          pembahasan,
          status: awal?.status ?? 'baru',
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {ujian.paket.tahap.length > 1 && !tryoutId && (
          <Bidang label="Tahap">
            <Pilih
              value={tahapId}
              onChange={(e) => {
                const t = ujian.paket.tahap.find((x) => x.id === e.target.value)!;
                setTahapId(t.id);
                setKomponenId(t.komponen[0].id);
                setUnitId('');
              }}
            >
              {ujian.paket.tahap.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama}
                </option>
              ))}
            </Pilih>
          </Bidang>
        )}
        <Bidang label="Komponen">
          <Pilih
            value={komponenId}
            onChange={(e) => {
              setKomponenId(e.target.value);
              setUnitId('');
            }}
          >
            {tahap.komponen.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </Pilih>
        </Bidang>
        <Bidang label="Subtopik">
          <Pilih value={unitId} onChange={(e) => setUnitId(e.target.value)}>
            <option value="">— pilih —</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.jalur.join(' › ')}
              </option>
            ))}
          </Pilih>
        </Bidang>
      </div>
      <Bidang label="Teks soal">
        <AreaTeks required rows={4} value={soal} onChange={(e) => setSoal(e.target.value)} placeholder="Salin/ketik ulang soal dari pembahasan tryout" />
      </Bidang>
      <div>
        <span className="mb-1 block text-xs font-medium text-slate-600">Opsi jawaban (kosongkan semua untuk soal isian)</span>
        <div className="space-y-1.5">
          {HURUF.slice(0, jumlahOpsi).map((h) => (
            <div key={h} className="flex items-center gap-2">
              <span className={cx('w-6 text-center text-sm font-semibold', benar === h ? 'text-emerald-600' : 'text-slate-500')}>{h}</span>
              <Input value={opsi[h] ?? ''} onChange={(e) => setOpsi((o) => ({ ...o, [h]: e.target.value }))} className="py-1.5" />
            </div>
          ))}
        </div>
        {jumlahOpsi < HURUF.length && (
          <Tombol varian="hantu" kecil className="mt-1" onClick={() => setJumlahOpsi((n) => n + 1)}>
            + opsi {HURUF[jumlahOpsi]}
          </Tombol>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Bidang label="Jawaban benar" petunjuk={pakaiOpsi ? 'Pilih huruf opsi yang benar (untuk soal berbobot 1–5, pilih opsi bernilai tertinggi)' : 'Tulis jawaban yang benar'}>
          {pakaiOpsi ? (
            <Pilih required value={benar} onChange={(e) => setBenar(e.target.value)}>
              <option value="">— pilih —</option>
              {terisi.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Pilih>
          ) : (
            <Input required value={benar} onChange={(e) => setBenar(e.target.value)} />
          )}
        </Bidang>
        <Bidang label="Jawaban saya">
          {pakaiOpsi ? (
            <Pilih value={saya} onChange={(e) => setSaya(e.target.value)}>
              <option value="">— tidak dijawab —</option>
              {terisi.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Pilih>
          ) : (
            <Input value={saya} onChange={(e) => setSaya(e.target.value)} />
          )}
        </Bidang>
      </div>
      <Bidang label="Pembahasan">
        <AreaTeks rows={3} value={pembahasan} onChange={(e) => setPembahasan(e.target.value)} />
      </Bidang>
      <PesanGalat galat={simpan.error} />
      <div className="flex justify-end gap-2">
        <Tombol varian="kedua" onClick={selesai}>
          Batal
        </Tombol>
        <Tombol type="submit" disabled={simpan.isPending}>
          Simpan soal
        </Tombol>
      </div>
    </form>
  );
}

export function KartuSoal({ s, ubah }: { s: SoalSalah; ubah: () => void }) {
  const ujian = useUjian();
  const [buka, setBuka] = useState(false);
  const tandai = useMutasi((status: 'baru' | 'paham') =>
    api.put(`/api/soal-salah/${s.id}`, { ...s, status }),
  );
  const hapus = useMutasi(() => api.del(`/api/soal-salah/${s.id}`));
  const k = cariKomponen(ujian.paket, s.tahapId, s.komponenId);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start gap-2">
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setBuka((b) => !b)}>
          <p className="text-xs text-slate-500">{s.unitId ? namaUnit(ujian.paket, s.unitId) : k?.nama}</p>
          <p className={cx('text-sm text-slate-800', !buka && 'line-clamp-2')}>{s.soal}</p>
        </button>
        <div className="flex items-center gap-1.5">
          {s.status === 'paham' ? <Lencana warna="biru">✓ paham</Lencana> : <Lencana warna="kuning">belum paham</Lencana>}
        </div>
      </div>
      {buka && (
        <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
          {Object.keys(s.opsi).length > 0 && (
            <ul className="space-y-0.5">
              {Object.entries(s.opsi).map(([h, t]) => (
                <li key={h} className={cx(h === s.jawabanBenar && 'font-medium text-emerald-700', h === s.jawabanSaya && h !== s.jawabanBenar && 'text-red-600 line-through')}>
                  {h}. {t} {h === s.jawabanBenar && '✓'}
                  {h === s.jawabanSaya && h !== s.jawabanBenar && ' (jawaban saya)'}
                </li>
              ))}
            </ul>
          )}
          {Object.keys(s.opsi).length === 0 && (
            <p>
              Jawaban benar: <b>{s.jawabanBenar}</b>
              {s.jawabanSaya && <> · jawaban saya: {s.jawabanSaya}</>}
            </p>
          )}
          {s.pembahasan && <p className="whitespace-pre-wrap text-slate-600">{s.pembahasan}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            <Tombol kecil varian="kedua" onClick={() => tandai.mutate(s.status === 'paham' ? 'baru' : 'paham')}>
              {s.status === 'paham' ? 'Tandai belum paham' : 'Tandai sudah paham'}
            </Tombol>
            <Tombol kecil varian="kedua" onClick={ubah}>
              Ubah
            </Tombol>
            <Tombol kecil varian="hantu" className="text-red-600" onClick={() => confirm('Hapus soal ini dari PrepTrack?') && hapus.mutate(undefined)}>
              Hapus
            </Tombol>
          </div>
        </div>
      )}
    </li>
  );
}
