import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconChevronDown, IconSearch, IconX } from "./Icons";
import { prefersReducedMotion, readCssMs, useAnimatedPresence } from "./motionUtils";

/**
 * Transitions.dev 09 — Icon swap (cross-fade with blur + scale in a single grid slot).
 */
export function IconSwap({ state = "a", iconA, iconB, className = "" }) {
  return (
    <span className={`t-icon-swap ${className}`.trim()} data-state={state} aria-hidden="true">
      <span className="t-icon" data-icon="a">
        {iconA}
      </span>
      <span className="t-icon" data-icon="b">
        {iconB}
      </span>
    </span>
  );
}

/**
 * Transitions.dev 04 — Text states swap (three-phase exit up -> swap + enter-start -> animate to rest).
 */
export function TextSwap({ text, className = "" }) {
  const spanRef = useRef(null);
  const [displayText, setDisplayText] = useState(text);
  const targetRef = useRef(text);
  const timerRef = useRef(null);

  useEffect(() => {
    if (text === targetRef.current) return;
    targetRef.current = text;
    const el = spanRef.current;
    if (!el) return;

    clearTimeout(timerRef.current);
    const dur = readCssMs("--text-swap-dur", 150);
    el.classList.remove("is-enter-start");
    el.classList.add("is-exit");

    timerRef.current = setTimeout(() => {
      setDisplayText(targetRef.current);
      el.classList.remove("is-exit");
      el.classList.add("is-enter-start");
      void el.offsetHeight;
      el.classList.remove("is-enter-start");
    }, dur);

    return () => clearTimeout(timerRef.current);
  }, [text]);

  return (
    <span ref={spanRef} className={`t-text-swap ${className}`.trim()}>
      {displayText}
    </span>
  );
}

/**
 * Transitions.dev 02 — Number pop-in (changed digits roll on a 3D drum with spring bounce).
 */
export function RollingNumber({ value, suffix = "", className = "" }) {
  const nextStr = `${value}${suffix}`;
  const [renderState, setRenderState] = useState(() => ({
    prev: nextStr,
    curr: nextStr,
    animId: 0,
  }));
  const groupRef = useRef(null);

  if (renderState.curr !== nextStr) {
    setRenderState({
      prev: renderState.curr,
      curr: nextStr,
      animId: renderState.animId + 1,
    });
  }

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group || renderState.animId === 0) return;
    group.classList.remove("is-animating");
    void group.offsetHeight;
    group.classList.add("is-animating");
  }, [renderState.animId]);

  const { prev, curr, animId } = renderState;
  let same = 0;
  while (same < prev.length && same < curr.length && prev[same] === curr[same]) {
    same += 1;
  }

  return (
    <span
      ref={groupRef}
      className={`t-digit-group ${className}`.trim()}
      aria-label={curr}
    >
      {[...curr].map((ch, i) => {
        const isUnchanged = animId === 0 || i < same || !/\d/.test(ch);
        if (isUnchanged) {
          return (
            <span key={`s-${i}-${ch}`} className="t-digit" data-same="">
              {ch}
            </span>
          );
        }

        const fromEnd = curr.length - 1 - i;
        const stagger = fromEnd === 1 ? "1" : fromEnd === 0 ? "2" : undefined;
        const oldCh = prev[prev.length - (curr.length - i)];

        return (
          <span
            key={`d-${animId}-${i}`}
            className="t-digit-slot"
            data-stagger={stagger}
          >
            {oldCh && /\d/.test(oldCh) && (
              <span className="t-digit-old" aria-hidden="true">
                {oldCh}
              </span>
            )}
            <span className="t-digit">{ch}</span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * Transitions.dev 07 — Panel reveal wrapper (slides in with cross-blur on mount).
 */
export function PanelReveal({ className = "", children }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let innerFrame;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        setOpen(true);
      });
    });
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
    };
  }, []);

  return (
    <div
      className={`t-panel-slide ${className}`.trim()}
      data-open={open ? "true" : "false"}
    >
      {children}
    </div>
  );
}

