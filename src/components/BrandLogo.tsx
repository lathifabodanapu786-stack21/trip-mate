export function BrandLogo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Rounded Navy or White container */}
        <rect
          width="36"
          height="36"
          rx="10"
          fill={inverted ? '#13B8A6' : '#142B4A'}
        />
        {/* Location pin outline */}
        <path
          d="M18 6.5C12.753 6.5 8.5 10.753 8.5 16C8.5 22.75 18 30 18 30C18 30 27.5 22.75 27.5 16C27.5 10.753 23.247 6.5 18 6.5Z"
          stroke={inverted ? '#FFFFFF' : '#13B8A6'}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Crisp airplane silhouette inside the pin */}
        <path
          d="M14.2 17.6L16.9 16.5L18.2 12.2C18.4 11.7 19.1 11.7 19.2 12.3L19.4 16.1L22.5 15.1L22.9 16.1L19.5 17.7L19.1 20.6L20.5 21.6L20.3 22.4L18.1 21.7L16.0 22.6L15.7 21.8L17.1 20.6L16.9 18.0L14.2 18.7V17.6Z"
          fill="#FFFFFF"
        />
      </svg>
      <span
        className={`font-display text-lg font-bold tracking-tight ${
          inverted ? 'text-white' : 'text-[#142B4A]'
        }`}
      >
        TripMate <span className={inverted ? 'text-[#EAF4FF]' : 'text-[#13B8A6]'}>AI</span>
      </span>
    </span>
  );
}
