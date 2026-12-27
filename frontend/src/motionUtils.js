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

let pendingThemeCleanupRaf1 = 0;
let pendingThemeCleanupRaf2 = 0;
let activeThemeTransitionSeq = 0;

function cancelPendingThemeCleanup() {
  if (pendingThemeCleanupRaf1) {
    cancelAnimationFrame(pendingThemeCleanupRaf1);
    pendingThemeCleanupRaf1 = 0;
  }
  if (pendingThemeCleanupRaf2) {
    cancelAnimationFrame(pendingThemeCleanupRaf2);
    pendingThemeCleanupRaf2 = 0;
  }
}

function scheduleDoubleRafThemeCleanup(root, seq) {
  cancelPendingThemeCleanup();
  pendingThemeCleanupRaf1 = requestAnimationFrame(() => {
    pendingThemeCleanupRaf1 = 0;
    pendingThemeCleanupRaf2 = requestAnimationFrame(() => {
      pendingThemeCleanupRaf2 = 0;
      if (seq === activeThemeTransitionSeq) {
        root.classList.remove("theme-switching");
      }
    });
  });
}

function resolveThemeOrigin(sourceOrigin) {
  const fallback = {
    x: Math.round(window.innerWidth / 2),
    y: Math.round(window.innerHeight / 2),
  };
  if (!sourceOrigin) return fallback;

  // Explicit { x, y } coordinates
  if (
    typeof sourceOrigin.x === "number" &&
    typeof sourceOrigin.y === "number" &&
    Number.isFinite(sourceOrigin.x) &&
    Number.isFinite(sourceOrigin.y)
  ) {
    return { x: Math.round(sourceOrigin.x), y: Math.round(sourceOrigin.y) };
  }

  // Pointer click event (clientX/clientY non-zero)
  if (
    typeof sourceOrigin.clientX === "number" &&
    typeof sourceOrigin.clientY === "number" &&
    (sourceOrigin.clientX !== 0 || sourceOrigin.clientY !== 0)
  ) {
    return {
      x: Math.round(sourceOrigin.clientX),
      y: Math.round(sourceOrigin.clientY),
    };
  }

  // Keyboard activation or direct DOM element — use button/swatch center
  const targetEl =
    sourceOrigin?.currentTarget?.getBoundingClientRect
      ? sourceOrigin.currentTarget
      : sourceOrigin?.getBoundingClientRect
        ? sourceOrigin
        : null;

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
      };
    }
  }

  return fallback;
}

/**
 * 60 FPS GPU-composited circular View-Transition reveal radiating from the clicked button/swatch.
 * Suppresses per-element CSS transitions/animations via `html.theme-switching` during the swap
 * so large workflow graphs never trigger CPU transition storms.
 * Falls back cleanly to an instant switch + double-rAF cleanup when View Transitions API is
 * unavailable or `prefers-reduced-motion: reduce` is active.
 */
export function runThemeTransition(commitThemeChange, sourceOrigin = null) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    commitThemeChange();
    return;
  }

  const root = document.documentElement;
  const seq = ++activeThemeTransitionSeq;
  cancelPendingThemeCleanup();
  root.classList.add("theme-switching");

  if (prefersReducedMotion() || typeof document.startViewTransition !== "function") {
    commitThemeChange();
    scheduleDoubleRafThemeCleanup(root, seq);
    return;
  }

  const { x, y } = resolveThemeOrigin(sourceOrigin);
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  let transition;
  try {
    transition = document.startViewTransition(() => {
      flushSync(() => {
        commitThemeChange();
      });
    });
  } catch {
    commitThemeChange();
    scheduleDoubleRafThemeCleanup(root, seq);
    return;
  }

  transition.ready
    .then(() => {
      if (seq !== activeThemeTransitionSeq) return;
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 460,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    })
    .catch(() => {
      // Ignore AbortError when rapid theme clicks supersede an in-flight transition
    });

  transition.finished.finally(() => {
    if (seq === activeThemeTransitionSeq) {
      root.classList.remove("theme-switching");
    }
  });
}

/**
 * Backward-compatible alias used by callers passing `(sourceEventOrEl, commitThemeChange)`.
 */
export function runThemeCircularWipe(sourceEventOrEl, commitThemeChange) {
  runThemeTransition(commitThemeChange, sourceEventOrEl);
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
