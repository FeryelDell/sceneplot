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
      overflow="visible"
      aria-hidden="true"
    >
      {/* Hinged top clapper — anchored accurately at bottom-left hinge via CSS transform-box: fill-box */}
      <g className="brand-clapper">
        <path
          d="M5.3 6.5 H11.4 L9.6 10.7 H5.3 A1.3 1.3 0 0 1 4 9.4 V7.8 A1.3 1.3 0 0 1 5.3 6.5 Z"
          fill="var(--accent, #F0B94B)"
        />
        <path
          d="M13.4 6.5 H19.6 L17.8 10.7 H11.6 Z"
          fill="var(--accent, #F0B94B)"
        />
        <path
          d="M21.6 6.5 H26.7 A1.3 1.3 0 0 1 28 7.8 V9.4 A1.3 1.3 0 0 1 26.7 10.7 H19.8 Z"
          fill="var(--accent, #F0B94B)"
        />
      </g>

      {/* Luminous golden impact flash along clapper seam + subtle warm slate gloss on hover snap */}
      <line
        x1="4.5"
        y1="11.9"
        x2="27.5"
        y2="11.9"
        stroke="#FFF3C4"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="brand-seam-flash"
      />
      <rect
        x="4.8"
        y="13.8"
        width="22.4"
        height="13.4"
        rx="2.3"
        fill="#F0B94B"
        className="brand-slate-gloss"
      />

      {/* 3 pinpoint golden star-sparks radiating from clapper rim on snap */}
      <g className="brand-spark brand-spark--1" fill="#FFF3C4">
        <path d="M10.5 3.6 L11.1 5.1 L12.6 5.7 L11.1 6.3 L10.5 7.8 L9.9 6.3 L8.4 5.7 L9.9 5.1 Z" />
      </g>
      <g className="brand-spark brand-spark--2" fill="#F0B94B">
        <path d="M19.5 2.4 L20.1 4.1 L21.8 4.7 L20.1 5.3 L19.5 7.0 L18.9 5.3 L17.2 4.7 L18.9 4.1 Z" />
      </g>
      <g className="brand-spark brand-spark--3" fill="#FFF3C4">
        <circle cx="27.6" cy="5.8" r="1.25" />
      </g>

      <rect x="4" y="13" width="24" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
      <path d="M9.5 20.5 H14.5" stroke="var(--accent, #F0B94B)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.5 20.5 C17.5 20.5 18 17 22.5 17" stroke="var(--accent, #F0B94B)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.5 20.5 C17.5 20.5 18 24 22.5 24" stroke="var(--accent, #F0B94B)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9.5" cy="20.5" r="1.5" fill="var(--accent, #F0B94B)" />
      <circle cx="22.5" cy="17" r="1.5" fill="var(--accent, #F0B94B)" />
      <circle cx="22.5" cy="24" r="1.5" fill="var(--accent, #F0B94B)" />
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

export function IconLayers({ size = 16 }) {
  return (
    <IconBase size={size}>
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 12 12 17 22 12" />
      <polyline points="2 17 12 22 22 17" />
    </IconBase>
  );
}

export function IconGrid({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </IconBase>
  );
}

export function IconMap({ size = 16 }) {
  return (
    <IconBase size={size}>
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </IconBase>
  );
}

export function IconDownload({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </IconBase>
  );
}

export function IconHelpCircle({ size = 16 }) {
  return (
    <IconBase size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.25a2.5 2.5 0 0 1 4.75 1c0 1.6-2.25 2-2.25 3.25" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </IconBase>
  );
}

export function IconChevronLeft({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="m15 18-6-6 6-6" />
    </IconBase>
  );
}

export function IconImage({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-5-5L5 20" />
    </IconBase>
  );
}

export function IconGitBranch({ size = 16 }) {
  return (
    <IconBase size={size}>
      <line x1="6" y1="3" x2="6" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </IconBase>
  );
}

export function IconMessageSquare({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </IconBase>
  );
}

export function IconFileText({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="9" y1="13" x2="15" y2="13" />
      <line x1="9" y1="17" x2="13" y2="17" />
    </IconBase>
  );
}

export function IconCopy({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </IconBase>
  );
}

export function IconFileImport({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M14 2H6a2 2 0 0 0-2 2v5" />
      <path d="M14 2v6h6" />
      <path d="M20 8v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3" />
      <path d="M2 13h10" />
      <path d="m9 10 3 3-3 3" />
    </IconBase>
  );
}

export function IconFrame({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" strokeDasharray="3 2.5" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="7" y1="6.5" x2="12" y2="6.5" />
    </IconBase>
  );
}

export function IconExpandStudio({ size = 15 }) {
  return (
    <IconBase size={size}>
      <path d="M15 3h6v6" />
      <path d="M9 21H3v-6" />
      <path d="M21 3l-7 7" />
      <path d="M3 21l7-7" />
    </IconBase>
  );
}

export function IconEye({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.75" />
    </IconBase>
  );
}

export function IconEyeOff({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M17.94 17.94A10.1 10.1 0 0 1 12 19.5c-6 0-9.5-7.5-9.5-7.5a18.5 18.5 0 0 1 4.28-4.96" />
      <path d="M9.9 5.34A9.4 9.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a18.4 18.4 0 0 1-2.16 3.04" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </IconBase>
  );
}

export function IconLock({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </IconBase>
  );
}

export function IconLogOut({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </IconBase>
  );
}

export function IconShieldCheck({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </IconBase>
  );
}

export function IconMonitorOff({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M17 17H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h1" />
      <path d="M9 3h11a2 2 0 0 1 2 2v10a2 2 0 0 1-.59 1.41" />
      <path d="M12 17v4" />
      <path d="M8 21h8" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </IconBase>
  );
}

export function IconAlertTriangle({ size = 16 }) {
  return (
    <IconBase size={size}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </IconBase>
  );
}

export function IconMail({ size = 16 }) {
  return (
    <IconBase size={size}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <polyline points="22 6 12 13 2 6" />
    </IconBase>
  );
}
