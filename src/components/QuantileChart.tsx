'use client';

import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import type { OutletAllocation } from '@/data/fixtures';

export default function QuantileChart({ allocations }: { allocations: OutletAllocation[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    Chart.getChart(canvas)?.destroy();
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: allocations.map((a) => a.beat),
        datasets: [
          { label: 'Naive Censored DMS', data: allocations.map((a) => a.naivePacks), backgroundColor: '#D4D4D8', borderRadius: 4 },
          { label: 'q10 Downside (Packs)', data: allocations.map((a) => a.q10Packs), backgroundColor: '#A1A1AA', borderRadius: 4 },
          { label: 'Recovered P50 Demand', data: allocations.map((a) => a.p50Packs), backgroundColor: '#059669', borderRadius: 4 },
          { label: 'Assigned (Reg + Clr)', data: allocations.map((a) => a.reg + a.clr), backgroundColor: '#2563EB', borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: {
          y: { beginAtZero: true, grid: { color: '#F4F4F5' }, title: { display: true, text: 'Packs', font: { size: 11 } } },
          x: { grid: { display: false } },
        },
      },
    });
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [allocations]);

  return <div className="relative h-56"><canvas ref={canvasRef} /></div>;
}
