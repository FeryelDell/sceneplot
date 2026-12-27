import { useCallback, useEffect, useState } from "react";
import { THEMES, switchTheme, useTheme } from "./themes";
import {
  BrandMark,
  IconArrowLeft,
  IconArrowRight,
  IconChevronDown,
  IconChevronRight,
  IconCornerDownRight,
  IconLayoutTree,
  IconX,
} from "./Icons";
import { IconSwap, RollingNumber, TextSwap } from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

const BEAT_SAMPLES = [
  {
    id: "dialogue",
    label: "Dialogue",
    color: "var(--kind-dialogue)",
    speaker: "Mira",
    delivery: "quietly",
    text: "No return address. Nobody leaves paper files unless it is trouble.",
  },
  {
    id: "narration",
    label: "Narration",
    color: "var(--kind-narration)",
    speaker: "Narrator",
    delivery: "",
    text: "Midnight rain blurs the glass across Sector 4.",
  },
  {
    id: "thought",
    label: "Thought",
    color: "var(--kind-narration)",
    speaker: "Mira",
    delivery: "thinking",
    text: "If I open this now, there is no pretending I never saw it.",
  },
  {
    id: "action",
    label: "Action",
    color: "var(--kind-action)",
    speaker: "",
    delivery: "",
    text: "She slides a letter opener beneath the crimson wax seal.",
  },
  {
    id: "sfx",
    label: "SFX",
    color: "var(--kind-action)",
    speaker: "",
    delivery: "",
    text: "BZZZT BZZZT — phone vibrates twice on oak desk",
  },
  {
    id: "ui",
    label: "UI",
    color: "var(--accent)",
    speaker: "Unknown",
    delivery: "SMS",
    text: "Look out the window.",
  },
];

const CAST_SAMPLES = [
  {
    id: "mira",
    name: "Mira",
    role: "Protagonist",
    color: "#E0B152",
    line: "One keycard and a coordinate in Sector 4.",
  },
  {
    id: "soren",
    name: "Soren",
    role: "Handler",
    color: "#4EA89B",
    line: "Stay off the main elevator. Use the freight stairwell.",
  },
  {
    id: "vesper",
    name: "Vesper",
    role: "Antagonist",
    color: "#D64B5A",
    line: "You broke the seal faster than I expected.",
  },
];

const TOTAL_STEPS = 4;

