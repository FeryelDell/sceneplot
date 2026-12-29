import { useCallback, useEffect, useId, useRef, useState } from "react";
import { IconArrowRight, IconCornerDownRight, IconRotateCcw } from "./Icons";
import { prefersReducedMotion } from "./motionUtils";
import { playSoftTick } from "./ambientAudio";

const SCRIPT_BLOCKS = [
  {
    id: "scene",
    stage: 1,
    tag: "Scene + Action",
    accent: "var(--kind-narration)",
    heading: "INT. CELLAR STAIRS",
    text: "The hallway lights cut out. Someone calls your name from behind the locked cellar door.",
  },
  {
    id: "maya",
    stage: 2,
    tag: "Dialogue",
    accent: "var(--kind-dialogue)",
    speaker: "MAYA",
    delivery: "(grabbing your sleeve)",
    text: "\"That is not me. Do not open that door.\"",
  },
  {
    id: "choice-open",
    stage: 3,
    tag: "Choice 1",
    accent: "#E05263",
    choiceCode: "[CHOICE 1]",
    text: "Unlock the cellar door",
    target: "Unlock the Cellar",
  },
  {
    id: "choice-run",
    stage: 4,
    tag: "Choice 2",
    accent: "#7EA6F6",
    choiceCode: "[CHOICE 2]",
    text: "Barricade the stairs",
    target: "Barricade & Run",
  },
];

