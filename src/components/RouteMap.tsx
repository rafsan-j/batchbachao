'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { BatchItem, DecisionType, OutletAllocation } from '@/data/fixtures';

/**
 * Live Leaflet map — restored from the original repo implementation
 * (pre-redesign, commit a49107a1), restyled for the v4 Solari board.
 *
 * Tiles: OpenStreetMap standard tiles, darkened with a CSS filter
 * (`.leaflet-tile-pane` invert + hue-rotate in globals.css) so the
 * light basemap reads as a dark board. CARTO dark_all was tried first
 * and FAILED live: basemaps.cartocdn.com now returns an "API KEY
 * REQUIRED" watermark tile (HTTP 200, so no tileerror fired and the
 * 6s watchdog never tripped). OSM needs no key. Fallback: Esri World
 * Street Map, added on tileerror AND by a 6s watchdog if zero tiles
 * load. `leaflet/dist/leaflet.css` is imported in layout.tsx.
 *
 * FRAMING — the hard-learned part (Dec 5, three attempts):
 * Fresh page loads landed on world zoom while reloads landed on Dhaka.
 * The first two fixes failed because (a) a one-shot fit locked in a
 * bad first-paint measurement, and (b) DOM wheel/pointer listeners
 * treated *scrolling the page past the map* as "the user interacted
 * with the map", permanently disabling every later correction.
 * So the rules now are:
 *  - The fit is never one-shot: it re-runs on every resize and on
 *    first scroll-into-view, until the user genuinely moves the map.
 *  - "User moved the map" is detected ONLY via Leaflet's own
 *    `movestart`, with a 500ms `programmatic` window set around our
 *    own invalidateSize/fitBounds calls (those fire movestart too).
 *    A boolean flag was tried first and failed: invalidateSize's
 *    movestart consumed it, so fitBounds' movestart was misread as
 *    a user move. DOM wheel/pointer/touch listeners are deliberately
 *    NOT used — scrolling the page is not interacting with the map.
 *  - `scrollWheelZoom: false` — ESSENTIAL. Leaflet zooms on wheel by
 *    default, so scrolling the *page* past the map zooms the map out
 *    (and fires movestart, which the interaction flag then reads as
 *    "the user moved the map", permanently blocking every correction).
 *    That is the likeliest cause of the Dec 5 fresh-load failures:
 *    the map was fitted correctly at ~110ms, then the scroll down to
 *    it zoomed it out to world/country level and switched auto-fit
 *    off. With wheel zoom off, the page scrolls normally past the
 *    map; the user zooms with the +/- buttons and pans by dragging.
 *    A delayed re-fit 1.5s after mount is insurance for the early
 *    layout race — by then fonts and the grid have settled.
 *  - A moveend guardian enforces the invariant: if the map ever ends
 *    up below zoom 8 without user interaction, re-fit (cooldown 800ms,
 *    max 5 guardian fits). A Dhaka beat must never sit at world zoom.
 *  - The fit refuses containers under 200px wide — a partial layout
 *    measurement must never produce a world-zoom fit.
 *  - `?debug=map` renders a small log under the caption (creation size,
 *    every fit with width/zoom before/after, observer fires, move
 *    events) so a fresh-load failure can be diagnosed from the page.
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
  const interactedRef = useRef(false);
  // Timestamp window, not a boolean: invalidateSize AND fitBounds each
  // fire their own movestart, so a boolean flag gets consumed by the
  // first and the second looks like a user move (observed in the live
  // log: a layout shift made invalidateSize fire movestart, then
  // fitBounds' movestart was misread as USER and auto-fit switched
  // off). Any movestart within 500ms of our own view call is ours.
  const programmaticUntilRef = useRef(0);
  const lastGuardianRef = useRef(0);
  const guardianFitsRef = useRef(0);
  const t0Ref = useRef(typeof performance !== 'undefined' ? performance.now() : 0);

  // Debug log renders only with ?debug=map (restored after the
  // temporary always-on diagnostic on Dec 5). The plain URL shows
  // no debug output.
  const [debugOn] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('debug') === 'map'
  );
  const [debugLines, setDebugLines] = useState<string[]>([]);
  const log = (msg: string) => {
    if (!debugOn) return;
    const t = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : 0) - t0Ref.current
    );
    setDebugLines((prev) => [...prev.slice(-11), `${t}ms ${msg}`]);
  };

  // Mark the next view changes as ours (invalidateSize/fitBounds fire
  // movestart too). A 500ms window covers both calls; no consumption
  // race, no timeout to clear.
  const withProgrammatic = (fn: () => void) => {
    programmaticUntilRef.current =
      (typeof performance !== 'undefined' ? performance.now() : 0) + 500;
    fn();
  };

  const fitMap = () => {
    const m = mapRef.current;
    const el = ref.current;
    if (!m || !el) return false;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const zBefore = m.getZoom();
    if (w < 200 || h < 100) {
      log(`fit SKIP w=${w} h=${h} z=${zBefore}`);
      return false;
    }
    if (interactedRef.current) {
      log(`fit SKIP interacted z=${zBefore}`);
      return false;
    }
    withProgrammatic(() => {
      m.invalidateSize();
      const b = boundsRef.current;
      if (b.length > 1) m.fitBounds(b, { padding: [48, 48], maxZoom: 13 });
    });
    log(`fit w=${w} h=${h} bounds=${boundsRef.current.length} z=${zBefore}->${m.getZoom()}`);
    return true;
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || mapRef.current) return;
    log(`create size=${el.clientWidth}x${el.clientHeight}`);
    const m = L.map(el, {
      zoomControl: true,
      // Page scrolling must never zoom the map (see header comment).
      scrollWheelZoom: false,
    }).setView([23.79, 90.39], 12);

    let fellBack = false;
    const addFallback = () => {
      if (fellBack) return;
      fellBack = true;
      log('tiles FALLBACK esri');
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

    // Genuine user move = movestart outside our own 500ms window.
    // Our own invalidateSize/fitBounds set the window first.
    const onMoveStart = () => {
      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      if (now < programmaticUntilRef.current) return;
      if (!interactedRef.current) {
        interactedRef.current = true;
        log('USER movestart — auto-fit off');
      }
    };
    // Guardian: a Dhaka beat must never sit at world zoom. If the view
    // ends up below zoom 8 without user interaction, re-fit. Cooldown
    // + cap so a persistently bad container cannot loop forever.
    const onMoveEnd = () => {
      const z = m.getZoom();
      const c = m.getCenter();
      log(`moveend z=${z} c=${c.lat.toFixed(2)},${c.lng.toFixed(2)}`);
      if (z >= 8 || interactedRef.current || guardianFitsRef.current >= 5)
        return;
      const now = Date.now();
      if (now - lastGuardianRef.current < 800) return;
      lastGuardianRef.current = now;
      guardianFitsRef.current += 1;
      log(`guardian fit #${guardianFitsRef.current}`);
      fitMap();
    };
    m.on('movestart', onMoveStart);
    m.on('moveend', onMoveEnd);

    // Re-fit on every layout change until the user interacts — layout
    // settling after first paint must correct a bad early fit.
    const ro = new ResizeObserver(() => {
      log(`ro size=${el.clientWidth}x${el.clientHeight}`);
      withProgrammatic(() => m.invalidateSize());
      fitMap();
    });
    ro.observe(el);

    // The map usually mounts below the fold on a fresh load. When it
    // first scrolls into view, fit it then.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        log('io visible');
        fitMap();
      }
    });
    io.observe(el);

    // Insurance for the early layout race: one more fit after fonts
    // and the grid have settled. No-op once the user has interacted.
    const settleTimer = window.setTimeout(() => fitMap(), 1500);

    return () => {
      window.clearTimeout(watchdog);
      window.clearTimeout(settleTimer);
      ro.disconnect();
      io.disconnect();
      m.off('movestart', onMoveStart);
      m.off('moveend', onMoveEnd);
      m.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

    boundsRef.current = bounds;
    // Fit now if laid out; otherwise retry on frames until it is.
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
      <div className="relative h-[420px] w-full sm:h-[520px]">
        <div
          ref={ref}
          className="leaflet-dark relative isolate z-0 h-full w-full overflow-hidden rounded-[6px] bg-panel"
        />
      </div>
      <p className="pt-2 font-mono text-[11px] text-muted">
        Live map — OpenStreetMap, darkened to match the board · positions from fixture lat/lng.
      </p>
      {debugOn && (
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-sm border border-line bg-board-panel p-2 font-mono text-[10px] leading-relaxed text-muted">
          {debugLines.length ? debugLines.join('\n') : 'map debug: waiting for events…'}
        </pre>
      )}
    </div>
  );
}
