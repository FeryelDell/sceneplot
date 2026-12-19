import { useEffect, useRef, useState } from "react";

export function readCssMs(varName, fallback) {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return fallback;
  const num = parseFloat(raw);
  if (Number.isNaN(num)) return fallback;
  return raw.endsWith("s") && !raw.endsWith("ms") ? num * 1000 : num;
}

export function handleSheenMove(e) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const scaleX = el.offsetWidth / rect.width || 1;
  const scaleY = el.offsetHeight / rect.height || 1;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;
  el.style.setProperty("--mx", `${mx.toFixed(1)}px`);
  el.style.setProperty("--my", `${my.toFixed(1)}px`);
}

/**
 * Transitions.dev 05/06 close-then-cleanup lifecycle for modals & anchored dropdowns.
 * Keeps the element mounted during `.is-closing` for `--modal-close-dur` / `--dropdown-close-dur`,
 * then unmounts cleanly so the next open starts from its pre-open scale.
 */
export function useAnimatedPresence(isOpen, closeDurVar = "--modal-close-dur", fallbackMs = 150) {
  const [visible, setVisible] = useState(isOpen);
  const [phase, setPhase] = useState(isOpen ? "open" : "closed");
  const timerRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    clearTimeout(timerRef.current);
    cancelAnimationFrame(rafRef.current);

    if (isOpen) {
      rafRef.current = requestAnimationFrame(() => {
        setVisible(true);
        rafRef.current = requestAnimationFrame(() => {
          setPhase("open");
        });
      });
    } else if (visible) {
      rafRef.current = requestAnimationFrame(() => {
        setPhase("closing");
      });
      const closeMs = readCssMs(closeDurVar, fallbackMs);
      timerRef.current = setTimeout(() => {
        setVisible(false);
        setPhase("closed");
      }, closeMs);
    }

    return () => {
      clearTimeout(timerRef.current);
      cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, visible, closeDurVar, fallbackMs]);

  const mounted = isOpen || visible;
  const effectivePhase = isOpen && phase === "closing" ? "pre" : phase;

  return {
    mounted,
    phase: effectivePhase,
    stateClass:
      effectivePhase === "open"
        ? "is-open"
        : effectivePhase === "closing"
          ? "is-closing"
          : "",
  };
}
