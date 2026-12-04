'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { BatchItem, DecisionType, OutletAllocation } from '@/data/fixtures';

const COL: Record<DecisionType, string> = {
  'ALLOCATE': '#059669',
  'DUAL-CHANNEL CLEAR': '#2563EB',
  'BLOCK MOVE': '#E11D48',
  'BLOCKED: CUTOFF MISSED': '#D97706',
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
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

  useEffect(() => {
    const el = ref.current;
    if (!el || mapRef.current) return;
    const m = L.map(el, { zoomControl: true }).setView([23.79, 90.39], 12);

    const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 18,
    });
    let fellBack = false;
    esri.on('tileerror', () => {
      if (fellBack) return;
      fellBack = true;
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CARTO',
        maxZoom: 18,
      }).addTo(m);
    });
    esri.addTo(m);

    groupRef.current = L.layerGroup().addTo(m);
    mapRef.current = m;

    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el);

    return () => {
      ro.disconnect();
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
      radius: 8, color: '#FFFFFF', weight: 2.5, fillColor: '#09090B', fillOpacity: 1
    })
      .bindPopup(`<strong>${escapeHtml(batch.depotName)}</strong><br/>Origin Depot · ${escapeHtml(batch.depotId)}`)
      .addTo(g);

    allocations.forEach((a) => {
      bounds.push([a.lat, a.lng]);
      const col = COL[a.decision];
      const isBlocked = a.decision === 'BLOCK MOVE' || a.decision === 'BLOCKED: CUTOFF MISSED';
      L.polyline([[batch.depotLat, batch.depotLng], [a.lat, a.lng]], {
        color: col,
        weight: isBlocked ? 2 : 3.2,
        dashArray: isBlocked ? '5 5' : undefined,
        opacity: 0.9,
      }).addTo(g);

      const marker = L.circleMarker([a.lat, a.lng], {
        radius: selectedOutletId === a.id ? 10 : 7.5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: col,
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>${escapeHtml(a.nameEn)}</strong> (${escapeHtml(a.nameBn)})<br/>` +
            `<span style="color:${col};font-weight:700">${escapeHtml(a.decision)}</span> · ${a.reg + a.clr} pcs<br/>` +
            `ETA ${escapeHtml(a.etaLabel)} (Cutoff ${escapeHtml(a.cutoffLabel)})`
        )
        .addTo(g);
      markersRef.current[a.id] = marker;
    });

    m.invalidateSize();
    if (bounds.length > 1) m.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }, [batch, allocations, selectedOutletId]);

  useEffect(() => {
    if (selectedOutletId && markersRef.current[selectedOutletId]) {
      markersRef.current[selectedOutletId].openPopup();
    }
  }, [selectedOutletId]);

  return <div ref={ref} className="relative isolate z-0 h-[360px] w-full bg-zinc-100" />;
}
