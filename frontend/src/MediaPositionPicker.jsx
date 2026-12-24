import { useRef, useState } from "react";

const FRAMING_PRESETS = [
  { id: "top", label: "Top", y: 15 },
  { id: "center", label: "Center", y: 50 },
  { id: "bottom", label: "Bottom", y: 85 },
];

function clampPct(val) {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/**
 * Facebook-cover-style non-destructive image framing picker.
 * Matches the 128px node banner ratio with click-and-drag repositioning + Top/Center/Bottom presets.
 */
export default function MediaPositionPicker({
  src,
  position,
  onChange,
  onRemove,
  alt = "Scene preview",
}) {
  const posX = typeof position?.x === "number" ? position.x : 50;
  const posY = typeof position?.y === "number" ? position.y : 50;

  const boxRef = useRef(null);
  const dragRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  function handlePointerDown(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest?.("button")) return;
    e.preventDefault();

    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;

    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: posX,
      startY: posY,
      width: rect.width,
      height: rect.height,
    };
    setIsDragging(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }
  }

  function handlePointerMove(e) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    // Natural cover-pan direction:
    // dragging DOWN pulls the upper part into view (y -> 0%); dragging UP pulls lower part (y -> 100%)
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const nextX = clampPct(drag.startX - (dx / drag.width) * 100);
    const nextY = clampPct(drag.startY - (dy / drag.height) * 100);

    if (nextX !== posX || nextY !== posY) {
      onChange?.({ x: nextX, y: nextY });
    }
  }

  function handlePointerEnd(e) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);

    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  }

  return (
    <div className="media-position-picker">
      <div
        ref={boxRef}
        className={`media-preview-box media-position-box ${isDragging ? "is-dragging" : ""}`.trim()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        title="Drag image to reposition focal point"
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{ objectPosition: `${posX}% ${posY}%` }}
        />

        <span className="media-position-pill tabular" aria-live="polite">
          {isDragging ? `X ${posX}% · Y ${posY}%` : "Drag to reposition"}
        </span>

        {onRemove && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="media-remove-btn"
          >
            Remove
          </button>
        )}
      </div>

      <div className="media-position-presets" role="group" aria-label="Image vertical framing presets">
        {FRAMING_PRESETS.map((preset) => {
          const isActive = Math.abs(posY - preset.y) <= 5 && (preset.id !== "center" || Math.abs(posX - 50) <= 5);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onChange?.({
                  x: preset.id === "center" ? 50 : posX,
                  y: preset.y,
                })
              }
              className={`media-preset-btn t-press ${isActive ? "is-active" : ""}`.trim()}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
