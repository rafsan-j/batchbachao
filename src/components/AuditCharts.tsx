'use client';

import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

export default function AuditCharts() {
  const stockRef = useRef<HTMLCanvasElement | null>(null);
  const biasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let c1: Chart | null = null;
    let c2: Chart | null = null;
    if (stockRef.current) {
      Chart.getChart(stockRef.current)?.destroy();
      c1 = new Chart(stockRef.current, {
        type: 'line',
        data: {
          labels: ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'],
          datasets: [{ label: 'Stockout Rate (%)', data: [1.8, 3.5, 6.2, 10.4, 14.8, 19.2, 23.1, 26.0], borderColor: '#E11D48', backgroundColor: 'rgba(225,29,72,0.08)', fill: true, tension: 0.35 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, max: 30, ticks: { callback: (v) => `${v}%` } } },
        },
      });
    }
    if (biasRef.current) {
      Chart.getChart(biasRef.current)?.destroy();
      c2 = new Chart(biasRef.current, {
        type: 'bar',
        data: {
          labels: ['Raw Censored', 'TimesNet Rec.', 'iTransformer Rec.'],
          datasets: [{ label: 'WPE Bias (%)', data: [-7.37, 2.58, 0.57], backgroundColor: ['#E11D48', '#2563EB', '#059669'], borderRadius: 4 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { min: -10, max: 5, ticks: { callback: (v) => `${v}%` } } },
        },
      });
    }
    return () => { c1?.destroy(); c2?.destroy(); };
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-2 border-t border-zinc-200 pt-6">
      <div>
        <h3 className="font-display text-sm font-bold text-zinc-950">Intraday Stockout Censoring Curve (FreshRetailNet-50K)</h3>
        <p className="mt-0.5 text-xs text-zinc-500">Out-of-stock rates climb from &lt;2% at 06:00 to 26% by 20:00, blinding naive DMS averages.</p>
        <div className="relative mt-4 h-60"><canvas ref={stockRef} /></div>
      </div>
      <div>
        <h3 className="font-display text-sm font-bold text-zinc-950">Two-Stage Recovery Cuts Underestimation Bias (WPE %)</h3>
        <p className="mt-0.5 text-xs text-zinc-500">Published arXiv:2505.16319 benchmark: raw sales show -7.37% WPE; two-stage neural baselines cut bias to 0.57%–2.58%.</p>
        <div className="relative mt-4 h-60"><canvas ref={biasRef} /></div>
      </div>
    </div>
  );
}
