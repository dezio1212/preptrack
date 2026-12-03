/** Utilitas tanggal berbasis string YYYY-MM-DD (tanpa jebakan zona waktu lokal). */

const DETIK_HARI = 86_400_000;

function keUtc(tgl: string): number {
  const [y, m, d] = tgl.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function dariUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Tanggal hari ini di zona waktu tertentu. */
export function hariIni(zona: string, sekarang: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(sekarang);
}

export function tambahHari(tgl: string, n: number): string {
  return dariUtc(keUtc(tgl) + n * DETIK_HARI);
}

/** b - a dalam hari. */
export function selisihHari(a: string, b: string): number {
  return Math.round((keUtc(b) - keUtc(a)) / DETIK_HARI);
}

/** Senin pada minggu tanggal tersebut. */
export function awalMinggu(tgl: string): string {
  const hari = new Date(keUtc(tgl)).getUTCDay(); // 0 = Minggu
  return tambahHari(tgl, hari === 0 ? -6 : 1 - hari);
}

function offsetMenit(zona: string, instan: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instan);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const lokal = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second'));
  return Math.round((lokal - instan.getTime()) / 60000);
}

/** Waktu dinding (tanggal + HH:MM) di zona tertentu → instan UTC. */
export function waktuZonaKeUtc(tgl: string, jam: string, zona: string): Date {
  const [y, m, d] = tgl.split('-').map(Number);
  const [hh, mm] = jam.split(':').map(Number);
  const tebakan = Date.UTC(y, m - 1, d, hh, mm);
  const off1 = offsetMenit(zona, new Date(tebakan));
  const hasil = tebakan - off1 * 60000;
  const off2 = offsetMenit(zona, new Date(hasil));
  return new Date(off1 === off2 ? hasil : tebakan - off2 * 60000);
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/** "3 Des 2026" atau "Kam, 3 Des 2026". */
export function formatTanggal(tgl: string, opsi: { hari?: boolean; tahun?: boolean } = {}): string {
  const [y, m, d] = tgl.split('-').map(Number);
  const dasar = `${d} ${BULAN[m - 1]}${opsi.tahun === false ? '' : ` ${y}`}`;
  if (!opsi.hari) return dasar;
  return `${HARI[new Date(keUtc(tgl)).getUTCDay()]}, ${dasar}`;
}

/** "25 Nov – 9 Des 2026" */
export function formatRentang(mulai: string, selesai: string): string {
  if (mulai === selesai) return formatTanggal(mulai);
  const [y1, m1] = mulai.split('-').map(Number);
  const [y2, m2] = selesai.split('-').map(Number);
  if (y1 !== y2) return `${formatTanggal(mulai)} – ${formatTanggal(selesai)}`;
  if (m1 !== m2) return `${formatTanggal(mulai, { tahun: false })} – ${formatTanggal(selesai)}`;
  return `${Number(mulai.slice(8))} – ${formatTanggal(selesai)}`;
}

export function formatDurasi(menit: number): string {
  const j = Math.floor(menit / 60);
  const m = Math.round(menit % 60);
  if (j === 0) return `${m} mnt`;
  return m === 0 ? `${j} jam` : `${j} j ${m} mnt`;
}
