import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { IconCornerDownRight, IconRotateCcw } from "./Icons";
import {
  MoodGlyph,
  NodeKindGlyph,
  NodeMoodAtmosphere,
  NodeSilhouetteChrome,
} from "./DialogueNode";
import { RollingNumber, SquashToggle, TextSwap } from "./MotionPrimitives";
import { handleSheenMove } from "./motionUtils";

const WIRE_COLORS = {
  open: "#E05263",
  run: "#7EA6F6",
};

const INSPECT_PREVIEW = {
  open: {
    speaker: "Protagonist",
    speakerColor: "var(--kind-action)",
    mood: "internal · Unlock the Cellar",
    line: "The voice stops mid-sentence. Something is standing two steps down.",
    badge: "Truth path started · Entity released",
  },
  run: {
    speaker: "SFX",
    speakerColor: "var(--kind-narration)",
    mood: "Barricade & Run · Act I",
    line: "From inside the cellar, three polite knocks answer behind you",
    badge: "Survived Act I · Mystery unresolved",
  },
};

const PLAYBACK_SEQUENCES = {
  open: [
    {
      target: "source",
      beatIndex: 0,
      speaker: "Action",
      speakerColor: "var(--kind-narration)",
      mood: "Basement Stairs · Act I",
      line: "The hallway lights die. From behind the locked cellar door, someone calls your name in Maya's exact voice.",
      durationMs: 1750,
    },
    {
      target: "source",
      beatIndex: 1,
      speaker: "Maya",
      speakerColor: "var(--kind-dialogue)",
      mood: "grabbing your sleeve · Dialogue",
      line: "That's not me. Do not open that door.",
      durationMs: 1650,
    },
    {
      target: "choice",
      beatIndex: 0,
      fireWire: true,
      speaker: "Player choice",
      speakerColor: WIRE_COLORS.open,
      mood: "Open door · Tracing branch",
      line: "Unlock the cellar door",
      durationMs: 1050,
    },
    {
      target: "branch",
      beatIndex: 0,
      speaker: "SFX",
      speakerColor: "var(--kind-action)",
      mood: "Unlock the Cellar · Line 1",
      line: "Deadbolt clicks back — cold air rushes up the stairs",
      durationMs: 1350,
    },
    {
      target: "branch",
      beatIndex: 1,
      speaker: "Protagonist",
      speakerColor: "var(--kind-narration)",
      mood: "internal · Thought",
      line: "The voice stops mid-sentence. Something is standing two steps down.",
      durationMs: 1850,
    },
    {
      target: "branch",
      beatIndex: 2,
      speaker: "HUD",
      speakerColor: WIRE_COLORS.open,
      mood: "Consequence · UI",
      line: "Truth path started · Entity released",
      durationMs: 1900,
    },
  ],
  run: [
    {
      target: "source",
      beatIndex: 0,
      speaker: "Action",
      speakerColor: "var(--kind-narration)",
      mood: "Basement Stairs · Act I",
      line: "The hallway lights die. From behind the locked cellar door, someone calls your name in Maya's exact voice.",
      durationMs: 1750,
    },
    {
      target: "source",
      beatIndex: 1,
      speaker: "Maya",
      speakerColor: "var(--kind-dialogue)",
      mood: "grabbing your sleeve · Dialogue",
      line: "That's not me. Do not open that door.",
      durationMs: 1650,
    },
    {
      target: "choice",
      beatIndex: 1,
      fireWire: true,
      speaker: "Player choice",
      speakerColor: WIRE_COLORS.run,
      mood: "Leave the house · Tracing branch",
      line: "Barricade it and run",
      durationMs: 1050,
    },
    {
      target: "branch",
      beatIndex: 0,
      speaker: "Action",
      speakerColor: "var(--kind-narration)",
      mood: "Barricade & Run · Line 1",
      line: "You wedge a chair under the handle and sprint out into the rain.",
      durationMs: 1450,
    },
    {
      target: "branch",
      beatIndex: 1,
      speaker: "SFX",
      speakerColor: "var(--kind-action)",
      mood: "Barricade & Run · Audio",
      line: "From inside the cellar, three polite knocks answer behind you",
      durationMs: 1850,
    },
    {
      target: "branch",
      beatIndex: 2,
      speaker: "HUD",
      speakerColor: WIRE_COLORS.run,
      mood: "Consequence · UI",
      line: "Survived Act I · Mystery unresolved",
      durationMs: 1900,
    },
  ],
};

