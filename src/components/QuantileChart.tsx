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
          { label: 'Naive Censored DMS', data: allocations.map((a) => a.naivePacks), backgroundColor: '#D8CFC2', borderRadius: 4 },
          { label: 'q10 Downside (Packs)', data: allocations.map((a) => a.q10Packs), backgroundColor: '#A89A86', borderRadius: 4 },
          { label: 'Recovered P50 Demand', data: allocations.map((a) => a.p50Packs), backgroundColor: '#047857', borderRadius: 4 },
          { label: 'Assigned (Reg + Clr)', data: allocations.map((a) => a.reg + a.clr), backgroundColor: '#1D4ED8', borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: {
          y: { beginAtZero: true, grid: { color: '#EFE9DD' }, title: { display: true, text: 'Packs', font: { size: 11 } } },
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
