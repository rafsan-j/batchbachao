'use client';

import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

/**
 * AuditCharts v4 — benchmark evidence charts, kept on Chart.js (the audit
 * view's evidence, not the q10 demand chart — that one is CSS small
 * multiples in QuantileChart). Solari board tokens; tick labels are IBM
 * Plex Mono. Data unchanged from v1/v2/v3.
 */
const MONO = "'IBM Plex Mono', ui-monospace, monospace";
const GRID = '#26272B';
const TICK = '#8E8C84';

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
          datasets: [
            {
              label: 'Stockout Rate (%)',
              data: [1.8, 3.5, 6.2, 10.4, 14.8, 19.2, 23.1, 26.0],
              borderColor: '#FF433D',
              backgroundColor: 'rgba(255,67,61,0.08)',
              fill: true,
              tension: 0.35,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              beginAtZero: true,
              max: 30,
              grid: { color: GRID },
              ticks: { callback: (v: string | number) => `${v}%`, font: { family: MONO, size: 11 }, color: TICK },
            },
            x: { grid: { display: false }, ticks: { font: { family: MONO, size: 11 }, color: TICK } },
          },
        },
      });
    }
    if (biasRef.current) {
      Chart.getChart(biasRef.current)?.destroy();
      c2 = new Chart(biasRef.current, {
        type: 'bar',
        data: {
          labels: ['Raw Censored', 'TimesNet Rec.', 'iTransformer Rec.'],
          datasets: [
            {
              label: 'WPE Bias (%)',
              data: [-7.37, 2.58, 0.57],
              backgroundColor: ['#FF433D', '#EDEBE4', '#4ADE80'],
              borderRadius: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              min: -10,
              max: 5,
              grid: { color: GRID },
              ticks: { callback: (v: string | number) => `${v}%`, font: { family: MONO, size: 11 }, color: TICK },
            },
            x: { grid: { display: false }, ticks: { font: { family: MONO, size: 11 }, color: TICK } },
          },
        },
      });
    }
    return () => {
      c1?.destroy();
      c2?.destroy();
    };
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h3 className="font-condensed text-[18px] font-semibold text-ink">
          Intraday Stockout Censoring Curve (FreshRetailNet-50K)
        </h3>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">
          Out-of-stock rates climb from &lt;2% at 06:00 to 26% by 20:00, blinding naive DMS averages.
        </p>
        <div className="relative mt-4 h-60">
          <canvas ref={stockRef} />
        </div>
      </div>
      <div>
        <h3 className="font-condensed text-[18px] font-semibold text-ink">
          Two-Stage Recovery Cuts Underestimation Bias (WPE %)
        </h3>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">
          Published arXiv:2505.16319 benchmark: raw sales show -7.37% WPE; two-stage neural baselines cut bias
          to 0.57%–2.58%.
        </p>
        <div className="relative mt-4 h-60">
          <canvas ref={biasRef} />
        </div>
      </div>
    </div>
  );
}
