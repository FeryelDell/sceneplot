import { useId } from "react";

const SVG_W = 280;
const SVG_H = 116;

const NODE_TYPE_COLORS = {
  dialogue: "#F0B94B",
  narration: "#7EA6F6",
  action: "#E05263",
  ending: "#4EA89B",
  choice: "#4EA89B",
};

const NODE_TYPE_ORDER = ["dialogue", "narration", "action", "ending", "choice"];

const MOOD_GLOW_COLORS = {
  mysterious: "rgba(157, 123, 255, 0.22)",
  tense: "rgba(240, 123, 63, 0.20)",
  angry: "rgba(240, 77, 77, 0.20)",
  urgent: "rgba(255, 107, 74, 0.20)",
  melancholic: "rgba(91, 141, 239, 0.20)",
  cold: "rgba(168, 220, 255, 0.17)",
  hopeful: "rgba(78, 201, 155, 0.19)",
  sarcastic: "rgba(148, 209, 90, 0.17)",
  neutral: "rgba(240, 185, 75, 0.08)",
};

function toPxX(pct) {
  return (pct / 100) * SVG_W;
}

function toPxY(pct) {
  return (pct / 100) * SVG_H;
}

function resolveNodeDimensions(count) {
  if (count <= 2) return { w: 46, h: 22, rx: 5, barW: 3, strokeW: 1.1 };
  if (count <= 6) return { w: 28, h: 14, rx: 3.5, barW: 2.4, strokeW: 0.95 };
  if (count <= 14) return { w: 19, h: 10, rx: 2.8, barW: 2, strokeW: 0.85 };
  if (count <= 24) return { w: 14, h: 8, rx: 2.2, barW: 1.8, strokeW: 0.75 };
  return { w: 11, h: 6.5, rx: 1.8, barW: 1.6, strokeW: 0.7 };
}

function buildCurvedEdgePath(edge) {
  const x1 = toPxX(edge.x1);
  const y1 = toPxY(edge.y1);
  const x2 = toPxX(edge.x2);
  const y2 = toPxY(edge.y2);
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(12, Math.min(44, dx * 0.48));
  const cx1 = x2 >= x1 ? x1 + offset : x1 - offset;
  const cx2 = x2 >= x1 ? x2 - offset : x2 + offset;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${y1.toFixed(1)}, ${cx2.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export default function StoryPreviewSvg({ preview }) {
  const gradId = useId();
  const safePreview = preview || {
    scene_count: 0,
    choice_count: 0,
    group_count: 0,
    node_types: {},
    dominant_mood: "neutral",
    mini_nodes: [],
    mini_edges: [],
  };

  const sceneCount = Number(safePreview.scene_count || 0);
  const choiceCount = Number(safePreview.choice_count || 0);
  const miniNodes = Array.isArray(safePreview.mini_nodes) ? safePreview.mini_nodes : [];
  const miniEdges = Array.isArray(safePreview.mini_edges) ? safePreview.mini_edges : [];
  const moodKey = String(safePreview.dominant_mood || "neutral").toLowerCase();
  const moodGlow = MOOD_GLOW_COLORS[moodKey] || MOOD_GLOW_COLORS.neutral;

  const presentTypes = NODE_TYPE_ORDER.filter(
    (kind) => Number(safePreview.node_types?.[kind] || 0) > 0
  );

  const dims = resolveNodeDimensions(miniNodes.length);
  const showDetailLines = miniNodes.length <= 2;

  const statsLabel =
    sceneCount === 0
      ? "Blank canvas"
      : `${sceneCount} ${sceneCount === 1 ? "scene" : "scenes"}${
          choiceCount > 0 ? ` · ${choiceCount} ${choiceCount === 1 ? "choice" : "choices"}` : ""
        }`;

  return (
    <div className="story-preview-wrap">
      <svg
        className="story-preview-svg"
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="50%" cy="46%" r="62%">
            <stop offset="0%" stopColor={moodGlow} />
            <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
          </radialGradient>
        </defs>

        {/* Subtle Dominant Mood Glow */}
        <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={`url(#${gradId})`} />

        {sceneCount === 0 ? (
          <g className="story-preview-empty">
            <rect
              x="104"
              y="36"
              width="72"
              height="36"
              rx="8"
              fill="var(--node-solid, var(--bg-panel))"
              fillOpacity="0.45"
              stroke="var(--border-strong)"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <line
              x1="120"
              y1="50"
              x2="160"
              y2="50"
              stroke="var(--text-muted)"
              strokeOpacity="0.42"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="126"
              y1="58"
              x2="154"
              y2="58"
              stroke="var(--text-muted)"
              strokeOpacity="0.28"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        ) : (
          <>
            {/* Connecting curved hairline edges */}
            <g>
              {miniEdges.map((edge, idx) => (
                <path
                  key={idx}
                  d={buildCurvedEdgePath(edge)}
                  stroke={edge.color || "var(--edge-color)"}
                  strokeOpacity={edge.color ? 0.68 : 0.44}
                  strokeWidth={miniNodes.length > 16 ? 1.0 : 1.25}
                  strokeLinecap="round"
                />
              ))}
            </g>

            {/* Miniature color-coded scene nodes */}
            <g>
              {miniNodes.map((node) => {
                const cx = toPxX(node.x);
                const cy = toPxY(node.y);
                const x = cx - dims.w / 2;
                const y = cy - dims.h / 2;
                const accent = NODE_TYPE_COLORS[node.type] || NODE_TYPE_COLORS.dialogue;

                return (
                  <g key={node.id}>
                    <rect
                      x={x}
                      y={y}
                      width={dims.w}
                      height={dims.h}
                      rx={dims.rx}
                      fill="var(--node-solid, var(--bg-panel))"
                      stroke={accent}
                      strokeOpacity="0.62"
                      strokeWidth={dims.strokeW}
                    />
                    <rect
                      x={x + 0.5}
                      y={y + Math.max(1.2, dims.h * 0.18)}
                      width={dims.barW}
                      height={Math.max(2.6, dims.h * 0.64)}
                      rx={dims.barW / 2}
                      fill={accent}
                    />
                    {showDetailLines && (
                      <>
                        <line
                          x1={x + 9}
                          y1={y + 8}
                          x2={x + dims.w - 8}
                          y2={y + 8}
                          stroke="var(--text-main)"
                          strokeOpacity="0.46"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                        <line
                          x1={x + 9}
                          y1={y + 14}
                          x2={x + dims.w - 15}
                          y2={y + 14}
                          stroke="var(--text-muted)"
                          strokeOpacity="0.38"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      </>
                    )}
                    {node.hasChoices && (
                      <circle
                        cx={x + dims.w - 1}
                        cy={cy}
                        r={miniNodes.length > 18 ? 1.8 : 2.3}
                        fill="#4EA89B"
                        stroke="var(--bg-canvas)"
                        strokeWidth="0.9"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          </>
        )}
      </svg>

      {/* Compact Stats Strip in bottom-left corner */}
      <div className="story-preview-stats">
        {presentTypes.length > 0 && (
          <span className="story-preview-dots" aria-hidden="true">
            {presentTypes.map((kind) => (
              <span
                key={kind}
                className="story-preview-dot"
                style={{ backgroundColor: NODE_TYPE_COLORS[kind] }}
              />
            ))}
          </span>
        )}
        <span className="story-preview-stat-text tabular">{statsLabel}</span>
      </div>
    </div>
  );
}
