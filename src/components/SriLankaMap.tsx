import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Charger } from '../types/orel';
import { getEffectiveStatus } from '../utils/telemetry';

interface SriLankaMapProps {
  chargers: Charger[];
  selectedChargerId?: string | null;
  onSelectCharger?: (charger: Charger) => void;
  routeWaypoints?: [number, number][];
  highlightChargerIds?: string[];
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  center?: [number, number];
  zoom?: number;
  className?: string;
  userLocation?: { lat: number; lng: number; accuracy?: number } | null;
  focusUserTrigger?: number;
}

export const SriLankaMap: React.FC<SriLankaMapProps> = ({
  chargers,
  selectedChargerId,
  onSelectCharger,
  routeWaypoints,
  highlightChargerIds,
  pickerMode = false,
  pickedCoords,
  onPickCoords,
  center = [6.867941, 80.063097],
  zoom = 13,
  className = 'h-[480px] w-full rounded-2xl',
  userLocation,
  focusUserTrigger = 0,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFocusedTriggerRef = useRef<number>(0);
  const prevSelectedChargerIdRef = useRef<string | null | undefined>(selectedChargerId);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    // Clean street map layer only (no API key required)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode || !onPickCoords) return;

    const handler = (e: L.LeafletMouseEvent) => {
      onPickCoords({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    };
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [pickerMode, onPickCoords]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (routeWaypoints && routeWaypoints.length >= 2) {
      L.polyline(routeWaypoints, {
        color: '#FCA5A5',
        weight: 10,
        opacity: 0.45,
        lineJoin: 'round',
      }).addTo(group);

      L.polyline(routeWaypoints, {
        color: '#E4002B',
        weight: 4.5,
        opacity: 0.95,
        lineJoin: 'round',
      }).addTo(group);

      const start = routeWaypoints[0];
      const end = routeWaypoints[routeWaypoints.length - 1];

      L.circleMarker(start, {
        radius: 8,
        fillColor: '#111827',
        color: '#FFFFFF',
        weight: 3,
        fillOpacity: 1,
      })
        .bindTooltip('Trip Origin', { direction: 'top' })
        .addTo(group);

      L.circleMarker(end, {
        radius: 8,
        fillColor: '#10B981',
        color: '#FFFFFF',
        weight: 3,
        fillOpacity: 1,
      })
        .bindTooltip('Destination', { direction: 'top' })
        .addTo(group);

      const bounds = L.latLngBounds(routeWaypoints);
      map.fitBounds(bounds, { padding: [44, 44] });
    }

    const coordCounts = new Map<string, number>();
    const coordSeen = new Map<string, number>();
    chargers.forEach((c) => {
      const k = `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`;
      coordCounts.set(k, (coordCounts.get(k) || 0) + 1);
    });

    chargers.forEach((ch) => {
      const k = `${ch.lat.toFixed(4)},${ch.lng.toFixed(4)}`;
      const totalAtCoord = coordCounts.get(k) || 1;
      const idxAtCoord = coordSeen.get(k) || 0;
      coordSeen.set(k, idxAtCoord + 1);

      let markerLat = ch.lat;
      let markerLng = ch.lng;
      if (totalAtCoord > 1) {
        const angle = (idxAtCoord / totalAtCoord) * Math.PI * 2;
        const offset = 0.0022;
        markerLat = ch.lat + Math.sin(angle) * offset;
        markerLng = ch.lng + Math.cos(angle) * offset;
      }

      const status = getEffectiveStatus(ch);
      const isSelected = ch.charger_id === selectedChargerId;
      const isHighlighted = highlightChargerIds?.includes(ch.charger_id);

      const dotColor =
        status === 'Available' || status === 'Charging'
          ? '#10B981'
          : status === 'Faulted'
          ? '#EF4444'
          : '#F59E0B';

      const shortName = ch.location_name.replace('Orel EV - ', '').replace('Orel ', '');

      const iconHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-90%);cursor:pointer;">
          <div style="
            display:inline-flex;align-items:center;gap:6px;
            background:${isSelected ? '#E4002B' : '#FFFFFF'};
            color:${isSelected ? '#FFFFFF' : '#111827'};
            border:2px solid ${isSelected ? '#E4002B' : isHighlighted ? '#E4002B' : '#E2E8F0'};
            border-radius:9999px;
            padding:4px 10px;
            font-size:11px;font-weight:700;white-space:nowrap;
            box-shadow:0 6px 16px rgba(17,24,39,0.16);
          ">
            <span style="width:8px;height:8px;border-radius:9999px;background:${dotColor};display:inline-block;"></span>
            <span>${shortName}</span>
            <span style="opacity:0.75;font-weight:600;">${ch.max_power_kw}kW</span>
          </div>
          <div style="width:10px;height:10px;border-radius:9999px;background:${dotColor};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);margin-top:3px;"></div>
        </div>
      `;

      const marker = L.marker([markerLat, markerLng], {
        icon: L.divIcon({
          className: 'orel-map-pin',
          html: iconHtml,
          iconSize: [0, 0],
        }),
      });

      marker.on('click', () => {
        onSelectCharger?.(ch);
      });

      marker.addTo(group);
    });

    if (pickerMode && pickedCoords) {
      const pinHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
          <div style="background:#E4002B;color:#fff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(228,0,43,0.35);">
            New OCPP Charger Site
          </div>
          <div style="width:14px;height:14px;border-radius:9999px;background:#E4002B;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);margin-top:4px;"></div>
        </div>
      `;
      L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: L.divIcon({ className: 'orel-map-pin', html: pinHtml, iconSize: [0, 0] }),
      }).addTo(group);
    }

    if (userLocation) {
      if (userLocation.accuracy && userLocation.accuracy < 2000) {
        L.circle([userLocation.lat, userLocation.lng], {
          radius: Math.max(40, userLocation.accuracy),
          color: '#2563EB',
          weight: 1,
          fillColor: '#3B82F6',
          fillOpacity: 0.12,
        }).addTo(group);
      }

      const gpsHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
          <div style="
            width:24px;height:24px;border-radius:9999px;
            background:rgba(37,99,235,0.25);
            display:flex;align-items:center;justify-content:center;
          ">
            <div style="
              width:13px;height:13px;border-radius:9999px;
              background:#2563EB;border:2.5px solid #FFFFFF;
              box-shadow:0 2px 8px rgba(29,78,216,0.55);
            "></div>
          </div>
          <div style="
            margin-top:3px;background:#111827;color:#FFFFFF;
            padding:2px 7px;border-radius:9999px;
            font-size:10px;font-weight:700;white-space:nowrap;
            box-shadow:0 3px 10px rgba(17,24,39,0.28);
          ">Your GPS</div>
        </div>
      `;

      L.marker([userLocation.lat, userLocation.lng], {
        icon: L.divIcon({ className: 'orel-gps-pin', html: gpsHtml, iconSize: [0, 0] }),
        zIndexOffset: 1000,
      })
        .bindTooltip(
          `Your GPS Location (${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)})`,
          { direction: 'top' }
        )
        .addTo(group);
    }
  }, [
    chargers,
    selectedChargerId,
    routeWaypoints,
    highlightChargerIds,
    pickerMode,
    pickedCoords,
    userLocation,
    onSelectCharger,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation || focusUserTrigger <= 0) return;
    if (lastFocusedTriggerRef.current === focusUserTrigger) return;
    lastFocusedTriggerRef.current = focusUserTrigger;
    map.flyTo([userLocation.lat, userLocation.lng], 13, { animate: true, duration: 0.75 });
  }, [focusUserTrigger, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedChargerId || routeWaypoints?.length) return;
    if (prevSelectedChargerIdRef.current === selectedChargerId) return;
    prevSelectedChargerIdRef.current = selectedChargerId;
    const target = chargers.find((c) => c.charger_id === selectedChargerId);
    if (target) {
      map.panTo([target.lat, target.lng], { animate: true });
    }
  }, [selectedChargerId, chargers, routeWaypoints]);

  return (
    <div className={`relative ${className} border border-slate-200 overflow-hidden bg-slate-100`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
