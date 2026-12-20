import { useEffect, useMemo, useRef, useState } from "react";
import { THEMES } from "./themes";
import ThemePicker from "./ThemePicker";
import BackstageStage from "./BackstageStage";
import {
  BrandMark,
  IconArrowRight,
  IconCheck,
  IconLayoutTree,
  IconPlay,
  IconRotateCcw,
  IconSearch,
  IconUsers,
} from "./Icons";
import {
  ElasticSegmentedTabs,
  ExpandableSearch,
  HoldToConfirmButton,
  MagneticButton,
  MorphSaveButton,
  TextSwap,
} from "./MotionPrimitives";
import { handleSheenMove, prefersReducedMotion } from "./motionUtils";

const BEAT_EXPLORER_TABS = [
  { id: "dialogue", label: "Dialogue" },
  { id: "thought", label: "Thought" },
  { id: "action", label: "Action" },
  { id: "sfx", label: "SFX" },
  { id: "ui", label: "UI" },
];

const BEAT_SAMPLES = {
  dialogue: {
    sceneTitle: "Case #04 · Apartment 3B",
    kindLabel: "Dialogue",
    kindColor: "var(--kind-dialogue)",
    caption: "Speaker color bar, delivery note, and synced Cast Manager portrait.",
  },
  thought: {
    sceneTitle: "Thread Match · Two Hands",
    kindLabel: "Thought",
    kindColor: "var(--kind-narration)",
    caption: "Internal character reasoning styled apart from spoken lines.",
  },
  action: {
    sceneTitle: "Case #04 · Apartment 3B",
    kindLabel: "Action",
    kindColor: "var(--kind-action)",
    caption: "Scene descriptions, clues, and camera blocking right beside the dialogue.",
  },
  sfx: {
    sceneTitle: "Thread Match · Two Hands",
    kindLabel: "SFX",
    kindColor: "var(--kind-action)",
    caption: "Monospace audio cues ready for sound implementation.",
  },
  ui: {
    sceneTitle: "Voicemail · 02:14 AM",
    kindLabel: "UI",
    kindColor: "var(--accent)",
    caption: "Case board threads, evidence tags, and HUD notifications inline.",
  },
};

const FILTER_DEMO_SCENES = [
  { id: "s1", title: "Case #04 · Apartment 3B", kind: "Investigation", color: "var(--kind-narration)", meta: "Act I · 2 choices" },
  { id: "s2", title: "Thread Match · Two Hands", kind: "Deduction", color: "var(--kind-action)", meta: "Thread branch" },
  { id: "s3", title: "Voicemail · 02:14 AM", kind: "Dialogue", color: "var(--kind-dialogue)", meta: "Audio branch" },
  { id: "s4", title: "Central Station · Platform 4", kind: "Investigation", color: "var(--accent)", meta: "Act I · Lead" },
];

const STUDIO_SHORTCUTS = [
  { id: "new-scene", label: "New scene card", keys: ["N"], feedback: "Creates a new scene card on the canvas" },
  { id: "save", label: "Save story graph", keys: ["Ctrl", "S"], feedback: "Saves the current graph to your project" },
  { id: "undo", label: "Undo last edit", keys: ["Ctrl", "Z"], feedback: "Steps back through recent node and wire changes" },
  { id: "fit", label: "Fit canvas to view", keys: ["F"], feedback: "Frames all visible scene cards inside the viewport" },
];

const ARCHITECTURE_PILLARS = [
  {
    id: "graph",
    icon: "layout",
    title: "Horizontal node graph & auto-arrange",
    desc: "Lay out branching acts left to right with curved choice wires and a single button to tidy overlapping cards.",
    meta: "Left-to-right tree layout",
  },
  {
    id: "cast",
    icon: "users",
    title: "Cast roster & speaker color bars",
    desc: "Store each character's name, portrait, and accent color once so every dialogue beat stays consistent.",
    meta: "Shared project cast",
  },
  {
    id: "fold",
    icon: "search",
    title: "Branch folding & quick node search",
    desc: "Collapse finished sub-branches to clear screen space, or search by scene title or line to jump directly to a node.",
    meta: "Subtree collapse · Search pan",
  },
  {
    id: "sync",
    icon: "play",
    title: "Guest Sandbox & account sync",
    desc: "Start editing in Guest Sandbox with no sign-up, or create an account to save multiple scripts on the server.",
    meta: "Local sandbox · Cloud save",
  },
];

