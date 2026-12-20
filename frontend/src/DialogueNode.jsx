import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react";
import { BEAT_TYPE_MAP, findCastForBeat, getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import {
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconCornerDownRight,
  IconMapPin,
  IconNote,
  IconPlus,
  IconSquareStop,
  IconVolume,
} from "./Icons";
import { IconSwap, TextSwap } from "./MotionPrimitives";
import { handleSheenMove } from "./motionUtils";

const PREVIEW_LIMIT = 3;

const KIND_META = {
  dialogue: { key: "dialogue", label: "Dialogue", color: "var(--kind-dialogue)" },
  narration: { key: "narration", label: "Narration", color: "var(--kind-narration)" },
  action: { key: "action", label: "Action", color: "var(--kind-action)" },
  ending: { key: "ending", label: "Ending", color: "var(--kind-ending)" },
};

const MOOD_COLORS = {
  cold: "#A8DCFF",
  angry: "#F04D4D",
  tense: "#F07B3F",
  mysterious: "#9D7BFF",
  hopeful: "#4EC99B",
  melancholic: "#5B8DEF",
  urgent: "#FF6B4A",
  sarcastic: "#94D15A",
};

/**
 * Miniature silhouette + semantic icon cue shared between Node headers and Inspector Node Type buttons.
 */
export function NodeKindGlyph({ kind = "dialogue", size = 14 }) {
  if (kind === "narration") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Editorial dossier page with left book-spine rail & top-right dog-ear fold */}
        <path d="M2.5 2.2h7.3L13.5 5.9v7.1a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V3.2a1 1 0 0 1 1-1Z" />
        <path d="M9.6 2.3v3.7h3.7" />
        <line x1="4.8" y1="2.4" x2="4.8" y2="13.8" strokeWidth="1.5" />
        <line x1="7" y1="8.2" x2="11.2" y2="8.2" strokeOpacity="0.72" />
        <line x1="7" y1="10.8" x2="10.1" y2="10.8" strokeOpacity="0.72" />
      </svg>
    );
  }

  if (kind === "action") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Chamfered tactical polygon (top-right & bottom-left cuts) + kinetic chevron */}
        <polygon points="2.2,2.4 10.6,2.4 13.8,5.6 13.8,13.6 5.4,13.6 2.2,10.4" />
        <path d="M6.4 5.7 9.4 8 6.4 10.3" strokeWidth="1.55" />
      </svg>
    );
  }

  if (kind === "ending") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Double-rimmed climax card with top diamond crest & bold bottom terminal cap */}
        <rect x="2.2" y="3.2" width="11.6" height="10.2" rx="1.8" />
        <path d="M8 1.3 9.7 3.2 8 5.1 6.3 3.2Z" fill="currentColor" stroke="none" />
        <line x1="3.2" y1="11.4" x2="12.8" y2="11.4" strokeWidth="2.1" />
      </svg>
    );
  }

  // Default: Dialogue — rounded RPG card with top-left header notch tab & speech quote cue
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.2 4.4A1.8 1.8 0 0 1 4 2.6h2.7l1.1 1.4H12a1.8 1.8 0 0 1 1.8 1.8v5.8a1.8 1.8 0 0 1-1.8 1.8H4a1.8 1.8 0 0 1-1.8-1.8V4.4Z" />
      <path d="M5.4 7.8h5.2M5.4 10.2h3.1" strokeOpacity="0.82" />
    </svg>
  );
}

export function MoodGlyph({ mood }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {mood === "cold" && (
        <>
          <path d="M8 1.8v12.4M2.6 5l10.8 6M13.4 5 2.6 11" />
          <path d="M6.4 3.2 8 4.8l1.6-1.6M6.4 12.8 8 11.2l1.6 1.6" strokeWidth="1.3" />
        </>
      )}
      {mood === "angry" && <path d="M8 2.2c2.1 2.2 3.8 4 3.8 6.4a3.8 3.8 0 1 1-7.6 0c0-1.6.9-3.1 1.9-4.1.2 1.2.9 1.9 1.6 2.1-.2-1.6.1-3.1.3-4.4Z" />}
      {mood === "tense" && <path d="M1.8 8.5h2.5l1.6-4 2.4 7 1.8-4.5 1.3 1.5h2.8" />}
      {mood === "mysterious" && <path d="M12.6 10.2A5 5 0 0 1 5.8 3.4a5.2 5.2 0 1 0 6.8 6.8Z" />}
      {mood === "hopeful" && <path d="M8 2.2 9.4 6.6 13.8 8 9.4 9.4 8 13.8 6.6 9.4 2.2 8 6.6 6.6 8 2.2Z" />}
      {mood === "melancholic" && <path d="M8 2.4C6 5.3 4.4 7.5 4.4 9.7a3.6 3.6 0 1 0 7.2 0C11.6 7.5 10 5.3 8 2.4Z" />}
      {mood === "urgent" && <path d="M9.2 1.8 3.8 9h4l-1 5.2L12.2 7h-4l1-5.2Z" />}
      {mood === "sarcastic" && <path d="M3 10.2c2.2 1.8 7.8 1.6 10-1.4M5 5.4l1.5 1M11 4.8l-1.5 1.2" />}
      {!MOOD_COLORS[mood] && <circle cx="8" cy="8" r="3" />}
    </svg>
  );
}

