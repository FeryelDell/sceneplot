// Uniform 16px / 1.5-stroke line icons for Sceneplot
function IconBase({ size = 16, className = "", children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`sp-icon ${className}`.trim()}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function BrandMark({ size = 24 }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="brand-glyph"
      aria-hidden="true"
    >
      <g transform="rotate(-12 4 11)">
        <path
          d="M5.3 6.5 H11.4 L9.6 10.7 H5.3 A1.3 1.3 0 0 1 4 9.4 V7.8 A1.3 1.3 0 0 1 5.3 6.5 Z"
          fill="var(--accent, #E0B152)"
        />
        <path
          d="M13.4 6.5 H19.6 L17.8 10.7 H11.6 Z"
          fill="var(--accent, #E0B152)"
        />
        <path
          d="M21.6 6.5 H26.7 A1.3 1.3 0 0 1 28 7.8 V9.4 A1.3 1.3 0 0 1 26.7 10.7 H19.8 Z"
          fill="var(--accent, #E0B152)"
        />
      </g>
      <rect x="4" y="13" width="24" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
      <path d="M9.5 20.5 H14.5" stroke="var(--accent, #E0B152)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.5 20.5 C17.5 20.5 18 17 22.5 17" stroke="var(--accent, #E0B152)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.5 20.5 C17.5 20.5 18 24 22.5 24" stroke="var(--accent, #E0B152)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9.5" cy="20.5" r="1.5" fill="var(--accent, #E0B152)" />
      <circle cx="22.5" cy="17" r="1.5" fill="var(--accent, #E0B152)" />
      <circle cx="22.5" cy="24" r="1.5" fill="var(--accent, #E0B152)" />
    </svg>
  );
}

export function IconPlus({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  );
}

export function IconMinus({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M5 12h14" />
    </IconBase>
  );
}

export function IconMaximize({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </IconBase>
  );
}

export function IconArrowLeft({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </IconBase>
  );
}

export function IconArrowRight({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </IconBase>
  );
}

export function IconUndo({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
    </IconBase>
  );
}

export function IconRedo({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
    </IconBase>
  );
}

export function IconChevronDown({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m6 9 6 6 6-6" />
    </IconBase>
  );
}

export function IconChevronUp({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m18 15-6-6-6 6" />
    </IconBase>
  );
}

export function IconChevronRight({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m9 18 6-6-6-6" />
    </IconBase>
  );
}

export function IconCornerDownRight({ size = 16 }) {
  return (
    <IconBase size={size}>
      <polyline points="15 10 20 15 15 20" />
      <path d="M4 4v7a4 4 0 0 0 4 4h12" />
    </IconBase>
  );
}

export function IconMapPin({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </IconBase>
  );
}

export function IconVolume({ size = 16 }) {
  return (
    <IconBase size={size}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </IconBase>
  );
}

export function IconNote({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </IconBase>
  );
}

export function IconSquareStop({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </IconBase>
  );
}

export function IconLayoutTree({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="3" y="9" width="5" height="6" rx="1" />
      <rect x="16" y="4" width="5" height="6" rx="1" />
      <rect x="16" y="14" width="5" height="6" rx="1" />
      <path d="M8 12h4" />
      <path d="M12 7v10" />
      <path d="M12 7h4" />
      <path d="M12 17h4" />
    </IconBase>
  );
}

export function IconChevronsUpDown({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </IconBase>
  );
}

export function IconChevronsDownUp({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m7 20 5-5 5 5" />
      <path d="m7 4 5 5 5-5" />
    </IconBase>
  );
}

export function IconUsers({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </IconBase>
  );
}

export function IconUpload({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </IconBase>
  );
}

export function IconX({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M18 6 6 18M6 6l12 12" />
    </IconBase>
  );
}

export function IconArrowUp({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m18 15-6-6-6 6" />
    </IconBase>
  );
}

export function IconArrowDown({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m6 9 6 6 6-6" />
    </IconBase>
  );
}

export function IconCheck({ size = 16 }) {
  return (
    <IconBase size={size}>
      <polyline points="20 6 9 17 4 12" />
    </IconBase>
  );
}

export function IconPlay({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polygon points="6 4 20 12 6 20 6 4" />
    </IconBase>
  );
}

export function IconRotateCcw({ size = 14 }) {
  return (
    <IconBase size={size}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </IconBase>
  );
}

export function IconSearch({ size = 15 }) {
  return (
    <IconBase size={size}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </IconBase>
  );
}