const SHARD_SPECS = [
  { poly: "0% 0%, 24% 0%, 16% 54%, 0% 44%", tx: -34, ty: -22, rot: -42, delay: 0 },
  { poly: "24% 0%, 50% 0%, 42% 48%, 16% 54%", tx: -14, ty: -32, rot: -18, delay: 8 },
  { poly: "50% 0%, 78% 0%, 70% 52%, 42% 48%", tx: 16, ty: -30, rot: 22, delay: 4 },
  { poly: "78% 0%, 100% 0%, 100% 48%, 70% 52%", tx: 36, ty: -20, rot: 46, delay: 12 },
  { poly: "0% 44%, 16% 54%, 22% 100%, 0% 100%", tx: -38, ty: 14, rot: -52, delay: 6 },
  { poly: "16% 54%, 42% 48%, 48% 100%, 22% 100%", tx: -12, ty: 24, rot: -26, delay: 14 },
  { poly: "42% 48%, 70% 52%, 74% 100%, 48% 100%", tx: 14, ty: 26, rot: 28, delay: 10 },
  { poly: "70% 52%, 100% 48%, 100% 100%, 74% 100%", tx: 38, ty: 16, rot: 54, delay: 16 },
  { poly: "34% 26%, 56% 18%, 62% 72%, 38% 76%", tx: 4, ty: -18, rot: 34, delay: 2 },
  { poly: "12% 28%, 34% 26%, 38% 76%, 10% 72%", tx: -22, ty: 4, rot: -34, delay: 18 },
];

function spawnGlassShatterBurst(rect) {
  if (typeof document === "undefined" || !rect || !rect.width || !rect.height) return;
  const host = document.createElement("div");
  host.className = "t-shatter-overlay";
  host.setAttribute("aria-hidden", "true");
  host.style.left = `${rect.left}px`;
  host.style.top = `${rect.top}px`;
  host.style.width = `${rect.width}px`;
  host.style.height = `${rect.height}px`;

  const flash = document.createElement("span");
  flash.className = "t-shatter-flash";
  host.appendChild(flash);

  for (const spec of SHARD_SPECS) {
    const shard = document.createElement("span");
    shard.className = "t-shatter-shard";
    shard.style.clipPath = `polygon(${spec.poly})`;
    shard.style.setProperty("--tx", `${spec.tx}px`);
    shard.style.setProperty("--ty", `${spec.ty}px`);
    shard.style.setProperty("--rot", `${spec.rot}deg`);
    shard.style.setProperty("--delay", `${spec.delay}ms`);
    host.appendChild(shard);
  }

  document.body.appendChild(host);
  window.setTimeout(() => {
    host.remove();
  }, 400);
}

/**
 * 1. HoldToConfirmButton — Press-and-hold destructive safety control.
 * Fills a crimson scaleX bar over `duration` (750ms); releasing early drains back smoothly (180ms);
 * completing the hold locks at 100% and bursts into a detached glass-shatter animation (340ms).
 */
