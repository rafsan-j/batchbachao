'use client';

import type { BatchItem, DecisionType, OutletAllocation } from '@/data/fixtures';

/**
 * Schematic beat diagram — drawn, not fetched (no Leaflet, no tiles, no network).
 * v2: sunk paper panel, 1.5px strokes, mono labels. Node fill is the decision
 * state, always with a text label — never colour-alone. Blocked legs are
 * dashed. Positions come from the same fixture lat/lng, normalised to the
 * panel; the caption says so on its face.
 */
const COL: Record<DecisionType, string> = {
  ALLOCATE: '#1B6B3A', // good — GO
  'DUAL-CHANNEL CLEAR': '#1E1A16', // ink — CLEAR (word carries it)
  'BLOCK MOVE': '#B3261E', // bad — HOLD
  'BLOCKED: CUTOFF MISSED': '#9A6A00', // amber — CUTOFF MISSED
};

const LEGEND: { label: string; color: string }[] = [
  { label: 'Allocate', color: '#1B6B3A' },
  { label: 'Clearance', color: '#1E1A16' },
  { label: 'Cutoff', color: '#9A6A00' },
  { label: 'Blocked', color: '#B3261E' },
];

export default function RouteMap({
  batch,
  allocations,
  selectedOutletId,
}: {
  batch: BatchItem;
  allocations: OutletAllocation[];
  selectedOutletId: string | null;
}) {
  const lats = [batch.depotLat, ...allocations.map((a) => a.lat)];
  const lngs = [batch.depotLng, ...allocations.map((a) => a.lng)];
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const W = 640;
  const H = 360;
  const PAD = 64;
  const x = (lng: number) =>
    PAD + ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * (W - PAD * 2);
  const y = (lat: number) =>
    PAD + (1 - (lat - minLat) / Math.max(0.0001, maxLat - minLat)) * (H - PAD * 2);
  const dx = x(batch.depotLng);
  const dy = y(batch.depotLat);
  const blockedCount = allocations.filter(
    (a) => a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED'
  ).length;

  return (
    <div className="bg-paper-sunk">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
          Exhibit A — {batch.depotName} · {allocations.length} stops · {blockedCount} cut off
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {LEGEND.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
              <span className="inline-block h-2 w-2" style={{ backgroundColor: l.color }} aria-hidden="true" />
              {l.label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-[360px] w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-full w-full"
          role="img"
          aria-label={`Schematic beat diagram for ${batch.depotName}`}
        >
          {[0.25, 0.5, 0.75].map((f) => (
            <g key={f}>
              <line x1={W * f} y1={0} x2={W * f} y2={H} stroke="#D8D0BE" strokeWidth={1} />
              <line x1={0} y1={H * f} x2={W} y2={H * f} stroke="#D8D0BE" strokeWidth={1} />
            </g>
          ))}
          {allocations.map((a) => {
            const col = COL[a.decision];
            const blocked =
              a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED';
            return (
              <line
                key={a.id}
                x1={dx}
                y1={dy}
                x2={x(a.lng)}
                y2={y(a.lat)}
                stroke={col}
                strokeWidth={blocked ? 1.5 : 2.5}
                strokeDasharray={blocked ? '5 4' : undefined}
                opacity={0.85}
              />
            );
          })}
          <g>
            <rect x={dx - 9} y={dy - 9} width={18} height={18} fill="#1E1A16" />
            <text x={dx} y={dy + 28} textAnchor="middle" fontSize={11} fontWeight={700} fill="#1E1A16">
              {batch.depotId}
            </text>
          </g>
          {allocations.map((a) => {
            const col = COL[a.decision];
            const selected = selectedOutletId === a.id;
            const blocked =
              a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED';
            return (
              <g key={a.id}>
                <circle
                  cx={x(a.lng)}
                  cy={y(a.lat)}
                  r={selected ? 11 : 8}
                  fill={col}
                  stroke="#FAF6EC"
                  strokeWidth={2}
                />
                <text
                  x={x(a.lng)}
                  y={y(a.lat) - 14}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="#1E1A16"
                >
                  {a.beat}
                </text>
                <text
                  x={x(a.lng)}
                  y={y(a.lat) + 26}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#6B645A"
                >
                  {a.reg + a.clr} pcs · {blocked ? 'held' : `+৳${a.recovery.toLocaleString('en-IN')}`}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="absolute bottom-2 left-3 font-mono text-[11px] text-ink-muted">
          Schematic — positions from fixture lat/lng, not to scale. No tiles, no network.
        </p>
      </div>
    </div>
  );
}