function computeStageLayout(width, height, variant, measuredHeights) {
  const isHero = variant === "hero";
  const safeW = Math.max(width || (isHero ? 1040 : 740), 340);
  const srcH = measuredHeights?.sourceH || 308;
  const branchAH = measuredHeights?.branchAH || 256;
  const branchBH = measuredHeights?.branchBH || 256;
  const verticalGap = isHero ? 36 : 42; // Crisp breathing room so cards never overlap
  const compact = safeW < (isHero ? 780 : 660);

  if (compact) {
    const pad = 16;
    const stackGap = 20;
    const cardW = Math.min(Math.max(safeW - 24, 240), 344);
    const centeredX = Math.max(12, Math.round((safeW - cardW) / 2));
    const ySource = pad;
    const yBranchA = ySource + srcH + stackGap;
    const yBranchB = yBranchA + branchAH + stackGap;
    return {
      compact: true,
      positions: {
        source: { x: centeredX, y: ySource },
        branchA: { x: centeredX, y: yBranchA },
        branchB: { x: centeredX, y: yBranchB },
      },
      minHeight: yBranchB + branchBH + pad + 12,
    };
  }

  const sourceW = isHero ? 356 : 308;
  const targetW = isHero ? 344 : 296;
  const maxGap = isHero ? 156 : 96;
  const minGap = isHero ? 96 : 64;
  const gapX = Math.max(minGap, Math.min(maxGap, safeW - sourceW - targetW - 48));
  const totalW = sourceW + gapX + targetW;
  const startX = Math.max(24, Math.round((safeW - totalW) / 2));

  const rightStackH = branchAH + verticalGap + branchBH;
  const padY = isHero ? 22 : 26;
  const requiredH = Math.max(rightStackH, srcH) + padY * 2;
  const canvasH = Math.max(height || 0, requiredH);

  const topY = Math.max(padY, Math.round((canvasH - rightStackH) / 2));
  const sourceY = Math.max(padY, Math.round((canvasH - srcH) / 2));

  return {
    compact: false,
    positions: {
      source: { x: startX, y: sourceY },
      branchA: { x: startX + sourceW + gapX, y: topY },
      branchB: { x: startX + sourceW + gapX, y: topY + branchAH + verticalGap },
    },
    minHeight: requiredH,
  };
}

function makeCubicBezierWithMidpoint(from, to) {
  const dx = Math.max(60, Math.abs(to.x - from.x) * 0.48);
  const c1x = from.x + dx;
  const c1y = from.y;
  const c2x = to.x - dx;
  const c2y = to.y;
  const path = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
  const midX = 0.125 * from.x + 0.375 * c1x + 0.375 * c2x + 0.125 * to.x;
  const midY = 0.125 * from.y + 0.375 * c1y + 0.375 * c2y + 0.125 * to.y;
  return { path, midX, midY };
}

