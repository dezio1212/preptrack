/** Pengaturan Chart.js bersama, mengikuti spesifikasi visual (garis tipis, grid samar, tooltip). */
import {
  Chart,
  LineController,
  BarController,
  LineElement,
  PointElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
  type Plugin,
  type ChartOptions,
} from 'chart.js';

Chart.register(LineController, BarController, LineElement, PointElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

export const WARNA = {
  seri: ['#257de0', '#f47230', '#00b894'],
  tinta: '#191919',
  tintaKedua: '#666666',
  grid: '#e7e7e7',
  sumbu: '#c2c2c2',
  permukaan: '#ffffff',
};

Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", sans-serif';
Chart.defaults.font.size = 11;
Chart.defaults.color = WARNA.tintaKedua;

/** Label langsung di ujung kanan garis acuan (ambang batas / target), bukan di legenda. */
export const labelGarisAcuan: Plugin = {
  id: 'labelGarisAcuan',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea } = chart;
    chart.data.datasets.forEach((ds, i) => {
      const acuan = (ds as { acuan?: boolean }).acuan;
      if (!acuan || !chart.isDatasetVisible(i)) return;
      const meta = chart.getDatasetMeta(i);
      const titik = meta.data[meta.data.length - 1];
      if (!titik) return;
      ctx.save();
      ctx.font = `500 11px ${Chart.defaults.font.family}`;
      ctx.textAlign = 'right';
      // Di atas garis bila muat; bila garis terlalu dekat tepi atas, letakkan di bawahnya.
      const muatDiAtas = titik.y - 16 >= chartArea.top;
      ctx.textBaseline = muatDiAtas ? 'bottom' : 'top';
      const teks = String(ds.label ?? '');
      const x = chartArea.right - 2;
      const y = muatDiAtas ? titik.y - 3 : titik.y + 3;
      // Halo warna permukaan agar label tetap terbaca bila bersinggungan dengan garis data.
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = WARNA.permukaan;
      ctx.strokeText(teks, x, y);
      ctx.fillStyle = WARNA.tintaKedua;
      ctx.fillText(teks, x, y);
      ctx.restore();
    });
  },
};

export function garisAcuan(label: string, nilai: number, panjang: number, putus: number[] = [6, 4]) {
  return {
    type: 'line' as const,
    label,
    data: Array.from({ length: Math.max(panjang, 1) }, () => nilai),
    borderColor: WARNA.tintaKedua,
    borderWidth: 1.5,
    borderDash: putus,
    pointRadius: 0,
    pointHoverRadius: 0,
    acuan: true,
    order: 10,
  };
}

export function seriGaris(label: string, data: Array<number | null>, warna = WARNA.seri[0]) {
  return {
    type: 'line' as const,
    label,
    data,
    borderColor: warna,
    backgroundColor: warna,
    borderWidth: 2,
    pointRadius: 4,
    pointHoverRadius: 6,
    pointBorderColor: WARNA.permukaan,
    pointBorderWidth: 2,
    spanGaps: true,
    tension: 0,
  };
}

export function opsiDasar(o: { min?: number; max?: number; legenda?: boolean; tumpuk?: boolean; satuanY?: string } = {}): ChartOptions<'line' | 'bar'> {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: o.legenda ?? false,
        position: 'top',
        align: 'start',
        labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: 'rectRounded', filter: (it, data) => !(data.datasets[it.datasetIndex!] as { acuan?: boolean }).acuan },
      },
      tooltip: {
        backgroundColor: '#ffffff',
        titleColor: WARNA.tinta,
        bodyColor: WARNA.tinta,
        borderColor: 'rgba(11,11,11,0.12)',
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        usePointStyle: true,
        filter: (it) => !(it.dataset as { acuan?: boolean }).acuan,
        callbacks: o.satuanY ? { label: (c) => `${c.dataset.label}: ${c.formattedValue} ${o.satuanY}` } : undefined,
      },
    },
    scales: {
      x: { stacked: o.tumpuk, grid: { display: false }, border: { color: WARNA.sumbu }, ticks: { maxRotation: 0, autoSkipPadding: 12 } },
      y: {
        stacked: o.tumpuk,
        min: o.min,
        max: o.max,
        grace: o.max === undefined ? '8%' : undefined,
        grid: { color: WARNA.grid },
        border: { display: false },
        ticks: { maxTicksLimit: 6 },
      },
    },
  };
}
