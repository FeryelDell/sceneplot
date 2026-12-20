import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { IconCornerDownRight, IconRotateCcw } from "./Icons";
import { RollingNumber, SquashToggle, TextSwap } from "./MotionPrimitives";
import { handleSheenMove } from "./motionUtils";

const INSPECT_PREVIEW = {
  book: {
    speaker: "Hanna",
    speakerColor: "var(--kind-dialogue)",
    mood: "stepping back · Route A · Partner Suspended",
    line: "Fine. Don't call me next time you're cornered out there.",
    badge: "Path locked · Hanna leaves party · IA Clearance +1",
  },
  wipe: {
    speaker: "Hanna",
    speakerColor: "var(--kind-dialogue)",
    mood: "exhaling · Route B · Burned Evidence",
    line: "I owe you one. Meet me at the docks before morning shift.",
    badge: "Path locked · Quest unlocked: Pier 6 · IA Suspicion High",
  },
};

const PLAYBACK_SEQUENCES = {
  book: [
    {
      target: "source",
      beatIndex: 0,
      speaker: "Narration",
      speakerColor: "var(--kind-narration)",
      mood: "Evidence Room · 01:40 · Line 1",
      line: "Internal Affairs audits the vault at dawn. Hanna holds the only copy of the missing tape.",
      durationMs: 1650,
    },
    {
      target: "source",
      beatIndex: 1,
      speaker: "Hanna",
      speakerColor: "var(--kind-dialogue)",
      mood: "quietly · Dialogue",
      line: "If you log that recording, they pin the whole cover-up on me. Give me ten minutes to wipe it.",
      durationMs: 1750,
    },
    {
      target: "choice",
      beatIndex: 0,
      fireWire: true,
      speaker: "Player choice",
      speakerColor: "var(--accent)",
      mood: "By the Book · Tracing branch",
      line: "Lock the tape into Evidence",
      durationMs: 1050,
    },
    {
      target: "branch",
      beatIndex: 0,
      speaker: "Action",
      speakerColor: "var(--kind-action)",
      mood: "Route A · Partner Suspended · Line 1",
      line: "You seal the cassette inside the IA drop tray.",
      durationMs: 1250,
    },
    {
      target: "branch",
      beatIndex: 1,
      speaker: "Hanna",
      speakerColor: "var(--kind-dialogue)",
      mood: "stepping back · Dialogue",
      line: "Fine. Don't call me next time you're cornered out there.",
      durationMs: 1850,
    },
    {
      target: "branch",
      beatIndex: 2,
      speaker: "HUD",
      speakerColor: "var(--accent)",
      mood: "Consequence · UI",
      line: "Path locked · Hanna leaves party · IA Clearance +1",
      durationMs: 1900,
    },
  ],
  wipe: [
    {
      target: "source",
      beatIndex: 0,
      speaker: "Narration",
      speakerColor: "var(--kind-narration)",
      mood: "Evidence Room · 01:40 · Line 1",
      line: "Internal Affairs audits the vault at dawn. Hanna holds the only copy of the missing tape.",
      durationMs: 1650,
    },
    {
      target: "source",
      beatIndex: 1,
      speaker: "Hanna",
      speakerColor: "var(--kind-dialogue)",
      mood: "quietly · Dialogue",
      line: "If you log that recording, they pin the whole cover-up on me. Give me ten minutes to wipe it.",
      durationMs: 1750,
    },
    {
      target: "choice",
      beatIndex: 1,
      fireWire: true,
      speaker: "Player choice",
      speakerColor: "var(--accent)",
      mood: "Accomplice · Tracing branch",
      line: "Wipe the tape and cover for her",
      durationMs: 1050,
    },
    {
      target: "branch",
      beatIndex: 0,
      speaker: "SFX",
      speakerColor: "var(--kind-action)",
      mood: "Route B · Burned Evidence · Line 1",
      line: "Bulk eraser hums — magnetic track wiped clean",
      durationMs: 1250,
    },
    {
      target: "branch",
      beatIndex: 1,
      speaker: "Hanna",
      speakerColor: "var(--kind-dialogue)",
      mood: "exhaling · Dialogue",
      line: "I owe you one. Meet me at the docks before morning shift.",
      durationMs: 1850,
    },
    {
      target: "branch",
      beatIndex: 2,
      speaker: "HUD",
      speakerColor: "var(--accent)",
      mood: "Consequence · UI",
      line: "Path locked · Quest unlocked: Pier 6 · IA Suspicion High",
      durationMs: 1900,
    },
  ],
};

