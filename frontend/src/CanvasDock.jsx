import { memo } from "react";
import { Panel, useReactFlow, useViewportStore } from "@xyflow/react";
import { IconMaximize, IconMinus, IconPlus } from "./Icons";
import { RollingNumber } from "./MotionPrimitives";

const selectZoomPercent = (state) => Math.round((state.transform?.[2] ?? 1) * 100);

function CanvasDock({ nodeCount = 0, edgeCount = 0, isSpacePanning = false }) {
  const { zoomIn, zoomOut, fitView, zoomTo } = useReactFlow();
  const zoomPercent = useViewportStore(selectZoomPercent);

  return (
    <Panel position="bottom-left">
      <div
        className="canvas-dock nodrag nopan"
        role="toolbar"
        aria-label="Canvas viewport controls"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="dock-btn dock-btn-icon t-press t-press--icon"
          onClick={() => zoomOut({ duration: 180 })}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <IconMinus />
        </button>

        <button
          type="button"
          className="dock-btn dock-zoom-readout t-press"
          onClick={() => zoomTo(1, { duration: 220 })}
          title="Reset zoom to 100%"
        >
          <span className="tabular">{zoomPercent}%</span>
        </button>

        <button
          type="button"
          className="dock-btn dock-btn-icon t-press t-press--icon"
          onClick={() => zoomIn({ duration: 180 })}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <IconPlus />
        </button>

        <span className="dock-divider" aria-hidden="true" />

        <button
          type="button"
          className="dock-btn t-press"
          onClick={() => fitView({ padding: 0.22, duration: 280 })}
          title="Fit story in view (F)"
        >
          <IconMaximize />
          <span>Fit view</span>
          <kbd className="kbd dock-kbd">F</kbd>
        </button>

        <span className="dock-divider" aria-hidden="true" />

        <div className="dock-stat" aria-label="Graph counts">
          <span>
            <strong>
              <RollingNumber value={nodeCount} />
            </strong>{" "}
            {nodeCount === 1 ? "node" : "nodes"}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong>
              <RollingNumber value={edgeCount} />
            </strong>{" "}
            {edgeCount === 1 ? "link" : "links"}
          </span>
        </div>

        <span className="dock-divider dock-hint-divider" aria-hidden="true" />

        <div className={`dock-nav-hint ${isSpacePanning ? "is-panning" : ""}`.trim()}>
          <span>Drag: select</span>
          <span aria-hidden="true">·</span>
          <span className="dock-nav-pan">Space + drag: pan</span>
        </div>
      </div>
    </Panel>
  );
}

export default memo(CanvasDock);