/**
 * Lightweight, GPU-friendly inline SVG/CSS living interior mood overlay.
 * Rendered strictly inside .scene-node-shell (z-index: 0, pointer-events: none),
 * with all artistic textures masked toward inner corners and edges so center script text maintains >= 7:1 contrast.
 */
export function NodeMoodAtmosphere({ mood }) {
  const uid = useId().replace(/:/g, "");

  if (!mood || mood === "neutral" || !MOOD_COLORS[mood]) {
    return null;
  }

  return (
    <div className={`node-mood-atmosphere node-mood-atmosphere--${mood}`} aria-hidden="true">
      {/* Subtle edge/corner atmosphere wash */}
      <span className="mood-fx-wash" />

      {mood === "cold" && (
        <>
          {/* Top-right expanded dendritic frost crystals & icy scratch rime */}
          <svg
            className="mood-fx-corner mood-fx-corner--tr mood-cold-frost"
            width="164"
            height="140"
            viewBox="0 0 164 140"
            fill="none"
          >
            <defs>
              <linearGradient id={`cold-tr-${uid}`} x1="164" y1="0" x2="22" y2="122" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                <stop offset="42%" stopColor="#BCE6FF" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#A8DCFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke={`url(#cold-tr-${uid})`} strokeLinecap="round" strokeLinejoin="round">
              {/* Primary crystalline frost tendrils creeping inward */}
              <path d="M164 0 L122 38 L88 50 L54 74" strokeWidth="1.5" />
              <path d="M164 16 L132 28 L108 60 L82 82" strokeWidth="1.25" />
              <path d="M140 0 L124 22 L96 30 L64 22" strokeWidth="1.2" />
              <path d="M164 46 L144 66 L134 96 L114 118" strokeWidth="1.15" />
              {/* Secondary crystalline feather branches */}
              <path d="M122 38 L128 20 M122 38 L104 37 M122 38 L140 50" strokeWidth="1.0" />
              <path d="M88 50 L92 34 M88 50 L72 48 M108 60 L124 68 M108 60 L96 74" strokeWidth="0.9" />
              <path d="M144 66 L156 76 M144 66 L128 62 M134 96 L146 104 M124 22 L114 10" strokeWidth="0.85" />
              {/* Sharp icy glass scratch rime */}
              <path d="M160 6 L108 16 M162 30 L122 82 M132 2 L88 36 M158 58 L116 98" strokeWidth="0.7" strokeOpacity="0.85" />
            </g>
            {/* Crisp white ice highlights & frost glints */}
            <g className="mood-cold-glint" fill="#FFFFFF">
              <path d="M136 18l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" opacity="0.96" />
              <path d="M108 44l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z" opacity="0.82" />
              <circle cx="148" cy="56" r="1.5" opacity="0.9" />
              <circle cx="96" cy="26" r="1.2" opacity="0.75" />
            </g>
          </svg>

          {/* Bottom-left expanded frost tendrils & etched rime */}
          <svg
            className="mood-fx-corner mood-fx-corner--bl mood-cold-frost mood-cold-frost--alt"
            width="154"
            height="130"
            viewBox="0 0 154 130"
            fill="none"
          >
            <defs>
              <linearGradient id={`cold-bl-${uid}`} x1="0" y1="130" x2="134" y2="18" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="46%" stopColor="#BCE6FF" stopOpacity="0.76" />
                <stop offset="100%" stopColor="#A8DCFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke={`url(#cold-bl-${uid})`} strokeLinecap="round" strokeLinejoin="round">
              <path d="M0 130 L40 92 L74 82 L106 58" strokeWidth="1.45" />
              <path d="M0 104 L24 86 L34 56 L54 36" strokeWidth="1.2" />
              <path d="M22 130 L44 110 L78 108 L110 116" strokeWidth="1.1" />
              <path d="M40 92 L36 110 M40 92 L58 96 M24 86 L10 76 M74 82 L66 66" strokeWidth="0.9" />
              <path d="M6 124 L54 74 M2 90 L44 68 M14 128 L66 96" strokeWidth="0.7" strokeOpacity="0.8" />
            </g>
            <g className="mood-cold-glint mood-cold-glint--delayed" fill="#FFFFFF">
              <path d="M28 102l1.3 3.4 3.4 1.3-3.4 1.3-1.3 3.4-1.3-3.4-3.4-1.3 3.4-1.3Z" opacity="0.92" />
              <circle cx="58" cy="86" r="1.35" opacity="0.8" />
            </g>
          </svg>
        </>
      )}

      {mood === "angry" && (
        <>
          {/* Strengthened jagged glowing ember cracks in top-left & bottom-right corners */}
          <svg
            className="mood-fx-corner mood-fx-corner--tl mood-angry-cracks"
            width="148"
            height="126"
            viewBox="0 0 148 126"
            fill="none"
          >
            <defs>
              <linearGradient id={`angry-tl-${uid}`} x1="0" y1="0" x2="128" y2="108" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFB057" stopOpacity="1" />
                <stop offset="44%" stopColor="#F04D4D" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#F04D4D" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke={`url(#angry-tl-${uid})`} strokeLinecap="round" strokeLinejoin="miter">
              <path d="M0 12 L22 19 L32 36 L54 41 L68 60 L90 66" strokeWidth="1.85" />
              <path d="M14 0 L28 16 L50 14 L70 30 L94 28" strokeWidth="1.35" />
              <path d="M32 36 L22 56 L30 78 L16 98" strokeWidth="1.25" />
              <path d="M54 41 L66 24 M22 56 L42 64 M68 60 L56 76" strokeWidth="0.95" />
            </g>
            <path
              d="M0 12 L22 19 L32 36 L54 41 L68 60"
              stroke="#FFE3A8"
              strokeWidth="0.8"
              strokeOpacity="0.9"
              className="mood-angry-vein"
            />
          </svg>

          <svg
            className="mood-fx-corner mood-fx-corner--br mood-angry-cracks"
            width="148"
            height="126"
            viewBox="0 0 148 126"
            fill="none"
          >
            <defs>
              <linearGradient id={`angry-br-${uid}`} x1="148" y1="126" x2="18" y2="18" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFB057" stopOpacity="1" />
                <stop offset="44%" stopColor="#F04D4D" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#F04D4D" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke={`url(#angry-br-${uid})`} strokeLinecap="round" strokeLinejoin="miter">
              <path d="M148 112 L126 102 L114 86 L92 80 L76 62" strokeWidth="1.8" />
              <path d="M128 126 L114 108 L90 112 L72 96" strokeWidth="1.3" />
              <path d="M114 86 L126 64 L118 42" strokeWidth="1.2" />
              <path d="M92 80 L102 64 M114 108 L100 94" strokeWidth="0.9" />
            </g>
            <path
              d="M148 112 L126 102 L114 86 L92 80"
              stroke="#FFE3A8"
              strokeWidth="0.8"
              strokeOpacity="0.88"
              className="mood-angry-vein"
            />
          </svg>

          {/* 6 glowing ember sparks drifting upward along inner margins */}
          <span className="mood-ember-spark mood-ember-spark--1" />
          <span className="mood-ember-spark mood-ember-spark--2" />
          <span className="mood-ember-spark mood-ember-spark--3" />
          <span className="mood-ember-spark mood-ember-spark--4" />
          <span className="mood-ember-spark mood-ember-spark--5" />
          <span className="mood-ember-spark mood-ember-spark--6" />
        </>
      )}

      {mood === "melancholic" && (
        <>
          {/* Subtle watery corner condensation glow & raindrop beads */}
          <span className="mood-rain-condensation mood-rain-condensation--tr" />
          <span className="mood-rain-condensation mood-rain-condensation--bl" />
          {/* Clearly visible falling diagonal rain streaks along top & side glass edges */}
          <div className="mood-rain-field mood-rain-field--tr">
            <span className="mood-rain-streak mood-rain-streak--1" />
            <span className="mood-rain-streak mood-rain-streak--2" />
            <span className="mood-rain-streak mood-rain-streak--3" />
            <span className="mood-rain-streak mood-rain-streak--4" />
            <span className="mood-rain-streak mood-rain-streak--8" />
            <span className="mood-rain-streak mood-rain-streak--9" />
          </div>
          <div className="mood-rain-field mood-rain-field--bl">
            <span className="mood-rain-streak mood-rain-streak--5" />
            <span className="mood-rain-streak mood-rain-streak--6" />
            <span className="mood-rain-streak mood-rain-streak--7" />
            <span className="mood-rain-streak mood-rain-streak--10" />
            <span className="mood-rain-streak mood-rain-streak--11" />
          </div>
          {/* Tiny glistening glass condensation beads */}
          <span className="mood-rain-bead mood-rain-bead--1" />
          <span className="mood-rain-bead mood-rain-bead--2" />
          <span className="mood-rain-bead mood-rain-bead--3" />
          <span className="mood-rain-bead mood-rain-bead--4" />
        </>
      )}

      {mood === "tense" && (
        <>
          {/* Crisp burnt-orange micro-scanline diagonal hatching tucked in TL & BR corners */}
          <svg className="mood-fx-corner mood-fx-corner--tl" width="136" height="116" viewBox="0 0 136 116">
            <defs>
              <pattern
                id={`tense-hatch-tl-${uid}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <line x1="0" y1="0" x2="0" y2="6" stroke="#F07B3F" strokeWidth="1.55" strokeOpacity="0.72" />
              </pattern>
              <radialGradient id={`tense-mask-tl-${uid}`} cx="0%" cy="0%" r="92%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="68%" stopColor="white" stopOpacity="0.58" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id={`tense-m-tl-${uid}`}>
                <rect width="136" height="116" fill={`url(#tense-mask-tl-${uid})`} />
              </mask>
            </defs>
            <rect width="136" height="116" fill={`url(#tense-hatch-tl-${uid})`} mask={`url(#tense-m-tl-${uid})`} />
          </svg>

          <svg className="mood-fx-corner mood-fx-corner--br" width="136" height="116" viewBox="0 0 136 116">
            <defs>
              <pattern
                id={`tense-hatch-br-${uid}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <line x1="0" y1="0" x2="0" y2="6" stroke="#F07B3F" strokeWidth="1.55" strokeOpacity="0.68" />
              </pattern>
              <radialGradient id={`tense-mask-br-${uid}`} cx="100%" cy="100%" r="92%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="68%" stopColor="white" stopOpacity="0.58" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id={`tense-m-br-${uid}`}>
                <rect width="136" height="116" fill={`url(#tense-mask-br-${uid})`} />
              </mask>
            </defs>
            <rect width="136" height="116" fill={`url(#tense-hatch-br-${uid})`} mask={`url(#tense-m-br-${uid})`} />
          </svg>

          {/* Noticeable restrained heartbeat edge pressure pulse */}
          <span className="mood-tense-pulse" />
        </>
      )}

      {mood === "mysterious" && (
        <>
          {/* Rich drifting deep-violet corner nebula mist clouds */}
          <span className="mood-nebula-mist mood-nebula-mist--tr" />
          <span className="mood-nebula-mist mood-nebula-mist--bl" />
          <span className="mood-nebula-mist mood-nebula-mist--core" />
          {/* Brighter pinpoint pale-violet starlight dust motes gleaming in the corners */}
          <span className="mood-star-mote mood-star-mote--1" />
          <span className="mood-star-mote mood-star-mote--2" />
          <span className="mood-star-mote mood-star-mote--3" />
          <span className="mood-star-mote mood-star-mote--4" />
          <span className="mood-star-mote mood-star-mote--5" />
          <span className="mood-star-mote mood-star-mote--6" />
          <span className="mood-star-mote mood-star-mote--7" />
        </>
      )}

      {mood === "hopeful" && (
        <>
          {/* Strengthened warm emerald-gold angled dawn light shafts from top-left corner */}
          <span className="mood-hopeful-shaft" />
          <span className="mood-hopeful-shaft mood-hopeful-shaft--secondary" />
          {/* 5 warm slow-rising light motes */}
          <span className="mood-hopeful-mote mood-hopeful-mote--1" />
          <span className="mood-hopeful-mote mood-hopeful-mote--2" />
          <span className="mood-hopeful-mote mood-hopeful-mote--3" />
          <span className="mood-hopeful-mote mood-hopeful-mote--4" />
          <span className="mood-hopeful-mote mood-hopeful-mote--5" />
        </>
      )}

      {mood === "urgent" && (
        <>
          {/* High-contrast coral interior corner pulse brackets */}
          <svg className="mood-fx-corner mood-fx-corner--tl mood-urgent-bracket" width="38" height="38" viewBox="0 0 38 38" fill="none">
            <path d="M5 22V5h17" stroke="#FF6B4A" strokeWidth="2.15" strokeLinecap="square" />
            <path d="M10 17V10h7" stroke="#FFB39E" strokeWidth="1.2" strokeOpacity="0.85" />
          </svg>
          <svg className="mood-fx-corner mood-fx-corner--tr mood-urgent-bracket" width="38" height="38" viewBox="0 0 38 38" fill="none">
            <path d="M16 5h17v17" stroke="#FF6B4A" strokeWidth="2.15" strokeLinecap="square" />
            <path d="M21 10h7v7" stroke="#FFB39E" strokeWidth="1.15" strokeOpacity="0.72" />
          </svg>
          <svg className="mood-fx-corner mood-fx-corner--bl mood-urgent-bracket" width="38" height="38" viewBox="0 0 38 38" fill="none">
            <path d="M5 16v17h17" stroke="#FF6B4A" strokeWidth="2.15" strokeLinecap="square" />
            <path d="M10 21v7h7" stroke="#FFB39E" strokeWidth="1.15" strokeOpacity="0.72" />
          </svg>
          <svg className="mood-fx-corner mood-fx-corner--br mood-urgent-bracket" width="38" height="38" viewBox="0 0 38 38" fill="none">
            <path d="M33 16v17H16" stroke="#FF6B4A" strokeWidth="2.15" strokeLinecap="square" />
            <path d="M28 21v7h-7" stroke="#FFB39E" strokeWidth="1.2" strokeOpacity="0.85" />
          </svg>
          <span className="mood-urgent-pulse" />
        </>
      )}

      {mood === "sarcastic" && (
        <>
          {/* High-contrast tilted chartreuse halftone dot shading in BR & TL corners */}
          <svg className="mood-fx-corner mood-fx-corner--br" width="142" height="122" viewBox="0 0 142 122">
            <defs>
              <pattern
                id={`sarcastic-dots-br-${uid}`}
                width="7.5"
                height="7.5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-14)"
              >
                <circle cx="3" cy="3" r="1.45" fill="#94D15A" fillOpacity="0.72" />
              </pattern>
              <radialGradient id={`sarcastic-mask-br-${uid}`} cx="100%" cy="100%" r="88%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="62%" stopColor="white" stopOpacity="0.56" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id={`sarcastic-m-br-${uid}`}>
                <rect width="142" height="122" fill={`url(#sarcastic-mask-br-${uid})`} />
              </mask>
            </defs>
            <rect width="142" height="122" fill={`url(#sarcastic-dots-br-${uid})`} mask={`url(#sarcastic-m-br-${uid})`} />
          </svg>

          <svg className="mood-fx-corner mood-fx-corner--tl" width="124" height="104" viewBox="0 0 124 104">
            <defs>
              <pattern
                id={`sarcastic-dots-tl-${uid}`}
                width="7.5"
                height="7.5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-14)"
              >
                <circle cx="3" cy="3" r="1.35" fill="#94D15A" fillOpacity="0.62" />
              </pattern>
              <radialGradient id={`sarcastic-mask-tl-${uid}`} cx="0%" cy="0%" r="88%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="58%" stopColor="white" stopOpacity="0.48" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id={`sarcastic-m-tl-${uid}`}>
                <rect width="124" height="104" fill={`url(#sarcastic-mask-tl-${uid})`} />
              </mask>
            </defs>
            <rect width="124" height="104" fill={`url(#sarcastic-dots-tl-${uid})`} mask={`url(#sarcastic-m-tl-${uid})`} />
          </svg>

          {/* Crisp dry diagonal ink sheen */}
          <span className="mood-sarcastic-sheen" />
        </>
      )}

      {/* Dark legible center zone scrim so body text always maintains >= 7:1 contrast */}
      <span className="node-mood-scrim" />
    </div>
  );
}

/**
 * Razor-sharp pixel-matched SVG chamfer border + angled chevron ticks for Action nodes.
 */
function ActionChamferFrame({ width, height, selected }) {
  const uid = useId().replace(/:/g, "");
  const w = Math.max(120, Math.round(width || 320));
  const h = Math.max(80, Math.round(height || 180));
  const c = 16;
  const pad = 0.75;
  const outerPts = `${pad},${pad} ${w - c},${pad} ${w - pad},${c} ${w - pad},${h - pad} ${c},${h - pad} ${pad},${h - c}`;
  const innerPad = 3.25;
  const innerC = c + 1;
  const innerPts = `${innerPad},${innerPad} ${w - innerC},${innerPad} ${w - innerPad},${innerC} ${w - innerPad},${h - innerPad} ${innerC},${h - innerPad} ${innerPad},${h - innerC}`;

  return (
    <svg
      className="scene-action-frame-svg"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`action-bevel-${uid}`} x1="0" y1="0" x2={w} y2={h} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--kind-action)" stopOpacity={selected ? "1" : "0.86"} />
          <stop offset="48%" stopColor="var(--kind-action)" stopOpacity={selected ? "0.82" : "0.45"} />
          <stop offset="100%" stopColor="var(--kind-action)" stopOpacity={selected ? "1" : "0.78"} />
        </linearGradient>
      </defs>
      {/* Subtle tactical inner rule */}
      <polygon
        points={innerPts}
        stroke="var(--kind-action)"
        strokeWidth="0.75"
        strokeOpacity={selected ? "0.34" : "0.16"}
      />
      {/* Main razor-sharp chamfer perimeter */}
      <polygon
        points={outerPts}
        stroke={`url(#action-bevel-${uid})`}
        strokeWidth={selected ? "2" : "1.5"}
        strokeLinejoin="miter"
      />
      {/* Bright diagonal bevel accents on both chamfer edges */}
      <line
        x1={w - c}
        y1={pad}
        x2={w - pad}
        y2={c}
        stroke="var(--kind-action)"
        strokeWidth="2.2"
        strokeOpacity="0.95"
      />
      <line
        x1={pad}
        y1={h - c}
        x2={c}
        y2={h - pad}
        stroke="var(--kind-action)"
        strokeWidth="2.2"
        strokeOpacity="0.95"
      />
      {/* Subtle angled chevron ticks along the top edge */}
      <g
        className="scene-action-chevrons"
        stroke="var(--kind-action)"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.72"
      >
        <path d={`M${w - 46} 3.2 l3 2.5 -3 2.5`} />
        <path d={`M${w - 39} 3.2 l3 2.5 -3 2.5`} />
        <path d={`M${w - 32} 3.2 l3 2.5 -3 2.5`} />
      </g>
      {selected && (
        <polygon
          className="scene-action-selected-gleam"
          points={outerPts}
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeDasharray="48 920"
        />
      )}
    </svg>
  );
}

/**
 * Node Type Silhouette Hardware Chrome:
 * Owns the physical silhouette, outer frame geometry, tabs, spines, folds, chamfers, and finale seals.
 */
export function NodeSilhouetteChrome({ kind, selected, isAngry, actionDims }) {
  return (
    <div className="scene-node-chrome" aria-hidden="true">
      {/* Angry-only warm outer-edge heat pulse (never erases type silhouette) */}
      {isAngry && <span className="scene-node-angry-heat" />}

      {kind === "dialogue" && (
        <>
          {/* Protruding top-left brass/amber header notch tab */}
          <span className="scene-dialogue-tab">
            <span className="scene-dialogue-tab-pip" />
            <span className="scene-dialogue-tab-bar" />
          </span>
          {/* Crisp amber frame + top specular bevel + 4 tiny amber corner ticks */}
          <span className="scene-dialogue-frame" />
          <span className="scene-dialogue-tick scene-dialogue-tick--tl" />
          <span className="scene-dialogue-tick scene-dialogue-tick--tr" />
          <span className="scene-dialogue-tick scene-dialogue-tick--bl" />
          <span className="scene-dialogue-tick scene-dialogue-tick--br" />
        </>
      )}

      {kind === "narration" && (
        <>
          {/* Full-height 4px double-ruled vertical left book-spine rail */}
          <span className="scene-narration-spine" />
          {/* Editorial perimeter border with top-right folded-page bevel */}
          <span className="scene-narration-frame" />
          <svg
            className="scene-narration-fold"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
          >
            {/* Folded dog-ear triangle flap */}
            <path d="M1 1 L19 19 L1 19 Z" className="scene-narration-fold-flap" />
            {/* Crisp diagonal cut crease */}
            <path d="M1 1 L19 19" stroke="var(--kind-narration)" strokeWidth="1.45" />
            <path d="M1 1 L1 19 L19 19" stroke="var(--kind-narration)" strokeWidth="1.05" strokeOpacity="0.65" />
          </svg>
        </>
      )}

      {kind === "action" && (
        <ActionChamferFrame
          width={actionDims.w}
          height={actionDims.h}
          selected={selected}
        />
      )}

      {kind === "ending" && (
        <>
          {/* Distinct double-rimmed outer architectural frame */}
          <span className="scene-ending-outer-rim" />
          <span className="scene-ending-inner-rim" />
          {/* Centered crimson finale seal tab perched on top rim */}
          <span className="scene-ending-seal">
            <span className="scene-ending-seal-diamond" />
            <span className="scene-ending-seal-text">FINALE</span>
          </span>
          {/* Bold flat terminal cap bar at bottom edge */}
          <span className="scene-ending-cap" />
        </>
      )}

      {selected && kind !== "action" && <span className="scene-selected-gleam" />}
    </div>
  );
}

export default function DialogueNode({ id, data, selected }) {
  const updateNodeInternals = useUpdateNodeInternals();
  const rootRef = useRef(null);
  const [showAllBeats, setShowAllBeats] = useState(false);
  const [hoveredPort, setHoveredPort] = useState(null);
  const [actionDims, setActionDims] = useState({ w: 320, h: 180 });
  const hoverCloseTimerRef = useRef(null);

  const openSpawnPort = useCallback((portKey) => {
    clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = null;
    setHoveredPort(portKey);
  }, []);

  const scheduleCloseSpawn = useCallback(() => {
    clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = setTimeout(() => {
      setHoveredPort(null);
    }, 170);
  }, []);

  const closeSpawnImmediately = useCallback(() => {
    clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = null;
    setHoveredPort(null);
  }, []);

  useEffect(() => {
    return () => clearTimeout(hoverCloseTimerRef.current);
  }, []);

  const beats = getNodeBeats(data);
  const visibleBeats = showAllBeats ? beats : beats.slice(0, PREVIEW_LIMIT);
  const hiddenBeatCount = Math.max(0, beats.length - PREVIEW_LIMIT);
  const castList = data._cast || [];

  const choices = data.choices || [];
  const tags = data.tags || [];
  const kind = KIND_META[data.kind] || KIND_META.dialogue;
  const kindKey = kind.key;
  const moodKey = (data.mood || "").trim().toLowerCase();
  const moodColor = MOOD_COLORS[moodKey] || "";
  const isEnding = kindKey === "ending";
  const isCollapsed = Boolean(data.collapsed);
  const descendantCount = data.descendantCount || 0;
  const hasChildren = descendantCount > 0;
  const leadSpeaker = getNodeLeadSpeaker(data);

  // Measure Action node box strictly when kind === "action" so diagonal SVG border stays razor-sharp at any height
  useLayoutEffect(() => {
    if (kindKey !== "action") return;
    const el = rootRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.offsetWidth || 320;
      const h = el.offsetHeight || 180;
      setActionDims((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [kindKey, beats.length, showAllBeats, choices.length, data.image, data.notes, isCollapsed]);

  useEffect(() => {
    updateNodeInternals(id);
  }, [id, beats.length, showAllBeats, choices.length, kindKey, data.image, isCollapsed, updateNodeInternals]);

  const cardClasses = [
    "scene-node",
    "story-node",
    "has-sheen",
    selected ? "is-selected" : "",
    isCollapsed && hasChildren ? "is-collapsed-stack" : "",
    data.searchMatch ? "is-search-match" : "",
    data.searchActive ? "is-search-active" : "",
    data.searchDimmed ? "is-search-dimmed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={rootRef}
      className={cardClasses}
      data-node-type={kindKey}
      data-mood={moodColor ? moodKey : undefined}
      style={{
        "--node-kind-color": kind.color,
        ...(moodColor ? { "--mood-color": moodColor } : {}),
      }}
      onMouseMove={handleSheenMove}
    >
      {/* Clipped inner background surface + living mood atmosphere + pointer sheen */}
      <div className="scene-node-shell-wrap" aria-hidden="true">
        <div className="scene-node-shell">
          <div className="scene-node-surface" />
          <NodeMoodAtmosphere mood={moodKey} />
          <span className="card-sheen" />
        </div>
      </div>

      {/* Node Type hardware silhouette chrome (tabs, spines, folds, chamfers, finale seal) */}
      <NodeSilhouetteChrome
        kind={kindKey}
        selected={selected}
        isAngry={moodKey === "angry"}
        actionDims={actionDims}
      />

      {/* Incoming wire anchor (Left — Horizontal Flow, strictly unclipped & interactive) */}
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={true}
        className="node-handle node-handle-target"
      />

      {/* Foreground interactive content (overflow: visible so choice handles & flyouts never clip) */}
      <div className="scene-node-content">
        {/* Optional Scene Artwork / Game Screenshot Banner */}
        {data.image && (
          <div className="node-banner">
            <img
              src={data.image}
              alt={data.title || data.speaker || "Scene preview"}
            />
            {data.mood && (
              <span className={`node-banner-mood ${moodColor ? "has-mood-color" : ""}`.trim()}>
                <MoodGlyph mood={moodKey} />
                <span>{data.mood}</span>
              </span>
            )}
          </div>
        )}

        {/* Header: Avatar + Scene Title / Lead Speaker + Silhouette Kind Cue & Mood Chip */}
        <div className="node-header">
          <div className="node-header-lead">
            {data.castAvatar ? (
              <img
                src={data.castAvatar}
                alt={data.speaker || "Speaker"}
                className="node-avatar"
                style={{ borderColor: data.castColor || "var(--border-strong)" }}
              />
            ) : data.castColor ? (
              <span
                className="node-avatar node-avatar-fallback"
                style={{
                  borderColor: data.castColor,
                  color: data.castColor,
                }}
              >
                {(data.speaker || "?").charAt(0).toUpperCase()}
              </span>
            ) : null}

            <div className="node-title-block">
              <div className="node-title">{data.title || leadSpeaker}</div>
              {data.title && (
                <div className="node-subtitle">
                  {beats.length} {beats.length === 1 ? "line" : "lines"}
                </div>
              )}
            </div>
          </div>

          <div className="node-header-meta">
            {!data.title && beats.length > 1 && (
              <span className="node-meta-text">{beats.length}×</span>
            )}
            {!data.image && data.mood && (
              <span className={`node-mood-pill ${moodColor ? "has-mood-color" : ""}`.trim()}>
                <MoodGlyph mood={moodKey} />
                <span>{data.mood}</span>
              </span>
            )}
            <span className="node-kind-cue">
              <span className="node-kind-glyph" style={{ color: kind.color }}>
                <NodeKindGlyph kind={kindKey} size={13} />
              </span>
              <span>{kind.label}</span>
            </span>
          </div>
        </div>

        {/* Location & Audio Cue Strip */}
        {(data.location || data.audioCue) && (
          <div className="node-cue-strip">
            {data.location && (
              <span className="node-cue-item">
                <IconMapPin />
                <span>{data.location}</span>
              </span>
            )}
            {data.audioCue && (
              <span className="node-cue-item">
                <IconVolume />
                <span>{data.audioCue}</span>
              </span>
            )}
          </div>
        )}

        {/* Multi-Line Script Body */}
        <div className="beat-stack">
          {visibleBeats.length === 0 ? (
            <div className="beat-empty">Add a script line</div>
          ) : (
            visibleBeats.map((beat) => {
              const bMeta = BEAT_TYPE_MAP[beat.type] || BEAT_TYPE_MAP.dialogue;
              const char = findCastForBeat(beat, castList);
              const speakerColor = char?.color || bMeta.color;

              if (beat.type === "action") {
                return (
                  <div key={beat.id} className="beat-item beat-action">
                    {beat.text || "Stage direction"}
                  </div>
                );
              }

              if (beat.type === "sfx") {
                return (
                  <div key={beat.id} className="beat-item beat-sfx">
                    <span className="beat-sfx-label">SFX</span>
                    <span>{beat.text || "Sound cue"}</span>
                  </div>
                );
              }

              if (beat.type === "ui") {
                return (
                  <div key={beat.id} className="beat-item beat-ui">
                    <div className="beat-ui-header">
                      <span>{beat.speaker || "UI"}</span>
                      {beat.delivery && (
                        <span className="beat-ui-delivery">· {beat.delivery}</span>
                      )}
                    </div>
                    <div>{beat.text || "Message text"}</div>
                  </div>
                );
              }

              if (beat.type === "thought") {
                return (
                  <div key={beat.id} className="beat-item beat-thought">
                    <div className="beat-speaker-line">
                      <span className="beat-speaker-name">
                        <span className="speaker-tick" style={{ background: speakerColor }} />
                        <span>{beat.speaker || "Inner thought"}</span>
                      </span>
                      <span className="beat-delivery">
                        {beat.delivery || "thinking"}
                      </span>
                    </div>
                    <div>{beat.text || "..."}</div>
                  </div>
                );
              }

              // Default: Spoken Dialogue
              return (
                <div key={beat.id} className="beat-item">
                  <div className="beat-speaker-line">
                    <span className="beat-speaker-name">
                      <span className="speaker-tick" style={{ background: speakerColor }} />
                      <span>{beat.speaker || "Character"}</span>
                    </span>
                    {beat.delivery && (
                      <span className="beat-delivery">{beat.delivery}</span>
                    )}
                  </div>
                  <div>{beat.text || "..."}</div>
                </div>
              );
            })
          )}

          {hiddenBeatCount > 0 && (
            <button
              type="button"
              className="nodrag nopan beat-expand-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setShowAllBeats((prev) => !prev);
              }}
            >
              {showAllBeats ? <IconChevronUp /> : <IconChevronDown />}
              <span>
                {showAllBeats
                  ? "Show compact preview"
                  : `${hiddenBeatCount} more ${hiddenBeatCount === 1 ? "line" : "lines"}`}
              </span>
            </button>
          )}
        </div>

        {/* Tags & Director Note */}
        {(tags.length > 0 || data.notes) && (
          <div className="node-meta-section">
            {tags.length > 0 && (
              <div className="node-tag-list">
                {tags.map((tag, idx) => (
                  <span key={`${tag}-${idx}`} className="node-tag">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {data.notes && (
              <div className="node-director-note">
                <IconNote />
                <span className="node-director-note-text">{data.notes}</span>
              </div>
            )}
          </div>
        )}

        {/* Branching Choices OR Ending Terminal Bar */}
        {choices.length > 0 ? (
          <div className="node-choices">
            {choices.map((choice) => {
              const isPortOpen = hoveredPort === choice.id;
              return (
                <div key={choice.id} className="node-choice-row">
                  <span className="node-choice-icon">
                    <IconCornerDownRight />
                  </span>
                  <span>{choice.text || "Empty choice"}</span>
                  {choice.condition && (
                    <span className="node-choice-condition">{choice.condition}</span>
                  )}
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={choice.id}
                    isConnectable={true}
                    className={`node-handle node-handle-choice ${isPortOpen ? "is-spawn-hovered" : ""}`.trim()}
                    onMouseEnter={() => openSpawnPort(choice.id)}
                    onMouseLeave={scheduleCloseSpawn}
                    onMouseDown={closeSpawnImmediately}
                  />
                  <div
                    className={`nodrag nopan node-spawn-flyout node-spawn-flyout--choice ${isPortOpen ? "is-open" : ""}`.trim()}
                    onMouseEnter={() => openSpawnPort(choice.id)}
                    onMouseLeave={scheduleCloseSpawn}
                  >
                    <span className="node-spawn-stub" aria-hidden="true" />
                    <button
                      type="button"
                      className="nodrag nopan node-spawn-pill t-press"
                      tabIndex={isPortOpen ? 0 : -1}
                      aria-label={`Add connected scene for ${choice.text || "choice"}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeSpawnImmediately();
                        data.onQuickAddConnected?.(id, choice.id);
                      }}
                    >
                      <IconPlus size={13} />
                      <span>Add scene</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : isEnding ? (
          <div className="node-ending-bar">
            <IconSquareStop />
            <span>End of branch</span>
          </div>
        ) : null}

        {/* Mindmap Branch Collapse / Expand Bar */}
        {hasChildren && (
          <div className={`node-collapse-bar ${isCollapsed ? "is-collapsed" : ""}`}>
            <button
              type="button"
              className={`nodrag nopan node-collapse-btn t-press ${isCollapsed ? "is-collapsed" : ""}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                data.onToggleCollapse?.(id);
              }}
            >
              <IconSwap
                state={isCollapsed ? "b" : "a"}
                iconA={<IconChevronDown />}
                iconB={<IconChevronRight />}
              />
              <TextSwap
                text={
                  isCollapsed
                    ? `Expand (${descendantCount})`
                    : `Collapse (${descendantCount})`
                }
              />
            </button>
          </div>
        )}
      </div>

      {/* Linear Right Source Handle + Hover-to-Spawn Flyout (direct children of .scene-node, strictly unclipped) */}
      {choices.length === 0 && !isEnding && (
        <>
          <Handle
            type="source"
            position={Position.Right}
            isConnectable={true}
            className={`node-handle node-handle-source ${hoveredPort === "default" ? "is-spawn-hovered" : ""}`.trim()}
            onMouseEnter={() => openSpawnPort("default")}
            onMouseLeave={scheduleCloseSpawn}
            onMouseDown={closeSpawnImmediately}
          />
          <div
            className={`nodrag nopan node-spawn-flyout ${hoveredPort === "default" ? "is-open" : ""}`.trim()}
            onMouseEnter={() => openSpawnPort("default")}
            onMouseLeave={scheduleCloseSpawn}
          >
            <span className="node-spawn-stub" aria-hidden="true" />
            <button
              type="button"
              className="nodrag nopan node-spawn-pill t-press"
              tabIndex={hoveredPort === "default" ? 0 : -1}
              aria-label="Add connected scene"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                closeSpawnImmediately();
                data.onQuickAddConnected?.(id, null);
              }}
            >
              <IconPlus size={13} />
              <span>Add scene</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
