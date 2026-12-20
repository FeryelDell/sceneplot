import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconCheck, IconSearch, IconX } from "./Icons";
import { readCssMs } from "./motionUtils";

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

/**
 * 1. HoldToConfirmButton — Press-and-hold destructive safety control.
 * Fills a crimson scaleX bar over `duration` (750ms); releasing early drains back smoothly (180ms).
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
  const [holding, setHolding] = useState(false);
  const timerRef = useRef(null);
  const activeRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    setHolding(false);
  }, []);

  const startHold = useCallback(() => {
    if (disabled || activeRef.current) return;
    activeRef.current = true;
    setHolding(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      activeRef.current = false;
      timerRef.current = null;
      setHolding(false);
      onConfirm?.();
    }, duration);
  }, [disabled, duration, onConfirm]);

  useEffect(() => {
    if (!holding) return;
    const onGlobalRelease = () => cancelHold();
    window.addEventListener("pointerup", onGlobalRelease);
    window.addEventListener("pointercancel", onGlobalRelease);
    return () => {
      window.removeEventListener("pointerup", onGlobalRelease);
      window.removeEventListener("pointercancel", onGlobalRelease);
    };
  }, [holding, cancelHold]);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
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
      type="button"
      disabled={disabled}
      title={title}
      aria-label={ariaLabel || (typeof children === "string" ? `${children} (hold to confirm)` : "Hold to delete")}
      className={`t-hold-btn btn-danger ${holding ? "is-holding" : ""} ${className}`.trim()}
      style={{ "--hold-dur": `${duration}ms` }}
      onPointerDown={handlePointerDown}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onBlur={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onContextMenu={(e) => {
        if (holding) e.preventDefault();
      }}
    >
      <span className="t-hold-fill" aria-hidden="true" />
      <span className="t-hold-label-stack">
        <span className="t-hold-label t-hold-label--idle" aria-hidden={holding}>
          {children}
        </span>
        <span className="t-hold-label t-hold-label--active" aria-hidden={!holding}>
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
  className = "",
}) {
  const [expanded, setExpanded] = useState(Boolean(value));
  const shellRef = useRef(null);
  const inputRef = useRef(null);
  const isOpen = expanded || Boolean(value);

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
    } else {
      inputRef.current?.focus();
    }
  }

  function handleBlur(e) {
    if (shellRef.current?.contains(e.relatedTarget)) return;
    if (!value) {
      setExpanded(false);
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
 * 6a. SquashToggle — Tactile squash-and-stretch pill toggle (thumb widens mid-slide then snaps round).
 */
export function SquashToggle({
  checked,
  onChange,
  label,
  ariaLabel,
  className = "",
  disabled = false,
}) {
  const [hasInteracted, setHasInteracted] = useState(false);

  function handleClick() {
    if (disabled) return;
    if (!hasInteracted) setHasInteracted(true);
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
      className={`t-squash-control ${hasInteracted ? "is-init" : ""} ${checked ? "is-on" : ""} ${className}`.trim()}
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
