import { useSyncExternalStore } from "react";
import { runThemeTransition } from "./motionUtils";

export const THEMES = [
  {
    id: "folio",
    name: "Sceneplot",
    tagline: "Original midnight indigo & amber",
    isOriginal: true,
    mode: "dark",
    grid: "dots",
    swatches: ["#111827", "#F0B94B", "#4EA89B", "#D64B5A"],
  },
  {
    id: "indie",
    name: "Indie Dev",
    tagline: "Warm charcoal desk & ember coral",
    mode: "dark",
    grid: "dots",
    swatches: ["#141416", "#e05a5a", "#52c48c", "#e5a95c"],
  },
  {
    id: "blueprint",
    name: "Blueprint",
    tagline: "Drafting ink navy & chalk lines",
    mode: "dark",
    grid: "lines",
    swatches: ["#0b1f3a", "#e8f1ff", "#7cc4fa", "#e6c665"],
  },
  {
    id: "cyber",
    name: "Cyberpunk",
    tagline: "Obsidian terminal & crisp cyan",
    mode: "dark",
    grid: "cross",
    swatches: ["#0a0c12", "#38e1f0", "#e85ba8", "#9ee356"],
  },
  {
    id: "mocha",
    name: "Mocha Velvet",
    tagline: "Midnight plum & muted lavender",
    mode: "dark",
    grid: "dots",
    swatches: ["#15141b", "#c3a1f0", "#7cd4a0", "#89b4f5"],
  },
];

export function getSavedTheme() {
  if (typeof window === "undefined") return "folio";
  const saved = localStorage.getItem("sceneplot_theme");
  return THEMES.some((t) => t.id === saved) ? saved : "folio";
}

let currentTheme = getSavedTheme();
const listeners = new Set();

export function getCurrentTheme() {
  return currentTheme;
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  return useSyncExternalStore(subscribeTheme, getCurrentTheme, getCurrentTheme);
}

export function applyTheme(themeId) {
  const validId = THEMES.some((t) => t.id === themeId) ? themeId : "folio";
  currentTheme = validId;
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", validId);
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("sceneplot_theme", validId);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
  listeners.forEach((fn) => fn());
}

export function switchTheme(nextTheme, sourceOrigin = null) {
  const validId = THEMES.some((t) => t.id === nextTheme) ? nextTheme : "folio";
  if (validId === currentTheme) return;
  runThemeTransition(() => {
    applyTheme(validId);
  }, sourceOrigin);
}
