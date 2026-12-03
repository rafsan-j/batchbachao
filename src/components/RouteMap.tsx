'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { BatchItem, OutletAllocation } from '@/data/fixtures';

interface RouteMapProps {
  batch: BatchItem;
  allocations: OutletAllocation[];
}

const DECISION_COLOR: Record<string, string> = {
  'ALLOCATE': '#047857',
  'DUAL-CHANNEL CLEAR': '#1D4ED8',
  'BLOCK MOVE': '#BE123C',
};

export default function RouteMap({ batch, allocations }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true }).setView([batch.depotLat, batch.depotLng], 12);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 18,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: [number, number][] = [[batch.depotLat, batch.depotLng]];

    // Depot origin marker
    L.circleMarker([batch.depotLat, batch.depotLng], {
      radius: 9,
      color: '#FFFFFF',
      weight: 2.5,
      fillColor: '#0F1720',
      fillOpacity: 1,
    })
      .bindPopup(`<strong>${batch.depotName}</strong><br/>Origin Depot · ${batch.depotId}`)
      .addTo(group);

    allocations.forEach((a) => {
      bounds.push([a.lat, a.lng]);
      const color = DECISION_COLOR[a.decision] || '#475569';

      L.polyline(
        [
          [batch.depotLat, batch.depotLng],
          [a.lat, a.lng],
        ],
        {
          color,
          weight: a.decision === 'BLOCK MOVE' ? 2 : 3.5,
          dashArray: a.decision === 'BLOCK MOVE' ? '6 6' : undefined,
          opacity: a.decision === 'BLOCK MOVE' ? 0.65 : 0.9,
        }
      ).addTo(group);

      L.circleMarker([a.lat, a.lng], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>${a.nameEn}</strong> (${a.nameBn})<br/>` +
            `<span style="color:${color};font-weight:700">${a.decision}</span> · ${a.assignedRegular + a.assignedClearance} packs<br/>` +
            `Beat: ${a.beat} · q10: ${a.q10SellThroughPct}%`
        )
        .addTo(group);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    } else {
      map.setView([batch.depotLat, batch.depotLng], 12);
    }
  }, [batch, allocations]);

  return <div ref={containerRef} className="h-[340px] w-full rounded-xl border border-slate-200 z-0" />;
}
