'use client';

import type { BatchItem, DecisionType, OutletAllocation } from '@/data/fixtures';

const COL: Record<DecisionType, string> = {
  ALLOCATE: '#047857',
  'DUAL-CHANNEL CLEAR': '#1D4ED8',
  'BLOCK MOVE': '#DC2626',
  'BLOCKED: CUTOFF MISSED': '#D97706',
};

/**
 * Schematic beat diagram — deliberate replacement for the Leaflet map.
 *
 * Why: on the live Vercel deploy the Leaflet map never rendered — partial
 * tiles, then a world-map strip with one red dot, then a blank cream
 * rectangle. No beat arcs, no depot/outlet markers ever appeared, and the
 * map is the largest visual area on the page. A tile CDN + map sizing /
 * invalidation inside a static export is a failure mode that cannot be
 * verified without deploying, so the map is now drawn, not fetched.
 *
 * Positions are computed from the same fixture lat/lng (normalised to the
 * panel), lines run depot -> outlet in the decision colour, blocked moves
 * are dashed. Same props as the old RouteMap, same data, no new dependency.
 * If two outlets share one lat/lng their markers overlap — that never
 * happens inside one batch in the fixtures, but the beat label under each
 * marker still identifies it.
 */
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

  return (
    <div className="relative h-[360px] w-full bg-canvas">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-full w-full"
        role="img"
        aria-label={`Schematic beat diagram for ${batch.depotName}`}
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <g key={f}>
            <line x1={W * f} y1={0} x2={W * f} y2={H} stroke="#E5DDCF" strokeWidth={1} />
            <line x1={0} y1={H * f} x2={W} y2={H * f} stroke="#E5DDCF" strokeWidth={1} />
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
          <rect x={dx - 9} y={dy - 9} width={18} height={18} rx={4} fill="#211D19" />
          <text x={dx} y={dy + 28} textAnchor="middle" fontSize={11} fontWeight={700} fill="#211D19">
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
                stroke="#FFFFFF"
                strokeWidth={2}
              />
              <text
                x={x(a.lng)}
                y={y(a.lat) - 14}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill="#211D19"
              >
                {a.beat}
              </text>
              <text
                x={x(a.lng)}
                y={y(a.lat) + 26}
                textAnchor="middle"
                fontSize={10}
                fill="#6B6259"
              >
                {a.reg + a.clr} pcs · {blocked ? 'held' : `+৳${a.recovery.toLocaleString()}`}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="absolute bottom-2 left-3 text-[11px] text-faint">
        Schematic — positions from fixture lat/lng, not to scale. No tiles, no network.
      </p>
    </div>
  );
}
