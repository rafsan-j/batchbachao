'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { BatchItem, DecisionType, OutletAllocation } from '@/data/fixtures';

/**
 * Live Leaflet map — restored from the original repo implementation
 * (pre-redesign, commit a49107a1), restyled for the v4 Solari board.
 * The v1–v4 schematic SVG was a placeholder; the real map uses tiles.
 *
 * Tiles: OpenStreetMap standard tiles, darkened with a CSS filter
 * (`.leaflet-tile-pane` invert + hue-rotate in globals.css) so the
 * light basemap reads as a dark board. CARTO dark_all was tried first
 * and FAILED live: basemaps.cartocdn.com now returns an "API KEY
 * REQUIRED" watermark tile (HTTP 200, so no tileerror fired and the
 * 6s watchdog never tripped — a loaded watermark counts as loaded).
 * OSM needs no key. Fallback: Esri World Street Map, added on
 * tileerror AND by a 6s watchdog if zero tiles load. The caption sits
 * BELOW the map, never over it (the old absolute overlay covered the
 * depot marker and the attribution line).
 *
 * `leaflet/dist/leaflet.css` is imported in layout.tsx — without it
 * Leaflet's panes/tiles have no positioning and the map renders as
 * an empty box.
 *
 * Routes/markers use the Solari decision colours; the featured route
 * (selected outlet, else first ALLOCATE leg, else first leg) is drawn
 * in signal yellow #F6C12E. Popups and the zoom control are styled
 * dark in globals.css (.leaflet-dark overrides).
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

const DARK_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const LIGHT_FALLBACK =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function escapeHtml(s: string): string {
  return s.replace(/[&<>\"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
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
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Record<string, L.CircleMarker>>({});
  const tilesLoadedRef = useRef(0);
  const boundsRef = useRef<[number, number][]>([]);
  const fittedRef = useRef(false);
  const interactedRef = useRef(false);

  // Fit the view to the beat. The first version of this gated the fit
  // on clientWidth > 0 and then treated one fit as final — but on a
  // fresh load the first fit runs during layout chaos (fonts swapping,
  // grid settling) with a wrong/narrow container, producing a world
  // zoom that then stuck forever, because invalidateSize() never
  // re-fits and the flag blocked any correction. Reloads worked only
  // because layout was already settled/cached. So the fit is NOT
  // one-shot: it re-runs on every resize and on first visibility,
  // until the user touches the map (pointer/wheel/touch). It also
  // refuses to fit on a container narrower than 200px — a partial
  // layout measurement must never produce a world-zoom fit.
  const fitMap = () => {
    const m = mapRef.current;
    const el = ref.current;
    if (!m || !el || el.clientWidth < 200 || el.clientHeight < 100)
      return false;
    if (interactedRef.current) return false;
    m.invalidateSize();
    const b = boundsRef.current;
    if (b.length > 1) m.fitBounds(b, { padding: [48, 48], maxZoom: 13 });
    fittedRef.current = true;
    return true;
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || mapRef.current) return;
    const m = L.map(el, { zoomControl: true }).setView([23.79, 90.39], 12);

    let fellBack = false;
    const addFallback = () => {
      if (fellBack) return;
      fellBack = true;
      L.tileLayer(LIGHT_FALLBACK, {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 18,
      }).addTo(m);
    };
    const dark = L.tileLayer(DARK_TILES, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    dark.on('tileerror', addFallback);
    dark.on('tileload', () => {
      tilesLoadedRef.current += 1;
    });
    dark.addTo(m);
    // Watchdog: tiles that hang never fire tileerror. If nothing loads
    // in 6s, bring in the fallback instead of leaving a blank panel.
    const watchdog = window.setTimeout(() => {
      if (tilesLoadedRef.current === 0) addFallback();
    }, 6000);

    groupRef.current = L.layerGroup().addTo(m);
    mapRef.current = m;

    // Once the user drags, scroll-zooms or touches the map, stop
    // auto-fitting — their view is theirs. Programmatic fits (fitBounds)
    // do not fire pointer/wheel/touch on the container, so this only
    // ever means a real user gesture.
    const markInteracted = () => {
      interactedRef.current = true;
    };
    el.addEventListener('pointerdown', markInteracted);
    el.addEventListener('wheel', markInteracted, { passive: true });
    el.addEventListener('touchstart', markInteracted, { passive: true });

    // Re-fit on every layout change until the user interacts — layout
    // settling after first paint must correct a bad early fit, not
    // leave it stuck.
    const ro = new ResizeObserver(() => {
      m.invalidateSize();
      fitMap();
    });
    ro.observe(el);

    // The map usually mounts below the fold on a fresh load. When it
    // first scrolls into view, fit it then — that is the moment the
    // user actually looks at it.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) fitMap();
    });
    io.observe(el);

    return () => {
      window.clearTimeout(watchdog);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener('pointerdown', markInteracted);
      el.removeEventListener('wheel', markInteracted);
      el.removeEventListener('touchstart', markInteracted);
      m.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const m = mapRef.current;
    const g = groupRef.current;
    if (!m || !g) return;
    g.clearLayers();
    markersRef.current = {};
    const bounds: [number, number][] = [[batch.depotLat, batch.depotLng]];

    L.circleMarker([batch.depotLat, batch.depotLng], {
      radius: 8,
      color: '#EDEBE4',
      weight: 2.5,
      fillColor: '#0A0A0B',
      fillOpacity: 1,
    })
      .bindPopup(
        `<strong>${escapeHtml(batch.depotName)}</strong><br/>Origin Depot · ${escapeHtml(batch.depotId)}`
      )
      .addTo(g);

    const featuredId =
      selectedOutletId ??
      allocations.find((a) => a.decision === 'ALLOCATE')?.id ??
      allocations[0]?.id;

    allocations.forEach((a) => {
      bounds.push([a.lat, a.lng]);
      const isBlocked =
        a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED';
      const featured = a.id === featuredId;
      const col = featured ? '#F6C12E' : COL[a.decision];
      L.polyline(
        [
          [batch.depotLat, batch.depotLng],
          [a.lat, a.lng],
        ],
        {
          color: col,
          weight: featured ? 3.5 : isBlocked ? 2 : 3,
          dashArray: isBlocked ? '5 5' : undefined,
          opacity: 0.95,
        }
      ).addTo(g);

      const marker = L.circleMarker([a.lat, a.lng], {
        radius: selectedOutletId === a.id ? 10 : 7.5,
        color: '#EDEBE4',
        weight: 2,
        fillColor: COL[a.decision],
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>${escapeHtml(a.nameEn)}</strong> (${escapeHtml(a.nameBn)})<br/>` +
            `<span style="color:${COL[a.decision]};font-weight:700">${escapeHtml(a.decision)}</span> · ${a.reg + a.clr} pcs<br/>` +
            `ETA ${escapeHtml(a.etaLabel)} (Cutoff ${escapeHtml(a.cutoffLabel)})`
        )
        .addTo(g);
      markersRef.current[a.id] = marker;
    });

    m.invalidateSize();
    boundsRef.current = bounds;
    fittedRef.current = false;
    // Fit now if laid out; otherwise retry on frames until it is.
    // (Without this, the first-paint fit runs on a 0-width container
    // and the map stays at world zoom until a reload.)
    if (!fitMap()) {
      let tries = 0;
      const retry = () => {
        tries += 1;
        if (!fitMap() && tries < 40) requestAnimationFrame(retry);
      };
      requestAnimationFrame(retry);
    }
  }, [batch, allocations, selectedOutletId]);

  useEffect(() => {
    if (selectedOutletId && markersRef.current[selectedOutletId]) {
      markersRef.current[selectedOutletId].openPopup();
    }
  }, [selectedOutletId]);

  const blockedCount = allocations.filter(
    (a) => a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED'
  ).length;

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
        <div
          ref={ref}
          className="leaflet-dark relative isolate z-0 h-full w-full overflow-hidden rounded-[6px] bg-panel"
        />
      </div>
      <p className="pt-2 font-mono text-[11px] text-muted">
        Live map — OpenStreetMap, darkened to match the board · positions from fixture lat/lng.
      </p>
    </div>
  );
}
