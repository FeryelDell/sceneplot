import { useEffect, useRef, useState } from "react";
import { THEMES } from "./themes";
import { IconCheck, IconChevronDown, IconChevronUp } from "./Icons";
import { IconSwap } from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

export default function ThemePicker({ theme, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const current = THEMES.find((t) => t.id === theme) || THEMES[0];
  const { mounted, stateClass } = useAnimatedPresence(open, "--dropdown-close-dur", 150);

  // Close popover when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="theme-picker-root">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="theme-trigger t-press"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="swatch-dots" aria-hidden="true">
          {current.swatches.slice(1, 4).map((hex, i) => (
            <span key={i} className="swatch-dot" style={{ background: hex }} />
          ))}
        </span>
        <span>{current.name}</span>
        <span className="theme-trigger-chevron">
          <IconSwap
            state={open ? "b" : "a"}
            iconA={<IconChevronDown />}
            iconB={<IconChevronUp />}
          />
        </span>
      </button>

      {mounted && (
        <div
          className={`theme-popover t-dropdown ${stateClass}`.trim()}
          data-origin="top-right"
          role="menu"
          aria-label="Theme"
        >
          <div className="theme-popover-title">Studio theme</div>
          <div className="theme-grid">
            {THEMES.map((t, idx) => {
              const isActive = t.id === current.id;
              const isFeatured = idx === 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isActive}
                  onClick={() => {
                    onChange(t.id);
                    setOpen(false);
                  }}
                  className={`theme-card t-press ${isActive ? "active" : ""} ${isFeatured ? "is-featured" : ""}`.trim()}
                >
                  <div
                    className="theme-preview"
                    style={{
                      background: t.swatches[0],
                    }}
                  >
                    <span
                      className="preview-node"
                      style={{ borderLeftColor: t.swatches[1] }}
                    />
                    <span className="preview-wire" style={{ background: t.swatches[2] }} />
                    <span
                      className="preview-node"
                      style={{ borderLeftColor: t.swatches[3] }}
                    />
                  </div>

                  <div className="theme-card-info">
                    <div className="theme-card-name">
                      <span>{t.name}</span>
                      {isActive && (
                        <span style={{ color: "var(--accent)", display: "inline-flex" }}>
                          <IconCheck />
                        </span>
                      )}
                    </div>
                    <span className="theme-card-tagline">{t.tagline}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
