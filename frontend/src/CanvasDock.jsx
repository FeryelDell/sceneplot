import { Panel, useReactFlow, useViewport } from "@xyflow/react";
import { IconMaximize, IconMinus, IconPlus } from "./Icons";

export default function CanvasDock() {
  const { zoomIn, zoomOut, fitView, zoomTo } = useReactFlow();
  const { zoom } = useViewport();
  const zoomPercent = Math.round(zoom * 100);

  return (
    <Panel position="bottom-left">
      <div className="canvas-dock" role="toolbar" aria-label="Canvas zoom controls">
        <button
          type="button"
          className="dock-btn dock-btn-icon"
          onClick={() => zoomOut({ duration: 180 })}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <IconMinus />
        </button>

        <button
          type="button"
          className="dock-btn dock-zoom-readout"
          onClick={() => zoomTo(1, { duration: 220 })}
          title="Reset zoom to 100%"
        >
          {zoomPercent}%
        </button>

        <button
          type="button"
          className="dock-btn dock-btn-icon"
          onClick={() => zoomIn({ duration: 180 })}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <IconPlus />
        </button>

        <span className="dock-divider" aria-hidden="true" />

        <button
          type="button"
          className="dock-btn"
          onClick={() => fitView({ padding: 0.22, duration: 280 })}
          title="Fit story in view"
        >
          <IconMaximize />
          <span>Fit view</span>
        </button>
      </div>
    </Panel>
  );
}
