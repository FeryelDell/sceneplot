import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from "@xyflow/react";
import { useEditorCanvas } from "./EditorCanvasContext";

function CustomEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  data,
  selected,
  animated,
  markerEnd,
  type,
  style,
}) {
  const { onSelectEdge, onInsertReroute } = useEditorCanvas();
  const shape = type || "default";
  const pathParams = {
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  };

  let edgePath;
  let labelX;
  let labelY;

  if (shape !== "straight" && targetX > sourceX && Math.abs(sourceY - targetY) <= 5) {
    // Micro-wiggle straightening: snap near-horizontal wires (<= 5px delta) to a razor-flat line
    const midY = (sourceY + targetY) / 2;
    edgePath = `M ${sourceX} ${midY} L ${targetX} ${midY}`;
    labelX = (sourceX + targetX) / 2;
    labelY = midY;
  } else if (shape === "smoothstep") {
    [edgePath, labelX, labelY] = getSmoothStepPath({ ...pathParams, borderRadius: 12 });
  } else if (shape === "straight") {
    [edgePath, labelX, labelY] = getStraightPath(pathParams);
  } else {
    [edgePath, labelX, labelY] = getBezierPath(pathParams);
  }

  const wireColor = data?.color || "";
  const lineStyle = data?.lineStyle || (animated ? "flow" : "solid");
  const strokeColor = wireColor || (selected ? "var(--accent)" : "var(--edge-color)");
  const glowColor = wireColor || "var(--accent)";
  const trimmedLabel = typeof label === "string" ? label.trim() : "";
  const isBadgeLabel = /^[A-Z0-9]{1,2}$/i.test(trimmedLabel);

  const strokeDasharray =
    lineStyle === "dashed" ? "7 5" : lineStyle === "flow" ? "6 5" : undefined;

  const pathClasses = [
    "story-edge-path",
    lineStyle === "flow" ? "is-flow" : "",
    lineStyle === "dashed" ? "is-dashed" : "",
    wireColor ? "has-custom-color" : "",
    selected ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <g
      className={`story-edge-group ${selected ? "is-selected" : ""} ${wireColor ? "has-custom-color" : ""}`.trim()}
      style={{
        "--wire-color": strokeColor,
        "--wire-glow": glowColor,
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        (onInsertReroute || data?.onInsertReroute)?.(id, e);
      }}
    >
      {/* Subtle under-glow path visible on hover & selected */}
      <path
        d={edgePath}
        fill="none"
        className="story-edge-glow"
        stroke={glowColor}
        strokeWidth={selected ? 7 : 6}
        strokeLinecap="round"
      />

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={24}
        className={pathClasses}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: selected ? 2.6 : wireColor ? 2.15 : 1.85,
          strokeDasharray,
        }}
      />

      {trimmedLabel && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className={`nodrag nopan story-edge-label ${isBadgeLabel ? "is-badge" : ""} ${selected ? "is-selected" : ""} ${wireColor ? "has-custom-color" : ""}`.trim()}
            style={{
              "--wire-color": wireColor || "var(--accent)",
              transform: `translate(-50%, -50%) translate3d(${labelX}px, ${labelY}px, 0)`,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              (onSelectEdge || data?.onSelectEdge)?.(id);
            }}
            title={`Select wire: ${trimmedLabel}`}
          >
            {!isBadgeLabel && <span className="story-edge-label-dot" aria-hidden="true" />}
            <span className="story-edge-label-text">{trimmedLabel}</span>
          </button>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

function areCustomEdgePropsEqual(prev, next) {
  return (
    prev.id === next.id &&
    prev.sourceX === next.sourceX &&
    prev.sourceY === next.sourceY &&
    prev.targetX === next.targetX &&
    prev.targetY === next.targetY &&
    prev.sourcePosition === next.sourcePosition &&
    prev.targetPosition === next.targetPosition &&
    prev.label === next.label &&
    prev.selected === next.selected &&
    prev.animated === next.animated &&
    prev.type === next.type &&
    prev.markerEnd === next.markerEnd &&
    prev.data?.color === next.data?.color &&
    prev.data?.lineStyle === next.data?.lineStyle
  );
}

export default memo(CustomEdge, areCustomEdgePropsEqual);
