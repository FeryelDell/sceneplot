import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

export const INTRO_SESSION_KEY = "sceneplot_intro_seen";

export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function shouldPlayIntro() {
  if (typeof window === "undefined") return false;
  if (prefersReducedMotion()) return false;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== "true";
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, "true");
  } catch {
    // Ignore storage restriction errors in private browsing modes
  }
}

/**
 * Circular View-Transition theme wipe radiating from the clicked element's center (x, y).
 * Safely falls back to instant switch when View Transitions API is unavailable or reduced motion is enabled.
 */
export function runThemeCircularWipe(sourceEventOrEl, commitThemeChange) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    commitThemeChange();
    return;
  }

  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;

  const targetEl =
    sourceEventOrEl?.currentTarget?.getBoundingClientRect
      ? sourceEventOrEl.currentTarget
      : sourceEventOrEl?.getBoundingClientRect
        ? sourceEventOrEl
        : null;

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  } else if (typeof sourceEventOrEl?.clientX === "number") {
    x = sourceEventOrEl.clientX;
    y = sourceEventOrEl.clientY;
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const root = document.documentElement;
  root.style.setProperty("--wipe-x", `${Math.round(x)}px`);
  root.style.setProperty("--wipe-y", `${Math.round(y)}px`);
  root.style.setProperty("--wipe-end-radius", `${Math.ceil(endRadius)}px`);

  if (prefersReducedMotion() || typeof document.startViewTransition !== "function") {
    commitThemeChange();
    return;
  }

  root.classList.add("theme-wiping", "is-theme-wiping");
  let transition;
  try {
    transition = document.startViewTransition(() => {
      flushSync(() => {
        commitThemeChange();
      });
    });
  } catch {
    root.classList.remove("theme-wiping", "is-theme-wiping");
    commitThemeChange();
    return;
  }

  transition.finished.finally(() => {
    root.classList.remove("theme-wiping", "is-theme-wiping");
  });
}

export function readCssMs(varName, fallback) {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return fallback;
  const num = parseFloat(raw);
  if (Number.isNaN(num)) return fallback;
  return raw.endsWith("s") && !raw.endsWith("ms") ? num * 1000 : num;
}

export function handleSheenMove(e) {
  if (e.buttons !== 0) return;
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