export default function BackstageStage({ variant = "hero" }) {
  const isHero = variant === "hero";
  const wireUid = useId().replace(/:/g, "");
  const activePathId = `case-wire-active-${wireUid}`;

  const stageFrameRef = useRef(null);
  const canvasRef = useRef(null);
  const sourceCardRef = useRef(null);
  const branchACardRef = useRef(null);
  const branchBCardRef = useRef(null);
  const choiceOpenRef = useRef(null);
  const choiceRunRef = useRef(null);
  const openDotRef = useRef(null);
  const runDotRef = useRef(null);
  const dragRef = useRef(null);
  const pendingDragRef = useRef(null);
  const dragRafRef = useRef(0);
  const hasMovedRef = useRef(false);

  const initialLayout = computeStageLayout(isHero ? 1040 : 740, isHero ? 556 : 564, variant);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 767px)").matches : false
  );
  const [isOffscreen, setIsOffscreen] = useState(false);
  const [positions, setPositions] = useState(initialLayout.positions);
  const [isCompactStage, setIsCompactStage] = useState(Boolean(initialLayout.compact));
  const [canvasMinHeight, setCanvasMinHeight] = useState(initialLayout.minHeight);
  const [anchors, setAnchors] = useState({
    openX: isHero ? 356 : 308,
    openY: 236,
    runX: isHero ? 356 : 308,
    runY: 278,
  });
  const [branchADims, setBranchADims] = useState({ w: isHero ? 344 : 296, h: 256 });
  const [draggingId, setDraggingId] = useState(null);
  const [hasDragged, setHasDragged] = useState(false);
  const [activeBranch, setActiveBranch] = useState("open");
  const [playBeat, setPlayBeat] = useState(false);
  const [playStep, setPlayStep] = useState(0);
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const syncViewport = (event) => {
      const mobile = event.matches;
      setIsMobileViewport(mobile);
      if (mobile) {
        dragRef.current = null;
        setDraggingId(null);
      }
    };
    if (mq.addEventListener) {
      mq.addEventListener("change", syncViewport);
      return () => mq.removeEventListener("change", syncViewport);
    }
    mq.addListener(syncViewport);
    return () => mq.removeListener(syncViewport);
  }, []);

  const measureLayout = useCallback(() => {
    const canvas = canvasRef.current;
    const srcCard = sourceCardRef.current;
    const branchACard = branchACardRef.current;
    const branchBCard = branchBCardRef.current;

    const measuredHeights = {
      sourceH: srcCard?.offsetHeight || 308,
      branchAH: branchACard?.offsetHeight || 256,
      branchBH: branchBCard?.offsetHeight || 256,
    };

    if (branchACard) {
      const w = branchACard.offsetWidth || (isHero ? 344 : 296);
      const h = branchACard.offsetHeight || 256;
      setBranchADims((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    }

    if (srcCard) {
      const openBtn = choiceOpenRef.current;
      const runBtn = choiceRunRef.current;
      const openDot = openDotRef.current;
      const runDot = runDotRef.current;
      const srcRect = srcCard.getBoundingClientRect();
      const srcW = srcCard.offsetWidth || (isHero ? 356 : 308);
      const openRect = openDot ? openDot.getBoundingClientRect() : openBtn?.getBoundingClientRect();
      const runRect = runDot ? runDot.getBoundingClientRect() : runBtn?.getBoundingClientRect();
      const openX = srcW;
      const openY = openRect
        ? openRect.top - srcRect.top + openRect.height / 2
        : 236;
      const runX = srcW;
      const runY = runRect
        ? runRect.top - srcRect.top + runRect.height / 2
        : 278;
      setAnchors((prev) =>
        Math.abs(prev.openX - openX) < 0.5 &&
        Math.abs(prev.openY - openY) < 0.5 &&
        Math.abs(prev.runX - runX) < 0.5 &&
        Math.abs(prev.runY - runY) < 0.5
          ? prev
          : { openX, openY, runX, runY }
      );
    }

    if (canvas) {
      const next = computeStageLayout(
        canvas.clientWidth,
        canvas.clientHeight,
        variant,
        measuredHeights
      );
      setIsCompactStage(Boolean(next.compact));
      setCanvasMinHeight(next.minHeight);
      if (!hasMovedRef.current) {
        setPositions(next.positions);
      }
    }
  }, [isHero, variant]);

  useLayoutEffect(() => {
    measureLayout();
    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) measureLayout();
    });
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") {
      return () => {
        cancelled = true;
      };
    }
    const observer = new ResizeObserver(() => measureLayout());
    observer.observe(canvas);
    if (sourceCardRef.current) observer.observe(sourceCardRef.current);
    if (branchACardRef.current) observer.observe(branchACardRef.current);
    if (branchBCardRef.current) observer.observe(branchBCardRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [measureLayout]);

  // Pause decorative SVG/CSS animations whenever BackstageStage scrolls offscreen
  useEffect(() => {
    const el = stageFrameRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsOffscreen(!entry.isIntersecting);
        }
      },
      { rootMargin: "120px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Cancel any pending rAF drag flush on unmount
  useEffect(() => {
    return () => {
      if (dragRafRef.current) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = 0;
      }
    };
  }, []);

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
    if (isMobileViewport) return;
    if (e.target.closest("button")) return;
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    const current = positions[cardId];
    const canvas = canvasRef.current;
    dragRef.current = {
      cardId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: current.x,
      origY: current.y,
      cardW: el.offsetWidth || 320,
      cardH: el.offsetHeight || 220,
      maxW: canvas ? canvas.clientWidth : 1040,
      maxH: canvas ? Math.max(canvas.clientHeight, canvasMinHeight) : 600,
    };
    pendingDragRef.current = null;
    setDraggingId(cardId);
  }

  function flushPendingDrag() {
    dragRafRef.current = 0;
    const pending = pendingDragRef.current;
    if (!pending) return;
    pendingDragRef.current = null;
    setPositions((prev) => {
      const curr = prev[pending.cardId];
      if (curr && curr.x === pending.x && curr.y === pending.y) return prev;
      return {
        ...prev,
        [pending.cardId]: { x: pending.x, y: pending.y },
      };
    });
  }

  function handleCardPointerMove(cardId, e) {
    if (isMobileViewport) return;
    const drag = dragRef.current;
    if (!drag || drag.cardId !== cardId) return;
    const nextX = Math.round(
      Math.max(12, Math.min(drag.maxW - drag.cardW - 12, drag.origX + (e.clientX - drag.startX)))
    );
    const nextY = Math.round(
      Math.max(16, Math.min(drag.maxH - drag.cardH - 12, drag.origY + (e.clientY - drag.startY)))
    );

    if (!hasMovedRef.current && (Math.abs(e.clientX - drag.startX) > 3 || Math.abs(e.clientY - drag.startY) > 3)) {
      hasMovedRef.current = true;
      setHasDragged(true);
    }

    pendingDragRef.current = { cardId, x: nextX, y: nextY };
    if (!dragRafRef.current) {
      dragRafRef.current = requestAnimationFrame(flushPendingDrag);
    }
  }

  function handleCardPointerUp(cardId, e) {
    if (isMobileViewport) return;
    const drag = dragRef.current;
    if (!drag || drag.cardId !== cardId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (dragRafRef.current) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = 0;
    }
    if (pendingDragRef.current) {
      flushPendingDrag();
    }
    dragRef.current = null;
    setDraggingId(null);
  }

  function handleResetLayout() {
    hasMovedRef.current = false;
    setHasDragged(false);
    if (isMobileViewport) {
      setPlayBeat(false);
      setPlayStep(0);
      setActiveBranch("open");
    }
    measureLayout();
  }

  const openFrom = {
    x: positions.source.x + anchors.openX,
    y: positions.source.y + anchors.openY,
  };
  const runFrom = {
    x: positions.source.x + anchors.runX,
    y: positions.source.y + anchors.runY,
  };
  // Exact center of .stage-in-port (left: -5px, top: 24px, width: 10px, height: 10px)
  const branchATo = {
    x: positions.branchA.x,
    y: positions.branchA.y + 29,
  };
  const branchBTo = {
    x: positions.branchB.x,
    y: positions.branchB.y + 29,
  };

  const wireOpen = makeCubicBezierWithMidpoint(openFrom, branchATo);
  const wireRun = makeCubicBezierWithMidpoint(runFrom, branchBTo);
  const isRouteA = activeBranch === "open";
  const activeWire = isRouteA ? wireOpen : wireRun;
  const activeWireColor = isRouteA ? WIRE_COLORS.open : WIRE_COLORS.run;

  const isSourcePlaying = playBeat && activePlayBeat?.target === "source";
  const isChoicePlaying = playBeat && activePlayBeat?.target === "choice";
  const isBranchPlaying = playBeat && activePlayBeat?.target === "branch";

  const sourceSelected = !playBeat || isSourcePlaying || isChoicePlaying;
  const branchAIlluminated = isRouteA && (!playBeat || isBranchPlaying || isChoicePlaying);
  const branchBIlluminated = !isRouteA && (!playBeat || isBranchPlaying || isChoicePlaying);

  const previewData = playBeat && activePlayBeat ? activePlayBeat : INSPECT_PREVIEW[activeBranch];

  const shellClass = isHero ? "hp-stage-frame" : "auth-stage";
  const barClass = isHero ? "hp-stage-bar" : "stage-top-bar";
  const canvasClass = isHero ? "hp-stage-canvas" : "stage-canvas";
  const sourceWidthClass = isHero ? "hp-stage-card-source" : "stage-card-source";
  const targetWidthClass = isHero ? "hp-stage-card-target" : "stage-card-target";

  return (
    <div
      ref={stageFrameRef}
      className={`${shellClass} ${isOffscreen ? "is-offscreen" : ""}`.trim()}
      aria-label="Interactive Basement Stairs branching scene graph"
    >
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
          <span>Two Voices · Act I</span>
        </div>

        <div className="stage-controls">
          {isHero && <span className="hp-stage-hint">Drag cards or click a branch</span>}
          {(hasDragged || (isMobileViewport && (playBeat || activeBranch !== "open"))) && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="stage-play-btn t-press"
              title={isMobileViewport ? "Reset scene demo" : "Reset card positions"}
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
        className={`${canvasClass} ${isCompactStage ? "is-compact-stage" : ""} ${isMobileViewport ? "is-mobile-stack" : ""}`.trim()}
        style={isMobileViewport ? undefined : { minHeight: `${canvasMinHeight}px` }}
      >
        <svg className="stage-wires-svg" aria-hidden="true">
          {/* Wire A: Open door (#E05263 Crimson) */}
          <path
            d={wireOpen.path}
            className={`stage-wire-glow ${isRouteA ? "is-active" : ""}`.trim()}
            stroke={WIRE_COLORS.open}
          />
          <path
            d={wireOpen.path}
            className={`stage-wire-path ${isRouteA ? "is-active" : "is-dimmed"} ${isChoicePlaying && isRouteA ? "is-firing" : ""}`.trim()}
            style={{ "--stage-wire-color": WIRE_COLORS.open }}
          />

          {/* Wire B: Leave the house (#7EA6F6 Slate-Blue) */}
          <path
            d={wireRun.path}
            className={`stage-wire-glow ${!isRouteA ? "is-active" : ""}`.trim()}
            stroke={WIRE_COLORS.run}
          />
          <path
            d={wireRun.path}
            className={`stage-wire-path ${!isRouteA ? "is-active" : "is-dimmed"} ${isChoicePlaying && !isRouteA ? "is-firing" : ""}`.trim()}
            style={{ "--stage-wire-color": WIRE_COLORS.run }}
          />

          <path id={activePathId} d={activeWire.path} fill="none" stroke="none" />

          {/* Ambient signal pulse along active branch (unmounted when offscreen to halt SMIL ticks) */}
          {!isOffscreen && (
            <>
              <circle r="6" className="stage-wire-pulse-ring" style={{ fill: activeWireColor }}>
                <animateMotion dur={playBeat ? "1.35s" : "2.1s"} repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${activePathId}`} />
                </animateMotion>
              </circle>
              <circle r="3" className="stage-wire-pulse" style={{ fill: activeWireColor }}>
                <animateMotion dur={playBeat ? "1.35s" : "2.1s"} repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${activePathId}`} />
                </animateMotion>
              </circle>
            </>
          )}

          {/* Bright semantic signal burst fired on choice pick or playback transition */}
          {pulseCount > 0 && (
            <g key={`${activeBranch}-${pulseCount}`}>
              <circle r="10" className="hp-wire-burst-ring" style={{ fill: activeWireColor }}>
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
              <circle r="4.5" className="hp-wire-burst-core" style={{ fill: activeWireColor }}>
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

        {/* Clickable Midpoint Obsidian-Glass Wire Labels matching CustomEdge */}
        <button
          type="button"
          onClick={() => selectBranch("open")}
          className={`story-edge-label has-custom-color stage-wire-label ${isRouteA ? "is-selected" : "is-dimmed"}`.trim()}
          style={{
            "--wire-color": WIRE_COLORS.open,
            transform: `translate(-50%, -50%) translate3d(${wireOpen.midX.toFixed(1)}px, ${wireOpen.midY.toFixed(1)}px, 0)`,
          }}
        >
          <span className="story-edge-label-dot" aria-hidden="true" />
          <span className="story-edge-label-text">Open door</span>
        </button>

        <button
          type="button"
          onClick={() => selectBranch("run")}
          className={`story-edge-label has-custom-color stage-wire-label ${!isRouteA ? "is-selected" : "is-dimmed"}`.trim()}
          style={{
            "--wire-color": WIRE_COLORS.run,
            transform: `translate(-50%, -50%) translate3d(${wireRun.midX.toFixed(1)}px, ${wireRun.midY.toFixed(1)}px, 0)`,
          }}
        >
          <span className="story-edge-label-dot" aria-hidden="true" />
          <span className="story-edge-label-text">Leave the house</span>
        </button>

        {/* Scene 1: Basement Stairs (Dialogue silhouette + Mysterious violet nebula mood) */}
        <div
          ref={sourceCardRef}
          className={`scene-node stage-card stage-living-node ${sourceWidthClass} has-sheen ${sourceSelected ? "is-selected" : ""} ${draggingId === "source" ? "is-dragging" : ""}`.trim()}
          data-node-type="dialogue"
          data-mood="mysterious"
          style={{
            "--node-kind-color": "var(--kind-dialogue)",
            "--mood-color": "#9D7BFF",
            ...(isMobileViewport
              ? {}
              : { transform: `translate3d(${positions.source.x}px, ${positions.source.y}px, 0)` }),
          }}
          onMouseMove={handleSheenMove}
          onPointerDown={(e) => handleCardPointerDown("source", e)}
          onPointerMove={(e) => handleCardPointerMove("source", e)}
          onPointerUp={(e) => handleCardPointerUp("source", e)}
          onPointerCancel={(e) => handleCardPointerUp("source", e)}
        >
          <div className="scene-node-shell-wrap" aria-hidden="true">
            <div className="scene-node-shell">
              <div className="scene-node-surface" />
              <NodeMoodAtmosphere mood="mysterious" />
              <span className="card-sheen" />
            </div>
          </div>
          <NodeSilhouetteChrome kind="dialogue" selected={sourceSelected} isAngry={false} />

          <div className="scene-node-content">
            <div className="node-header node-header--stacked stage-card-head">
              <div className="node-header-top">
                <div className="stage-card-title-group">
                  <span className="stage-card-title">Basement Stairs</span>
                  <span className="stage-act-pill">Act I</span>
                </div>
                <span className="stage-card-meta-group">
                  <span className="node-kind-cue">
                    <span className="node-kind-glyph" style={{ color: "var(--kind-dialogue)" }}>
                      <NodeKindGlyph kind="dialogue" size={13} />
                    </span>
                    <span>Dialogue</span>
                  </span>
                </span>
              </div>
              <div className="node-header-sub">
                <span className="node-subtitle">2 lines</span>
                <span className="node-mood-pill has-mood-color">
                  <MoodGlyph mood="mysterious" />
                  <span>Mysterious</span>
                </span>
              </div>
            </div>

            <div className="stage-card-body">
              <div
                className={`beat-item beat-action stage-beat-row ${isSourcePlaying && activePlayBeat?.beatIndex === 0 ? "is-playing-beat" : ""}`.trim()}
              >
                The hallway lights die. From behind the locked cellar door, someone calls your name
                in Maya&apos;s exact voice.
              </div>
              <div
                className={`beat-item stage-beat-row ${isSourcePlaying && activePlayBeat?.beatIndex === 1 ? "is-playing-beat" : ""}`.trim()}
              >
                <div className="beat-speaker-line">
                  <span className="beat-speaker-name">
                    <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                    Maya
                  </span>
                  <span className="beat-delivery">grabbing your sleeve</span>
                </div>
                <div>That&apos;s not me. Do not open that door.</div>
              </div>
            </div>

            <div className="stage-card-choices">
              <button
                ref={choiceOpenRef}
                type="button"
                onClick={() => selectBranch("open")}
                className={`stage-choice-btn ${isRouteA ? "is-active" : ""} ${isChoicePlaying && isRouteA ? "is-playing-choice" : ""}`.trim()}
                style={{ "--choice-wire-color": WIRE_COLORS.open }}
                aria-pressed={isRouteA}
              >
                <span className="hp-choice-label">
                  <span className="node-choice-icon" style={{ color: WIRE_COLORS.open }}>
                    <IconCornerDownRight size={14} />
                  </span>
                  <span className="stage-choice-text">Unlock the cellar door</span>
                </span>
                <span className="stage-choice-right">
                  <span className="stage-choice-tag">Open door</span>
                  <span ref={openDotRef} className="stage-choice-dot" />
                </span>
              </button>

              <button
                ref={choiceRunRef}
                type="button"
                onClick={() => selectBranch("run")}
                className={`stage-choice-btn ${!isRouteA ? "is-active" : ""} ${isChoicePlaying && !isRouteA ? "is-playing-choice" : ""}`.trim()}
                style={{ "--choice-wire-color": WIRE_COLORS.run }}
                aria-pressed={!isRouteA}
              >
                <span className="hp-choice-label">
                  <span className="node-choice-icon" style={{ color: WIRE_COLORS.run }}>
                    <IconCornerDownRight size={14} />
                  </span>
                  <span className="stage-choice-text">Barricade it and run</span>
                </span>
                <span className="stage-choice-right">
                  <span className="stage-choice-tag">Leave the house</span>
                  <span ref={runDotRef} className="stage-choice-dot" />
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Branch 1: Unlock the Cellar (Action chamfered polygon + Angry ember cracks/sparks mood) */}
        <div
          ref={branchACardRef}
          className={`scene-node stage-card stage-living-node ${targetWidthClass} has-sheen ${branchAIlluminated ? "is-selected is-active-branch" : "is-dimmed"} ${draggingId === "branchA" ? "is-dragging" : ""}`.trim()}
          data-node-type="action"
          data-mood="angry"
          style={{
            "--node-kind-color": "var(--kind-action)",
            "--mood-color": "#F04D4D",
            "--branch-wire-color": WIRE_COLORS.open,
            ...(isMobileViewport
              ? {}
              : { transform: `translate3d(${positions.branchA.x}px, ${positions.branchA.y}px, 0)` }),
          }}
          onMouseMove={handleSheenMove}
          onClick={() => selectBranch("open")}
          onPointerDown={(e) => handleCardPointerDown("branchA", e)}
          onPointerMove={(e) => handleCardPointerMove("branchA", e)}
          onPointerUp={(e) => handleCardPointerUp("branchA", e)}
          onPointerCancel={(e) => handleCardPointerUp("branchA", e)}
        >
          <div className="scene-node-shell-wrap" aria-hidden="true">
            <div className="scene-node-shell">
              <div className="scene-node-surface" />
              <NodeMoodAtmosphere mood="angry" />
              <span className="card-sheen" />
            </div>
          </div>
          <NodeSilhouetteChrome
            kind="action"
            selected={branchAIlluminated}
            isAngry={true}
            actionDims={branchADims}
          />
          <span className="stage-in-port" aria-hidden="true" />

          <div className="scene-node-content">
            <div className="node-header stage-card-head">
              <span className="stage-card-title">Unlock the Cellar</span>
              <span className="stage-card-meta-group">
                <span className="node-mood-pill has-mood-color">
                  <MoodGlyph mood="angry" />
                  <span>Angry</span>
                </span>
                <span className="node-kind-cue">
                  <span className="node-kind-glyph" style={{ color: "var(--kind-action)" }}>
                    <NodeKindGlyph kind="action" size={13} />
                  </span>
                  <span>Action</span>
                </span>
              </span>
            </div>
            <div className="stage-card-body">
              <div
                className={`beat-sfx stage-beat-row ${isBranchPlaying && isRouteA && activePlayBeat?.beatIndex === 0 ? "is-playing-beat" : ""}`.trim()}
              >
                <span className="beat-sfx-label">SFX</span>
                <span>Deadbolt clicks back — cold air rushes up the stairs</span>
              </div>
              <div
                className={`beat-item beat-thought stage-beat-row ${isBranchPlaying && isRouteA && activePlayBeat?.beatIndex === 1 ? "is-playing-beat" : ""}`.trim()}
              >
                <div className="beat-speaker-line">
                  <span className="beat-speaker-name">
                    <span className="speaker-tick" style={{ background: "var(--kind-narration)" }} />
                    Protagonist
                  </span>
                  <span className="beat-delivery">internal</span>
                </div>
                <div>The voice stops mid-sentence. Something is standing two steps down.</div>
              </div>
              <div
                className={`beat-ui stage-beat-row ${isBranchPlaying && isRouteA && activePlayBeat?.beatIndex === 2 ? "is-playing-beat" : ""}`.trim()}
              >
                <div className="beat-ui-header">
                  <span>Truth path started</span>
                  <span className="beat-ui-delivery">· Entity released</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Branch 2: Barricade & Run (Narration book-spine + folded corner + Melancholic falling rain mood) */}
        <div
          ref={branchBCardRef}
          className={`scene-node stage-card stage-living-node ${targetWidthClass} has-sheen ${branchBIlluminated ? "is-selected is-active-branch" : "is-dimmed"} ${draggingId === "branchB" ? "is-dragging" : ""}`.trim()}
          data-node-type="narration"
          data-mood="melancholic"
          style={{
            "--node-kind-color": "var(--kind-narration)",
            "--mood-color": "#5B8DEF",
            "--branch-wire-color": WIRE_COLORS.run,
            ...(isMobileViewport
              ? {}
              : { transform: `translate3d(${positions.branchB.x}px, ${positions.branchB.y}px, 0)` }),
          }}
          onMouseMove={handleSheenMove}
          onClick={() => selectBranch("run")}
          onPointerDown={(e) => handleCardPointerDown("branchB", e)}
          onPointerMove={(e) => handleCardPointerMove("branchB", e)}
          onPointerUp={(e) => handleCardPointerUp("branchB", e)}
          onPointerCancel={(e) => handleCardPointerUp("branchB", e)}
        >
          <div className="scene-node-shell-wrap" aria-hidden="true">
            <div className="scene-node-shell">
              <div className="scene-node-surface" />
              <NodeMoodAtmosphere mood="melancholic" />
              <span className="card-sheen" />
            </div>
          </div>
          <NodeSilhouetteChrome kind="narration" selected={branchBIlluminated} isAngry={false} />
          <span className="stage-in-port" aria-hidden="true" />

          <div className="scene-node-content">
            <div className="node-header stage-card-head">
              <span className="stage-card-title">Barricade &amp; Run</span>
              <span className="stage-card-meta-group">
                <span className="node-mood-pill has-mood-color">
                  <MoodGlyph mood="melancholic" />
                  <span>Melancholic</span>
                </span>
                <span className="node-kind-cue">
                  <span className="node-kind-glyph" style={{ color: "var(--kind-narration)" }}>
                    <NodeKindGlyph kind="narration" size={13} />
                  </span>
                  <span>Narration</span>
                </span>
              </span>
            </div>
            <div className="stage-card-body">
              <div
                className={`beat-item beat-action stage-beat-row ${isBranchPlaying && !isRouteA && activePlayBeat?.beatIndex === 0 ? "is-playing-beat" : ""}`.trim()}
              >
                You wedge a chair under the handle and sprint out into the rain.
              </div>
              <div
                className={`beat-sfx stage-beat-row ${isBranchPlaying && !isRouteA && activePlayBeat?.beatIndex === 1 ? "is-playing-beat" : ""}`.trim()}
              >
                <span className="beat-sfx-label">SFX</span>
                <span>From inside the cellar, three polite knocks answer behind you</span>
              </div>
              <div
                className={`beat-ui stage-beat-row ${isBranchPlaying && !isRouteA && activePlayBeat?.beatIndex === 2 ? "is-playing-beat" : ""}`.trim()}
              >
                <div className="beat-ui-header">
                  <span>Survived Act I</span>
                  <span className="beat-ui-delivery">· Mystery unresolved</span>
                </div>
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
            onClick={() => selectBranch("open")}
            className={`hp-rpg-choice-pill t-press ${isRouteA ? "is-active" : ""}`.trim()}
            aria-pressed={isRouteA}
          >
            <IconCornerDownRight size={13} />
            <span>Open door</span>
          </button>
          <button
            type="button"
            onClick={() => selectBranch("run")}
            className={`hp-rpg-choice-pill t-press ${!isRouteA ? "is-active" : ""}`.trim()}
            aria-pressed={!isRouteA}
          >
            <IconCornerDownRight size={13} />
            <span>Leave the house</span>
          </button>
        </div>
      </div>
    </div>
  );
}