// Clean night-sky starfield coordinates (pinpoint 1px-2px stars; zero rings or ovals)
const SKY_STARS = [
  { x: 84, y: 76, r: 1.3, fill: "#E6EEFF", o: 0.52 },
  { x: 172, y: 148, r: 1.0, fill: "#F6F3EC", o: 0.34 },
  { x: 268, y: 92, r: 1.5, fill: "#F0B94B", o: 0.54 },
  { x: 392, y: 164, r: 1.0, fill: "#C8DCFF", o: 0.36 },
  { x: 518, y: 68, r: 1.2, fill: "#E6EEFF", o: 0.42 },
  { x: 656, y: 132, r: 0.9, fill: "#F6F3EC", o: 0.3 },
  { x: 814, y: 82, r: 1.4, fill: "#C8DCFF", o: 0.46 },
  { x: 952, y: 144, r: 1.6, fill: "#F0B94B", o: 0.52 },
  { x: 1094, y: 78, r: 1.1, fill: "#E6EEFF", o: 0.44 },
  { x: 1246, y: 126, r: 1.4, fill: "#F6F3EC", o: 0.48 },
  { x: 1364, y: 184, r: 1.0, fill: "#C8DCFF", o: 0.36 },
  { x: 112, y: 312, r: 1.2, fill: "#C8DCFF", o: 0.4 },
  { x: 236, y: 424, r: 1.1, fill: "#F6F3EC", o: 0.32 },
  { x: 1296, y: 356, r: 1.5, fill: "#F0B94B", o: 0.46 },
  { x: 1388, y: 492, r: 1.1, fill: "#E6EEFF", o: 0.38 },
  { x: 64, y: 628, r: 1.4, fill: "#F0B94B", o: 0.44 },
  { x: 194, y: 742, r: 1.0, fill: "#C8DCFF", o: 0.34 },
  { x: 1218, y: 716, r: 1.2, fill: "#E6EEFF", o: 0.4 },
  { x: 1348, y: 842, r: 1.4, fill: "#F6F3EC", o: 0.38 },
  { x: 136, y: 984, r: 1.2, fill: "#E6EEFF", o: 0.42 },
  { x: 312, y: 1096, r: 1.0, fill: "#C8DCFF", o: 0.32 },
  { x: 1142, y: 1038, r: 1.5, fill: "#F0B94B", o: 0.46 },
  { x: 1326, y: 1184, r: 1.1, fill: "#C8DCFF", o: 0.38 },
  { x: 92, y: 1320, r: 1.3, fill: "#F6F3EC", o: 0.38 },
  { x: 248, y: 1456, r: 1.5, fill: "#F0B94B", o: 0.44 },
  { x: 1264, y: 1412, r: 1.2, fill: "#E6EEFF", o: 0.4 },
  { x: 1372, y: 1598, r: 1.0, fill: "#C8DCFF", o: 0.34 },
  { x: 142, y: 1742, r: 1.2, fill: "#C8DCFF", o: 0.38 },
  { x: 1186, y: 1796, r: 1.4, fill: "#F0B94B", o: 0.44 },
  { x: 1338, y: 1924, r: 1.1, fill: "#E6EEFF", o: 0.36 },
  { x: 96, y: 2068, r: 1.4, fill: "#F0B94B", o: 0.42 },
  { x: 278, y: 2196, r: 1.0, fill: "#E6EEFF", o: 0.34 },
  { x: 1228, y: 2144, r: 1.2, fill: "#C8DCFF", o: 0.38 },
  { x: 1362, y: 2292, r: 1.3, fill: "#F6F3EC", o: 0.36 },
];

function useScrollReveal(threshold = 0.12) {
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(
    () =>
      typeof window === "undefined" ||
      prefersReducedMotion() ||
      typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    if (revealed) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin: "0px 0px -44px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [revealed, threshold]);

  return [ref, revealed];
}

function SlicedHeading({ text, as = "h2", className = "" }) {
  const Tag = as;
  const words = text.split(" ");
  return (
    <Tag className={`hp-sliced-heading ${className}`.trim()} aria-label={text}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="hp-slice-mask" aria-hidden="true">
          <span className="hp-slice-word" style={{ "--word-i": idx }}>
            {word}
            {idx < words.length - 1 ? "\u00A0" : ""}
          </span>
        </span>
      ))}
    </Tag>
  );
}

/**
 * Coherent night-sky starfield layered behind the default Sceneplot ("folio") homepage.
 * Delicate pinpoint stars, a handful of crisp 4-point star glints, and 3 faint straight constellation hairlines.
 */
function NightSkyBackdrop() {
  return (
    <div className="night-sky-backdrop" aria-hidden="true">
      <svg
        className="night-sky-svg"
        viewBox="0 0 1440 2400"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
      >
        {/* Three ultra-faint straight constellation hairlines */}
        <g stroke="#C8DCFF" strokeOpacity="0.055" strokeWidth="0.9">
          <path d="M84 76 L172 148 L268 92" />
          <path d="M1094 78 L1246 126 L1296 356" />
        </g>
        <path
          d="M1142 1038 L1264 1412 L1186 1796"
          stroke="#F0B94B"
          strokeOpacity="0.055"
          strokeWidth="0.9"
        />

        {/* Pinpoint starfield */}
        {SKY_STARS.map((s, idx) => (
          <circle key={idx} cx={s.x} cy={s.y} r={s.r} fill={s.fill} fillOpacity={s.o} />
        ))}

        {/* Crisp tiny 4-point star glints */}
        <g fill="#F0B94B" fillOpacity="0.45">
          <path d="M268 85 L269.4 90.6 L275 92 L269.4 93.4 L268 99 L266.6 93.4 L261 92 L266.6 90.6 Z" />
          <path d="M952 137 L953.4 142.6 L959 144 L953.4 145.4 L952 151 L950.6 145.4 L945 144 L950.6 142.6 Z" />
          <path d="M1142 1031 L1143.4 1036.6 L1149 1038 L1143.4 1039.4 L1142 1045 L1140.6 1039.4 L1135 1038 L1140.6 1036.6 Z" />
          <path d="M248 1449 L249.4 1454.6 L255 1456 L249.4 1457.4 L248 1463 L246.6 1457.4 L241 1456 L246.6 1454.6 Z" />
        </g>
        <g fill="#E6EEFF" fillOpacity="0.38">
          <path d="M1246 120 L1247.2 124.8 L1252 126 L1247.2 127.2 L1246 132 L1244.8 127.2 L1240 126 L1244.8 124.8 Z" />
          <path d="M136 978 L137.2 982.8 L142 984 L137.2 985.2 L136 990 L134.8 985.2 L130 984 L134.8 982.8 Z" />
          <path d="M1228 2138 L1229.2 2142.8 L1234 2144 L1229.2 2145.2 L1228 2150 L1226.8 2145.2 L1222 2144 L1226.8 2142.8 Z" />
        </g>
      </svg>
      <div className="night-sky-grain" />
    </div>
  );
}

