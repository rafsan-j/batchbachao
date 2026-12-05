'use client';

import { useEffect, useState } from 'react';
import type { OutletAllocation } from '@/data/fixtures';

/**
 * QuantileChart v2 — small multiples, not a chart card (report §5 / Top 10 #7).
 * One mini strip per outlet, same scale, direct-labelled endpoints; no axes,
 * no gridlines, no legend, no canvas. Bars animate by transform scaleX only
 * (400ms ease-out) — they mount at scaleX(0) and settle once, then re-scale
 * by transition when the shock scenario changes the values.
 *
 * Series colours are redundant: every bar is direct-labelled with its name
 * and value, so nothing is carried by colour alone.
 */
const SERIES: {
  key: 'naivePacks' | 'q10Packs' | 'p50Packs' | 'assigned';
  label: string;
  color: string;
}[] = [
  { key: 'naivePacks', label: 'Naive', color: '#6B645A' },
  { key: 'q10Packs', label: 'q10', color: '#9A6A00' },
  { key: 'p50Packs', label: 'P50', color: '#1B6B3A' },
  { key: 'assigned', label: 'Assigned', color: '#1E1A16' },
];

export default function QuantileChart({ allocations }: { allocations: OutletAllocation[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const max = Math.max(
    1,
    ...allocations.flatMap((a) => [a.naivePacks, a.q10Packs, a.p50Packs, a.reg + a.clr])
  );
  const valueOf = (a: OutletAllocation, key: (typeof SERIES)[number]['key']) =>
    key === 'assigned' ? a.reg + a.clr : a[key];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
          Recovered P50 &amp; q10 downside vs. naive censored DMS
        </p>
        <span className="font-mono text-[11px] text-ink-muted">packs · shared scale, max {max}</span>
      </div>
      <div className="mt-3 space-y-4">
        {allocations.map((a) => (
          <div key={a.id}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-ink">{a.beat}</span>
              <span className="font-mono text-[11px] text-ink-muted">
                q10 {a.q10SellThroughPct}% · floor 60%
              </span>
            </div>
            <div className="mt-1.5 space-y-1">
              {SERIES.map((s) => {
                const v = valueOf(a, s.key);
                return (
                  <div key={s.key} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-right font-mono text-[11px] text-ink-muted">
                      {s.label}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden bg-rule/60">
                      <div
                        className="h-1.5 origin-left"
                        style={{
                          backgroundColor: s.color,
                          transform: mounted ? `scaleX(${v / max})` : 'scaleX(0)',
                          transition: 'transform 400ms cubic-bezier(0.22,1,0.36,1)',
                        }}
                      />
                    </div>
                    <span className="w-8 shrink-0 font-mono text-[11px] tabular-nums text-ink">
                      {v}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
