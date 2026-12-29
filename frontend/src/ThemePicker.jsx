import { useEffect, useRef, useState } from "react";
import { THEMES, switchTheme, useTheme } from "./themes";
import { BrandMark, IconCheck, IconChevronDown, IconChevronUp, IconLayers } from "./Icons";
import { IconSwap } from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

function extractClickOrigin(event) {
  if (!event) return null;
  if (
    typeof event.clientX === "number" &&
    typeof event.clientY === "number" &&
    (event.clientX !== 0 || event.clientY !== 0)
  ) {
    return { x: event.clientX, y: event.clientY };
  }
  const rect = event.currentTarget?.getBoundingClientRect?.();
  if (rect && (rect.width > 0 || rect.height > 0)) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return null;
}

export default function ThemePicker({ theme: themeProp, onChange: onChangeProp }) {
  const storeTheme = useTheme();
  const theme = themeProp || storeTheme;
  const onChange = onChangeProp || switchTheme;
  const [open, setOpen] = useState(false);
  const [iconKick, setIconKick] = useState(0);
  const [popoverShiftX, setPopoverShiftX] = useState(0);
  const containerRef = useRef(null);
  const popoverRef = useRef(null);
  const current = THEMES.find((t) => t.id === theme) || THEMES[0];
  const originalTheme = THEMES.find((t) => t.isOriginal) || THEMES[0];
  const optionalThemes = THEMES.filter((t) => t.id !== originalTheme.id);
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

  // Keep popover clamped inside narrow mobile viewports (never clip left or right)
  useEffect(() => {
    if (!open) return;
    function updateClamp() {
      const container = containerRef.current;
      const el = popoverRef.current;
      if (!container || !el) return;
      const triggerRect = container.getBoundingClientRect();
      const popW = el.offsetWidth;
      const vw = window.innerWidth;
      const pad = 12;
      const naturalLeft = triggerRect.right - popW;
      const naturalRight = triggerRect.right;
      let shift = 0;
      if (naturalLeft < pad) {
        shift = pad - naturalLeft;
      } else if (naturalRight > vw - pad) {
        shift = vw - pad - naturalRight;
      }
      setPopoverShiftX(Math.round(shift));
    }
    const raf = requestAnimationFrame(updateClamp);
    window.addEventListener("resize", updateClamp, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateClamp);
    };
  }, [open]);

  const isOriginalActive = originalTheme.id === current.id;

  return (
    <div ref={containerRef} className="theme-picker-root">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setIconKick((n) => n + 1);
        }}
        className={`theme-trigger t-press ${open ? "is-open" : ""}`.trim()}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span key={iconKick} className={`theme-trigger-icon ${iconKick > 0 ? "is-icon-kicked" : ""}`.trim()} aria-hidden="true">
          <IconLayers size={16} />
        </span>
        <span className="theme-trigger-name">{current.name}</span>
        <span className="theme-trigger-chevron">
          <IconSwap
            state={open ? "b" : "a"}
            iconA={<IconChevronDown size={14} />}
            iconB={<IconChevronUp size={14} />}
          />
        </span>
      </button>

      {mounted && (
        <div
          ref={popoverRef}
          className={`theme-popover t-dropdown ${stateClass}`.trim()}
          style={popoverShiftX ? { marginRight: `${-popoverShiftX}px` } : undefined}
          data-origin="top-right"
          role="menu"
          aria-label="Theme"
        >
          {/* Featured Original Sceneplot Identity */}
          <button
            type="button"
            role="menuitemradio"
            aria-checked={isOriginalActive}
            onClick={(e) => {
              const origin = extractClickOrigin(e);
              setOpen(false);
              onChange(originalTheme.id, origin || e);
            }}
            className={`theme-card theme-card-original t-press ${isOriginalActive ? "active" : ""}`.trim()}
          >
            <div
              className="theme-preview theme-preview-original"
              style={{ background: originalTheme.swatches[0] }}
            >
              <span
                className="preview-node"
                style={{ borderLeftColor: originalTheme.swatches[1] }}
              />
              <span className="preview-wire" style={{ background: originalTheme.swatches[2] }} />
              <span
                className="preview-node"
                style={{ borderLeftColor: originalTheme.swatches[3] }}
              />
            </div>

            <div className="theme-card-info">
              <div className="theme-card-name">
                <span className="theme-original-title">
                  <BrandMark size={15} />
                  <span>{originalTheme.name}</span>
                  <span className="theme-original-badge">Original</span>
                </span>
                {isOriginalActive && (
                  <span style={{ color: "var(--accent)", display: "inline-flex" }}>
                    <IconCheck size={14} />
                  </span>
                )}
              </div>
              <span className="theme-card-tagline">
                Default brand look · {originalTheme.tagline}
              </span>
            </div>
          </button>

          {/* Divider for 4 Optional Themes */}
          <div className="theme-popover-divider">
            <span>Optional themes</span>
          </div>

          <div className="theme-grid">
            {optionalThemes.map((t) => {
              const isActive = t.id === current.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isActive}
                  onClick={(e) => {
                    const origin = extractClickOrigin(e);
                    setOpen(false);
                    onChange(t.id, origin || e);
                  }}
                  className={`theme-card t-press ${isActive ? "active" : ""}`.trim()}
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
                          <IconCheck size={14} />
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