function SectionWireConnector({ revealed }) {
  return (
    <div className={`hp-section-connector ${revealed ? "is-drawn" : ""}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 120 56" width="120" height="56" fill="none">
        <path d="M60 2 C60 24, 60 32, 60 54" className="hp-connector-track" />
        <path d="M60 2 C60 24, 60 32, 60 54" className="hp-connector-line" />
        <circle cx="60" cy="4" r="2.5" className="hp-connector-dot" />
        <circle cx="60" cy="52" r="3" className="hp-connector-dot is-end" />
      </svg>
    </div>
  );
}

function MultiBeatExplorerPanel() {
  const [beatType, setBeatType] = useState("dialogue");
  const sample = BEAT_SAMPLES[beatType];

  return (
    <article className="hp-bento-card has-sheen" onMouseMove={handleSheenMove}>
      <span className="card-sheen" aria-hidden="true" />
      <div className="hp-bento-head">
        <h3 className="hp-bento-title">Multi-beat script cards</h3>
        <p className="hp-bento-desc">
          Switch beat formats inside one scene card without splitting your script into tiny nodes.
        </p>
      </div>

      <ElasticSegmentedTabs
        options={BEAT_EXPLORER_TABS}
        value={beatType}
        onChange={setBeatType}
        ariaLabel="Script beat type"
        fullWidth
        size="sm"
      />

      <div className="hp-script-preview">
        <div className="hp-script-preview-head">
          <span className="hp-script-preview-title">{sample.sceneTitle}</span>
          <span className="stage-card-kind">
            <span className="kind-dot" style={{ background: sample.kindColor }} />
            <span>{sample.kindLabel}</span>
          </span>
        </div>

        <div className="hp-script-preview-body" key={beatType}>
          {beatType === "dialogue" && (
            <div className="beat-item hp-beat-swap-in">
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                  Detective
                </span>
                <span className="beat-delivery">examining the table</span>
              </div>
              <div>
                Same apartment, two completely different routines. Whoever packed this bag
                didn&apos;t write the warning.
              </div>
            </div>
          )}

          {beatType === "thought" && (
            <div className="beat-item beat-thought hp-beat-swap-in">
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-narration)" }} />
                  Detective
                </span>
                <span className="beat-delivery">internal</span>
              </div>
              <div>
                One hand lists bus times. The other only writes warnings — she dissociated before
                she left.
              </div>
            </div>
          )}

          {beatType === "action" && (
            <div className="beat-item beat-action hp-beat-swap-in">
              Missing three days. No forced entry — just two notebooks in different handwriting on
              the kitchen table.
            </div>
          )}

          {beatType === "sfx" && (
            <div className="beat-sfx hp-beat-swap-in">
              <span className="beat-sfx-label">SFX</span>
              <span>Pages flip — ink pressure shifts mid-entry</span>
            </div>
          )}

          {beatType === "ui" && (
            <div className="beat-ui hp-beat-swap-in">
              <div className="beat-ui-header">
                <span>Clue added</span>
                <span className="beat-ui-delivery">· Central Station, Platform 4</span>
              </div>
              <div>Thread linked · Split Timeline</div>
            </div>
          )}
        </div>

        <div className="hp-script-preview-foot">{sample.caption}</div>
      </div>
    </article>
  );
}

function HorizontalTimelinePanel({ revealed }) {
  const [route, setRoute] = useState("thread");
  const isThread = route === "thread";

  return (
    <article className="hp-bento-card has-sheen" onMouseMove={handleSheenMove}>
      <span className="card-sheen" aria-hidden="true" />
      <div className="hp-bento-head hp-bento-head-row">
        <div>
          <h3 className="hp-bento-title">Branch consequence timeline</h3>
          <p className="hp-bento-desc">
            Every player choice gets its own exit port wired directly to the next scene card.
          </p>
        </div>
        <div className="hp-route-pills" role="group" aria-label="Trace investigation route">
          <button
            type="button"
            onClick={() => setRoute("thread")}
            className={`hp-mini-pill t-press ${isThread ? "is-active" : ""}`.trim()}
            aria-pressed={isThread}
          >
            Thread
          </button>
          <button
            type="button"
            onClick={() => setRoute("audio")}
            className={`hp-mini-pill t-press ${!isThread ? "is-active" : ""}`.trim()}
            aria-pressed={!isThread}
          >
            Audio
          </button>
        </div>
      </div>

      <div className={`hp-timeline-diagram ${revealed ? "is-drawn" : ""}`.trim()}>
        {/* Left: Source beat rail anatomy */}
        <div className="hp-tl-col">
          <div className="hp-tl-node is-source">
            <div className="hp-tl-node-head">
              <span>Case #04 · Apt 3B</span>
              <span className="hp-tl-tag">Act I</span>
            </div>
            <div className="hp-tl-rail-row">
              <span className="hp-tl-rail" style={{ background: "var(--kind-narration)" }} />
              <span className="hp-tl-text">Two notebooks on table</span>
            </div>
            <div className="hp-tl-rail-row">
              <span className="hp-tl-rail" style={{ background: "var(--kind-dialogue)" }} />
              <span className="hp-tl-text">Detective · examining</span>
            </div>
            <div className="hp-tl-ports">
              <button
                type="button"
                onClick={() => setRoute("thread")}
                className={`hp-tl-port ${isThread ? "is-active" : ""}`.trim()}
              >
                <span>Thread port</span>
                <span className="hp-tl-dot" />
              </button>
              <button
                type="button"
                onClick={() => setRoute("audio")}
                className={`hp-tl-port ${!isThread ? "is-active" : ""}`.trim()}
              >
                <span>Audio port</span>
                <span className="hp-tl-dot" />
              </button>
            </div>
          </div>
        </div>

        {/* Center: Self-drawing SVG Bezier connector */}
        <svg className="hp-tl-wires" viewBox="0 0 92 172" fill="none" aria-hidden="true">
          <path
            d="M 2 118 C 44 118, 48 42, 90 42"
            className={`hp-tl-wire-path ${isThread ? "is-active" : "is-muted"}`}
          />
          <path
            d="M 2 146 C 44 146, 48 130, 90 130"
            className={`hp-tl-wire-path ${!isThread ? "is-active" : "is-muted"}`}
          />
        </svg>

        {/* Right: Consequence outcome nodes */}
        <div className="hp-tl-col hp-tl-outcomes">
          <button
            type="button"
            onClick={() => setRoute("thread")}
            className={`hp-tl-node hp-tl-outcome ${isThread ? "is-active" : "is-muted"}`.trim()}
          >
            <div className="hp-tl-node-head">
              <span>Thread Match</span>
              <span className="kind-dot" style={{ background: "var(--kind-narration)" }} />
            </div>
            <div className="hp-tl-outcome-meta">Thread linked · Split Timeline</div>
          </button>

          <button
            type="button"
            onClick={() => setRoute("audio")}
            className={`hp-tl-node hp-tl-outcome ${!isThread ? "is-active" : "is-muted"}`.trim()}
          >
            <div className="hp-tl-node-head">
              <span>Voicemail · 02:14</span>
              <span className="kind-dot" style={{ background: "var(--kind-dialogue)" }} />
            </div>
            <div className="hp-tl-outcome-meta">Central Station, Platform 4</div>
          </button>
        </div>
      </div>

      <div className="hp-tl-legend tabular">
        <span>
          <span className="kind-dot" style={{ background: "var(--kind-dialogue)" }} />
          Speaker rail
        </span>
        <span>
          <span className="kind-dot" style={{ background: "var(--accent)" }} />
          Active wire
        </span>
        <span>
          <span className="kind-dot" style={{ background: "var(--choice)" }} />
          Choice port
        </span>
      </div>
    </article>
  );
}

function ThemeGallerySection({ theme, onThemeChange, revealed }) {
  const originalTheme = THEMES.find((t) => t.isOriginal) || THEMES[0];
  const optionalThemes = THEMES.filter((t) => t.id !== originalTheme.id);
  const isOriginalActive = originalTheme.id === theme;

  return (
    <div className="hp-theme-hierarchy" role="radiogroup" aria-label="Sceneplot original look and optional themes">
      {/* Featured Full-Width Original Sceneplot Theme Card */}
      <button
        type="button"
        role="radio"
        aria-checked={isOriginalActive}
        onClick={(e) => onThemeChange(originalTheme.id, e)}
        onMouseMove={handleSheenMove}
        className={`hp-theme-card hp-theme-card-original has-sheen t-press hp-reveal-slot ${revealed ? "is-revealed" : ""} ${isOriginalActive ? "is-active" : ""}`.trim()}
      >
        <span className="card-sheen" aria-hidden="true" />

        <div className="hp-theme-original-copy">
          <div className="hp-theme-original-head">
            <span className="hp-theme-original-brand">
              <BrandMark size={20} />
              <span className="hp-theme-card-name">{originalTheme.name}</span>
              <span className="theme-original-badge">Original</span>
            </span>
            {isOriginalActive && (
              <span className="hp-theme-active-badge">
                <IconCheck size={13} />
                <span>Active</span>
              </span>
            )}
          </div>
          <p className="hp-theme-original-sub">Default brand look — {originalTheme.tagline}.</p>
          <div className="hp-theme-original-swatches" aria-hidden="true">
            {originalTheme.swatches.map((hex, i) => (
              <span key={i} className="hp-swatch-chip">
                <span className="swatch-dot" style={{ background: hex }} />
                <span>{hex}</span>
              </span>
            ))}
          </div>
        </div>

        <div
          className="hp-theme-canvas hp-theme-canvas-original"
          style={{ backgroundColor: originalTheme.swatches[0] }}
          aria-hidden="true"
        >
          <svg className="hp-original-mini-stars" viewBox="0 0 320 124" fill="none">
            <path d="M24 22 L76 34 L124 18" stroke="#C8DCFF" strokeOpacity="0.12" strokeWidth="0.8" />
            <circle cx="24" cy="22" r="1.2" fill="#E6EEFF" fillOpacity="0.5" />
            <circle cx="76" cy="34" r="1.4" fill="#F0B94B" fillOpacity="0.55" />
            <circle cx="124" cy="18" r="1" fill="#E6EEFF" fillOpacity="0.4" />
            <circle cx="248" cy="26" r="1.3" fill="#F0B94B" fillOpacity="0.48" />
            <circle cx="288" cy="94" r="1.1" fill="#C8DCFF" fillOpacity="0.42" />
            <circle cx="48" cy="96" r="1" fill="#F6F3EC" fillOpacity="0.36" />
          </svg>
          <div className="hp-theme-mini-node" style={{ borderLeftColor: originalTheme.swatches[1] }}>
            <span className="hp-mini-bar" style={{ width: "74%" }} />
            <span className="hp-mini-bar is-sub" style={{ width: "48%" }} />
          </div>
          <svg className="hp-theme-mini-wire" viewBox="0 0 44 34" fill="none">
            <path
              d="M2 17 C18 17, 24 8, 42 8"
              stroke={originalTheme.swatches[1]}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M2 17 C18 17, 24 26, 42 26"
              stroke={originalTheme.swatches[2]}
              strokeWidth="1.4"
              strokeOpacity="0.72"
              strokeLinecap="round"
            />
          </svg>
          <div className="hp-theme-mini-stack">
            <div className="hp-theme-mini-node is-sm" style={{ borderLeftColor: originalTheme.swatches[2] }}>
              <span className="hp-mini-bar" style={{ width: "78%" }} />
            </div>
            <div className="hp-theme-mini-node is-sm" style={{ borderLeftColor: originalTheme.swatches[3] }}>
              <span className="hp-mini-bar" style={{ width: "62%" }} />
            </div>
          </div>
        </div>
      </button>

      {/* Clean Optional Themes Divider */}
      <div className="hp-theme-divider">
        <span>Optional themes</span>
      </div>

      {/* 4 Secondary Switchable Themes in 4-Column Grid */}
      <div className="hp-theme-optional-grid">
        {optionalThemes.map((t, idx) => {
          const isActive = t.id === theme;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={(e) => onThemeChange(t.id, e)}
              onMouseMove={handleSheenMove}
              className={`hp-theme-card has-sheen t-press hp-reveal-slot ${revealed ? "is-revealed" : ""} ${isActive ? "is-active" : ""}`.trim()}
              style={{ transitionDelay: `${(idx + 1) * 55}ms` }}
            >
              <span className="card-sheen" aria-hidden="true" />
              <div
                className={`hp-theme-canvas hp-grid-${t.grid}`}
                style={{ backgroundColor: t.swatches[0] }}
                aria-hidden="true"
              >
                <div className="hp-theme-mini-node" style={{ borderLeftColor: t.swatches[1] }}>
                  <span className="hp-mini-bar" style={{ width: "68%" }} />
                  <span className="hp-mini-bar is-sub" style={{ width: "44%" }} />
                </div>
                <svg className="hp-theme-mini-wire" viewBox="0 0 36 28" fill="none">
                  <path
                    d="M2 14 C16 14, 20 8, 34 8"
                    stroke={t.swatches[1]}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                  <path
                    d="M2 14 C16 14, 20 22, 34 22"
                    stroke={t.swatches[2]}
                    strokeWidth="1.4"
                    strokeOpacity="0.65"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="hp-theme-mini-stack">
                  <div className="hp-theme-mini-node is-sm" style={{ borderLeftColor: t.swatches[2] }}>
                    <span className="hp-mini-bar" style={{ width: "74%" }} />
                  </div>
                  <div className="hp-theme-mini-node is-sm" style={{ borderLeftColor: t.swatches[3] }}>
                    <span className="hp-mini-bar" style={{ width: "58%" }} />
                  </div>
                </div>
              </div>

              <div className="hp-theme-card-body">
                <div className="hp-theme-card-head">
                  <span className="hp-theme-card-name">{t.name}</span>
                  {isActive ? (
                    <span className="hp-theme-active-badge">
                      <IconCheck size={13} />
                      <span>Active</span>
                    </span>
                  ) : (
                    <span className="swatch-dots" aria-hidden="true">
                      {t.swatches.slice(1, 4).map((hex, sIdx) => (
                        <span key={sIdx} className="swatch-dot" style={{ background: hex }} />
                      ))}
                    </span>
                  )}
                </div>
                <span className="hp-theme-card-tagline">{t.tagline}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function InstrumentPlayground() {
  const [saveStatus, setSaveStatus] = useState("idle");
  const [discarded, setDiscarded] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [activeShortcut, setActiveShortcut] = useState(null);

  const saveTimersRef = useRef([]);
  const discardTimerRef = useRef(null);
  const shortcutTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      saveTimersRef.current.forEach((id) => clearTimeout(id));
      clearTimeout(discardTimerRef.current);
      clearTimeout(shortcutTimerRef.current);
    };
  }, []);

  const matchedScenes = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return FILTER_DEMO_SCENES;
    return FILTER_DEMO_SCENES.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.kind.toLowerCase().includes(q) ||
        s.meta.toLowerCase().includes(q)
    );
  }, [filterQuery]);

  function triggerDemoSave() {
    if (saveStatus === "saving") return;
    saveTimersRef.current.forEach((id) => clearTimeout(id));
    setSaveStatus("saving");
    const t1 = setTimeout(() => setSaveStatus("saved"), 780);
    const t2 = setTimeout(() => setSaveStatus("idle"), 2300);
    saveTimersRef.current = [t1, t2];
  }

  function triggerDemoDiscard() {
    clearTimeout(discardTimerRef.current);
    setDiscarded(true);
    discardTimerRef.current = setTimeout(() => setDiscarded(false), 1800);
  }

  function triggerShortcut(item) {
    clearTimeout(shortcutTimerRef.current);
    setActiveShortcut(item);
    shortcutTimerRef.current = setTimeout(() => setActiveShortcut(null), 1600);
  }

  return (
    <div className="hp-instrument-grid">
      {/* 1. MorphSaveButton */}
      <article className="hp-bento-card hp-reveal-slot hp-reveal-1 has-sheen" onMouseMove={handleSheenMove}>
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head">
          <h3 className="hp-bento-title">Progress save button</h3>
          <p className="hp-bento-desc">
            Fixed-width save button compresses into an amber progress bar, then confirms when synced.
          </p>
        </div>

        <div className="hp-control-row hp-control-row--tall">
          <div className="hp-control-copy">
            <span className="hp-control-label">Story snapshot</span>
            <span className="hp-control-meta">
              {saveStatus === "saving"
                ? "Saving graph JSON..."
                : saveStatus === "saved"
                  ? "3 scenes saved"
                  : "Click to test save state"}
            </span>
          </div>
          <MorphSaveButton
            status={saveStatus}
            onClick={triggerDemoSave}
            idleLabel="Save story"
            savedLabel="Saved"
            title="Test save button progress"
          />
        </div>
      </article>

      {/* 2. HoldToConfirmButton */}
      <article className="hp-bento-card hp-reveal-slot hp-reveal-2 has-sheen" onMouseMove={handleSheenMove}>
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head">
          <h3 className="hp-bento-title">Hold-to-delete protection</h3>
          <p className="hp-bento-desc">
            Prevents accidental deletion — release before 750ms and the crimson bar drains back.
          </p>
        </div>

        <div className="hp-control-row hp-control-row--tall">
          <div className="hp-control-copy">
            <span className="hp-control-label">Delete guard</span>
            <span className="hp-control-meta">
              {discarded ? "Branch deleted — resetting demo" : "Hold 750ms or release early"}
            </span>
          </div>
          <HoldToConfirmButton
            onConfirm={triggerDemoDiscard}
            className="btn-sm"
            holdingLabel="Hold to delete..."
            title="Press and hold for 750ms to confirm"
          >
            {discarded ? "Deleted" : "Delete branch"}
          </HoldToConfirmButton>
        </div>
      </article>

      {/* 3. ExpandableSearch */}
      <article className="hp-bento-card hp-reveal-slot hp-reveal-3 has-sheen" onMouseMove={handleSheenMove}>
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head hp-bento-head-row">
          <div>
            <h3 className="hp-bento-title">Quick scene search</h3>
            <p className="hp-bento-desc">
              Click the icon to expand the search bar and filter scenes by title or branch.
            </p>
          </div>
          <ExpandableSearch
            value={filterQuery}
            onChange={setFilterQuery}
            placeholder="Try 'voicemail' or 'thread'"
            ariaLabel="Filter demo scenes"
            matchCount={filterQuery.trim() ? matchedScenes.length : null}
            expandedWidth={204}
          />
        </div>

        <div className="hp-search-demo-list">
          {matchedScenes.length === 0 ? (
            <div className="hp-search-demo-empty">No scene matches &ldquo;{filterQuery.trim()}&rdquo;</div>
          ) : (
            matchedScenes.map((scene) => (
              <div key={scene.id} className="hp-search-demo-row">
                <span className="hp-search-demo-name">
                  <span className="kind-dot" style={{ background: scene.color }} />
                  <span>{scene.title}</span>
                </span>
                <span className="hp-search-demo-meta">{scene.meta}</span>
              </div>
            ))
          )}
        </div>
      </article>

      {/* 4. Keyboard shortcut triggers */}
      <article className="hp-bento-card hp-reveal-slot hp-reveal-4 has-sheen" onMouseMove={handleSheenMove}>
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head">
          <h3 className="hp-bento-title">Keyboard shortcuts</h3>
          <p className="hp-bento-desc">
            Common canvas commands stay under single keycaps. Click any shortcut to see what it does.
          </p>
        </div>

        <div className="hp-shortcuts-panel">
          {STUDIO_SHORTCUTS.map((item) => {
            const isPinged = activeShortcut?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => triggerShortcut(item)}
                className={`hp-shortcut-chip t-press ${isPinged ? "is-pinged" : ""}`.trim()}
              >
                <span>{item.label}</span>
                <span className="shortcut-keys">
                  {item.keys.map((k) => (
                    <kbd key={k} className="kbd">
                      {k}
                    </kbd>
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hp-shortcut-readout" aria-live="polite">
          <TextSwap
            text={
              activeShortcut
                ? `${activeShortcut.keys.join(" + ")} → ${activeShortcut.feedback}`
                : "Click a shortcut above to inspect its editor command"
            }
          />
        </div>
      </article>
    </div>
  );
}

function PillarIcon({ kind }) {
  if (kind === "layout") return <IconLayoutTree size={16} />;
  if (kind === "users") return <IconUsers size={16} />;
  if (kind === "search") return <IconSearch size={16} />;
  return <IconPlay size={15} />;
}

export default function HomePage({
  theme,
  onThemeChange,
  onLaunchGuest,
  onOpenAuth,
  onReplayIntro,
  heroSettled = true,
}) {
  const [sceneRef, sceneRevealed] = useScrollReveal(0.12);
  const [themesRef, themesRevealed] = useScrollReveal(0.1);
  const [craftRef, craftRevealed] = useScrollReveal(0.1);
  const [archRef, archRevealed] = useScrollReveal(0.1);
  const [closerRef, closerRevealed] = useScrollReveal(0.15);

  function handleScrollTop(e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  return (
    <div id="top" className="hp-shell">
      <NightSkyBackdrop />

      {/* Sticky Minimal Header */}
      <header className="hp-header">
        <div className="hp-header-inner">
          <a href="#top" onClick={handleScrollTop} className="brand-lockup hp-brand-link">
            <BrandMark size={24} />
            <span className="brand-wordmark">Sceneplot</span>
          </a>

          <nav className="hp-nav" aria-label="Homepage sections">
            <a href="#demo" className="hp-nav-link">
              Demo
            </a>
            <a href="#scene" className="hp-nav-link">
              Scene
            </a>
            <a href="#themes" className="hp-nav-link">
              Themes
            </a>
            <a href="#craft" className="hp-nav-link">
              Controls
            </a>
          </nav>

          <div className="hp-header-actions">
            <ThemePicker theme={theme} onChange={onThemeChange} />
            <button
              type="button"
              onClick={onReplayIntro}
              className="btn-icon btn-ghost t-press hp-replay-icon-btn"
              title="Replay intro"
              aria-label="Replay intro"
            >
              <IconRotateCcw size={15} />
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="btn-secondary btn-sm t-press"
            >
              Sign in
            </button>
          </div>
        </div>
      </header>

      {/* Main Content — Hero Blur-to-Sharp Settle overlapping the rising preloader curtain */}
      <main className={`hp-hero-viewport ${heroSettled ? "is-settled" : "is-pre-settle"}`}>
        {/* Section 1: Hero + Wide Interactive Case #04 Stage */}
        <section id="demo" className="hp-hero-section">
          <div className="hp-hero-copy">
            <h1 className="hp-hero-title hp-stagger hp-stagger-1">
              Write branching game dialogue.
            </h1>
            <p className="hp-hero-subtitle hp-stagger hp-stagger-2">
              A visual node editor for RPG scripts, character beats, and player choices — built for
              RPG Maker projects, indie games, and 3D narratives.
            </p>
            <div className="hp-hero-cta hp-stagger hp-stagger-3">
              <MagneticButton
                type="button"
                onClick={onLaunchGuest}
                className="btn-primary hp-cta-primary"
              >
                <span>Launch guest sandbox</span>
                <span className="hp-arrow-glide" aria-hidden="true">
                  <IconArrowRight size={15} />
                </span>
              </MagneticButton>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="btn-secondary hp-cta-secondary t-press"
              >
                Sign in
              </button>
            </div>
          </div>

          <div className="hp-stage-outer hp-stagger hp-stagger-4">
            <BackstageStage variant="hero" />
          </div>
        </section>

        {/* Section 2: Inside a scene card */}
        <section
          id="scene"
          ref={sceneRef}
          className={`hp-section ${sceneRevealed ? "is-revealed" : ""}`.trim()}
        >
          <SectionWireConnector revealed={sceneRevealed} />
          <div className="hp-section-head">
            <SlicedHeading text="Inside a scene card" className="hp-section-title" />
            <p className="hp-section-sub">
              Each card holds a complete sequence — dialogue, internal thought, stage action, sound
              cues, and UI prompts.
            </p>
          </div>

          <div className="hp-two-col-grid">
            <div className="hp-reveal-slot hp-reveal-1">
              <MultiBeatExplorerPanel />
            </div>
            <div className="hp-reveal-slot hp-reveal-2">
              <HorizontalTimelinePanel revealed={sceneRevealed} />
            </div>
          </div>
        </section>

        {/* Section 3: Original look & optional themes */}
        <section
          id="themes"
          ref={themesRef}
          className={`hp-section ${themesRevealed ? "is-revealed" : ""}`.trim()}
        >
          <SectionWireConnector revealed={themesRevealed} />
          <div className="hp-section-head hp-section-head-split">
            <div>
              <SlicedHeading text="Original look & optional themes" className="hp-section-title" />
              <p className="hp-section-sub">
                Sceneplot comes with its own signature dark-indigo look, plus four switchable themes
                whenever you want a different palette.
              </p>
            </div>
            <span className="hp-theme-active-indicator tabular">
              Active: <strong>{THEMES.find((t) => t.id === theme)?.name || "Sceneplot"}</strong>
            </span>
          </div>

          <ThemeGallerySection
            theme={theme}
            onThemeChange={onThemeChange}
            revealed={themesRevealed}
          />
        </section>

        {/* Section 4: Try the editor controls */}
        <section
          id="craft"
          ref={craftRef}
          className={`hp-section ${craftRevealed ? "is-revealed" : ""}`.trim()}
        >
          <SectionWireConnector revealed={craftRevealed} />
          <div className="hp-section-head">
            <SlicedHeading text="Try the editor controls" className="hp-section-title" />
            <p className="hp-section-sub">
              Test the actual interactions built into the workspace — progress saves, hold-to-delete
              protection, quick search, and keyboard shortcuts.
            </p>
          </div>

          <InstrumentPlayground />
        </section>

        {/* Section 5: How the editor works */}
        <section
          ref={archRef}
          className={`hp-section ${archRevealed ? "is-revealed" : ""}`.trim()}
        >
          <SectionWireConnector revealed={archRevealed} />
          <div className="hp-section-head">
            <SlicedHeading text="How the editor works" className="hp-section-title" />
            <p className="hp-section-sub">
              Designed to keep complex multi-branch RPG scripts readable without tangled wires.
            </p>
          </div>

          <div className="hp-arch-grid">
            {ARCHITECTURE_PILLARS.map((pillar, idx) => (
              <article
                key={pillar.id}
                onMouseMove={handleSheenMove}
                className="hp-arch-card has-sheen hp-reveal-slot"
                style={{ transitionDelay: `${idx * 55}ms` }}
              >
                <span className="card-sheen" aria-hidden="true" />
                <div className="hp-arch-icon">
                  <PillarIcon kind={pillar.icon} />
                </div>
                <h3 className="hp-arch-title">{pillar.title}</h3>
                <p className="hp-arch-desc">{pillar.desc}</p>
                <span className="hp-arch-meta">{pillar.meta}</span>
              </article>
            ))}
          </div>
        </section>

        {/* Closing CTA Band */}
        <section
          ref={closerRef}
          className={`hp-section hp-closer-section ${closerRevealed ? "is-revealed" : ""}`.trim()}
        >
          <SectionWireConnector revealed={closerRevealed} />
          <div className="hp-closer-card has-sheen hp-reveal-slot hp-reveal-1" onMouseMove={handleSheenMove}>
            <span className="card-sheen" aria-hidden="true" />
            <div className="hp-closer-copy">
              <SlicedHeading text="Open the canvas." className="hp-closer-title" />
              <p className="hp-closer-sub">
                Jump straight into Guest Sandbox with no account, or sign in to save your scripts to
                the cloud.
              </p>
            </div>
            <div className="hp-closer-actions">
              <MagneticButton
                type="button"
                onClick={onLaunchGuest}
                className="btn-primary hp-cta-primary"
              >
                <span>Launch guest sandbox</span>
                <span className="hp-arrow-glide" aria-hidden="true">
                  <IconArrowRight size={15} />
                </span>
              </MagneticButton>
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="btn-secondary hp-cta-secondary t-press"
              >
                Sign in / Create account
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="hp-footer">
        <div className="hp-footer-inner">
          <div className="hp-footer-brand">
            <BrandMark size={18} />
            <span className="hp-footer-name">Sceneplot</span>
            <span className="hp-footer-sep" aria-hidden="true">·</span>
            <span className="hp-footer-meta">Visual RPG dialogue editor</span>
          </div>

          <div className="hp-footer-actions">
            <button
              type="button"
              onClick={onReplayIntro}
              className="btn-ghost btn-sm hp-footer-replay t-press"
            >
              <IconRotateCcw size={14} />
              <span>Replay intro</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="btn-ghost btn-sm t-press"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