function computeStageLayout(width, height, variant, measuredHeights) {
  const isHero = variant === "hero";
  const safeW = Math.max(width || (isHero ? 1040 : 740), 340);
  const srcH = measuredHeights?.sourceH || 300;
  const branchAH = measuredHeights?.branchAH || 244;
  const branchBH = measuredHeights?.branchBH || 244;
  const verticalGap = 40; // Clean 40px breathing room (4px grid)
  const compact = safeW < (isHero ? 780 : 660);

  if (compact) {
    const pad = 16;
    const stackGap = 24;
    const ySource = pad;
    const yBranchA = ySource + srcH + stackGap;
    const yBranchB = yBranchA + branchAH + stackGap;
    return {
      positions: {
        source: { x: 16, y: ySource },
        branchA: { x: 16, y: yBranchA },
        branchB: { x: 16, y: yBranchB },
      },
      minHeight: yBranchB + branchBH + pad + 8,
    };
  }

  const sourceW = isHero ? 356 : 308;
  const targetW = isHero ? 340 : 292;
  const maxGap = isHero ? 136 : 84;
  const minGap = isHero ? 88 : 56;
  const gapX = Math.max(minGap, Math.min(maxGap, safeW - sourceW - targetW - 48));
  const totalW = sourceW + gapX + targetW;
  const startX = Math.max(24, Math.round((safeW - totalW) / 2));

  const rightStackH = branchAH + verticalGap + branchBH;
  const padY = 24;
  const requiredH = Math.max(rightStackH, srcH) + padY * 2;
  const canvasH = Math.max(height || 0, requiredH);

  const topY = Math.max(padY, Math.round((canvasH - rightStackH) / 2));
  const sourceY = Math.max(padY, Math.round((canvasH - srcH) / 2));

  return {
    positions: {
      source: { x: startX, y: sourceY },
      branchA: { x: startX + sourceW + gapX, y: topY },
      branchB: { x: startX + sourceW + gapX, y: topY + branchAH + verticalGap },
    },
    minHeight: requiredH,
  };
}

