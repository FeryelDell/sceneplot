import { memo, useRef } from "react";
import { useReactFlow } from "@xyflow/react";
import { useEditorCanvas } from "./EditorCanvasContext";
import { IconX } from "./Icons";

const MIN_GROUP_WIDTH = 260;
const MIN_GROUP_HEIGHT = 180;

const RESIZE_HANDLES = [
  { dir: "n", kind: "edge" },
  { dir: "s", kind: "edge" },
  { dir: "e", kind: "edge" },
  { dir: "w", kind: "edge" },
  { dir: "nw", kind: "corner" },
  { dir: "ne", kind: "corner" },
  { dir: "sw", kind: "corner" },
  { dir: "se", kind: "corner" },
];

/**
 * Unreal Engine Blueprint-style Comment Box / Scene Group Frame with 8-way edge & corner resizing.
 * Uses absolute coordinates (NO React Flow parentId nesting) and reads getZoom() only on pointerdown
 * (never subscribes to useViewport) so pan/zoom stays locked at 60 FPS.
 */
function SceneGroupNode({ id, data, selected }) {
  const { getZoom, getNode } = useReactFlow();
  const { onDeleteGroup, onResizeGroupStart, onResizeGroup, onResizeGroupEnd } = useEditorCanvas();
  const resizeStateRef = useRef(null);

  const accentColor = data?.color || "#F0B94B";
  const width = Math.max(MIN_GROUP_WIDTH, Math.round(data?.width || 440));
  const height = Math.max(MIN_GROUP_HEIGHT, Math.round(data?.height || 320));
  const sceneCount = data?.sceneCount || 0;
  const branchCount = data?.branchCount || 0;

  function handleResizePointerDown(dir, e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    const currentNode = getNode(id);
    if (!currentNode) return;

    const zoom = getZoom() || 1;
    resizeStateRef.current = {
      dir,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: currentNode.position?.x || 0,
      startY: currentNode.position?.y || 0,
      startW: width,
      startH: height,
      zoom,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback safely if capture unavailable
    }

    onResizeGroupStart?.(id);
  }

  function handleResizePointerMove(e) {
    const state = resizeStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const dx = (e.clientX - state.startClientX) / state.zoom;
    const dy = (e.clientY - state.startClientY) / state.zoom;
    const dir = state.dir;

    let nextX = state.startX;
    let nextY = state.startY;
    let nextW = state.startW;
    let nextH = state.startH;

    if (dir.includes("e")) {
      nextW = Math.max(MIN_GROUP_WIDTH, state.startW + dx);
    }
    if (dir.includes("w")) {
      const clampedW = Math.max(MIN_GROUP_WIDTH, state.startW - dx);
      nextX = state.startX + (state.startW - clampedW);
      nextW = clampedW;
    }
    if (dir.includes("s")) {
      nextH = Math.max(MIN_GROUP_HEIGHT, state.startH + dy);
    }
    if (dir.includes("n")) {
      const clampedH = Math.max(MIN_GROUP_HEIGHT, state.startH - dy);
      nextY = state.startY + (state.startH - clampedH);
      nextH = clampedH;
    }

    onResizeGroup?.(id, {
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      dir,
      anchorRight: state.startX + state.startW,
      anchorBottom: state.startY + state.startH,
    });
  }

  function handleResizePointerEnd(e) {
    const state = resizeStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    e.stopPropagation();
    resizeStateRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    onResizeGroupEnd?.(id);
  }

  return (
    <div
      className={`scene-group-frame ${selected ? "is-selected" : ""}`.trim()}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        "--group-color": accentColor,
      }}
    >
      <div className="scene-group-header" title="Drag header to move group and all enclosed scenes">
        <div className="scene-group-header-left">
          <span className="scene-group-dot" aria-hidden="true" />
          <span className="scene-group-title">{data?.title || "Scene Group"}</span>
        </div>

        <div className="scene-group-header-right">
          {(sceneCount > 0 || branchCount > 0) && (
            <span className="scene-group-pill tabular">
              {sceneCount > 0 && (
                <span>
                  {sceneCount} {sceneCount === 1 ? "card" : "cards"}
                </span>
              )}
              {sceneCount > 0 && branchCount > 0 && <span aria-hidden="true">·</span>}
              {branchCount > 0 && (
                <span>
                  {branchCount} {branchCount === 1 ? "fork" : "forks"}
                </span>
              )}
            </span>
          )}

          {onDeleteGroup && (
            <button
              type="button"
              className="nodrag nopan scene-group-delete-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteGroup(id);
              }}
              title="Remove group frame (keeps all scene cards)"
              aria-label={`Remove group frame ${data?.title || ""}`}
            >
              <IconX size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 8-Way Window-Style Edge & Corner Resize Hit Zones */}
      {RESIZE_HANDLES.map(({ dir, kind }) => (
        <div
          key={dir}
          className={`nodrag nopan scene-group-resize scene-group-resize--${kind} scene-group-resize--${dir}`}
          onPointerDown={(e) => handleResizePointerDown(dir, e)}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerEnd}
          onPointerCancel={handleResizePointerEnd}
          onMouseDown={(e) => e.stopPropagation()}
          aria-hidden="true"
        >
          {kind === "corner" && <span className="scene-group-corner-grip" />}
        </div>
      ))}
    </div>
  );
}

export default memo(SceneGroupNode);