export function HoldToConfirmButton({
  onConfirm,
  children,
  holdingLabel = "Hold to delete...",
  duration = 750,
  className = "",
  title = "Press and hold to delete",
  ariaLabel,
  disabled = false,
}) {
  const [phase, setPhase] = useState("idle"); // "idle" | "holding" | "shattering"
  const btnRef = useRef(null);
  const holdTimerRef = useRef(null);
  const confirmTimerRef = useRef(null);
  const resetTimerRef = useRef(null);
  const activeRef = useRef(false);

  const isHolding = phase === "holding";
  const isShattering = phase === "shattering";

  const cancelHold = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
    setPhase("idle");
  }, []);

  const startHold = useCallback(() => {
    if (disabled || activeRef.current || isShattering) return;
    activeRef.current = true;
    setPhase("holding");
    clearTimeout(holdTimerRef.current);
    clearTimeout(confirmTimerRef.current);
    clearTimeout(resetTimerRef.current);

    holdTimerRef.current = setTimeout(() => {
      activeRef.current = false;
      holdTimerRef.current = null;

      if (prefersReducedMotion()) {
        setPhase("idle");
        onConfirm?.();
        return;
      }

      const rect = btnRef.current?.getBoundingClientRect();
      setPhase("shattering");
      spawnGlassShatterBurst(rect);

      // Fire confirm right after the initial fracture flash while detached shards finish flying
      confirmTimerRef.current = setTimeout(() => {
        onConfirm?.();
      }, 85);

      // Reset cleanly if the button stays mounted (e.g., interactive demo card)
      resetTimerRef.current = setTimeout(() => {
        setPhase("idle");
      }, 360);
    }, duration);
  }, [disabled, duration, isShattering, onConfirm]);

  useEffect(() => {
    if (!isHolding) return;
    const onGlobalRelease = () => cancelHold();
    window.addEventListener("pointerup", onGlobalRelease);
    window.addEventListener("pointercancel", onGlobalRelease);
    return () => {
      window.removeEventListener("pointerup", onGlobalRelease);
      window.removeEventListener("pointercancel", onGlobalRelease);
    };
  }, [isHolding, cancelHold]);

  useEffect(() => {
    return () => {
      clearTimeout(holdTimerRef.current);
      clearTimeout(confirmTimerRef.current);
      clearTimeout(resetTimerRef.current);
    };
  }, []);

  function handlePointerDown(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    startHold();
  }

  function handleKeyDown(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (e.repeat) return;
    startHold();
  }

  function handleKeyUp(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    cancelHold();
  }

  return (
    <button
      ref={btnRef}
      type="button"
      disabled={disabled || isShattering}
      title={title}
      aria-label={ariaLabel || (typeof children === "string" ? `${children} (hold to confirm)` : "Hold to delete")}
      className={`t-hold-btn btn-danger ${isHolding ? "is-holding" : ""} ${isShattering ? "is-shattering" : ""} ${className}`.trim()}
      style={{ "--hold-dur": `${duration}ms` }}
      onPointerDown={handlePointerDown}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onBlur={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onContextMenu={(e) => {
        if (isHolding) e.preventDefault();
      }}
    >
      <span className="t-hold-fill" aria-hidden="true" />
      <span className="t-hold-label-stack">
        <span className="t-hold-label t-hold-label--idle" aria-hidden={isHolding || isShattering}>
          {children}
        </span>
        <span className="t-hold-label t-hold-label--active" aria-hidden={!isHolding && !isShattering}>
          {holdingLabel}
        </span>
      </span>
    </button>
  );
}

/**
 * 2. MorphSaveButton — Fixed-width save button that morphs into a slim 6px amber progress track,
 * then expands into a sage teal "Saved" state before returning cleanly to "Save story".
 */
export function MorphSaveButton({
  status = "idle",
  onClick,
  idleLabel = "Save story",
  savedLabel = "Saved",
  errorLabel = "Retry save",
  title = "Save story (Ctrl+S)",
  disabled = false,
  className = "",
}) {
  const isSaving = status === "saving";
  const isSaved = status === "saved";
  const isError = status === "error";

  return (
    <div className={`t-morph-save-wrap ${className}`.trim()}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || isSaving}
        data-state={status}
        aria-busy={isSaving}
        aria-live="polite"
        title={title}
        className="t-morph-save-btn btn-primary btn-sm"
      >
        <span className="t-morph-track" aria-hidden="true">
          <span className="t-morph-track-fill" />
        </span>
        <span className="t-morph-content">
          {isSaved && (
            <span className="t-morph-check" aria-hidden="true">
              <IconCheck size={14} />
            </span>
          )}
          <span>{isSaved ? savedLabel : isError ? errorLabel : idleLabel}</span>
        </span>
      </button>
    </div>
  );
}

/**
 * 3. ElasticSegmentedTabs — Sliding tab group with asymmetric edge timing
 * (leading edge 180ms, trailing edge 260ms + 35ms delay) so the highlight stretches smoothly.
 */
