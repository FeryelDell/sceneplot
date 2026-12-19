import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
