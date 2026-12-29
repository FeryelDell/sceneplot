import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { THEMES, switchTheme, useTheme } from "./themes";
import ThemePicker from "./ThemePicker";
import BackstageStage from "./BackstageStage";
import ScriptToGraphDemo from "./ScriptToGraphDemo";
import {
  getAmbientAudioEnabled,
  playSoftTick,
  subscribeAmbientAudio,
  toggleAmbientAudio,
} from "./ambientAudio";
import {
  BrandMark,
  IconArrowRight,
  IconCheck,
  IconCornerDownRight,
  IconFileImport,
  IconFileText,
  IconLayers,
  IconRotateCcw,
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

const NAV_ITEMS = [
  { id: "compile", label: "Script" },
  { id: "features", label: "Features" },
  { id: "editor", label: "Editor" },
  { id: "themes", label: "Themes" },
  { id: "controls", label: "Controls" },
];

const HERO_FACTS = [
  { id: "docx", icon: "import", label: "Import Word (.docx) scripts" },
  { id: "sync", icon: "sync", label: "Same project on PC and phone" },
  { id: "json", icon: "json", label: "Export story JSON" },
];

const SHOWCASE_TABS = [
  {
    id: "map",
    num: "01",
    label: "01. Canvas & choices",
    eyebrow: "01 / CANVAS & CHOICES",
    headline: "Map every scene and player choice on one board.",
    copy: "Scene cards sit left to right across the canvas with curved wires linking each choice port to its target scene. Click auto-arrange to tidy overlapping cards or fold finished branches out of the way.",
    bullets: [
      "Drag from any choice port to wire a new consequence scene",
      "Color-code wires so separate routes stay easy to follow",
      "Fold completed sub-branches or search by title to jump to a card",
    ],
  },
  {
    id: "importer",
    num: "02",
    label: "02. Script import",
    eyebrow: "02 / SCRIPT IMPORT",
    headline: "Bring in an existing Word or text script.",
    copy: "Drop a .docx file or paste plain text from Google Docs. The importer reads scene headings, character names, and choice prompts, then lays them out as connected cards.",
    bullets: [
      "Reads .docx, .txt, and .md files directly in your browser",
      "Detects character names and adds them to your Cast roster automatically",
      "Lets you review parsed scenes and choices before importing onto the board",
    ],
  },
  {
    id: "mobile",
    num: "03",
    label: "03. Phone draft mode",
    eyebrow: "03 / PHONE DRAFT MODE",
    headline: "Keep writing on your phone without pinching a 2D map.",
    copy: "On narrow screens, your story opens as a vertical list of scenes and beats sized for thumb editing. Tap the map toggle anytime to inspect the 2D branch layout.",
    bullets: [
      "Add dialogue, actions, and choices in a vertical beat list",
      "Switch between Draft mode and the 2D node map with one tap",
      "Changes save to the same story graph you open on desktop",
    ],
  },
  {
    id: "studio",
    num: "04",
    label: "04. Scene Studio",
    eyebrow: "04 / SCENE STUDIO",
    headline: "Write every line format inside one card.",
    copy: "Expand any scene card to edit dialogue, internal thoughts, stage actions, sound cues, and UI prompts together. Character colors, portraits, and scene moods stay synced across the project.",
    bullets: [
      "Five beat formats (Dialogue, Thought, Action, SFX, UI) inside one card",
      "Set a scene mood and banner frame to mark tone at a glance",
      "Update a character in Cast Manager and every line updates with it",
    ],
  },
];

const RECENT_RELEASES = [
  {
    version: "v1.4",
    title: "Mobile Companion",
    desc: "Vertical beat-sheet draft mode synced live to the 2D desktop graph.",
  },
  {
    version: "v1.3",
    title: "Script Compiler",
    desc: "Client-side Word (.docx) and Google Docs parser with automatic branching layout.",
  },
  {
    version: "v1.2",
    title: "Studio Security",
    desc: "Session revocation across devices, 6-digit email reset codes, and live SVG story previews.",
  },
  {
    version: "v1.1",
    title: "Five Workspaces",
    desc: "Switchable obsidian palettes with circular GPU transitions and non-destructive media framing.",
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Start blank or import a .docx file.",
    desc: "Paste from Google Docs or drop a Word file. Scenes and choice blocks turn into cards on the board.",
  },
  {
    num: "02",
    title: "Wire the paths and tag the cast.",
    desc: "Drag handles between cards, color-code choice branches, and group related scenes inside frames.",
  },
  {
    num: "03",
    title: "Edit on desktop or draft on your phone.",
    desc: "Both views write to the exact same graph. Beats added on mobile automatically slot into place on your PC layout.",
  },
];

const STUDIO_BEAT_TABS = [
  { id: "dialogue", label: "Dialogue" },
  { id: "thought", label: "Thought" },
  { id: "action", label: "Action" },
  { id: "sfx", label: "SFX" },
  { id: "ui", label: "UI" },
];

const STUDIO_BEAT_META = {
  dialogue: {
    scene: "Basement Stairs",
    kind: "Dialogue",
    color: "var(--kind-dialogue)",
    mood: "Mysterious",
    caption: "Speaker color bar and delivery note synced with Cast Manager.",
  },
  thought: {
    scene: "Unlock the Cellar",
    kind: "Thought",
    color: "var(--kind-narration)",
    mood: "Tense",
    caption: "Internal character thoughts styled apart from spoken dialogue.",
  },
  action: {
    scene: "Barricade & Run",
    kind: "Action",
    color: "var(--kind-action)",
    mood: "Melancholic",
    caption: "Stage actions and narrative beats placed beside spoken lines.",
  },
  sfx: {
    scene: "Unlock the Cellar",
    kind: "SFX",
    color: "var(--kind-action)",
    mood: "Angry",
    caption: "Monospace audio cues ready for sound implementation.",
  },
  ui: {
    scene: "Unlock the Cellar",
    kind: "UI",
    color: "var(--accent)",
    mood: "Consequence",
    caption: "Story flags, locked routes, and HUD prompts tracked inline.",
  },
};

const FILTER_DEMO_SCENES = [
  { id: "s1", title: "Basement Stairs", kind: "Crossroads", color: "var(--kind-dialogue)", meta: "Act I · 2 choices" },
  { id: "s2", title: "Unlock the Cellar", kind: "Action", color: "var(--kind-action)", meta: "Open door" },
  { id: "s3", title: "Barricade & Run", kind: "Narration", color: "var(--kind-narration)", meta: "Leave the house" },
  { id: "s4", title: "Back Porch · Rain", kind: "Follow-up", color: "var(--accent)", meta: "Survived Act I" },
];

const STUDIO_SHORTCUTS = [
  { id: "new-scene", label: "New scene card", keys: ["N"], feedback: "Creates a new scene card on the canvas." },
  { id: "copy-paste", label: "Copy & paste", keys: ["Ctrl", "C", "V"], feedback: "Duplicates scenes and wires as plain JSON." },
  { id: "save", label: "Save story graph", keys: ["Ctrl", "S"], feedback: "Saves the current graph to your project." },
  { id: "fit", label: "Fit canvas to view", keys: ["F"], feedback: "Frames all visible scene cards in the viewport." },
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

function extractClickOrigin(event) {
  if (!event) return null;
  if (
    typeof event.clientX === "number" &&
    typeof event.clientY === "number" &&
    (event.clientX !== 0 || event.clientY !== 0)
  ) {
    return { x: event.clientX, y: event.clientY };
  }
  const rect = event.currentTarget?.getBoundingClientRect?.();
  if (rect && (rect.width > 0 || rect.height > 0)) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return null;
}

function AmbientSoundToggle() {
  const soundOn = useSyncExternalStore(
    subscribeAmbientAudio,
    getAmbientAudioEnabled,
    () => false
  );

  return (
    <button
      type="button"
      onClick={() => toggleAmbientAudio()}
      className={`hp-sound-toggle t-press ${soundOn ? "is-on" : ""}`.trim()}
      aria-pressed={soundOn}
      aria-label={soundOn ? "Mute ambient studio sound" : "Enable ambient studio sound"}
      title={soundOn ? "Mute ambient studio sound" : "Enable ambient studio sound"}
    >
      <span className="hp-sound-bars" aria-hidden="true">
        <span className="hp-sound-bar hp-sound-bar--1" />
        <span className="hp-sound-bar hp-sound-bar--2" />
        <span className="hp-sound-bar hp-sound-bar--3" />
      </span>
      <span className="hp-sound-label">Sound</span>
    </button>
  );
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

function NightSkyBackdrop() {
  return (
    <div className="night-sky-backdrop" aria-hidden="true">
      <svg
        className="night-sky-svg"
        viewBox="0 0 1440 2400"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
      >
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

        {SKY_STARS.map((s, idx) => (
          <circle key={idx} cx={s.x} cy={s.y} r={s.r} fill={s.fill} fillOpacity={s.o} />
        ))}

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

function HeroFactIcon({ kind }) {
  if (kind === "import") return <IconFileImport size={14} />;
  if (kind === "sync") return <IconLayers size={14} />;
  return <IconFileText size={14} />;
}

/* =========================================================================
   BAND B: ASYMMETRIC 12-COL BENTO GRID ("What it does")
   ========================================================================= */
function BentoShowcaseGrid() {
  const uid = useId().replace(/:/g, "");
  const bentoGridRef = useRef(null);
  const [isOffscreen, setIsOffscreen] = useState(false);
  const pathA = `bento-wire-a-${uid}`;
  const pathB = `bento-wire-b-${uid}`;
  const pathC = `bento-wire-c-${uid}`;
  const pathD = `bento-wire-d-${uid}`;

  useEffect(() => {
    const el = bentoGridRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsOffscreen(!entry.isIntersecting);
      },
      { rootMargin: "120px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={bentoGridRef} className={`hp-bento-12 ${isOffscreen ? "is-offscreen" : ""}`.trim()}>
      {/* Tile 1 (Span 7): Branching scene graph */}
      <article
        className="hp-tile hp-tile--span-7 hp-reveal-slot hp-reveal-1 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <span className="hp-tile-glow" aria-hidden="true" />

        <div className="hp-tile-visual hp-vis-graph" aria-hidden="true">
          <svg className="hp-vis-graph-svg" viewBox="0 0 560 220" fill="none">
            <defs>
              <radialGradient id={`hub-glow-${uid}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx="152" cy="110" r="88" fill={`url(#hub-glow-${uid})`} />

            <g stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" strokeDasharray="3 5">
              <line x1="24" y1="54" x2="536" y2="54" />
              <line x1="24" y1="110" x2="536" y2="110" />
              <line x1="24" y1="166" x2="536" y2="166" />
            </g>

            <path
              id={pathA}
              d="M 184 94 C 248 94, 258 44, 326 44"
              stroke="#F0B94B"
              strokeWidth="2"
              strokeOpacity="0.72"
            />
            <path
              id={pathB}
              d="M 184 106 C 254 106, 266 90, 326 90"
              stroke="#7EA6F6"
              strokeWidth="1.8"
              strokeOpacity="0.65"
            />
            <path
              id={pathC}
              d="M 184 118 C 252 118, 264 138, 326 138"
              stroke="#4EA89B"
              strokeWidth="1.8"
              strokeOpacity="0.68"
            />
            <path
              id={pathD}
              d="M 184 130 C 246 130, 258 180, 326 180"
              stroke="#E05263"
              strokeWidth="1.9"
              strokeOpacity="0.72"
            />

            <path
              d="M 420 44 C 462 44, 464 78, 496 78"
              stroke="#F0B94B"
              strokeWidth="1.4"
              strokeOpacity="0.45"
            />
            <path
              d="M 420 138 C 462 138, 464 156, 496 156"
              stroke="#4EA89B"
              strokeWidth="1.4"
              strokeOpacity="0.45"
            />
            <path
              d="M 420 180 C 460 180, 466 156, 496 156"
              stroke="#E05263"
              strokeWidth="1.4"
              strokeOpacity="0.42"
            />

            {!isOffscreen && (
              <g className="hp-svg-pulses">
                <circle r="3.4" fill="#F0B94B">
                  <animateMotion dur="2.6s" repeatCount="indefinite">
                    <mpath href={`#${pathA}`} />
                  </animateMotion>
                </circle>
                <circle r="3" fill="#7EA6F6">
                  <animateMotion dur="3.1s" begin="0.7s" repeatCount="indefinite">
                    <mpath href={`#${pathB}`} />
                  </animateMotion>
                </circle>
                <circle r="3" fill="#4EA89B">
                  <animateMotion dur="2.9s" begin="1.3s" repeatCount="indefinite">
                    <mpath href={`#${pathC}`} />
                  </animateMotion>
                </circle>
                <circle r="3.4" fill="#E05263">
                  <animateMotion dur="2.4s" begin="0.3s" repeatCount="indefinite">
                    <mpath href={`#${pathD}`} />
                  </animateMotion>
                </circle>
              </g>
            )}

            <g>
              <rect
                x="44"
                y="62"
                width="140"
                height="96"
                rx="12"
                fill="var(--bg-surface)"
                stroke="var(--border-strong)"
                strokeWidth="1.2"
              />
              <rect x="44" y="62" width="4" height="96" rx="2" fill="#F0B94B" />
              <rect x="60" y="76" width="66" height="6" rx="3" fill="var(--text-main)" fillOpacity="0.82" />
              <rect x="60" y="90" width="98" height="4" rx="2" fill="var(--text-secondary)" fillOpacity="0.35" />
              <rect x="60" y="100" width="84" height="4" rx="2" fill="var(--text-secondary)" fillOpacity="0.25" />

              <circle cx="184" cy="94" r="4.5" fill="#F0B94B" />
              <circle cx="184" cy="106" r="4.5" fill="#7EA6F6" />
              <circle cx="184" cy="118" r="4.5" fill="#4EA89B" />
              <circle cx="184" cy="130" r="4.5" fill="#E05263" />
            </g>

            {[
              { y: 26, color: "#F0B94B", w: 54 },
              { y: 72, color: "#7EA6F6", w: 46 },
              { y: 120, color: "#4EA89B", w: 58 },
              { y: 162, color: "#E05263", w: 50 },
            ].map((node, i) => (
              <g key={i}>
                <rect
                  x="326"
                  y={node.y}
                  width="94"
                  height="36"
                  rx="8"
                  fill="var(--bg-panel)"
                  stroke="var(--border)"
                  strokeWidth="1"
                />
                <circle cx="326" cy={node.y + 18} r="3.5" fill={node.color} />
                <rect x="339" y={node.y + 11} width={node.w} height="5" rx="2.5" fill="var(--text-main)" fillOpacity="0.72" />
                <rect x="339" y={node.y + 21} width="34" height="3.5" rx="1.75" fill={node.color} fillOpacity="0.65" />
              </g>
            ))}

            <circle cx="508" cy="78" r="12" fill="var(--bg-surface)" stroke="#F0B94B" strokeWidth="1.4" />
            <circle cx="508" cy="78" r="4" fill="#F0B94B" />
            <circle cx="508" cy="156" r="12" fill="var(--bg-surface)" stroke="#E05263" strokeWidth="1.4" />
            <circle cx="508" cy="156" r="4" fill="#E05263" />
          </svg>
        </div>

        <div className="hp-tile-copy">
          <h3 className="hp-tile-title">Branching scene graph</h3>
          <p className="hp-tile-caption">
            Connect dialogue, narration, and action cards. Follow every player choice without losing
            track of where branches merge.
          </p>
        </div>
      </article>

      {/* Tile 2 (Span 5): Word (.docx) script import */}
      <article
        className="hp-tile hp-tile--span-5 hp-reveal-slot hp-reveal-2 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <span className="hp-tile-glow" aria-hidden="true" />

        <div className="hp-tile-visual hp-vis-docx" aria-hidden="true">
          <div className="hp-docx-sheet">
            <span className="hp-docx-badge">.docx</span>
            <span className="hp-docx-line is-head" />
            <span className="hp-docx-line" style={{ width: "86%" }} />
            <span className="hp-docx-line" style={{ width: "68%" }} />
            <span className="hp-docx-line is-choice" style={{ width: "78%" }} />
            <span className="hp-docx-line" style={{ width: "62%" }} />
          </div>

          <div className="hp-docx-bridge">
            <span className="hp-docx-beam" />
            <span className="hp-docx-arrow">
              <IconArrowRight size={15} />
            </span>
          </div>

          <div className="hp-docx-nodes">
            <div className="hp-docx-node" style={{ "--node-c": "#F0B94B" }}>
              <span className="hp-docx-node-bar" />
              <span className="hp-docx-node-lines">
                <i style={{ width: "72%" }} />
                <i className="is-sub" style={{ width: "48%" }} />
              </span>
            </div>
            <div className="hp-docx-node" style={{ "--node-c": "#4EA89B" }}>
              <span className="hp-docx-node-bar" />
              <span className="hp-docx-node-lines">
                <i style={{ width: "84%" }} />
                <i className="is-sub" style={{ width: "54%" }} />
              </span>
            </div>
            <div className="hp-docx-node" style={{ "--node-c": "#7EA6F6" }}>
              <span className="hp-docx-node-bar" />
              <span className="hp-docx-node-lines">
                <i style={{ width: "66%" }} />
                <i className="is-sub" style={{ width: "42%" }} />
              </span>
            </div>
          </div>
        </div>

        <div className="hp-tile-copy">
          <h3 className="hp-tile-title">Word (.docx) script import</h3>
          <p className="hp-tile-caption">
            Drop in an existing script. Sceneplot splits scenes, speakers, and choice blocks into
            linked cards automatically.
          </p>
        </div>
      </article>

      {/* Tile 3 (Span 4): Scene Studio & cast */}
      <article
        className="hp-tile hp-tile--span-4 hp-reveal-slot hp-reveal-2 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <span className="hp-tile-glow" aria-hidden="true" />

        <div className="hp-tile-visual hp-vis-studio" aria-hidden="true">
          <div className="hp-vis-studio-banner">
            <span className="hp-vis-studio-scene">Basement Stairs</span>
            <span className="hp-vis-studio-mood">Mysterious</span>
          </div>

          <div className="hp-vis-cast-row">
            <span className="hp-vis-cast-chip">
              <i style={{ background: "var(--kind-dialogue)" }} />
              Maya
            </span>
            <span className="hp-vis-cast-chip">
              <i style={{ background: "var(--kind-narration)" }} />
              Protagonist
            </span>
            <span className="hp-vis-cast-chip">
              <i style={{ background: "var(--kind-ending)" }} />
              Voice
            </span>
          </div>

          <div className="hp-vis-beats-grid">
            <span className="hp-vis-beat-pill" style={{ "--bp-c": "var(--kind-dialogue)" }}>
              Dialogue
            </span>
            <span className="hp-vis-beat-pill" style={{ "--bp-c": "var(--kind-action)" }}>
              Action
            </span>
            <span className="hp-vis-beat-pill" style={{ "--bp-c": "var(--choice)" }}>
              SFX
            </span>
            <span className="hp-vis-beat-pill" style={{ "--bp-c": "var(--kind-narration)" }}>
              Thought
            </span>
          </div>
        </div>

        <div className="hp-tile-copy">
          <h3 className="hp-tile-title">Scene Studio &amp; cast</h3>
          <p className="hp-tile-caption">
            Open any card in focus mode to write full beats, assign speakers, set moods, and frame
            scene banners.
          </p>
        </div>
      </article>

      {/* Tile 4 (Span 4): Desktop canvas, phone draft */}
      <article
        className="hp-tile hp-tile--span-4 hp-reveal-slot hp-reveal-3 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <span className="hp-tile-glow" aria-hidden="true" />

        <div className="hp-tile-visual hp-vis-sync" aria-hidden="true">
          <div className="hp-sync-desktop">
            <div className="hp-sync-chrome">
              <i />
              <i />
              <i />
            </div>
            <div className="hp-sync-canvas">
              <span className="hp-sync-node is-root" />
              <svg className="hp-sync-wires" viewBox="0 0 32 42" fill="none">
                <path d="M0 21 C14 21, 16 10, 32 10" stroke="var(--accent)" strokeWidth="1.6" />
                <path d="M0 21 C14 21, 16 32, 32 32" stroke="var(--choice)" strokeWidth="1.6" />
              </svg>
              <div className="hp-sync-branch-col">
                <span className="hp-sync-node is-a" />
                <span className="hp-sync-node is-b" />
              </div>
            </div>
          </div>

          <span className="hp-sync-link" />

          <div className="hp-sync-phone">
            <span className="hp-sync-notch" />
            <div className="hp-sync-beats">
              <span className="hp-sync-beat" style={{ "--b-c": "var(--accent)" }} />
              <span className="hp-sync-beat" style={{ "--b-c": "var(--kind-narration)" }} />
              <span className="hp-sync-beat" style={{ "--b-c": "var(--choice)" }} />
            </div>
          </div>
        </div>

        <div className="hp-tile-copy">
          <h3 className="hp-tile-title">Desktop canvas, phone draft</h3>
          <p className="hp-tile-caption">
            Build the full 2D map on your computer. On your phone, the same story opens as a
            vertical beat list so you can jot down scenes anywhere.
          </p>
        </div>
      </article>

      {/* Tile 5 (Span 4): Your script stays yours */}
      <article
        className="hp-tile hp-tile--span-4 hp-reveal-slot hp-reveal-4 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <span className="hp-tile-glow" aria-hidden="true" />

        <div className="hp-tile-visual hp-vis-json" aria-hidden="true">
          <div className="hp-json-status">
            <span className="hp-json-dot" />
            <span>story.json · Cloud synced</span>
          </div>
          <div className="hp-json-block">
            <div className="hp-json-line">
              <span className="hp-json-brace">{"{"}</span>
            </div>
            <div className="hp-json-line is-indent">
              <span className="hp-json-key">&quot;scene&quot;</span>
              <span className="hp-json-punct">: </span>
              <span className="hp-json-str">&quot;Basement Stairs&quot;</span>
              <span className="hp-json-punct">,</span>
            </div>
            <div className="hp-json-line is-indent">
              <span className="hp-json-key">&quot;beats&quot;</span>
              <span className="hp-json-punct">: </span>
              <span className="hp-json-num">3</span>
              <span className="hp-json-punct">,</span>
            </div>
            <div className="hp-json-line is-indent">
              <span className="hp-json-key">&quot;choices&quot;</span>
              <span className="hp-json-punct">: [</span>
              <span className="hp-json-str">&quot;Open&quot;</span>
              <span className="hp-json-punct">, </span>
              <span className="hp-json-str">&quot;Run&quot;</span>
              <span className="hp-json-punct">]</span>
            </div>
            <div className="hp-json-line">
              <span className="hp-json-brace">{"}"}</span>
            </div>
          </div>
        </div>

        <div className="hp-tile-copy">
          <h3 className="hp-tile-title">Your script stays yours</h3>
          <p className="hp-tile-caption">
            Cloud-saved to your account, testable in guest mode without signing up, and exportable
            as plain JSON anytime.
          </p>
        </div>
      </article>
    </div>
  );
}

/* =========================================================================
   BAND C: INTERACTIVE TABBED SHOWCASE ("How the editor works")
   ========================================================================= */
function ShowcaseVisualMap() {
  const [route, setRoute] = useState("open");
  const isOpen = route === "open";

  return (
    <div className="hp-mock-panel hp-mock-map">
      <div className="hp-mock-topbar">
        <span className="hp-mock-file">two-voices-act1.json</span>
        <div className="hp-route-pills" role="group" aria-label="Trace branch route">
          <button
            type="button"
            onClick={() => setRoute("open")}
            className={`hp-mini-pill t-press ${isOpen ? "is-active" : ""}`.trim()}
            aria-pressed={isOpen}
          >
            Open door
          </button>
          <button
            type="button"
            onClick={() => setRoute("run")}
            className={`hp-mini-pill t-press ${!isOpen ? "is-active" : ""}`.trim()}
            aria-pressed={!isOpen}
          >
            Leave house
          </button>
        </div>
      </div>

      <div className="hp-timeline-diagram is-drawn">
        <div className="hp-tl-col">
          <div className="hp-tl-node is-source">
            <div className="hp-tl-node-head">
              <span>Basement Stairs</span>
              <span className="hp-tl-tag">Act I</span>
            </div>
            <div className="hp-tl-rail-row">
              <span className="hp-tl-rail" style={{ background: "var(--kind-narration)" }} />
              <span className="hp-tl-text">Lights die. Voice behind cellar door.</span>
            </div>
            <div className="hp-tl-rail-row">
              <span className="hp-tl-rail" style={{ background: "var(--kind-dialogue)" }} />
              <span className="hp-tl-text">Maya · grabbing your sleeve</span>
            </div>
            <div className="hp-tl-ports">
              <button
                type="button"
                onClick={() => setRoute("open")}
                className={`hp-tl-port ${isOpen ? "is-active" : ""}`.trim()}
              >
                <span>Unlock cellar door</span>
                <span className="hp-tl-dot" />
              </button>
              <button
                type="button"
                onClick={() => setRoute("run")}
                className={`hp-tl-port ${!isOpen ? "is-active" : ""}`.trim()}
              >
                <span>Barricade &amp; run</span>
                <span className="hp-tl-dot" />
              </button>
            </div>
          </div>
        </div>

        <svg className="hp-tl-wires" viewBox="0 0 92 172" fill="none" aria-hidden="true">
          <path
            d="M 2 118 C 44 118, 48 42, 90 42"
            className={`hp-tl-wire-path ${isOpen ? "is-active" : "is-muted"}`}
          />
          <path
            d="M 2 146 C 44 146, 48 130, 90 130"
            className={`hp-tl-wire-path ${!isOpen ? "is-active" : "is-muted"}`}
          />
        </svg>

        <div className="hp-tl-col hp-tl-outcomes">
          <button
            type="button"
            onClick={() => setRoute("open")}
            className={`hp-tl-node hp-tl-outcome ${isOpen ? "is-active" : "is-muted"}`.trim()}
          >
            <div className="hp-tl-node-head">
              <span>Unlock the Cellar</span>
              <span className="kind-dot" style={{ background: "var(--kind-action)" }} />
            </div>
            <div className="hp-tl-outcome-meta">Truth path started · Entity released</div>
          </button>

          <button
            type="button"
            onClick={() => setRoute("run")}
            className={`hp-tl-node hp-tl-outcome ${!isOpen ? "is-active" : "is-muted"}`.trim()}
          >
            <div className="hp-tl-node-head">
              <span>Barricade &amp; Run</span>
              <span className="kind-dot" style={{ background: "var(--kind-narration)" }} />
            </div>
            <div className="hp-tl-outcome-meta">Survived Act I · Mystery unresolved</div>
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
          Active route
        </span>
        <span>
          <span className="kind-dot" style={{ background: "var(--choice)" }} />
          Choice port
        </span>
      </div>
    </div>
  );
}

function ShowcaseVisualImporter() {
  return (
    <div className="hp-mock-panel hp-mock-importer">
      <div className="hp-mock-topbar">
        <span className="hp-mock-file">act1_draft_final.docx</span>
        <span className="hp-mock-pill tabular">3 scenes · 2 choices found</span>
      </div>

      <div className="hp-importer-split">
        <div className="hp-importer-raw">
          <span className="hp-importer-col-label">Source script</span>
          <div className="hp-importer-code">
            <div className="hp-code-line is-scene">## SCENE 1: BASEMENT STAIRS</div>
            <div className="hp-code-line">The hallway lights cut out.</div>
            <div className="hp-code-line is-speaker">
              <strong>MAYA</strong> (whispering): Do not open it.
            </div>
            <div className="hp-code-line is-branch">&gt; Unlock the cellar door</div>
            <div className="hp-code-line is-branch">&gt; Barricade it and run</div>
          </div>
        </div>

        <div className="hp-importer-mid" aria-hidden="true">
          <IconArrowRight size={16} />
        </div>

        <div className="hp-importer-parsed">
          <span className="hp-importer-col-label">Parsed cards</span>
          <div className="hp-parsed-card" style={{ "--p-accent": "var(--kind-dialogue)" }}>
            <div className="hp-parsed-head">
              <span>Basement Stairs</span>
              <span>2 beats</span>
            </div>
            <div className="hp-parsed-chips">
              <span className="hp-parsed-chip">
                <IconCornerDownRight size={11} />
                Open door
              </span>
              <span className="hp-parsed-chip">
                <IconCornerDownRight size={11} />
                Leave house
              </span>
            </div>
          </div>

          <div className="hp-parsed-cast">
            <span className="hp-parsed-cast-label">Cast found:</span>
            <span className="hp-cast-pill">
              <i style={{ background: "var(--kind-dialogue)" }} />
              Maya
            </span>
            <span className="hp-cast-pill">
              <i style={{ background: "var(--kind-narration)" }} />
              Protagonist
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShowcaseVisualMobile() {
  const [viewMode, setViewMode] = useState("sheet");

  return (
    <div className="hp-mock-panel hp-mock-mobile">
      <div className="hp-mock-topbar">
        <span className="hp-mock-file">Phone Draft Mode · Mobile Web</span>
        <div className="hp-route-pills" role="group" aria-label="Mobile view mode">
          <button
            type="button"
            onClick={() => setViewMode("sheet")}
            className={`hp-mini-pill t-press ${viewMode === "sheet" ? "is-active" : ""}`.trim()}
            aria-pressed={viewMode === "sheet"}
          >
            Beat list
          </button>
          <button
            type="button"
            onClick={() => setViewMode("map")}
            className={`hp-mini-pill t-press ${viewMode === "map" ? "is-active" : ""}`.trim()}
            aria-pressed={viewMode === "map"}
          >
            2D Map
          </button>
        </div>
      </div>

      <div className="hp-mobile-stage-grid">
        <div className="hp-phone-device">
          <div className="hp-phone-notch" aria-hidden="true" />
          <div className="hp-phone-header">
            <span>Two Voices</span>
            <span className="hp-phone-mode-tag">{viewMode === "sheet" ? "Draft" : "Map"}</span>
          </div>

          {viewMode === "sheet" ? (
            <div className="hp-phone-body" key="sheet">
              <div className="hp-phone-card" style={{ "--c-rail": "var(--kind-dialogue)" }}>
                <div className="hp-phone-card-head">
                  <strong>Basement Stairs</strong>
                  <span>Act I</span>
                </div>
                <p>Maya: &ldquo;That&apos;s not me. Do not open that door.&rdquo;</p>
                <div className="hp-phone-branches">
                  <span>Open door →</span>
                  <span>Leave house →</span>
                </div>
              </div>
              <div className="hp-phone-card" style={{ "--c-rail": "var(--kind-action)" }}>
                <div className="hp-phone-card-head">
                  <strong>Unlock the Cellar</strong>
                  <span>SFX + Thought</span>
                </div>
                <p>Deadbolt clicks back. Cold air rushes up the stairs.</p>
              </div>
            </div>
          ) : (
            <div className="hp-phone-map" key="map" aria-hidden="true">
              <div className="hp-phone-map-node is-root">Basement Stairs</div>
              <svg className="hp-phone-map-wire" viewBox="0 0 180 34" fill="none">
                <path d="M90 0 C90 16, 44 16, 44 34" stroke="var(--accent)" strokeWidth="1.6" />
                <path d="M90 0 C90 16, 136 16, 136 34" stroke="var(--choice)" strokeWidth="1.6" />
              </svg>
              <div className="hp-phone-map-row">
                <div className="hp-phone-map-node is-leaf">Cellar</div>
                <div className="hp-phone-map-node is-leaf">Barricade</div>
              </div>
            </div>
          )}
        </div>

        <div className="hp-mobile-notes">
          <div className="hp-mobile-note-item">
            <span className="hp-mobile-note-k">Vertical scrolling</span>
            <span className="hp-mobile-note-v">
              Cards stack vertically so you can read and edit comfortably on a phone screen.
            </span>
          </div>
          <div className="hp-mobile-note-item">
            <span className="hp-mobile-note-k">Same project data</span>
            <span className="hp-mobile-note-v">
              Any beat you add on mobile appears on your desktop canvas when you return.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShowcaseVisualStudio() {
  const [beatType, setBeatType] = useState("dialogue");
  const sample = STUDIO_BEAT_META[beatType];

  return (
    <div className="hp-mock-panel hp-mock-studio">
      <div className="hp-mock-topbar">
        <span className="hp-mock-file">{sample.scene}</span>
        <span className="stage-card-kind">
          <span className="kind-dot" style={{ background: sample.color }} />
          <span>{sample.kind} · {sample.mood}</span>
        </span>
      </div>

      <ElasticSegmentedTabs
        options={STUDIO_BEAT_TABS}
        value={beatType}
        onChange={setBeatType}
        ariaLabel="Scene Studio beat format"
        fullWidth
        size="sm"
      />

      <div className="hp-script-preview">
        <div className="hp-script-preview-body" key={beatType}>
          {beatType === "dialogue" && (
            <div className="beat-item hp-beat-swap-in">
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                  Maya
                </span>
                <span className="beat-delivery">grabbing your sleeve</span>
              </div>
              <div>That&apos;s not me. Do not open that door.</div>
            </div>
          )}

          {beatType === "thought" && (
            <div className="beat-item beat-thought hp-beat-swap-in">
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-narration)" }} />
                  Protagonist
                </span>
                <span className="beat-delivery">internal</span>
              </div>
              <div>
                The voice stops mid-sentence. Something is standing two steps down.
              </div>
            </div>
          )}

          {beatType === "action" && (
            <div className="beat-item beat-action hp-beat-swap-in">
              You wedge a chair under the handle and sprint out into the rain.
            </div>
          )}

          {beatType === "sfx" && (
            <div className="beat-sfx hp-beat-swap-in">
              <span className="beat-sfx-label">SFX</span>
              <span>Deadbolt clicks back. Cold air rushes up the stairs.</span>
            </div>
          )}

          {beatType === "ui" && (
            <div className="beat-ui hp-beat-swap-in">
              <div className="beat-ui-header">
                <span>Truth path started</span>
                <span className="beat-ui-delivery">· Entity released</span>
              </div>
              <div>Unlocks Act II Cellar Investigation</div>
            </div>
          )}
        </div>
        <div className="hp-script-preview-foot">{sample.caption}</div>
      </div>
    </div>
  );
}

function EditorTabbedShowcase() {
  const [activeTabId, setActiveTabId] = useState("map");
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeTabId) || SHOWCASE_TABS[0];

  function handleTabKeyDown(e, idx) {
    let nextIdx = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % SHOWCASE_TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + SHOWCASE_TABS.length) % SHOWCASE_TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = SHOWCASE_TABS.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    setActiveTabId(SHOWCASE_TABS[nextIdx].id);
  }

  return (
    <div className="hp-showcase-wrap">
      <div
        className="hp-showcase-tabs"
        role="tablist"
        aria-label="How the Sceneplot editor works"
      >
        {SHOWCASE_TABS.map((tab, idx) => {
          const isActive = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => {
                playSoftTick();
                setActiveTabId(tab.id);
              }}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`hp-showcase-pill t-press ${isActive ? "is-active" : ""}`.trim()}
            >
              <span className="hp-showcase-pill-num tabular">{tab.num}.</span>
              <span className="hp-showcase-pill-text">{tab.label.slice(4)}</span>
            </button>
          );
        })}
      </div>

      <div className="hp-showcase-stage" role="tabpanel">
        <div className="hp-showcase-copy" key={`copy-${activeTab.id}`}>
          <span className="hp-showcase-eyebrow tabular">{activeTab.eyebrow}</span>
          <h3 className="hp-showcase-headline">{activeTab.headline}</h3>
          <p className="hp-showcase-desc">{activeTab.copy}</p>
          <ul className="hp-showcase-bullets">
            {activeTab.bullets.map((bullet, i) => (
              <li key={i} className="hp-showcase-bullet">
                <span className="hp-showcase-check" aria-hidden="true">
                  <IconCheck size={13} />
                </span>
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="hp-showcase-visual" key={`vis-${activeTab.id}`}>
          {activeTab.id === "map" && <ShowcaseVisualMap />}
          {activeTab.id === "importer" && <ShowcaseVisualImporter />}
          {activeTab.id === "mobile" && <ShowcaseVisualMobile />}
          {activeTab.id === "studio" && <ShowcaseVisualStudio />}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   BAND D: DEDICATED THEMES SHOWCASE ("Five workspace themes")
   ========================================================================= */
function ThemeGallerySection({ theme, onThemeChange }) {
  const originalTheme = THEMES.find((t) => t.isOriginal) || THEMES[0];
  const optionalThemes = THEMES.filter((t) => t.id !== originalTheme.id);
  const isOriginalActive = originalTheme.id === theme;

  return (
    <div
      className="hp-theme-hierarchy"
      role="radiogroup"
      aria-label="Workspace themes"
    >
      {/* Featured Full-Width Original Sceneplot Theme Card */}
      <button
        type="button"
        role="radio"
        aria-checked={isOriginalActive}
        onClick={(e) => {
          playSoftTick();
          const origin = extractClickOrigin(e);
          onThemeChange(originalTheme.id, origin || e);
        }}
        onMouseMove={handleSheenMove}
        className={`hp-theme-card hp-theme-card-original has-sheen t-press hp-reveal-slot ${isOriginalActive ? "is-active" : ""}`.trim()}
      >
        <span className="card-sheen" aria-hidden="true" />

        <div className="hp-theme-original-copy">
          <div className="hp-theme-original-head">
            <span className="hp-theme-original-brand">
              <BrandMark size={20} />
              <span className="hp-theme-card-name">{originalTheme.name}</span>
              <span className="theme-original-badge">Default</span>
            </span>
            {isOriginalActive && (
              <span className="hp-theme-active-badge">
                <IconCheck size={13} />
                <span>Active</span>
              </span>
            )}
          </div>
          <p className="hp-theme-original-sub">
            Default workspace palette. {originalTheme.tagline}.
          </p>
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

      <div className="hp-theme-divider">
        <span>Optional themes</span>
      </div>

      <div className="hp-theme-optional-grid">
        {optionalThemes.map((t, idx) => {
          const isActive = t.id === theme;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={(e) => {
                playSoftTick();
                const origin = extractClickOrigin(e);
                onThemeChange(t.id, origin || e);
              }}
              onMouseMove={handleSheenMove}
              className={`hp-theme-card has-sheen t-press hp-reveal-slot ${isActive ? "is-active" : ""}`.trim()}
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

/* =========================================================================
   BAND F: COMPACT CONTROLS LAB ("Editor controls")
   ========================================================================= */
function ControlsLabSection() {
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
    <div className="hp-lab-grid">
      {/* Row 1 Left (Span 7): Progress save button */}
      <article
        className="hp-bento-card hp-lab-card hp-lab--span-7 hp-reveal-slot hp-reveal-1 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head">
          <h3 className="hp-bento-title">Progress save button</h3>
          <p className="hp-bento-desc">
            Fixed-width button compresses into a thin progress line while saving, then confirms when
            synced.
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

      {/* Row 1 Right (Span 5): Hold-to-delete protection */}
      <article
        className="hp-bento-card hp-lab-card hp-lab--span-5 hp-reveal-slot hp-reveal-2 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head">
          <h3 className="hp-bento-title">Hold-to-delete protection</h3>
          <p className="hp-bento-desc">
            Prevents accidental deletes. Release before 750ms and the fill bar drains back.
          </p>
        </div>

        <div className="hp-control-row hp-control-row--tall">
          <div className="hp-control-copy">
            <span className="hp-control-label">Delete guard</span>
            <span className="hp-control-meta">
              {discarded ? "Branch deleted. Ready to test again." : "Hold 750ms or release early"}
            </span>
          </div>
          <HoldToConfirmButton
            onConfirm={triggerDemoDiscard}
            className="btn-sm"
            holdingLabel="Hold to delete..."
            title="Press and hold for 750ms to confirm"
          >
            Delete branch
          </HoldToConfirmButton>
        </div>
      </article>

      {/* Row 2 Left (Span 5): Keyboard shortcuts */}
      <article
        className="hp-bento-card hp-lab-card hp-lab--span-5 hp-reveal-slot hp-reveal-3 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head">
          <h3 className="hp-bento-title">Keyboard shortcuts</h3>
          <p className="hp-bento-desc">
            Common canvas actions sit under single keys. Click any row to check what it does.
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
                <span className="hp-shortcut-label">{item.label}</span>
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
                : "Click a shortcut above to inspect its editor command."
            }
          />
        </div>
      </article>

      {/* Row 2 Right (Span 7): Quick scene search */}
      <article
        className="hp-bento-card hp-lab-card hp-lab--span-7 hp-reveal-slot hp-reveal-4 has-sheen"
        onMouseMove={handleSheenMove}
      >
        <span className="card-sheen" aria-hidden="true" />
        <div className="hp-bento-head hp-bento-head-row">
          <div>
            <h3 className="hp-bento-title">Quick scene search</h3>
            <p className="hp-bento-desc">
              Expand the search bar to filter scenes by title, kind, or branch tag.
            </p>
          </div>
          <ExpandableSearch
            value={filterQuery}
            onChange={setFilterQuery}
            placeholder="Try 'cellar' or 'barricade'"
            ariaLabel="Filter demo scenes"
            matchCount={filterQuery.trim() ? matchedScenes.length : null}
            expandedWidth={204}
          />
        </div>

        <div className="hp-search-demo-list">
          {matchedScenes.length === 0 ? (
            <div className="hp-search-demo-empty">
              No scene matches &ldquo;{filterQuery.trim()}&rdquo;
            </div>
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
    </div>
  );
}

export default function HomePage({
  theme: themeProp,
  onThemeChange: onThemeChangeProp,
  onLaunchGuest,
  onOpenAuth,
  onOpenDashboard,
  isAuthenticated = false,
  onReplayIntro,
  heroSettled = true,
}) {
  const storeTheme = useTheme();
  const theme = themeProp || storeTheme;
  const onThemeChange = onThemeChangeProp || switchTheme;
  const shellRef = useRef(null);
  const headerWrapRef = useRef(null);
  const progressBarRef = useRef(null);
  const navLinksRef = useRef(new Map());
  const footerRef = useRef(null);
  const activeNavRef = useRef(null);

  const [replayKick, setReplayKick] = useState(0);

  // Single lightweight IntersectionObserver for all .reveal-on-scroll sections (zero React setState on scroll)
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const targets = shell.querySelectorAll(".reveal-on-scroll");
    if (targets.length === 0) return;

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.classList.add("is-visible", "is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible", "is-revealed");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -36px 0px" }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Single rAF-throttled scroll handler writing strictly to DOM refs (ZERO React setState on scroll)
  useEffect(() => {
    const shell = shellRef.current;
    const headerWrap = headerWrapRef.current;
    const progressBar = progressBarRef.current;
    const footer = footerRef.current;
    if (!shell) return;

    const reduced = prefersReducedMotion();
    if (reduced) {
      shell.style.setProperty("--footer-progress", "1");
    }

    let rafId = 0;

    function updateOnScroll() {
      rafId = 0;
      const y = window.scrollY || 0;

      // 1. Top 2px scroll-progress hairline via transform: scaleX(...)
      if (progressBar) {
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.max(0, Math.min(1, y / docH));
        progressBar.style.transform = `scaleX(${pct.toFixed(4)})`;
      }

      // 2. Sticky header pill morph via direct DOM class toggle
      if (headerWrap) {
        headerWrap.classList.toggle("is-scrolled", y > 48);
      }

      // 3. Active navbar link highlight via direct DOM class toggle
      let current = null;
      const offset = y + 220;
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= offset) {
          current = item.id;
        }
      }
      if (current !== activeNavRef.current) {
        activeNavRef.current = current;
        navLinksRef.current.forEach((linkEl, id) => {
          const isMatch = id === current;
          linkEl.classList.toggle("is-active", isMatch);
          if (isMatch) linkEl.setAttribute("aria-current", "true");
          else linkEl.removeAttribute("aria-current");
        });
      }

      // 4. Footer parallax reveal CSS variable
      if (footer && !reduced) {
        const rect = footer.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const span = Math.max(1, rect.height);
        const raw = (vh - rect.top) / span;
        const clamped = Math.max(0, Math.min(1, raw));
        const eased = 1 - Math.pow(1 - clamped, 2.2);
        shell.style.setProperty("--footer-progress", eased.toFixed(4));
      }
    }

    function scheduleScrollUpdate() {
      if (rafId) return;
      rafId = requestAnimationFrame(updateOnScroll);
    }

    updateOnScroll();
    window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
    window.addEventListener("resize", scheduleScrollUpdate, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleScrollUpdate);
      window.removeEventListener("resize", scheduleScrollUpdate);
    };
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  function handleScrollTop(e) {
    e.preventDefault();
    scrollToTop();
  }

  function handleNavClick(e, sectionId) {
    e.preventDefault();
    if (sectionId === activeNavRef.current && window.scrollY > 48) {
      scrollToTop();
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  }

  const handleOpenStudio = isAuthenticated ? onOpenDashboard : () => onOpenAuth("login");
  const handleStartWriting = isAuthenticated ? onOpenDashboard : () => onOpenAuth("register");

  return (
    <div id="top" ref={shellRef} className="hp-shell">
      <NightSkyBackdrop />

      {/* 2px GPU Scroll-Progress Hairline driven by rAF transform: scaleX(...) */}
      <div className="hp-scroll-progress" aria-hidden="true">
        <span ref={progressBarRef} className="hp-scroll-progress-bar" />
      </div>

      {/* Sticky Header -> Morphs into Centered Floating Obsidian Pill past 48px */}
      <header ref={headerWrapRef} className="hp-header-wrap">
        <div className="hp-header">
          <div className="hp-header-inner">
            <a
              href="#top"
              onClick={handleScrollTop}
              className="brand-lockup brand-lockup--interactive hp-brand-link"
            >
              <BrandMark size={32} />
              <span className="brand-wordmark">Sceneplot</span>
            </a>

            <nav className="hp-nav" aria-label="Homepage sections">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  ref={(el) => {
                    if (el) navLinksRef.current.set(item.id, el);
                    else navLinksRef.current.delete(item.id);
                  }}
                  href={`#${item.id}`}
                  onClick={(e) => handleNavClick(e, item.id)}
                  className="hp-nav-link"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="hp-header-actions">
              <ThemePicker theme={theme} onChange={onThemeChange} />
              <AmbientSoundToggle />
              <button
                type="button"
                onClick={() => {
                  setReplayKick((n) => n + 1);
                  onReplayIntro();
                }}
                className="btn-icon btn-ghost t-press hp-replay-icon-btn"
                title="Replay intro"
                aria-label="Replay intro"
              >
                <span
                  key={replayKick}
                  className={`tool-rail-icon ${replayKick > 0 ? "is-kick-undo" : ""}`.trim()}
                  aria-hidden="true"
                >
                  <IconRotateCcw size={15} />
                </span>
              </button>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="btn-secondary btn-sm t-press"
                >
                  Your stories
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="btn-secondary btn-sm t-press"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`hp-hero-viewport ${heroSettled ? "is-settled" : "is-pre-settle"}`}>
        {/* BAND A: HERO + COMPACT INTERACTIVE BACKSTAGE STAGE */}
        <section id="demo" className="hp-hero-section">
          <div className="hp-hero-copy">
            <h1 className="hp-hero-title hp-stagger hp-stagger-1">
              Write branching game dialogue.
            </h1>
            <p className="hp-hero-subtitle hp-stagger hp-stagger-2">
              A visual editor for branching game scripts. Write scenes, wire player choices, and
              keep track of every path in one workspace.
            </p>
            <div className="hp-hero-cta hp-stagger hp-stagger-3">
              <MagneticButton
                type="button"
                onClick={handleOpenStudio}
                className="btn-primary hp-cta-primary"
              >
                <span>Open studio</span>
                <span className="hp-arrow-glide" aria-hidden="true">
                  <IconArrowRight size={15} />
                </span>
              </MagneticButton>
              <button
                type="button"
                onClick={onLaunchGuest}
                className="btn-secondary hp-cta-secondary t-press"
              >
                Try guest sandbox
              </button>
            </div>

            <div className="hp-trust-strip hp-stagger hp-stagger-3" aria-label="Core features">
              {HERO_FACTS.map((item, idx) => (
                <span key={item.id} className="hp-trust-item">
                  <span className="hp-trust-icon" aria-hidden="true">
                    <HeroFactIcon kind={item.icon} />
                  </span>
                  <span>{item.label}</span>
                  {idx < HERO_FACTS.length - 1 && (
                    <span className="hp-trust-sep" aria-hidden="true">·</span>
                  )}
                </span>
              ))}
            </div>
          </div>

          <div className="hp-stage-outer hp-stagger hp-stagger-4">
            <BackstageStage variant="hero" />
          </div>
        </section>

        {/* BAND B: ANIMATED RAW SCRIPT -> LIVE NODES SHOWCASE */}
        <section id="compile" className="hp-band hp-section reveal-on-scroll">
          <div className="hp-section-head">
            <span className="hp-kicker tabular">01 / SCRIPT COMPILER</span>
            <SlicedHeading text="From plain script to playable graph." className="hp-section-title" />
            <p className="hp-section-sub">
              Write in a normal document or paste from Google Docs. Every scene, speaker, and choice
              compiles into linked cards.
            </p>
          </div>

          <div className="hp-reveal-slot hp-reveal-1">
            <ScriptToGraphDemo />
          </div>
        </section>

        {/* BAND C: ASYMMETRIC BENTO GRID ("What it does") */}
        <section id="features" className="hp-band hp-section reveal-on-scroll">
          <div className="hp-section-head">
            <span className="hp-kicker tabular">02 / CAPABILITIES</span>
            <SlicedHeading text="What it does" className="hp-section-title" />
            <p className="hp-section-sub">
              Core tools for writing scenes, linking branches, and keeping scripts organized across
              devices.
            </p>
          </div>

          <BentoShowcaseGrid />
        </section>

        {/* BAND D: INTERACTIVE TABBED SHOWCASE ("How the editor works") */}
        <section id="editor" className="hp-band hp-section reveal-on-scroll">
          <div className="hp-section-head">
            <span className="hp-kicker tabular">03 / WORKSPACE</span>
            <SlicedHeading text="How the editor works" className="hp-section-title" />
            <p className="hp-section-sub">
              Select a view to inspect how Sceneplot handles branching, imports, phone drafting, and
              scene writing.
            </p>
          </div>

          <div className="hp-reveal-slot hp-reveal-1">
            <EditorTabbedShowcase />
          </div>
        </section>

        {/* BAND E: DEDICATED THEMES SHOWCASE ("Five workspace themes") */}
        <section id="themes" className="hp-band hp-section reveal-on-scroll">
          <div className="hp-section-head hp-section-head-split">
            <div>
              <span className="hp-kicker tabular">04 / THEMES</span>
              <SlicedHeading text="Five workspace themes" className="hp-section-title" />
              <p className="hp-section-sub">
                Switch the palette anytime. Every card, wire, and panel updates with it.
              </p>
            </div>
            <span className="hp-theme-active-indicator tabular">
              Active: <strong>{THEMES.find((t) => t.id === theme)?.name || "Sceneplot"}</strong>
            </span>
          </div>

          <ThemeGallerySection
            theme={theme}
            onThemeChange={onThemeChange}
          />
        </section>

        {/* BAND F: BORDERLESS 01 / 02 / 03 WORKFLOW STRIP (ZERO CARDS) */}
        <section id="workflow" className="hp-band hp-workflow-band reveal-on-scroll">
          <div className="hp-workflow-inner">
            <div className="hp-workflow-top">
              <span className="hp-kicker tabular">05 / WORKFLOW</span>
              <SlicedHeading text="From draft to linked graph." className="hp-workflow-heading" />
            </div>

            <div className="hp-workflow-rule" aria-hidden="true" />

            <ol className="hp-workflow-strip">
              {WORKFLOW_STEPS.map((step, idx) => (
                <li
                  key={step.num}
                  className="hp-workflow-step hp-reveal-slot"
                  style={{ transitionDelay: `${idx * 65}ms` }}
                >
                  <span className="hp-workflow-accent-bar" aria-hidden="true" />
                  <span className="hp-workflow-num tabular" aria-hidden="true">
                    {step.num}
                  </span>
                  <h3 className="hp-workflow-title">{step.title}</h3>
                  <p className="hp-workflow-desc">{step.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* BAND G: EDITOR CONTROLS ("Editor controls") */}
        <section id="controls" className="hp-band hp-section reveal-on-scroll">
          <div className="hp-section-head">
            <span className="hp-kicker tabular">06 / CONTROLS</span>
            <SlicedHeading text="Editor controls" className="hp-section-title" />
            <p className="hp-section-sub">
              Test the actual controls used inside the workspace.
            </p>
          </div>

          <ControlsLabSection />
        </section>

        {/* BAND H: COMPACT BUILD LOG ("Recent releases", borderless hairline table) */}
        <section id="releases" className="hp-band hp-section reveal-on-scroll">
          <div className="hp-section-head">
            <span className="hp-kicker tabular">07 / BUILD LOG</span>
            <SlicedHeading text="Recent releases" className="hp-section-title" />
            <p className="hp-section-sub">
              Shipped workspace updates across the graph editor, mobile companion, and account
              layer.
            </p>
          </div>

          <ol className="hp-releases-list">
            {RECENT_RELEASES.map((item, idx) => (
              <li
                key={item.version}
                className="hp-release-row hp-reveal-slot"
                style={{ transitionDelay: `${idx * 55}ms` }}
              >
                <span className="hp-release-ver tabular">{item.version}</span>
                <span className="hp-release-name">{item.title}</span>
                <span className="hp-release-desc">{item.desc}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* BAND H: BORDERLESS FINAL CTA BAND */}
        <section className="hp-final-cta hp-closer-section reveal-on-scroll">
          <div className="hp-final-spotlight" aria-hidden="true" />
          <div className="hp-final-inner hp-reveal-slot hp-reveal-1">
            <SlicedHeading
              text="Start mapping your script."
              className="hp-final-title"
            />
            <p className="hp-final-sub">
              Open the guest sandbox right away, or create an account to save projects to the cloud.
            </p>
            <div className="hp-final-actions">
              <MagneticButton
                type="button"
                onClick={handleStartWriting}
                className="btn-primary hp-cta-primary"
              >
                <span>{isAuthenticated ? "Open your stories" : "Start writing free"}</span>
                <span className="hp-arrow-glide" aria-hidden="true">
                  <IconArrowRight size={15} />
                </span>
              </MagneticButton>
              <button
                type="button"
                onClick={onLaunchGuest}
                className="btn-secondary hp-cta-secondary t-press"
              >
                Try guest sandbox
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Full-Width Frosted Accent Footer with Scroll-Driven Parallax Reveal */}
      <footer ref={footerRef} className="hp-yellow-footer">
        <div className="hp-yellow-footer-surface">
          <div className="hp-yellow-footer-inner">
            <div className="hp-yf-top">
              <div className="hp-yf-col hp-yf-col--brand" style={{ "--col-step": 0 }}>
                <a href="#top" onClick={handleScrollTop} className="hp-yf-brand">
                  <span className="hp-yf-brand-mark" aria-hidden="true">
                    <BrandMark size={28} />
                  </span>
                  <span className="hp-yf-wordmark">Sceneplot</span>
                </a>
                <p className="hp-yf-tagline">
                  Branching dialogue editor for RPGs and indie games.
                </p>
              </div>

              <div className="hp-yf-link-groups">
                <div className="hp-yf-col" style={{ "--col-step": 1 }}>
                  <span className="hp-yf-col-title">Studio</span>
                  <div className="hp-yf-links">
                    <button
                      type="button"
                      onClick={onLaunchGuest}
                      className="hp-yf-link-btn"
                    >
                      Guest sandbox
                    </button>
                    {isAuthenticated ? (
                      <button
                        type="button"
                        onClick={onOpenDashboard}
                        className="hp-yf-link-btn"
                      >
                        Your stories
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenAuth("login")}
                        className="hp-yf-link-btn"
                      >
                        Sign in
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onReplayIntro}
                      className="hp-yf-link-btn"
                    >
                      Replay intro
                    </button>
                    <button
                      type="button"
                      onClick={scrollToTop}
                      className="hp-yf-link-btn"
                    >
                      Back to top ↑
                    </button>
                  </div>
                </div>

                <div className="hp-yf-col" style={{ "--col-step": 2 }}>
                  <span className="hp-yf-col-title">Project</span>
                  <div className="hp-yf-links">
                    <a
                      href="https://github.com/FeryelDell"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hp-yf-link"
                    >
                      GitHub
                    </a>
                    <a
                      href="https://feryeldell.github.io/Portfolio/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hp-yf-link"
                    >
                      Portfolio
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="hp-yf-bottom" style={{ "--col-step": 3 }}>
              <span>© 2026 Sceneplot · Built by Feryel. All rights reserved.</span>
              <button
                type="button"
                onClick={scrollToTop}
                className="hp-yf-link-btn hp-yf-bottom-top"
              >
                Back to top ↑
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