export default function FieldManualModal({ open, onClose, theme: themeProp, onThemeChange: onThemeChangeProp }) {
  const storeTheme = useTheme();
  const theme = themeProp || storeTheme;
  const onThemeChange = onThemeChangeProp || switchTheme;
  const [step, setStep] = useState(1);
  const [wasOpen, setWasOpen] = useState(open);
  const [sampleBeatId, setSampleBeatId] = useState("dialogue");
  const [branchCollapsed, setBranchCollapsed] = useState(false);
  const [sampleCastId, setSampleCastId] = useState("mira");
  const [arranged, setArranged] = useState(false);

  const { mounted, stateClass } = useAnimatedPresence(open, "--modal-close-dur", 150);

  if (open && !wasOpen) {
    setWasOpen(true);
    setStep(1);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  const handlePrev = useCallback(() => {
    setStep((s) => Math.max(1, s - 1));
  }, []);

  const handleNext = useCallback(() => {
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, handleNext, handlePrev]);

  if (!mounted) return null;

  const activeBeat = BEAT_SAMPLES.find((b) => b.id === sampleBeatId) || BEAT_SAMPLES[0];
  const activeCast = CAST_SAMPLES.find((c) => c.id === sampleCastId) || CAST_SAMPLES[0];

  function pagePos(pageNum) {
    if (pageNum === step) return "active";
    return pageNum < step ? "before" : "after";
  }

  return (
    <div className={`modal-backdrop ${stateClass}`.trim()} onClick={onClose}>
      <div
        className={`manual-modal t-modal ${stateClass}`.trim()}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Sceneplot Field Manual"
      >
        {/* Header */}
        <div className="manual-header">
          <div className="manual-header-left">
            <BrandMark size={24} />
            <div>
              <h2 className="manual-title">Field manual</h2>
              <div className="manual-step-badge tabular">
                Step <RollingNumber value={step} /> of {TOTAL_STEPS}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-ghost btn-icon t-press t-press--icon"
            aria-label="Close guide"
          >
            <IconX />
          </button>
        </div>

        {/* Step Progress Segments */}
        <div className="manual-progress-bar" role="tablist" aria-label="Guide steps">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              role="tab"
              aria-selected={step === num}
              aria-label={`Step ${num}`}
              onClick={() => setStep(num)}
              className={`manual-progress-seg ${step === num ? "is-active" : num < step ? "is-done" : ""}`.trim()}
            />
          ))}
        </div>

        {/* 4 Side-by-Side Animated Pages */}
        <div className="manual-stage-viewport t-page-slide" data-page={String(step)}>
          {/* STEP 1: Scene cards & multi-beat scripts */}
          <section className="t-page" data-page-id="1" data-pos={pagePos(1)} aria-hidden={step !== 1}>
            <div className="manual-page-inner">
              <div className="manual-copy">
                <h3 className="manual-step-heading">Scene cards and multi-line scripts</h3>
                <p className="manual-step-desc">
                  Stack dialogue, narration, inner thoughts, stage actions, SFX, and UI cues inside a single scene card.
                </p>
              </div>

              <div className="manual-diagram">
                <div className="manual-pill-row" role="group" aria-label="Preview line types">
                  {BEAT_SAMPLES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSampleBeatId(b.id)}
                      className={`manual-pill t-press ${sampleBeatId === b.id ? "is-active" : ""}`.trim()}
                    >
                      <span className="kind-dot" style={{ background: b.color }} />
                      <span>{b.label}</span>
                    </button>
                  ))}
                </div>

                <div className="manual-mini-card">
                  <div className="manual-mini-card-head">
                    <span>Scene 1 — Rainy office</span>
                    <span className="stage-card-kind">
                      <span className="kind-dot" style={{ background: activeBeat.color }} />
                      <TextSwap text={activeBeat.label} />
                    </span>
                  </div>
                  <div className="manual-mini-card-body">
                    {activeBeat.id === "action" ? (
                      <div className="beat-item beat-action">{activeBeat.text}</div>
                    ) : activeBeat.id === "sfx" ? (
                      <div className="beat-sfx">
                        <span className="beat-sfx-label">SFX</span>
                        <span>{activeBeat.text}</span>
                      </div>
                    ) : activeBeat.id === "ui" ? (
                      <div className="beat-ui">
                        <div className="beat-ui-header">
                          <span>{activeBeat.speaker}</span>
                          <span className="beat-ui-delivery">· {activeBeat.delivery}</span>
                        </div>
                        <div>{activeBeat.text}</div>
                      </div>
                    ) : activeBeat.id === "thought" ? (
                      <div className="beat-item beat-thought">
                        <div className="beat-speaker-line">
                          <span className="beat-speaker-name">
                            <span className="speaker-tick" style={{ background: activeBeat.color }} />
                            <span>{activeBeat.speaker}</span>
                          </span>
                          <span className="beat-delivery">{activeBeat.delivery}</span>
                        </div>
                        <div>{activeBeat.text}</div>
                      </div>
                    ) : (
                      <div className="beat-item">
                        <div className="beat-speaker-line">
                          <span className="beat-speaker-name">
                            <span className="speaker-tick" style={{ background: activeBeat.color }} />
                            <span>{activeBeat.speaker}</span>
                          </span>
                          {activeBeat.delivery && (
                            <span className="beat-delivery">{activeBeat.delivery}</span>
                          )}
                        </div>
                        <div>{activeBeat.text}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* STEP 2: Branching choices & horizontal flow */}
          <section className="t-page" data-page-id="2" data-pos={pagePos(2)} aria-hidden={step !== 2}>
            <div className="manual-page-inner">
              <div className="manual-copy">
                <h3 className="manual-step-heading">Branching choices and horizontal flow</h3>
                <p className="manual-step-desc">
                  Drag from choice ports on the right edge to wire player decisions, and collapse subtrees to stay focused.
                </p>
              </div>

              <div className="manual-diagram">
                <div className="manual-flow-grid">
                  <div className="manual-mini-card">
                    <div className="manual-mini-card-head">
                      <span>Sealed dossier</span>
                      <span className="stage-card-kind">2 choices</span>
                    </div>
                    <div className="stage-card-choices" style={{ borderTop: "none" }}>
                      <div className="stage-choice-btn is-active" style={{ padding: "6px 12px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                          <span className="node-choice-icon">
                            <IconCornerDownRight size={14} />
                          </span>
                          Break the seal
                        </span>
                        <span className="stage-choice-dot" />
                      </div>
                      <div className="stage-choice-btn" style={{ padding: "6px 12px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                          <span className="node-choice-icon">
                            <IconCornerDownRight size={14} />
                          </span>
                          Leave it untouched
                        </span>
                        <span className="stage-choice-dot" />
                      </div>
                    </div>
                    <div
                      className={`node-collapse-bar ${branchCollapsed ? "is-collapsed" : ""}`}
                      style={{ padding: "6px 8px" }}
                    >
                      <button
                        type="button"
                        onClick={() => setBranchCollapsed((prev) => !prev)}
                        className={`node-collapse-btn t-press ${branchCollapsed ? "is-collapsed" : ""}`}
                      >
                        <IconSwap
                          state={branchCollapsed ? "b" : "a"}
                          iconA={<IconChevronDown size={14} />}
                          iconB={<IconChevronRight size={14} />}
                        />
                        <TextSwap text={branchCollapsed ? "Expand (2)" : "Collapse (2)"} />
                      </button>
                    </div>
                  </div>

                  <svg
                    className={`manual-flow-wires ${branchCollapsed ? "is-collapsed" : ""}`}
                    viewBox="0 0 56 112"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 36 C28 36, 28 24, 56 24"
                      stroke="var(--accent)"
                      strokeWidth="2"
                    />
                    <path
                      d="M0 68 C28 68, 28 84, 56 84"
                      stroke="var(--edge-color)"
                      strokeWidth="1.75"
                    />
                  </svg>

                  <div className={`manual-flow-children ${branchCollapsed ? "is-collapsed" : ""}`}>
                    <div className="manual-flow-node-sm" style={{ borderColor: "var(--accent)" }}>
                      <span>The keycard</span>
                      <span className="kind-dot" style={{ background: "var(--kind-dialogue)" }} />
                    </div>
                    <div className="manual-flow-node-sm">
                      <span>Incoming alert</span>
                      <span className="kind-dot" style={{ background: "var(--kind-action)" }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* STEP 3: Cast Manager & studio themes */}
          <section className="t-page" data-page-id="3" data-pos={pagePos(3)} aria-hidden={step !== 3}>
            <div className="manual-page-inner">
              <div className="manual-copy">
                <h3 className="manual-step-heading">Cast Manager and studio themes</h3>
                <p className="manual-step-desc">
                  Assign portraits and speaker color rails once to sync across every scene, and switch palettes anytime.
                </p>
              </div>

              <div className="manual-diagram">
                <div className="manual-cast-row" role="group" aria-label="Sample cast">
                  {CAST_SAMPLES.map((char) => (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => setSampleCastId(char.id)}
                      className={`manual-cast-chip t-press ${sampleCastId === char.id ? "is-active" : ""}`.trim()}
                    >
                      <span
                        className="manual-cast-avatar"
                        style={{ borderColor: char.color, color: char.color }}
                      >
                        {char.name.charAt(0)}
                      </span>
                      <span>{char.name}</span>
                    </button>
                  ))}
                </div>

                <div className="manual-mini-card">
                  <div className="manual-mini-card-body" style={{ minHeight: "64px" }}>
                    <div className="beat-item">
                      <div className="beat-speaker-line">
                        <span className="beat-speaker-name">
                          <span className="speaker-tick" style={{ background: activeCast.color }} />
                          <span>{activeCast.name}</span>
                        </span>
                        <span className="beat-delivery">{activeCast.role}</span>
                      </div>
                      <div>{activeCast.line}</div>
                    </div>
                  </div>
                </div>

                {onThemeChange && (
                  <div className="manual-theme-row" role="group" aria-label="Try studio themes">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={(e) => onThemeChange(t.id, e)}
                        className={`manual-theme-chip t-press ${theme === t.id ? "is-active" : ""}`.trim()}
                      >
                        <span
                          className="kind-dot"
                          style={{ background: t.swatches[1] }}
                        />
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* STEP 4: Fast navigation & shortcuts */}
          <section className="t-page" data-page-id="4" data-pos={pagePos(4)} aria-hidden={step !== 4}>
            <div className="manual-page-inner">
              <div className="manual-copy">
                <h3 className="manual-step-heading">Fast navigation and shortcuts</h3>
                <p className="manual-step-desc">
                  Save, undo, tidy branches with Auto-arrange, or re-frame the graph with Fit view in one click.
                </p>
              </div>

              <div className="manual-diagram">
                <div className="manual-shortcut-split">
                  <div className="manual-shortcut-list">
                    <div className="manual-shortcut-item">
                      <span>Save story</span>
                      <span className="shortcut-keys">
                        <kbd className="kbd">Ctrl</kbd>
                        <kbd className="kbd">S</kbd>
                      </span>
                    </div>
                    <div className="manual-shortcut-item">
                      <span>Undo</span>
                      <span className="shortcut-keys">
                        <kbd className="kbd">Ctrl</kbd>
                        <kbd className="kbd">Z</kbd>
                      </span>
                    </div>
                    <div className="manual-shortcut-item">
                      <span>Redo</span>
                      <span className="shortcut-keys">
                        <kbd className="kbd">Ctrl</kbd>
                        <kbd className="kbd">Y</kbd>
                      </span>
                    </div>
                    <div className="manual-shortcut-item">
                      <span>Re-frame graph</span>
                      <span className="shortcut-keys">
                        <kbd className="kbd">Fit view</kbd>
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div className="manual-layout-sandbox">
                      <div
                        className="manual-layout-box"
                        style={{
                          borderLeftColor: "var(--kind-narration)",
                          transform: arranged
                            ? "translate(14px, 50px)"
                            : "translate(22px, 14px)",
                        }}
                      >
                        Scene 1
                      </div>
                      <div
                        className="manual-layout-box"
                        style={{
                          borderLeftColor: "var(--kind-dialogue)",
                          transform: arranged
                            ? "translate(124px, 20px)"
                            : "translate(132px, 84px)",
                        }}
                      >
                        Branch A
                      </div>
                      <div
                        className="manual-layout-box"
                        style={{
                          borderLeftColor: "var(--kind-action)",
                          transform: arranged
                            ? "translate(124px, 80px)"
                            : "translate(74px, 96px)",
                        }}
                      >
                        Branch B
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setArranged((prev) => !prev)}
                      className="btn-secondary btn-sm t-press"
                      style={{ width: "100%" }}
                    >
                      <IconLayoutTree size={14} />
                      <TextSwap text={arranged ? "Scatter cards" : "Try Auto-arrange"} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="manual-footer">
          <button type="button" onClick={onClose} className="btn-ghost btn-sm t-press">
            Skip
          </button>

          <span className="manual-footer-hint">
            <kbd className="kbd">←</kbd>
            <kbd className="kbd">→</kbd>
            <span>navigate</span>
            <kbd className="kbd">Esc</kbd>
          </span>

          <div className="manual-footer-actions">
            {step > 1 && (
              <button type="button" onClick={handlePrev} className="btn-secondary btn-sm t-press">
                <IconArrowLeft size={14} />
                <span>Back</span>
              </button>
            )}
            {step < TOTAL_STEPS ? (
              <button type="button" onClick={handleNext} className="btn-primary btn-sm t-press">
                <span>Next</span>
                <IconArrowRight size={14} />
              </button>
            ) : (
              <button type="button" onClick={onClose} className="btn-primary btn-sm t-press">
                <span>Done</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
