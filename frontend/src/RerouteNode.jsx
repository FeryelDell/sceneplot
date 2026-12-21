import { memo } from "react";
import { Handle, Position } from "@xyflow/react";

/**
 * Unreal Engine Blueprint-style wire reroute elbow joint.
 * Compact 14px circular obsidian-and-amber dot inside a generous 28px drag target.
 * Both handles sit centered so incoming and outgoing wires pass seamlessly through the knot.
 */
function RerouteNode({ data, selected }) {
  const accentColor = data?.color || "var(--accent)";

  return (
    <div
      className={`reroute-node ${selected ? "is-selected" : ""}`.trim()}
      style={{ "--reroute-color": accentColor }}
      title="Drag to route wire · Delete to heal"
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={true}
        className="reroute-handle reroute-handle-target"
      />
      <span className="reroute-dot" aria-hidden="true" />
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={true}
        className="reroute-handle reroute-handle-source"
      />
    </div>
  );
}

export default memo(RerouteNode);
