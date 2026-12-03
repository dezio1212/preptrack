import { daftarUnit } from '@preptrack/shared';
import { useUjian } from '../konteks.tsx';
import { Bidang, Pilih } from '../ui.tsx';

export interface NilaiMateri {
  tahapId: string | null;
  komponenId: string | null;
  unitId: string | null;
}

/** Pilihan bertingkat tahap → komponen → subtopik. */
export function PilihMateri({ nilai, ubah }: { nilai: NilaiMateri; ubah: (n: NilaiMateri) => void }) {
  const ujian = useUjian();
  const tahap = ujian.paket.tahap.find((t) => t.id === nilai.tahapId);
  const units = nilai.tahapId && nilai.komponenId ? daftarUnit(ujian.paket, nilai.tahapId).filter((u) => u.komponenId === nilai.komponenId) : [];
  return (
    <>
      {ujian.paket.tahap.length > 1 && (
        <Bidang label="Tahap">
          <Pilih value={nilai.tahapId ?? ''} onChange={(e) => ubah({ tahapId: e.target.value || null, komponenId: null, unitId: null })}>
            <option value="">— umum —</option>
            {ujian.paket.tahap.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nama}
              </option>
            ))}
          </Pilih>
        </Bidang>
      )}
      <Bidang label="Komponen">
        <Pilih value={nilai.komponenId ?? ''} disabled={!tahap} onChange={(e) => ubah({ ...nilai, komponenId: e.target.value || null, unitId: null })}>
          <option value="">— semua —</option>
          {tahap?.komponen.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama}
            </option>
          ))}
        </Pilih>
      </Bidang>
      <Bidang label="Subtopik">
        <Pilih value={nilai.unitId ?? ''} disabled={!units.length} onChange={(e) => ubah({ ...nilai, unitId: e.target.value || null })}>
          <option value="">— semua —</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.jalur.join(' › ')}
            </option>
          ))}
        </Pilih>
      </Bidang>
    </>
  );
}
