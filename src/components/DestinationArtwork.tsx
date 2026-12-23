import { useState } from 'react';
import type { DestinationItem } from '../data/destinations';

export function DestinationArtwork({
  destination,
  className = 'h-48 w-full',
}: {
  destination: DestinationItem;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (destination.imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#EAF4FF] ${className}`}>
        <img
          src={destination.imageUrl}
          alt={`${destination.name}, ${destination.country}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#142B4A]/45 via-transparent to-transparent"
          aria-hidden="true"
        />
      </div>
    );
  }

  const { skyStart, skyEnd, horizon, accent } = destination.palette;
  const gradId = `sky-${destination.id}`;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <svg
        viewBox="0 0 400 260"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
        role="img"
        aria-label={`${destination.name}, ${destination.country} illustration`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyStart} />
            <stop offset="100%" stopColor={skyEnd} />
          </linearGradient>
        </defs>
        <rect width="400" height="260" fill={`url(#${gradId})`} />
        {/* Warm sun/moon disc */}
        <circle cx="310" cy="76" r="28" fill={accent} fillOpacity="0.82" />
        <circle cx="310" cy="76" r="46" fill={accent} fillOpacity="0.16" />

        {/* Architectural horizon silhouette per region */}
        {destination.artworkVariant === 'temple' && (
          <>
            <path d="M0 198 Q120 155 240 185 T400 175 L400 260 L0 260 Z" fill={horizon} fillOpacity="0.32" />
            <path d="M0 212 L105 212 L118 176 L142 176 L150 148 L176 148 L184 120 L204 120 L212 148 L238 148 L246 176 L270 176 L283 212 L400 212 L400 260 L0 260 Z" fill={horizon} />
            <rect x="188" y="138" width="12" height="18" rx="1" fill={skyEnd} fillOpacity="0.35" />
            <rect x="182" y="168" width="24" height="22" rx="1" fill={skyEnd} fillOpacity="0.28" />
          </>
        )}

        {destination.artworkVariant === 'mountain' && (
          <>
            <path d="M0 210 L85 110 L165 180 L250 85 L345 170 L400 130 L400 260 L0 260 Z" fill={horizon} fillOpacity="0.4" />
            <path d="M85 110 L114 144 L96 140 L85 152 L73 139 L62 142 Z" fill="#FFFFFF" fillOpacity="0.65" />
            <path d="M250 85 L286 122 L262 117 L250 132 L236 119 L218 122 Z" fill="#FFFFFF" fillOpacity="0.72" />
            <path d="M0 220 L70 170 L145 205 L220 165 L315 210 L400 185 L400 260 L0 260 Z" fill={horizon} />
          </>
        )}

        {destination.artworkVariant === 'backwaters' && (
          <>
            <path d="M0 170 Q100 148 220 168 T400 160 L400 260 L0 260 Z" fill={horizon} fillOpacity="0.35" />
            <path d="M0 192 L400 192 L400 260 L0 260 Z" fill={horizon} />
            <path d="M40 215 Q140 206 240 215" stroke="#13B8A6" strokeWidth="2.5" strokeOpacity="0.65" fill="none" />
            <path d="M120 232 Q230 225 340 232" stroke="#EAF4FF" strokeWidth="1.8" strokeOpacity="0.45" fill="none" />
            {/* Quiet houseboat silhouette */}
            <path d="M150 192 L245 192 Q256 192 262 183 L138 183 Q142 192 150 192 Z" fill={accent} fillOpacity="0.9" />
            <path d="M164 183 Q198 158 232 183 Z" fill="#EAF4FF" fillOpacity="0.82" />
          </>
        )}

        {destination.artworkVariant === 'garden' && (
          <>
            <circle cx="95" cy="195" r="56" fill={horizon} fillOpacity="0.42" />
            <circle cx="195" cy="182" r="68" fill={accent} fillOpacity="0.32" />
            <circle cx="305" cy="198" r="60" fill={horizon} fillOpacity="0.48" />
            <path d="M0 215 L400 215 L400 260 L0 260 Z" fill={horizon} />
            {/* Botanical glass dome motif */}
            <path d="M148 215 Q195 140 242 215 Z" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.7" />
            <line x1="195" y1="176" x2="195" y2="215" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.6" />
          </>
        )}

        {destination.artworkVariant === 'coast-city' && (
          <>
            <rect x="65" y="138" width="28" height="65" fill={horizon} fillOpacity="0.48" />
            <rect x="102" y="118" width="26" height="85" fill={horizon} fillOpacity="0.58" />
            <rect x="136" y="152" width="32" height="51" fill={horizon} fillOpacity="0.42" />
            <path d="M225 203 L225 162 Q245 145 265 162 L265 203 Z" fill={horizon} />
            <path d="M238 203 L238 175 Q245 166 252 175 L252 203 Z" fill={skyEnd} fillOpacity="0.35" />
            <rect x="0" y="203" width="400" height="57" fill={horizon} />
            <path d="M20 225 Q110 218 200 225 T380 225" stroke="#EAF4FF" strokeWidth="2" strokeOpacity="0.4" fill="none" />
          </>
        )}

        {destination.artworkVariant === 'monument' && (
          <>
            <path d="M0 198 L400 198 L400 260 L0 260 Z" fill={horizon} />
            <rect x="155" y="132" width="90" height="68" fill={horizon} />
            <path d="M178 200 L178 164 Q200 142 222 164 L222 200 Z" fill={skyEnd} fillOpacity="0.35" />
            <path d="M168 132 Q200 84 232 132 Z" fill={horizon} />
            <rect x="128" y="110" width="12" height="90" fill={horizon} />
            <rect x="260" y="110" width="12" height="90" fill={horizon} />
          </>
        )}

        {destination.artworkVariant === 'skyline' && (
          <>
            <rect x="42" y="136" width="32" height="90" fill={horizon} fillOpacity="0.55" />
            <rect x="86" y="102" width="38" height="124" fill={horizon} fillOpacity="0.7" />
            <rect x="142" y="128" width="28" height="98" fill={horizon} fillOpacity="0.6" />
            <rect x="190" y="88" width="24" height="138" fill={horizon} />
            <rect x="228" y="110" width="24" height="116" fill={horizon} />
            <rect x="180" y="84" width="84" height="10" rx="5" fill={accent} />
            <rect x="274" y="140" width="44" height="86" fill={horizon} fillOpacity="0.6" />
            <rect x="0" y="210" width="400" height="50" fill={horizon} />
            <path d="M30 232 L160 232 M210 232 L360 232" stroke="#13B8A6" strokeWidth="2" strokeOpacity="0.6" />
          </>
        )}
      </svg>
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#142B4A]/35 via-transparent to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}