export function ElasticSegmentedTabs({
  options,
  value,
  onChange,
  ariaLabel = "Options",
  size = "md",
  fullWidth = false,
  className = "",
}) {
  const listRef = useRef(null);
  const indicatorRef = useRef(null);
  const btnMapRef = useRef(new Map());
  const prevBoundsRef = useRef({ left: null, right: null });
  const hasMeasuredRef = useRef(false);

  const optionsKey = options
    .map((o) => `${o.id}:${o.label}:${o.badge ?? ""}`)
    .join("|");

  const positionIndicator = useCallback(
    (animate) => {
      const list = listRef.current;
      const indicator = indicatorRef.current;
      const activeBtn = btnMapRef.current.get(value);
      if (!list || !indicator || !activeBtn) return;

      const listW = list.clientWidth;
      if (!listW) return;

      const nextLeft = activeBtn.offsetLeft;
      const nextRight = Math.max(0, listW - (activeBtn.offsetLeft + activeBtn.offsetWidth));

      const prev = prevBoundsRef.current;
      if (hasMeasuredRef.current && prev.left === nextLeft && prev.right === nextRight) {
        return;
      }

      const dir =
        prev.left === null || nextLeft === prev.left
          ? "none"
          : nextLeft > prev.left
            ? "right"
            : "left";

      if (!animate || dir === "none") {
        indicator.style.transition = "none";
        indicator.dataset.dir = "none";
        indicator.style.left = `${nextLeft}px`;
        indicator.style.right = `${nextRight}px`;
        indicator.style.opacity = "1";
        void indicator.offsetWidth;
        indicator.style.transition = "";
      } else {
        indicator.dataset.dir = dir;
        indicator.style.left = `${nextLeft}px`;
        indicator.style.right = `${nextRight}px`;
        indicator.style.opacity = "1";
      }

      prevBoundsRef.current = { left: nextLeft, right: nextRight };
      hasMeasuredRef.current = true;
    },
    [value]
  );

  useLayoutEffect(() => {
    positionIndicator(hasMeasuredRef.current);
  }, [positionIndicator, optionsKey]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      positionIndicator(false);
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [positionIndicator]);

  function handleKeyDown(e, index) {
    if (!options.length) return;
    let nextIndex = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % options.length;
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + options.length) % options.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = options.length - 1;
    if (nextIndex === null) return;

    e.preventDefault();
    const nextOption = options[nextIndex];
    onChange(nextOption.id);
    btnMapRef.current.get(nextOption.id)?.focus();
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`t-elastic-tabs t-elastic-tabs--${size} ${fullWidth ? "is-full" : ""} ${className}`.trim()}
    >
      <span
        ref={indicatorRef}
        className="t-elastic-indicator"
        data-dir="none"
        aria-hidden="true"
      />
      {options.map((opt, idx) => {
        const selected = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              if (el) btnMapRef.current.set(opt.id, el);
              else btnMapRef.current.delete(opt.id);
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            title={opt.title || opt.label}
            className={`t-elastic-tab ${selected ? "is-active" : ""}`.trim()}
            onClick={() => onChange(opt.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {opt.icon && (
              <span className="t-elastic-tab-icon" aria-hidden="true">
                {opt.icon}
              </span>
            )}
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span className="t-elastic-tab-badge tabular">{opt.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 4. ExpandableSearch — Compact 32px magnifying-glass trigger that smoothly unrolls
 * horizontally into a focused text input and collapses on Escape or blur when empty.
 */
export function ExpandableSearch({
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel = "Search",
  matchCount = null,
  activeMatchIndex = 0,
  onSubmitNext,
  onSubmitPrev,
  expandedWidth = 220,
  forceOpen = false,
  onRequestClose,
  className = "",
}) {
  const [expanded, setExpanded] = useState(Boolean(value) || forceOpen);
  const shellRef = useRef(null);
  const inputRef = useRef(null);
  const isOpen = forceOpen || expanded || Boolean(value);

  useEffect(() => {
    if (forceOpen) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [forceOpen]);

  function openSearch() {
    setExpanded(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  function handleClearAndCollapse(collapseAfter = false) {
    onChange("");
    if (collapseAfter) {
      setExpanded(false);
      inputRef.current?.blur();
      onRequestClose?.();
    } else {
      inputRef.current?.focus();
    }
  }

  function handleBlur(e) {
    if (shellRef.current?.contains(e.relatedTarget)) return;
    if (!value) {
      setExpanded(false);
      onRequestClose?.();
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      handleClearAndCollapse(true);
    } else if (e.key === "Enter") {
      if (e.shiftKey && onSubmitPrev) {
        e.preventDefault();
        onSubmitPrev();
      } else if (onSubmitNext) {
        e.preventDefault();
        onSubmitNext();
      }
    }
  }

  return (
    <div
      ref={shellRef}
      className={`t-expand-search ${isOpen ? "is-open" : ""} ${className}`.trim()}
      style={{ "--search-expanded-w": `${expandedWidth}px` }}
      onBlur={handleBlur}
    >
      <button
        type="button"
        className="t-expand-search-trigger"
        onClick={() => {
          if (!isOpen) openSearch();
          else inputRef.current?.focus();
        }}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        title={ariaLabel}
      >
        <IconSearch size={15} />
      </button>

      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        tabIndex={isOpen ? 0 : -1}
        className="t-expand-search-input"
      />

      {value && matchCount !== null && (
        <span
          className={`t-expand-search-count tabular ${matchCount === 0 ? "is-empty" : ""}`.trim()}
          title={matchCount > 0 ? "Press Enter to jump to next match" : "No matches"}
        >
          {matchCount === 0 ? "0" : `${activeMatchIndex + 1}/${matchCount}`}
        </span>
      )}

      {value && (
        <button
          type="button"
          className="t-expand-search-clear"
          onClick={() => handleClearAndCollapse(false)}
          aria-label="Clear search"
          title="Clear search"
        >
          <IconX size={13} />
        </button>
      )}
    </div>
  );
}

/**
 * 5. ShimmerHandoff — Layout-matched obsidian skeleton with diagonal light sweep
 * that crossfades into real content with zero layout jump.
 */
export function ShimmerHandoff({ loading, skeleton, children, className = "" }) {
  const [dismissed, setDismissed] = useState(!loading);
  const [prevLoading, setPrevLoading] = useState(loading);

  if (loading !== prevLoading) {
    setPrevLoading(loading);
    if (loading) {
      setDismissed(false);
    }
  }

  useEffect(() => {
    if (loading || dismissed) return;
    const revealMs = readCssMs("--reveal-dur", 400);
    const timer = setTimeout(() => setDismissed(true), revealMs + 60);
    return () => clearTimeout(timer);
  }, [loading, dismissed]);

  const revealed = !loading;
  const showSkeleton = loading || !dismissed;

  return (
    <div
      className={`t-shimmer-handoff ${revealed ? "is-revealed" : "is-loading"} ${className}`.trim()}
      aria-busy={loading}
    >
      {showSkeleton && (
        <div
          className={`t-shimmer-layer ${revealed ? "is-overlay" : ""}`.trim()}
          aria-hidden="true"
        >
          {skeleton}
        </div>
      )}
      <div className="t-shimmer-content">{children}</div>
    </div>
  );
}

/**
 * 6a. SquashToggle — Butter-smooth spring pill toggle anchored strictly on left: 3px
 * using a single continuous GPU-composited transform transition.
 */
export function SquashToggle({
  checked,
  onChange,
  label,
  ariaLabel,
  className = "",
  disabled = false,
}) {
  function handleClick() {
    if (disabled) return;
    onChange(!checked);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || (typeof label === "string" ? label : "Toggle")}
      disabled={disabled}
      data-on={checked ? "true" : "false"}
      onClick={handleClick}
      className={`t-squash-control ${checked ? "is-on" : ""} ${className}`.trim()}
    >
      {label && <span className="t-squash-label">{label}</span>}
      <span className="t-squash-track" aria-hidden="true">
        <span className="t-squash-thumb" />
      </span>
    </button>
  );
}

/**
 * 6b. MagneticButton — Subtle magnetic pull (max 4px button shift, 6px total label parallax)
 * strictly for primary CTAs. Never applied to canvas toolbar buttons.
 */
export function MagneticButton({
  children,
  className = "",
  maxShift = 4,
  maxLabelShift = 6,
  disabled = false,
  onPointerMove,
  onPointerLeave,
  ...rest
}) {
  const btnRef = useRef(null);

  const canMagnetize = useCallback(() => {
    if (disabled || typeof window === "undefined") return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return false;
    return true;
  }, [disabled]);

  function handleMove(e) {
    onPointerMove?.(e);
    if (!canMagnetize()) return;
    const el = btnRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)));
    const ny = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)));

    // 4px max button translation + 2px extra inner label translation = 6px total label parallax
    const bx = nx * maxShift;
    const by = ny * maxShift;
    const extraLabel = Math.max(0, maxLabelShift - maxShift);
    const lx = nx * extraLabel;
    const ly = ny * extraLabel;

    el.classList.add("is-magnetic-active");
    el.style.setProperty("--mag-x", `${bx.toFixed(2)}px`);
    el.style.setProperty("--mag-y", `${by.toFixed(2)}px`);
    el.style.setProperty("--mag-lx", `${lx.toFixed(2)}px`);
    el.style.setProperty("--mag-ly", `${ly.toFixed(2)}px`);
  }

  function resetMagnet() {
    const el = btnRef.current;
    if (!el) return;
    el.classList.remove("is-magnetic-active");
    el.style.setProperty("--mag-x", "0px");
    el.style.setProperty("--mag-y", "0px");
    el.style.setProperty("--mag-lx", "0px");
    el.style.setProperty("--mag-ly", "0px");
  }

  function handleLeave(e) {
    onPointerLeave?.(e);
    resetMagnet();
  }

  return (
    <button
      ref={btnRef}
      disabled={disabled}
      className={`t-magnetic-btn ${className}`.trim()}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onBlur={resetMagnet}
      {...rest}
    >
      <span className="t-magnetic-label">{children}</span>
    </button>
  );
}

/**
 * 7. StudioSelect — Custom accessible obsidian-glass dropdown matching ThemePicker craft.
 * Portals to document.body so it never clips inside overflow-hidden cards or drawers.
 * Full keyboard support (ArrowUp, ArrowDown, Home, End, Enter, Space, Escape) + origin-aware .t-dropdown animation.
 */
export function StudioSelect({
  value = "",
  onChange,
  options = [],
  placeholder = "Select...",
  ariaLabel,
  id,
  disabled = false,
  size = "md",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [menuStyle, setMenuStyle] = useState({
    top: 0,
    left: 0,
    width: 180,
    origin: "top-left",
  });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listboxId = useId();
  const { mounted, stateClass } = useAnimatedPresence(open, "--dropdown-close-dur", 150);

  const normalized = options.map((opt) =>
    typeof opt === "string"
      ? { value: opt, label: opt || placeholder }
      : {
          value: opt.value ?? "",
          label: opt.label ?? (opt.value || placeholder),
          meta: opt.meta,
          swatch: opt.swatch,
        }
  );

  const selectedIndex = normalized.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? normalized[selectedIndex] : null;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = Math.min(248, normalized.length * 36 + 12);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < estimatedHeight + 12 && spaceAbove > spaceBelow;
    const width = Math.max(rect.width, 148);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));

    setMenuStyle({
      top: openUp ? Math.max(8, rect.top - 6) : rect.bottom + 6,
      left,
      width,
      origin: openUp ? "bottom-left" : "top-left",
      openUp,
    });
  }, [normalized.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    function handleOutside(e) {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleViewportChange(e) {
      if (menuRef.current && e.target && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    }

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, updatePosition]);

  function openMenu(initialIndex = null) {
    if (disabled) return;
    const nextIdx =
      initialIndex !== null
        ? initialIndex
        : selectedIndex >= 0
          ? selectedIndex
          : 0;
    setHighlightIdx(Math.max(0, Math.min(normalized.length - 1, nextIdx)));
    setOpen(true);
  }

  function closeMenu(returnFocus = false) {
    setOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }

  function commitIndex(idx) {
    const picked = normalized[idx];
    if (!picked) return;
    onChange?.(picked.value);
    closeMenu(true);
  }

  function handleKeyDown(e) {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    } else if (e.key === "Tab") {
      closeMenu(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((i) => (i + 1) % Math.max(1, normalized.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((i) => (i - 1 + normalized.length) % Math.max(1, normalized.length));
    } else if (e.key === "Home") {
      e.preventDefault();
      setHighlightIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setHighlightIdx(normalized.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (highlightIdx >= 0) commitIndex(highlightIdx);
    }
  }

  return (
    <div className={`studio-select-root studio-select--${size} ${className}`.trim()}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={mounted ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`studio-select-trigger ${open ? "is-open" : ""}`.trim()}
      >
        <span className="studio-select-value">
          {selectedOption?.swatch && (
            <span
              className="studio-select-swatch"
              style={{ background: selectedOption.swatch }}
              aria-hidden="true"
            />
          )}
          <span className={`studio-select-label ${!selectedOption || selectedOption.value === "" ? "is-muted" : ""}`.trim()}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <span className={`studio-select-chevron ${open ? "is-open" : ""}`.trim()} aria-hidden="true">
          <IconChevronDown size={14} />
        </span>
      </button>

      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel || "Options"}
            data-origin={menuStyle.origin}
            className={`studio-select-menu t-dropdown ${stateClass} ${menuStyle.openUp ? "is-up" : ""}`.trim()}
            style={{
              top: `${menuStyle.top}px`,
              left: `${menuStyle.left}px`,
              width: `${menuStyle.width}px`,
            }}
          >
            {normalized.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightIdx;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitIndex(idx);
                  }}
                  className={`studio-select-option ${isSelected ? "is-selected" : ""} ${isHighlighted ? "is-highlighted" : ""}`.trim()}
                >
                  <span className="studio-select-option-main">
                    {opt.swatch && (
                      <span
                        className="studio-select-swatch"
                        style={{ background: opt.swatch }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="studio-select-option-label">{opt.label}</span>
                    {opt.meta && <span className="studio-select-option-meta">{opt.meta}</span>}
                  </span>
                  {isSelected && (
                    <span className="studio-select-check" aria-hidden="true">
                      <IconCheck size={13} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * 8. MorphSubmitButton — Tactile inline morph button matching MorphSaveButton.
 * Morphs cleanly into a 6px warm-amber animated progress bar while running,
 * expands into sage-teal confirmation ("Signed in", "Account created", "Created"),
 * and never blocks the window with a full-screen overlay.
 */
export function MorphSubmitButton({
  type = "submit",
  status = "idle",
  onClick,
  idleLabel = "Submit",
  doneLabel = "Done",
  errorLabel = "Try again",
  icon = null,
  size = "md",
  fullWidth = false,
  disabled = false,
  title,
  ariaLabel,
  className = "",
}) {
  const isSubmitting = status === "submitting";
  const isDone = status === "done";
  const isError = status === "error";
  const morphState = isSubmitting ? "saving" : isDone ? "saved" : isError ? "error" : "idle";

  return (
    <div
      className={`t-morph-submit-wrap t-morph-submit--${size} ${fullWidth ? "is-full" : ""} ${className}`.trim()}
    >
      <button
        type={type}
        onClick={onClick}
        disabled={disabled || isSubmitting}
        data-state={morphState}
        aria-busy={isSubmitting}
        aria-live="polite"
        aria-label={ariaLabel}
        title={title}
        className={`t-morph-save-btn t-morph-submit-btn btn-primary ${size === "sm" ? "btn-sm" : ""}`.trim()}
      >
        <span className="t-morph-track" aria-hidden="true">
          <span className="t-morph-track-fill" />
        </span>
        <span className="t-morph-content">
          {isDone ? (
            <span className="t-morph-check" aria-hidden="true">
              <IconCheck size={14} />
            </span>
          ) : (
            !isError && icon && <span className="t-morph-icon" aria-hidden="true">{icon}</span>
          )}
          <span>{isDone ? doneLabel : isError ? errorLabel : idleLabel}</span>
        </span>
      </button>
    </div>
  );
}

/**
 * 9. AutosavePill — Compact clickable switch pill showing "Auto" with an active amber dot
 * when ON and muted state when OFF.
 */
export function AutosavePill({ checked, onChange, title, className = "" }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={title || (checked ? "Autosave is ON — click to switch to manual save" : "Autosave is OFF — click to enable automatic cloud saves")}
      className={`autosave-pill t-press ${checked ? "is-on" : ""} ${className}`.trim()}
    >
      <span className="autosave-dot" aria-hidden="true" />
      <span>Auto</span>
    </button>
  );
}
