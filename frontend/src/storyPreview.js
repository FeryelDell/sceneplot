// Shared client-side preview builder mirroring backend build_story_preview()
// Ensures Guest sandbox and locally-created stories render identical live thumbnails.

const PREVIEW_SVG_W = 280;
const PREVIEW_SVG_H = 116;
const PREVIEW_MAX_NODES = 36;
const PREVIEW_MAX_EDGES = 48;
const VALID_NODE_TYPES = new Set(["dialogue", "narration", "action", "ending", "choice"]);

function resolveSceneKind(node) {
  const rawKind = String(node?.data?.kind || "").trim().toLowerCase();
  if (VALID_NODE_TYPES.has(rawKind)) return rawKind;
  const rawType = String(node?.type || "").trim().toLowerCase();
  if (VALID_NODE_TYPES.has(rawType)) return rawType;
  return "dialogue";
}

function resolveSceneMood(node) {
  const mood = String(node?.data?.mood || "").trim().toLowerCase();
  if (!mood || mood === "neutral" || mood === "none") return "neutral";
  return mood;
}

function getEdgeColor(edge) {
  const dataColor = String(edge?.data?.color || "").trim();
  if (dataColor) return dataColor;
  return String(edge?.style?.stroke || "").trim();
}

export function buildStoryPreview(graphData) {
  const rawNodes = Array.isArray(graphData?.nodes) ? graphData.nodes : [];
  const rawEdges = Array.isArray(graphData?.edges) ? graphData.edges : [];

  const sceneNodes = [];
  const rerouteIds = new Set();
  let groupCount = 0;

  for (const node of rawNodes) {
    if (!node || typeof node !== "object") continue;
    const ntype = String(node.type || "").trim();
    if (ntype === "sceneGroup") {
      groupCount += 1;
    } else if (ntype === "reroute") {
      if (node.id != null) rerouteIds.add(String(node.id));
    } else {
      sceneNodes.push(node);
    }
  }

  const outgoingById = new Map();
  for (const edge of rawEdges) {
    if (!edge || edge.source == null || edge.target == null) continue;
    const src = String(edge.source);
    if (!outgoingById.has(src)) outgoingById.set(src, []);
    outgoingById.get(src).push(edge);
  }

  const nodeTypes = {};
  const moodCounts = {};
  let choiceCount = 0;

  for (const node of sceneNodes) {
    const kind = resolveSceneKind(node);
    nodeTypes[kind] = (nodeTypes[kind] || 0) + 1;

    const mood = resolveSceneMood(node);
    if (mood !== "neutral") {
      moodCounts[mood] = (moodCounts[mood] || 0) + 1;
    }

    const choices = Array.isArray(node?.data?.choices) ? node.data.choices : [];
    if (choices.length > 0) {
      choiceCount += choices.length;
    } else {
      const outCount = (outgoingById.get(String(node.id ?? "")) || []).length;
      if (outCount >= 2) choiceCount += outCount;
    }
  }

  let dominantMood = "neutral";
  let topMoodCount = 0;
  for (const [m, count] of Object.entries(moodCounts)) {
    if (count > topMoodCount) {
      topMoodCount = count;
      dominantMood = m;
    }
  }

  const sceneCount = sceneNodes.length;
  if (sceneCount === 0) {
    return {
      scene_count: 0,
      choice_count: 0,
      group_count: groupCount,
      node_types: {},
      dominant_mood: "neutral",
      mini_nodes: [],
      mini_edges: [],
    };
  }

  let sampled = sceneNodes;
  if (sceneCount > PREVIEW_MAX_NODES) {
    const idxSet = new Set();
    for (let i = 0; i < PREVIEW_MAX_NODES; i += 1) {
      idxSet.add(Math.round((i * (sceneCount - 1)) / (PREVIEW_MAX_NODES - 1)));
    }
    sampled = [...idxSet].sort((a, b) => a - b).map((i) => sceneNodes[i]);
  }

  const coords = sampled.map((node) => ({
    x: Number.isFinite(Number(node?.position?.x)) ? Number(node.position.x) : 0,
    y: Number.isFinite(Number(node?.position?.y)) ? Number(node.position.y) : 0,
  }));

  const miniNodes = [];
  const miniById = new Map();

  if (sampled.length === 1) {
    const node = sampled[0];
    const nid = String(node.id ?? "0");
    const choices = Array.isArray(node?.data?.choices) ? node.data.choices : [];
    const hasChoices = choices.length > 0 || (outgoingById.get(nid) || []).length >= 2;
    const item = {
      id: nid,
      x: 50,
      y: 50,
      type: resolveSceneKind(node),
      mood: resolveSceneMood(node),
      hasChoices,
    };
    miniNodes.push(item);
    miniById.set(nid, item);
  } else {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of coords) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }

    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const innerW = PREVIEW_SVG_W * 0.84;
    const innerH = PREVIEW_SVG_H * 0.72;
    const effW = Math.max(spanX, 420);
    const effH = Math.max(spanY, 180);
    const scale = Math.min(innerW / effW, innerH / effH);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    sampled.forEach((node, idx) => {
      const nid = String(node.id ?? idx);
      const { x: nx, y: ny } = coords[idx];
      let px;
      let py;
      if (spanX === 0 && spanY === 0) {
        px = PREVIEW_SVG_W / 2 + (idx - (sampled.length - 1) / 2) * 56;
        py = PREVIEW_SVG_H / 2;
      } else {
        px = PREVIEW_SVG_W / 2 + (nx - midX) * scale;
        py = PREVIEW_SVG_H / 2 + (ny - midY) * scale;
      }

      const normX = Math.round(Math.max(8, Math.min(92, (px / PREVIEW_SVG_W) * 100)) * 100) / 100;
      const normY = Math.round(Math.max(14, Math.min(86, (py / PREVIEW_SVG_H) * 100)) * 100) / 100;
      const choices = Array.isArray(node?.data?.choices) ? node.data.choices : [];
      const hasChoices = choices.length > 0 || (outgoingById.get(nid) || []).length >= 2;

      const item = {
        id: nid,
        x: normX,
        y: normY,
        type: resolveSceneKind(node),
        mood: resolveSceneMood(node),
        hasChoices,
      };
      miniNodes.push(item);
      miniById.set(nid, item);
    });
  }

  const miniEdges = [];
  const seenPairs = new Set();

  for (const edge of rawEdges) {
    if (miniEdges.length >= PREVIEW_MAX_EDGES) break;
    if (!edge || edge.source == null || edge.target == null) continue;
    const srcId = String(edge.source);
    if (!miniById.has(srcId)) continue;

    let color = getEdgeColor(edge);
    let currTgt = String(edge.target);
    const visited = new Set([srcId]);
    let hops = 0;

    while (rerouteIds.has(currTgt) && !visited.has(currTgt) && hops < 8) {
      visited.add(currTgt);
      const nextEdges = outgoingById.get(currTgt) || [];
      if (!nextEdges.length) {
        currTgt = "";
        break;
      }
      if (!color) color = getEdgeColor(nextEdges[0]);
      currTgt = String(nextEdges[0].target ?? "");
      hops += 1;
    }

    if (!miniById.has(currTgt) || currTgt === srcId) continue;

    const pairKey = `${srcId}|${currTgt}|${color}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);

    const sNode = miniById.get(srcId);
    const tNode = miniById.get(currTgt);
    miniEdges.push({
      x1: sNode.x,
      y1: sNode.y,
      x2: tNode.x,
      y2: tNode.y,
      color,
    });
  }

  return {
    scene_count: sceneCount,
    choice_count: choiceCount,
    group_count: groupCount,
    node_types: nodeTypes,
    dominant_mood: dominantMood,
    mini_nodes: miniNodes,
    mini_edges: miniEdges,
  };
}