function makeCubicBezier(from, to) {
  const dx = Math.max(56, Math.abs(to.x - from.x) * 0.48);
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${(from.x + dx).toFixed(1)} ${from.y.toFixed(1)}, ${(to.x - dx).toFixed(1)} ${to.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

export default function BackstageStage({ variant = "hero" }) {
  const isHero = variant === "hero";
  const wireUid = useId().replace(/:/g, "");
  const activePathId = `case-wire-active-${wireUid}`;

  const canvasRef = useRef(null);
  const sourceCardRef = useRef(null);
  const branchACardRef = useRef(null);
  const branchBCardRef = useRef(null);
  const choiceThreadRef = useRef(null);
  const choiceAudioRef = useRef(null);
  const dragRef = useRef(null);
  const hasMovedRef = useRef(false);

  const initialLayout = computeStageLayout(isHero ? 1040 : 740, isHero ? 580 : 560, variant);
  const [positions, setPositions] = useState(initialLayout.positions);
  const [canvasMinHeight, setCanvasMinHeight] = useState(initialLayout.minHeight);
  const [anchors, setAnchors] = useState({
    sourceW: isHero ? 356 : 308,
    threadY: 236,
    audioY: 278,
  });
  const [draggingId, setDraggingId] = useState(null);
  const [hasDragged, setHasDragged] = useState(false);
  const [activeBranch, setActiveBranch] = useState("book");
  const [playBeat, setPlayBeat] = useState(false);
  const [playStep, setPlayStep] = useState(0);
  const [pulseCount, setPulseCount] = useState(0);

  const measureLayout = useCallback(() => {
    const canvas = canvasRef.current;
    const srcCard = sourceCardRef.current;
    const branchACard = branchACardRef.current;
    const branchBCard = branchBCardRef.current;

    const measuredHeights = {
      sourceH: srcCard?.offsetHeight || 304,
      branchAH: branchACard?.offsetHeight || 248,
      branchBH: branchBCard?.offsetHeight || 248,
    };

    if (srcCard) {
      const threadBtn = choiceThreadRef.current;
      const audioBtn = choiceAudioRef.current;
      const srcRect = srcCard.getBoundingClientRect();
      const threadY = threadBtn
        ? threadBtn.getBoundingClientRect().top - srcRect.top + threadBtn.offsetHeight / 2
        : 236;
      const audioY = audioBtn
        ? audioBtn.getBoundingClientRect().top - srcRect.top + audioBtn.offsetHeight / 2
        : 278;
      setAnchors({
        sourceW: srcCard.offsetWidth || (isHero ? 356 : 308),
        threadY,
        audioY,
      });
    }

    if (canvas) {
      const next = computeStageLayout(
        canvas.clientWidth,
        canvas.clientHeight,
        variant,
        measuredHeights
      );
      setCanvasMinHeight(next.minHeight);
      if (!hasMovedRef.current) {
        setPositions(next.positions);
      }
    }
  }, [isHero, variant]);

  useLayoutEffect(() => {
    measureLayout();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureLayout());
    observer.observe(canvas);
    if (sourceCardRef.current) observer.observe(sourceCardRef.current);
    if (branchACardRef.current) observer.observe(branchACardRef.current);
    if (branchBCardRef.current) observer.observe(branchBCardRef.current);
    return () => observer.disconnect();
  }, [measureLayout]);

  const sequence = PLAYBACK_SEQUENCES[activeBranch];
  const safeStep = playStep < sequence.length ? playStep : 0;
  const activePlayBeat = playBeat ? sequence[safeStep] : null;

  useEffect(() => {
    if (!playBeat) return;
    const currentStep = sequence[safeStep];
    const timer = setTimeout(() => {
      const nextStep = (safeStep + 1) % sequence.length;
      setPlayStep(nextStep);
      if (sequence[nextStep]?.fireWire) {
        setPulseCount((c) => c + 1);
      }
    }, currentStep.durationMs);

    return () => clearTimeout(timer);
  }, [playBeat, safeStep, sequence]);

  function handleTogglePlayBeat(nextChecked) {
    setPlayBeat(nextChecked);
    setPlayStep(0);
    if (nextChecked) {
      setPulseCount((c) => c + 1);
    }
  }

  function selectBranch(branchId) {
    setActiveBranch(branchId);
    setPulseCount((c) => c + 1);
    if (playBeat) {
      setPlayStep(2);
    }
  }

  function handleCardPointerDown(cardId, e) {
    if (e.target.closest("button")) return;
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    const current = positions[cardId];
    dragRef.current = {
      cardId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: current.x,
      origY: current.y,
      cardW: el.offsetWidth || 320,
      cardH: el.offsetHeight || 220,
    };
    setDraggingId(cardId);
  }

  function handleCardPointerMove(cardId, e) {
    const drag = dragRef.current;
    if (!drag || drag.cardId !== cardId) return;
    const canvas = canvasRef.current;
    const maxW = canvas ? canvas.clientWidth : 1040;
    const maxH = canvas ? Math.max(canvas.clientHeight, canvasMinHeight) : 580;
    const nextX = Math.max(12, Math.min(maxW - drag.cardW - 12, drag.origX + (e.clientX - drag.startX)));
    const nextY = Math.max(12, Math.min(maxH - drag.cardH - 12, drag.origY + (e.clientY - drag.startY)));

    if (!hasMovedRef.current && (Math.abs(e.clientX - drag.startX) > 3 || Math.abs(e.clientY - drag.startY) > 3)) {
      hasMovedRef.current = true;
      setHasDragged(true);
    }

    setPositions((prev) => ({
      ...prev,
      [cardId]: { x: Math.round(nextX), y: Math.round(nextY) },
    }));
  }

  function handleCardPointerUp(cardId, e) {
    const drag = dragRef.current;
    if (!drag || drag.cardId !== cardId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dragRef.current = null;
    setDraggingId(null);
  }

  function handleResetLayout() {
    hasMovedRef.current = false;
    setHasDragged(false);
    measureLayout();
  }

  const threadFrom = {
    x: positions.source.x + anchors.sourceW,
    y: positions.source.y + anchors.threadY,
  };
  const audioFrom = {
    x: positions.source.x + anchors.sourceW,
    y: positions.source.y + anchors.audioY,
  };
  const branchATo = {
    x: positions.branchA.x,
    y: positions.branchA.y + 26,
  };
  const branchBTo = {
    x: positions.branchB.x,
    y: positions.branchB.y + 26,
  };

  const pathThread = makeCubicBezier(threadFrom, branchATo);
  const pathAudio = makeCubicBezier(audioFrom, branchBTo);
  const isRouteA = activeBranch === "book";
  const activePath = isRouteA ? pathThread : pathAudio;

  const isSourcePlaying = playBeat && activePlayBeat?.target === "source";
  const isChoicePlaying = playBeat && activePlayBeat?.target === "choice";
  const isBranchPlaying = playBeat && activePlayBeat?.target === "branch";

  const branchAIlluminated = isRouteA && (!playBeat || isBranchPlaying || isChoicePlaying);
  const branchBIlluminated = !isRouteA && (!playBeat || isBranchPlaying || isChoicePlaying);

  const previewData = playBeat && activePlayBeat ? activePlayBeat : INSPECT_PREVIEW[activeBranch];

  const shellClass = isHero ? "hp-stage-frame" : "auth-stage";
  const barClass = isHero ? "hp-stage-bar" : "stage-top-bar";
  const canvasClass = isHero ? "hp-stage-canvas" : "stage-canvas";
  const sourceWidthClass = isHero ? "hp-stage-card-source" : "stage-card-source";
  const targetWidthClass = isHero ? "hp-stage-card-target" : "stage-card-target";

  return (
    <div className={shellClass} aria-label="Interactive Evidence Room branching scene graph">
      {isHero && (
        <div className="rpg-frame-corners" aria-hidden="true">
          <span className="rpg-corner rpg-corner--tl" />
          <span className="rpg-corner rpg-corner--tr" />
          <span className="rpg-corner rpg-corner--bl" />
          <span className="rpg-corner rpg-corner--br" />
        </div>
      )}

      <div className={barClass}>
        <div className="stage-toolbar tabular">
          <span>
            <strong>
              <RollingNumber value={3} />
            </strong>{" "}
            scenes
          </span>
          <span>·</span>
          <span>
            <strong>
              <RollingNumber value={2} />
            </strong>{" "}
            branches
          </span>
          <span>·</span>
          <span>Evidence Room · Act II</span>
        </div>

        <div className="stage-controls">
          {isHero && <span className="hp-stage-hint">Drag cards or click a branch</span>}
          {hasDragged && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="stage-play-btn t-press"
              title="Reset card positions"
            >
              <IconRotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}
          <SquashToggle
            checked={playBeat}
            onChange={handleTogglePlayBeat}
            label="Play scene"
            ariaLabel="Toggle animated scene playback"
          />
        </div>
      </div>

      <div
        ref={canvasRef}
        className={canvasClass}
        style={{ minHeight: `${canvasMinHeight}px` }}
      >
        <svg className="stage-wires-svg" aria-hidden="true">
          <path
            d={pathThread}
            className={`stage-wire-path ${isRouteA ? "is-active" : "is-dimmed"} ${isChoicePlaying && isRouteA ? "is-firing" : ""}`.trim()}
          />
          <path
            d={pathAudio}
            className={`stage-wire-path ${!isRouteA ? "is-active" : "is-dimmed"} ${isChoicePlaying && !isRouteA ? "is-firing" : ""}`.trim()}
          />
          <path id={activePathId} d={activePath} fill="none" stroke="none" />

          {/* Ambient signal pulse along active branch */}
          <circle r="6" className="stage-wire-pulse-ring">
            <animateMotion dur={playBeat ? "1.35s" : "2.1s"} repeatCount="indefinite" rotate="auto">
              <mpath href={`#${activePathId}`} />
            </animateMotion>
          </circle>
          <circle r="3" className="stage-wire-pulse">
            <animateMotion dur={playBeat ? "1.35s" : "2.1s"} repeatCount="indefinite" rotate="auto">
              <mpath href={`#${activePathId}`} />
            </animateMotion>
          </circle>

          {/* Bright amber signal burst fired on choice pick or playback transition */}
          {pulseCount > 0 && (
            <g key={`${activeBranch}-${pulseCount}`}>
              <circle r="10" className="hp-wire-burst-ring">
                <animateMotion
                  dur="0.62s"
                  repeatCount="1"
                  fill="freeze"
                  calcMode="spline"
                  keyTimes="0;1"
                  keySplines="0.22 1 0.36 1"
                >
                  <mpath href={`#${activePathId}`} />
                </animateMotion>
                <animate
                  attributeName="opacity"
                  values="0.72;0.38;0"
                  keyTimes="0;0.75;1"
                  dur="0.62s"
                  fill="freeze"
                />
              </circle>
              <circle r="4.5" className="hp-wire-burst-core">
                <animateMotion
                  dur="0.62s"
                  repeatCount="1"
                  fill="freeze"
                  calcMode="spline"
                  keyTimes="0;1"
                  keySplines="0.22 1 0.36 1"
                >
                  <mpath href={`#${activePathId}`} />
                </animateMotion>
                <animate
                  attributeName="opacity"
                  values="1;1;0"
                  keyTimes="0;0.82;1"
                  dur="0.62s"
                  fill="freeze"
                />
              </circle>
            </g>
          )}
        </svg>

        {/* Scene 1: Evidence Room · 01:40 */}
        <div
          ref={sourceCardRef}
          className={`stage-card ${sourceWidthClass} has-sheen ${!playBeat || isSourcePlaying || isChoicePlaying ? "is-selected" : ""} ${draggingId === "source" ? "is-dragging" : ""}`.trim()}
          style={{ transform: `translate3d(${positions.source.x}px, ${positions.source.y}px, 0)` }}
          onMouseMove={handleSheenMove}
          onPointerDown={(e) => handleCardPointerDown("source", e)}
          onPointerMove={(e) => handleCardPointerMove("source", e)}
          onPointerUp={(e) => handleCardPointerUp("source", e)}
          onPointerCancel={(e) => handleCardPointerUp("source", e)}
        >
          <span className="card-sheen" aria-hidden="true" />
          <div className="stage-card-head">
            <span className="stage-card-title">Evidence Room · 01:40</span>
            <span className="stage-card-meta-group">
              <span className="stage-act-pill">Act II</span>
              <span className="stage-card-kind">
                <span className="kind-dot" style={{ background: "var(--kind-narration)" }} />
                Crossroads
              </span>
            </span>
          </div>

          <div className="stage-card-body">
            <div
              className={`beat-item beat-action stage-beat-row ${isSourcePlaying && activePlayBeat?.beatIndex === 0 ? "is-playing-beat" : ""}`.trim()}
            >
              Internal Affairs audits the vault at dawn. Hanna holds the only copy of the missing
              tape.
            </div>
            <div
              className={`beat-item stage-beat-row ${isSourcePlaying && activePlayBeat?.beatIndex === 1 ? "is-playing-beat" : ""}`.trim()}
            >
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                  Hanna
                </span>
                <span className="beat-delivery">quietly</span>
              </div>
              <div>
                If you log that recording, they pin the whole cover-up on me. Give me ten minutes
                to wipe it.
              </div>
            </div>
          </div>

          <div className="stage-card-choices">
            <button
              ref={choiceThreadRef}
              type="button"
              onClick={() => selectBranch("book")}
              className={`stage-choice-btn ${isRouteA ? "is-active" : ""} ${isChoicePlaying && isRouteA ? "is-playing-choice" : ""}`.trim()}
              aria-pressed={isRouteA}
            >
              <span className="hp-choice-label">
                <span className="node-choice-icon">
                  <IconCornerDownRight size={14} />
                </span>
                <span className="stage-choice-text">Lock the tape into Evidence</span>
              </span>
              <span className="stage-choice-right">
                <span className="stage-choice-tag">By the Book</span>
                <span className="stage-choice-dot" />
              </span>
            </button>

            <button
              ref={choiceAudioRef}
              type="button"
              onClick={() => selectBranch("wipe")}
              className={`stage-choice-btn ${!isRouteA ? "is-active" : ""} ${isChoicePlaying && !isRouteA ? "is-playing-choice" : ""}`.trim()}
              aria-pressed={!isRouteA}
            >
              <span className="hp-choice-label">
                <span className="node-choice-icon">
                  <IconCornerDownRight size={14} />
                </span>
                <span className="stage-choice-text">Wipe the tape and cover for her</span>
              </span>
              <span className="stage-choice-right">
                <span className="stage-choice-tag">Accomplice</span>
                <span className="stage-choice-dot" />
              </span>
            </button>
          </div>
        </div>

        {/* Branch 1: Route A · Partner Suspended */}
        <div
          ref={branchACardRef}
          className={`stage-card ${targetWidthClass} has-sheen ${branchAIlluminated ? "is-active-branch" : "is-dimmed"} ${draggingId === "branchA" ? "is-dragging" : ""}`.trim()}
          style={{ transform: `translate3d(${positions.branchA.x}px, ${positions.branchA.y}px, 0)` }}
          onMouseMove={handleSheenMove}
          onClick={() => selectBranch("book")}
          onPointerDown={(e) => handleCardPointerDown("branchA", e)}
          onPointerMove={(e) => handleCardPointerMove("branchA", e)}
          onPointerUp={(e) => handleCardPointerUp("branchA", e)}
          onPointerCancel={(e) => handleCardPointerUp("branchA", e)}
        >
          <span className="card-sheen" aria-hidden="true" />
          <span className="stage-in-port" aria-hidden="true" />
          <div className="stage-card-head">
            <span className="stage-card-title">Route A · Partner Suspended</span>
            <span className="stage-card-kind">
              <span className="kind-dot" style={{ background: "var(--kind-action)" }} />
              Consequence
            </span>
          </div>
          <div className="stage-card-body">
            <div
              className={`beat-item beat-action stage-beat-row ${isBranchPlaying && isRouteA && activePlayBeat?.beatIndex === 0 ? "is-playing-beat" : ""}`.trim()}
            >
              You seal the cassette inside the IA drop tray.
            </div>
            <div
              className={`beat-item stage-beat-row ${isBranchPlaying && isRouteA && activePlayBeat?.beatIndex === 1 ? "is-playing-beat" : ""}`.trim()}
            >
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                  Hanna
                </span>
                <span className="beat-delivery">stepping back</span>
              </div>
              <div>
                Fine. Don&apos;t call me next time you&apos;re cornered out there.
              </div>
            </div>
            <div
              className={`beat-ui stage-beat-row ${isBranchPlaying && isRouteA && activePlayBeat?.beatIndex === 2 ? "is-playing-beat" : ""}`.trim()}
            >
              <div className="beat-ui-header">
                <span>Path locked</span>
                <span className="beat-ui-delivery">· Hanna leaves party · IA Clearance +1</span>
              </div>
            </div>
          </div>
        </div>

        {/* Branch 2: Route B · Burned Evidence */}
        <div
          ref={branchBCardRef}
          className={`stage-card ${targetWidthClass} has-sheen ${branchBIlluminated ? "is-active-branch" : "is-dimmed"} ${draggingId === "branchB" ? "is-dragging" : ""}`.trim()}
          style={{ transform: `translate3d(${positions.branchB.x}px, ${positions.branchB.y}px, 0)` }}
          onMouseMove={handleSheenMove}
          onClick={() => selectBranch("wipe")}
          onPointerDown={(e) => handleCardPointerDown("branchB", e)}
          onPointerMove={(e) => handleCardPointerMove("branchB", e)}
          onPointerUp={(e) => handleCardPointerUp("branchB", e)}
          onPointerCancel={(e) => handleCardPointerUp("branchB", e)}
        >
          <span className="card-sheen" aria-hidden="true" />
          <span className="stage-in-port" aria-hidden="true" />
          <div className="stage-card-head">
            <span className="stage-card-title">Route B · Burned Evidence</span>
            <span className="stage-card-kind">
              <span className="kind-dot" style={{ background: "var(--kind-dialogue)" }} />
              Consequence
            </span>
          </div>
          <div className="stage-card-body">
            <div
              className={`beat-sfx stage-beat-row ${isBranchPlaying && !isRouteA && activePlayBeat?.beatIndex === 0 ? "is-playing-beat" : ""}`.trim()}
            >
              <span className="beat-sfx-label">SFX</span>
              <span>Bulk eraser hums — magnetic track wiped clean</span>
            </div>
            <div
              className={`beat-item stage-beat-row ${isBranchPlaying && !isRouteA && activePlayBeat?.beatIndex === 1 ? "is-playing-beat" : ""}`.trim()}
            >
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                  Hanna
                </span>
                <span className="beat-delivery">exhaling</span>
              </div>
              <div>
                I owe you one. Meet me at the docks before morning shift.
              </div>
            </div>
            <div
              className={`beat-ui stage-beat-row ${isBranchPlaying && !isRouteA && activePlayBeat?.beatIndex === 2 ? "is-playing-beat" : ""}`.trim()}
            >
              <div className="beat-ui-header">
                <span>Path locked</span>
                <span className="beat-ui-delivery">· Quest unlocked: Pier 6 · IA Suspicion High</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Anchored In-Game RPG Dialogue Preview Bar */}
      <div className={`hp-rpg-bar ${!isHero ? "hp-rpg-bar--compact" : ""}`.trim()} aria-live="polite">
        <span className="rpg-pin rpg-pin--tl" aria-hidden="true" />
        <span className="rpg-pin rpg-pin--tr" aria-hidden="true" />
        <span className="rpg-pin rpg-pin--bl" aria-hidden="true" />
        <span className="rpg-pin rpg-pin--br" aria-hidden="true" />
        <div className="hp-rpg-copy">
          <div className="hp-rpg-meta">
            {playBeat ? (
              <span className="hp-playing-pill">
                <span className="hp-playing-dot" aria-hidden="true" />
                <span>Playing scene...</span>
              </span>
            ) : (
              <span className="hp-rpg-label">In-game preview</span>
            )}
            <span className="hp-rpg-sep" aria-hidden="true">·</span>
            <span className="hp-rpg-speaker">
              <span className="speaker-tick" style={{ background: previewData.speakerColor }} />
              <TextSwap text={previewData.speaker} />
            </span>
            <span className="hp-rpg-mood">
              <TextSwap text={previewData.mood} />
            </span>
          </div>
          <p className="hp-rpg-line">
            <TextSwap text={previewData.line} />
          </p>
        </div>

        <div className="hp-rpg-choices" role="group" aria-label="Choose consequence route">
          <button
            type="button"
            onClick={() => selectBranch("book")}
            className={`hp-rpg-choice-pill t-press ${isRouteA ? "is-active" : ""}`.trim()}
            aria-pressed={isRouteA}
          >
            <IconCornerDownRight size={13} />
            <span>By the Book</span>
          </button>
          <button
            type="button"
            onClick={() => selectBranch("wipe")}
            className={`hp-rpg-choice-pill t-press ${!isRouteA ? "is-active" : ""}`.trim()}
            aria-pressed={!isRouteA}
          >
            <IconCornerDownRight size={13} />
            <span>Accomplice</span>
          </button>
        </div>
      </div>
    </div>
  );
}
