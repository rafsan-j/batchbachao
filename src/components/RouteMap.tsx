'use client';

import type { BatchItem, DecisionType, OutletAllocation } from '@/data/fixtures';

/**
 * Schematic beat diagram — drawn, not fetched (no tiles, no network).
 * v4 (Solari): matte #0A0A0B panel, routes in flap-white #EDEBE4 2.5px
 * with the featured route in signal yellow #F6C12E; blocked legs dashed.
 * Nodes are 4px dots in the decision colour + a text label — never
 * colour-alone. Each line end carries a two-tile flap tag (the beat's
 * first two letters). Routes draw once (600ms ease-out) on load; blocked
 * legs are static. Positions come from the same fixture lat/lng,
 * normalised to the panel; the caption says so on its face.
 */
const COL: Record<DecisionType, string> = {
  ALLOCATE: '#4ADE80', // ok — GO
  'DUAL-CHANNEL CLEAR': '#EDEBE4', // ink — CLEAR (word carries it)
  'BLOCK MOVE': '#FB7C3C', // late — HOLD
  'BLOCKED: CUTOFF MISSED': '#FF433D', // cancel — CUTOFF MISSED
};

const LEGEND: { label: string; color: string }[] = [
  { label: 'Allocate', color: '#4ADE80' },
  { label: 'Clearance', color: '#EDEBE4' },
  { label: 'Hold', color: '#FB7C3C' },
  { label: 'Cutoff missed', color: '#FF433D' },
];

/** Two-tile flap tag, SVG-native: gradient housing, split line, one
 * Big Shoulders Display 800 letter per tile. */
function FlapTag({ x, y, letters }: { x: number; y: number; letters: string }) {
  const w = 13;
  const h = 20;
  const gap = 2;
  const x0 = x - (2 * w + gap) / 2;
  return (
    <g aria-hidden="true">
      {[0, 1].map((i) => (
        <g key={i}>
          <rect
            x={x0 + i * (w + gap)}
            y={y - h}
            width={w}
            height={h}
            rx={2.5}
            fill="url(#flapGrad)"
          />
          <rect
            x={x0 + i * (w + gap)}
            y={y - h / 2 - 0.7}
            width={w}
            height={1.4}
            fill="#050506"
          />
          <text
            x={x0 + i * (w + gap) + w / 2}
            y={y - h / 2 + 5}
            textAnchor="middle"
            fontSize={13}
            fontWeight={800}
            fontFamily="'Big Shoulders Display', sans-serif"
            fill="#EDEBE4"
          >
            {letters[i] ?? ''}
          </text>
        </g>
      ))}
    </g>
  );
}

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
  // Featured route: the selected outlet, else the first ALLOCATE leg,
  // else the first leg. It is the ONE route drawn in signal yellow.
  const featuredId =
    selectedOutletId ??
    allocations.find((a) => a.decision === 'ALLOCATE')?.id ??
    allocations[0]?.id;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
          Exhibit A — {batch.depotName} · {allocations.length} stops · {blockedCount} cut off
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {LEGEND.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} aria-hidden="true" />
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
          <defs>
            <linearGradient id="flapGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2E2F34" />
              <stop offset="50%" stopColor="#232428" />
              <stop offset="100%" stopColor="#1B1C1F" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <g key={f}>
              <line x1={W * f} y1={0} x2={W * f} y2={H} stroke="#26272B" strokeWidth={1} />
              <line x1={0} y1={H * f} x2={W} y2={H * f} stroke="#26272B" strokeWidth={1} />
            </g>
          ))}
          {allocations.map((a) => {
            const blocked =
              a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED';
            const featured = a.id === featuredId;
            return (
              <line
                key={a.id}
                x1={dx}
                y1={dy}
                x2={x(a.lng)}
                y2={y(a.lat)}
                stroke={featured ? '#F6C12E' : '#EDEBE4'}
                strokeWidth={blocked ? 1.5 : 2.5}
                strokeLinecap="round"
                strokeDasharray={blocked ? '5 4' : undefined}
                opacity={0.85}
                {...(blocked ? {} : { pathLength: 1, className: 'route-draw' })}
              />
            );
          })}
          <g>
            <rect x={dx - 9} y={dy - 9} width={18} height={18} fill="#EDEBE4" />
            <text x={dx} y={dy + 28} textAnchor="middle" fontSize={11} fontWeight={700} fill="#EDEBE4">
              {batch.depotId}
            </text>
          </g>
          {allocations.map((a) => {
            const col = COL[a.decision];
            const selected = selectedOutletId === a.id;
            const blocked =
              a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED';
            const tag = a.beat.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase();
            return (
              <g key={a.id}>
                <FlapTag x={x(a.lng)} y={y(a.lat) - 16} letters={tag} />
                <circle
                  cx={x(a.lng)}
                  cy={y(a.lat)}
                  r={selected ? 6 : 4}
                  fill={col}
                  stroke="#0A0A0B"
                  strokeWidth={2}
                />
                <text
                  x={x(a.lng)}
                  y={y(a.lat) + 26}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="#EDEBE4"
                >
                  {a.beat}
                </text>
                <text
                  x={x(a.lng)}
                  y={y(a.lat) + 40}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#8E8C84"
                >
                  {a.reg + a.clr} pcs · {blocked ? 'held' : `+৳${a.recovery.toLocaleString('en-IN')}`}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="absolute bottom-2 left-3 font-mono text-[11px] text-muted">
          Schematic — positions from fixture lat/lng, not to scale. No tiles, no network.
        </p>
      </div>
    </div>
  );
}