export default function ScriptToGraphDemo() {
  const uid = useId().replace(/:/g, "");
  const sectionRef = useRef(null);
  const timersRef = useRef([]);
  const hasPlayedRef = useRef(false);

  const [compileStage, setCompileStage] = useState(() =>
    typeof window !== "undefined" && prefersReducedMotion() ? 4 : 0
  );
  const [pulseTick, setPulseTick] = useState(0);
  const [hoveredId, setHoveredId] = useState(null);
  const [lockedId, setLockedId] = useState(null);
  const [isOffscreen, setIsOffscreen] = useState(false);

  const activeId = hoveredId || lockedId;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  const runChoreography = useCallback(() => {
    clearTimers();
    if (prefersReducedMotion()) {
      setCompileStage(4);
      return;
    }

    setCompileStage(0);
    setLockedId(null);

    const steps = [
      { delay: 220, stage: 1 },
      { delay: 1020, stage: 2 },
      { delay: 1860, stage: 3 },
      { delay: 2680, stage: 4 },
    ];

    timersRef.current = steps.map((step) =>
      setTimeout(() => {
        setCompileStage(step.stage);
        setPulseTick((n) => n + 1);
      }, step.delay)
    );
  }, [clearTimers]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsOffscreen(!entry.isIntersecting);
        if (entry.isIntersecting && !hasPlayedRef.current) {
          hasPlayedRef.current = true;
          runChoreography();
        }
      },
      { threshold: 0.2, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimers();
    };
  }, [runChoreography, clearTimers]);

  function handleSelect(id) {
    playSoftTick();
    setLockedId((prev) => (prev === id ? null : id));
  }

  function handleReplay() {
    playSoftTick();
    hasPlayedRef.current = true;
    runChoreography();
  }

  const isSourceActive = activeId === "scene" || activeId === "maya";
  const isOpenActive = activeId === "choice-open";
  const isRunActive = activeId === "choice-run";
  const isDimming = Boolean(activeId);

  return (
    <div
      ref={sectionRef}
      className={`s2g-shell ${isOffscreen ? "is-offscreen" : ""}`.trim()}
    >
      <div className="s2g-topbar">
        <div className="s2g-status tabular">
          <span className={`s2g-status-dot ${compileStage >= 4 ? "is-done" : ""}`.trim()} />
          <span>
            {compileStage >= 4
              ? "3 scenes and 2 choices linked. Hover or click any block."
              : compileStage === 0
                ? "Waiting to compile script..."
                : `Compiling block ${compileStage} of 4...`}
          </span>
        </div>

        <button
          type="button"
          onClick={handleReplay}
          className="s2g-replay-btn t-press"
        >
          <IconRotateCcw size={13} />
          <span>Replay flow</span>
        </button>
      </div>

      <div className="s2g-grid">
        {/* LEFT PANEL: Raw game script document */}
        <div className="s2g-panel s2g-doc-panel">
          <div className="s2g-panel-head">
            <span className="s2g-file-name">scene_01.docx</span>
            <span className="s2g-panel-badge">Raw script</span>
          </div>

          <div className="s2g-doc-body">
            {SCRIPT_BLOCKS.map((block) => {
              const isCompiled = compileStage >= block.stage;
              const isHighlighted = activeId === block.id;
              const isMuted = isDimming && !isHighlighted;
              return (
                <button
                  key={block.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(block.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => handleSelect(block.id)}
                  aria-pressed={lockedId === block.id}
                  style={{ "--block-accent": block.accent }}
                  className={`s2g-doc-block ${isCompiled ? "is-compiled" : ""} ${isHighlighted ? "is-active" : ""} ${isMuted ? "is-muted" : ""}`.trim()}
                >
                  <div className="s2g-doc-block-meta">
                    <span className="s2g-block-dot" aria-hidden="true" />
                    <span className="s2g-block-tag">{block.tag}</span>
                  </div>

                  {block.heading && (
                    <div className="s2g-doc-heading">{block.heading}</div>
                  )}

                  {block.speaker && (
                    <div className="s2g-doc-speaker">
                      <strong>{block.speaker}</strong>{" "}
                      <span>{block.delivery}</span>
                    </div>
                  )}

                  {block.choiceCode ? (
                    <div className="s2g-doc-choice">
                      <span className="s2g-choice-code">{block.choiceCode}</span>
                      <span className="s2g-choice-copy">{block.text}</span>
                    </div>
                  ) : (
                    <p className="s2g-doc-line">{block.text}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER DIVIDER: Compilation Bridge */}
        <div className="s2g-bridge" aria-hidden="true">
          <span className="s2g-bridge-line" />
          <div className="s2g-bridge-arrow">
            <IconArrowRight size={16} />
            {pulseTick > 0 && (
              <span key={pulseTick} className="s2g-bridge-pulse" />
            )}
          </div>
          <span className="s2g-bridge-line" />
        </div>

        {/* RIGHT PANEL: Live scene graph */}
        <div className="s2g-panel s2g-graph-panel">
          <div className="s2g-panel-head">
            <span className="s2g-file-name">Live scene graph</span>
            <span className="s2g-panel-badge tabular">3 cards · 2 wires</span>
          </div>

          <div className="s2g-graph-stage">
            {/* Root Scene Card: Basement Stairs */}
            <div className="s2g-graph-col s2g-graph-col--root">
              <div
                className={`s2g-node s2g-node--root ${compileStage >= 1 ? "is-compiled" : ""} ${isSourceActive ? "is-active" : ""} ${isDimming && !isSourceActive && !isOpenActive && !isRunActive ? "is-muted" : ""}`.trim()}
              >
                <button
                  type="button"
                  onMouseEnter={() => setHoveredId("scene")}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => handleSelect("scene")}
                  className={`s2g-node-part s2g-node-head-btn ${activeId === "scene" ? "is-part-active" : ""}`.trim()}
                >
                  <div className="s2g-node-title-row">
                    <span className="s2g-node-title">Basement Stairs</span>
                    <span className="s2g-node-kind">Act I</span>
                  </div>
                  <div className="s2g-node-beat is-narration">
                    <span className="s2g-rail" style={{ background: "var(--kind-narration)" }} />
                    <span>Hallway lights cut out. Voice behind cellar door.</span>
                  </div>
                </button>

                <button
                  type="button"
                  onMouseEnter={() => setHoveredId("maya")}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => handleSelect("maya")}
                  className={`s2g-node-part s2g-node-maya ${compileStage >= 2 ? "is-compiled" : ""} ${activeId === "maya" ? "is-part-active" : ""}`.trim()}
                >
                  <span className="s2g-rail" style={{ background: "var(--kind-dialogue)" }} />
                  <div className="s2g-maya-copy">
                    <span className="s2g-maya-name">Maya</span>
                    <span className="s2g-maya-line">That is not me. Do not open that door.</span>
                  </div>
                </button>

                <div className="s2g-node-ports">
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredId("choice-open")}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => handleSelect("choice-open")}
                    style={{ "--port-color": "#E05263" }}
                    className={`s2g-port-row ${compileStage >= 3 ? "is-compiled" : ""} ${isOpenActive ? "is-active" : ""}`.trim()}
                  >
                    <span className="s2g-port-label">
                      <IconCornerDownRight size={12} />
                      <span>Unlock the cellar door</span>
                    </span>
                    <span className="s2g-port-dot" />
                  </button>

                  <button
                    type="button"
                    onMouseEnter={() => setHoveredId("choice-run")}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => handleSelect("choice-run")}
                    style={{ "--port-color": "#7EA6F6" }}
                    className={`s2g-port-row ${compileStage >= 4 ? "is-compiled" : ""} ${isRunActive ? "is-active" : ""}`.trim()}
                  >
                    <span className="s2g-port-label">
                      <IconCornerDownRight size={12} />
                      <span>Barricade the stairs</span>
                    </span>
                    <span className="s2g-port-dot" />
                  </button>
                </div>
              </div>
            </div>

            {/* Colored SVG Bezier Wires (sharp 1.5px stroke + subtle arrowheads, zero drop-shadow) */}
            <svg
              className="s2g-wires-svg"
              viewBox="0 0 88 214"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id={`s2g-arrow-open-${uid}`}
                  viewBox="0 0 8 8"
                  refX="6"
                  refY="4"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M1 1.5 L6.5 4 L1 6.5 Z" fill="#E05263" />
                </marker>
                <marker
                  id={`s2g-arrow-run-${uid}`}
                  viewBox="0 0 8 8"
                  refX="6"
                  refY="4"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M1 1.5 L6.5 4 L1 6.5 Z" fill="#7EA6F6" />
                </marker>
              </defs>
              <path
                d="M 2 146 C 42 146, 46 52, 82 52"
                stroke="#E05263"
                markerEnd={compileStage >= 3 ? `url(#s2g-arrow-open-${uid})` : undefined}
                className={`s2g-wire ${compileStage >= 3 ? "is-drawn" : ""} ${isOpenActive ? "is-active" : ""} ${isDimming && !isOpenActive ? "is-muted" : ""}`.trim()}
                onMouseEnter={() => setHoveredId("choice-open")}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => handleSelect("choice-open")}
              />
              <path
                d="M 2 182 C 42 182, 46 164, 82 164"
                stroke="#7EA6F6"
                markerEnd={compileStage >= 4 ? `url(#s2g-arrow-run-${uid})` : undefined}
                className={`s2g-wire ${compileStage >= 4 ? "is-drawn" : ""} ${isRunActive ? "is-active" : ""} ${isDimming && !isRunActive ? "is-muted" : ""}`.trim()}
                onMouseEnter={() => setHoveredId("choice-run")}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => handleSelect("choice-run")}
              />
            </svg>

            {/* Target Outcome Cards */}
            <div className="s2g-graph-col s2g-graph-col--targets">
              <button
                type="button"
                onMouseEnter={() => setHoveredId("choice-open")}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => handleSelect("choice-open")}
                style={{ "--target-color": "#E05263" }}
                className={`s2g-node s2g-node--target ${compileStage >= 3 ? "is-compiled" : ""} ${isOpenActive ? "is-active" : ""} ${isDimming && !isOpenActive ? "is-muted" : ""}`.trim()}
              >
                <span className="s2g-in-dot" aria-hidden="true" />
                <div className="s2g-node-title-row">
                  <span className="s2g-node-title">Unlock the Cellar</span>
                  <span className="kind-dot" style={{ background: "var(--kind-action)" }} />
                </div>
                <span className="s2g-target-meta">Action · Choice 1 route</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setHoveredId("choice-run")}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => handleSelect("choice-run")}
                style={{ "--target-color": "#7EA6F6" }}
                className={`s2g-node s2g-node--target ${compileStage >= 4 ? "is-compiled" : ""} ${isRunActive ? "is-active" : ""} ${isDimming && !isRunActive ? "is-muted" : ""}`.trim()}
              >
                <span className="s2g-in-dot" aria-hidden="true" />
                <div className="s2g-node-title-row">
                  <span className="s2g-node-title">Barricade &amp; Run</span>
                  <span className="kind-dot" style={{ background: "var(--kind-narration)" }} />
                </div>
                <span className="s2g-target-meta">Narration · Choice 2 route</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
