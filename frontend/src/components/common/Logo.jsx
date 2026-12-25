export function Logo({ dark = true, size = 32, showText = true }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect
          width="32"
          height="32"
          rx="9"
          fill={dark ? '#19201b' : '#101411'}
          stroke={dark ? '#2e3830' : 'none'}
        />
        <path
          d="M8.5 8.5C8.5 7.67 9.17 7 10 7H17L21.5 11.5V16.1C20.65 15.72 19.72 15.5 18.75 15.5C15.02 15.5 12 18.52 12 22.25C12 23.16 12.18 24.02 12.5 24.8H10C9.17 24.8 8.5 24.13 8.5 23.3V8.5Z"
          fill="#f6f8f5"
        />
        <path
          d="M19.5 16L25.2 18.3V22.1C25.2 25.18 22.8 27.45 19.5 28.4C16.2 27.45 13.8 25.18 13.8 22.1V18.3L19.5 16Z"
          fill="#c5f467"
        />
        <path
          d="M17.2 22.1L18.85 23.7L22 20.4"
          stroke="#101411"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span
          style={{
            fontWeight: 800,
            fontSize: 16,
            letterSpacing: '-0.02em',
            color: dark ? '#f3f6f2' : '#111815',
            whiteSpace: 'nowrap',
          }}
        >
          ClaimPilot <span style={{ color: dark ? '#c5f467' : '#0f7655' }}>AI</span>
        </span>
      )}
    </div>
  );
}
