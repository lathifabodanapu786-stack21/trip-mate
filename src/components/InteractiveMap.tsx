import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import type { MapLocation } from '../shared/types';

interface InteractiveMapProps {
  locations: MapLocation[];
  originName: string;
  destinationName: string;
}

const PIN_STYLES: Record<MapLocation['type'], { bg: string; label: string; caption: string }> = {
  origin: { bg: '#142B4A', label: 'A', caption: 'Origin' },
  destination: { bg: '#13B8A6', label: 'B', caption: 'Destination' },
  hotel: { bg: '#FF9F43', label: 'H', caption: 'Hotel' },
  attraction: { bg: '#203E63', label: 'S', caption: 'Sightseeing' },
};

function createPinIcon(loc: MapLocation) {
  const style = PIN_STYLES[loc.type];
  const label = loc.type === 'attraction' && loc.day ? String(loc.day) : style.label;
  return L.divIcon({
    className: 'tripmate-map-pin',
    html: `<div style="
      width: 30px;
      height: 30px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      background: ${style.bg};
      border: 2px solid #FFFFFF;
      box-shadow: 0 3px 10px rgba(20,43,74,0.28);
      display: flex;
      align-items: center;
      justify-content: center;
    "><span style="
      transform: rotate(45deg);
      color: #FFFFFF;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
    ">${label}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 29],
    popupAnchor: [0, -26],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function InteractiveMap({ locations, originName, destinationName }: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || locations.length === 0) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const first = locations[0];
    const map = L.map(containerRef.current, {
      center: [first.latitude, first.longitude],
      zoom: 11,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const bounds = L.latLngBounds([]);
    const origin = locations.find((l) => l.type === 'origin');
    const dest = locations.find((l) => l.type === 'destination');

    if (origin && dest) {
      L.polyline(
        [
          [origin.latitude, origin.longitude],
          [dest.latitude, dest.longitude],
        ],
        {
          color: '#142B4A',
          weight: 2.5,
          dashArray: '6, 8',
          opacity: 0.75,
        }
      ).addTo(map);
    }

    locations.forEach((loc) => {
      const marker = L.marker([loc.latitude, loc.longitude], {
        icon: createPinIcon(loc),
      }).addTo(map);

      const typeLabel = PIN_STYLES[loc.type].caption;
      marker.bindPopup(
        `<div style="min-width:160px;">
          <div style="font-size:11px;color:#718096;font-weight:600;margin-bottom:2px;">${escapeHtml(typeLabel)}</div>
          <div style="font-size:13px;color:#142B4A;font-weight:700;margin-bottom:2px;">${escapeHtml(loc.name)}</div>
          ${loc.subtitle ? `<div style="font-size:11px;color:#202B3C;">${escapeHtml(loc.subtitle)}</div>` : ''}
          <div style="font-size:10px;color:#718096;margin-top:4px;font-family:'JetBrains Mono',monospace;">${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}</div>
        </div>`
      );
      bounds.extend([loc.latitude, loc.longitude]);
    });

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [38, 38], maxZoom: 13 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [locations]);

  if (locations.length === 0) {
    return (
      <div className="rounded-xl bg-[#F5F7FA] border border-[#E3EAF2] p-10 text-center space-y-2">
        <MapPin className="mx-auto h-7 w-7 text-[#718096]" aria-hidden="true" />
        <p className="font-display text-sm font-bold text-[#142B4A]">
          Verified map coordinates unavailable
        </p>
        <p className="text-xs text-[#718096] max-w-md mx-auto">
          We could not verify real OpenStreetMap coordinates for {originName} or {destinationName}.
          TripMate AI omits unverified pins rather than displaying placeholder coordinates.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div ref={containerRef} className="h-[380px] w-full rounded-xl border border-[#E3EAF2] overflow-hidden" />
      <div className="flex flex-wrap items-center gap-5 text-xs text-[#718096]">
        {(['origin', 'destination', 'hotel', 'attraction'] as const).map((key) => {
          const count = locations.filter((l) => l.type === key).length;
          if (count === 0) return null;
          return (
            <span key={key} className="inline-flex items-center gap-2">
              <span
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                style={{ backgroundColor: PIN_STYLES[key].bg }}
                aria-hidden="true"
              >
                {PIN_STYLES[key].label}
              </span>
              <span>
                {PIN_STYLES[key].caption} ({count})
              </span>
            </span>
          );
        })}
        <span className="ml-auto text-[11px] text-[#718096]">
          Coordinates resolved via OpenStreetMap Nominatim
        </span>
      </div>
    </div>
  );
}
