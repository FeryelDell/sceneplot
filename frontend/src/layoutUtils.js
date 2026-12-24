const START_X = 80;
const START_Y = 80;
const NODE_WIDTH = 320;
const COL_GAP = 500; // 320px card + 180px open wire corridor
const BRANCH_COL_EXTRA = 40; // +40px (220px open corridor) on fan-out / reconvergence transitions
const ROW_GAP = 96;  // Generous vertical clearance between stacked branch cards
const STORYBOARD_ROW_GAP = 168; // Dedicated clean highway between wrapped Storyboard rows
const CLUSTER_GAP_X = 160; // Generous horizontal gap between side-by-side storyboard clusters
const GROUP_PAD_X = 48;
const GROUP_PAD_TOP = 70;
const GROUP_PAD_BOTTOM = 44;

export const GROUP_FRAME_COLORS = [
  "#F0B94B", // Warm amber
  "#7EA6F6", // Slate-blue
  "#4EA89B", // Sage emerald
  "#9D7BFF", // Soft violet
  "#F07B3F", // Burnt coral
  "#E05263", // Crimson rose
];

export function estimateNodeHeight(node) {
  if (!node || node.type === "reroute") return 28;
  if (node.type === "sceneGroup") return Math.round(node.data?.height || 320);
  const data = node.data || {};

  const hasSubRow = Boolean(data.title) || (!data.image && Boolean(data.mood));
  let height = hasSubRow ? 78 : 54;

  if (data.image) height += 136;
  if (data.location || data.audioCue) height += 36;

  // Compact resting cards preview at most 3 clamped beats
  const beats = Array.isArray(data.beats) ? data.beats : [];
  const previewBeats = beats.slice(0, 3);
  if (previewBeats.length === 0) {
    height += 48;
  } else {
    height += 24;
    for (const beat of previewBeats) {
      const textLen = String(beat?.text || "").length;
      const wrappedLines = Math.max(1, Math.min(3, Math.ceil(textLen / 36)));
      const speakerRow = beat?.type === "action" || beat?.type === "sfx" ? 8 : 26;
      height += speakerRow + wrappedLines * 19 + 16;
    }
    if (beats.length > 3) height += 38;
  }

  if (Array.isArray(data.tags) && data.tags.length > 0) height += 34;
  if (data.notes) height += 46;

  const choiceCount = Array.isArray(data.choices) ? data.choices.length : 0;
  if (choiceCount > 0) {
    height += 20 + choiceCount * 46;
  } else if (data.kind === "ending") {
    height += 42;
  }

  height += 38;
  return Math.max(240, Math.round(height));
}

function extractSceneGraph(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const sceneNodes = nodes.filter((n) => n.type !== "reroute" && n.type !== "sceneGroup");
  const rerouteSet = new Set(nodes.filter((n) => n.type === "reroute").map((n) => n.id));
  const groupNodes = nodes.filter((n) => n.type === "sceneGroup");

  const outByNode = new Map();
  edges.forEach((e) => {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) return;
    if (!outByNode.has(e.source)) outByNode.set(e.source, []);
    outByNode.get(e.source).push(e);
  });

  const virtualEdges = [];
  const rerouteChains = [];
  const seenSig = new Set();

  for (const sNode of sceneNodes) {
    const startEdges = outByNode.get(sNode.id) || [];
    for (const edge of startEdges) {
      if (!rerouteSet.has(edge.target)) {
        const sig = `${edge.source}|${edge.sourceHandle || ""}|${edge.target}`;
        if (!seenSig.has(sig)) {
          seenSig.add(sig);
          virtualEdges.push({
            source: edge.source,
            sourceHandle: edge.sourceHandle,
            target: edge.target,
          });
        }
        continue;
      }

      const queue = [{ currId: edge.target, path: [edge.target] }];
      while (queue.length > 0) {
        const { currId, path } = queue.shift();
        const nextEdges = outByNode.get(currId) || [];
        for (const ne of nextEdges) {
          if (rerouteSet.has(ne.target)) {
            if (!path.includes(ne.target)) {
              queue.push({ currId: ne.target, path: [...path, ne.target] });
            }
          } else if (nodeMap.has(ne.target)) {
            rerouteChains.push({
              sourceId: edge.source,
              sourceHandle: edge.sourceHandle,
              targetId: ne.target,
              rerouteIds: path,
            });
            const sig = `${edge.source}|${edge.sourceHandle || ""}|${ne.target}`;
            if (!seenSig.has(sig)) {
              seenSig.add(sig);
              virtualEdges.push({
                source: edge.source,
                sourceHandle: edge.sourceHandle,
                target: ne.target,
              });
            }
          }
        }
      }
    }
  }

  return { sceneNodes, groupNodes, rerouteSet, virtualEdges, rerouteChains };
}

function packColumnWithoutOverlap(items, heights) {
  if (items.length === 0) return;

  items.sort((a, b) => a.desiredCenterY - b.desiredCenterY || a.tieBreak - b.tieBreak);

  const blocks = [];
  for (const item of items) {
    const h = heights.get(item.id);
    const idealTop = item.desiredCenterY - h / 2;
    blocks.push({
      items: [item],
      totalHeight: h,
      top: idealTop,
    });

    while (blocks.length >= 2) {
      const prev = blocks[blocks.length - 2];
      const curr = blocks[blocks.length - 1];
      if (prev.top + prev.totalHeight + ROW_GAP <= curr.top) break;

      const mergedItems = [...prev.items, ...curr.items];
      const mergedHeight =
        mergedItems.reduce((sum, it) => sum + heights.get(it.id), 0) +
        ROW_GAP * (mergedItems.length - 1);

      let offset = 0;
      let sumDelta = 0;
      for (const it of mergedItems) {
        const ih = heights.get(it.id);
        const relCenter = offset + ih / 2;
        sumDelta += it.desiredCenterY - relCenter;
        offset += ih + ROW_GAP;
      }
      const bestTop = sumDelta / mergedItems.length;

      blocks.splice(blocks.length - 2, 2, {
        items: mergedItems,
        totalHeight: mergedHeight,
        top: bestTop,
      });
    }
  }

  for (const block of blocks) {
    let cursorY = block.top;
    for (const it of block.items) {
      it.y = cursorY;
      cursorY += heights.get(it.id) + ROW_GAP;
    }
  }
}

/**
 * Lays out a single cluster of scene nodes cleanly left-to-right using longest-path DAG layering,
 * symmetric branch fan centering, and reconvergence midpoint centering.
 * Returns local positions normalized to (0, 0) plus cluster dimensions.
 */
function layoutClusterDAG(clusterIds, sceneMap, rawOut, rawIn, heights, originalOrder) {
  const compSet = new Set(clusterIds);

  // 1. Cycle-safe DAG edges restricted to this cluster
  const roots = clusterIds.filter(
    (id) => (rawIn.get(id) || []).filter((e) => compSet.has(e.source)).length === 0
  );
  const dfsStarts = roots.length > 0 ? roots : [clusterIds[0]];
  const dfsState = new Map();
  const dagOut = new Map(clusterIds.map((id) => [id, []]));
  const dagIn = new Map(clusterIds.map((id) => [id, []]));

  function dfsBreakCycles(u) {
    dfsState.set(u, 1);
    for (const edge of rawOut.get(u) || []) {
      const v = edge.target;
      if (!compSet.has(v)) continue;
      const st = dfsState.get(v) || 0;
      if (st === 1) continue;
      dagOut.get(u).push(edge);
      dagIn.get(v).push(edge);
      if (st === 0) dfsBreakCycles(v);
    }
    dfsState.set(u, 2);
  }

  for (const r of dfsStarts) {
    if (!dfsState.get(r)) dfsBreakCycles(r);
  }
  for (const id of clusterIds) {
    if (!dfsState.get(id)) dfsBreakCycles(id);
  }

  // 2. Longest-path column assignment
  const inDeg = new Map(clusterIds.map((id) => [id, dagIn.get(id).length]));
  const col = new Map(clusterIds.map((id) => [id, 0]));
  const topoQueue = clusterIds.filter((id) => inDeg.get(id) === 0);

  while (topoQueue.length > 0) {
    const u = topoQueue.shift();
    const uCol = col.get(u);
    for (const edge of dagOut.get(u)) {
      const v = edge.target;
      if (uCol + 1 > col.get(v)) col.set(v, uCol + 1);
      const nextDeg = inDeg.get(v) - 1;
      inDeg.set(v, nextDeg);
      if (nextDeg === 0) topoQueue.push(v);
    }
  }

  const maxCol = Math.max(0, ...clusterIds.map((id) => col.get(id) || 0));
  const columns = Array.from({ length: maxCol + 1 }, () => []);
  for (const id of clusterIds) {
    columns[col.get(id) || 0].push(id);
  }

  // 3. Forward column-by-column placement
  const nodeY = new Map();
  const colItems = [];

  for (let c = 0; c <= maxCol; c += 1) {
    const ids = columns[c];
    const fanTargetCenter = new Map();

    if (c > 0) {
      const parentsFeedingCol = new Map();
      for (const id of ids) {
        const parents = dagIn.get(id).map((e) => e.source);
        if (parents.length === 1) {
          const pId = parents[0];
          if (!parentsFeedingCol.has(pId)) parentsFeedingCol.set(pId, []);
          parentsFeedingCol.get(pId).push(id);
        }
      }

      parentsFeedingCol.forEach((kids, pId) => {
        const pOut = dagOut.get(pId) || [];
        const orderMap = new Map(pOut.map((e, idx) => [e.target, idx]));
        kids.sort((a, b) => (orderMap.get(a) ?? 999) - (orderMap.get(b) ?? 999));

        const pCenter = (nodeY.get(pId) ?? 0) + heights.get(pId) / 2;
        const totalFanH =
          kids.reduce((sum, kid) => sum + heights.get(kid), 0) +
          ROW_GAP * Math.max(0, kids.length - 1);
        let cursor = pCenter - totalFanH / 2;

        for (const kid of kids) {
          const kh = heights.get(kid);
          fanTargetCenter.set(kid, cursor + kh / 2);
          cursor += kh + ROW_GAP;
        }
      });
    }

    const items = ids.map((id, idx) => {
      const parents = dagIn.get(id).map((e) => e.source);
      let desiredCenterY = idx * 320;
      let tieBreak = originalOrder.get(id) || 0;

      if (parents.length >= 2) {
        const pCenters = parents.map((pId) => (nodeY.get(pId) ?? 0) + heights.get(pId) / 2);
        desiredCenterY = (Math.min(...pCenters) + Math.max(...pCenters)) / 2;
      } else if (fanTargetCenter.has(id)) {
        desiredCenterY = fanTargetCenter.get(id);
        const pOut = dagOut.get(parents[0]) || [];
        const posInParent = pOut.findIndex((e) => e.target === id);
        if (posInParent >= 0) tieBreak = posInParent;
      } else if (parents.length === 1) {
        const pId = parents[0];
        desiredCenterY = (nodeY.get(pId) ?? 0) + heights.get(pId) / 2;
      }

      return { id, desiredCenterY, tieBreak, y: 0 };
    });

    packColumnWithoutOverlap(items, heights);
    colItems.push(items);
    for (const it of items) {
      nodeY.set(it.id, it.y);
    }
  }

  // 4. Backward centering pass so branching parents sit symmetrically beside their fan
  for (let c = maxCol - 1; c >= 0; c -= 1) {
    const items = colItems[c];
    for (let idx = 0; idx < items.length; idx += 1) {
      const it = items[idx];
      const kids = (dagOut.get(it.id) || [])
        .map((e) => e.target)
        .filter((kidId) => col.get(kidId) === c + 1);
      if (kids.length === 0) continue;

      const kidCenters = kids.map((kidId) => nodeY.get(kidId) + heights.get(kidId) / 2);
      const targetCenter = (Math.min(...kidCenters) + Math.max(...kidCenters)) / 2;
      const ownH = heights.get(it.id);
      let desiredY = targetCenter - ownH / 2;

      if (idx > 0) {
        const prev = items[idx - 1];
        const minAllowedY = nodeY.get(prev.id) + heights.get(prev.id) + ROW_GAP;
        if (desiredY < minAllowedY) desiredY = minAllowedY;
      }
      if (idx < items.length - 1) {
        const next = items[idx + 1];
        const maxAllowedY = nodeY.get(next.id) - ROW_GAP - ownH;
        if (desiredY > maxAllowedY) desiredY = maxAllowedY;
      }

      it.y = desiredY;
      nodeY.set(it.id, desiredY);
    }
  }

  const minY = Math.min(...clusterIds.map((id) => nodeY.get(id)));

  // Compute per-column X offsets with +40px extra corridor (220px open) on any branch fan-out or reconvergence
  const colX = [0];
  for (let c = 0; c < maxCol; c += 1) {
    const fansOut = columns[c].some((id) => (dagOut.get(id) || []).length >= 2);
    const reconverges = columns[c + 1].some((id) => (dagIn.get(id) || []).length >= 2);
    const stride = COL_GAP + (fansOut || reconverges ? BRANCH_COL_EXTRA : 0);
    colX.push(colX[c] + stride);
  }

  const localPos = new Map();
  let maxBottom = 0;

  for (const id of clusterIds) {
    const lx = colX[col.get(id) || 0];
    const ly = Math.round(nodeY.get(id) - minY);
    localPos.set(id, { x: lx, y: ly });
    maxBottom = Math.max(maxBottom, ly + heights.get(id));
  }

  const colCount = maxCol + 1;
  const width = colX[maxCol] + NODE_WIDTH;
  const height = maxBottom;
  const branchCount = clusterIds.reduce(
    (cnt, id) => cnt + ((sceneMap.get(id)?.data?.choices?.length || 0) > 0 ? 1 : 0),
    0
  );

  return { localPos, colCount, width, height, branchCount };
}

/**
 * Splits a component's nodes into logical Storyboard Clusters:
 * - Uses `data.groupKey` when present (so imported scenes & branching diamonds stay intact).
 * - Otherwise keeps compact graphs (<= maxColsPerRow) intact, or splits long linear trains cleanly at
 *   single-node linear articulation points so branching diamonds are never sliced in half.
 */
function buildStoryboardClusters(sceneNodes, rawOut, rawIn, originalOrder, maxColsPerRow) {
  const hasGroupKeys = sceneNodes.some((n) => Boolean(n.data?.groupKey));

  if (hasGroupKeys) {
    const clusterMap = new Map();
    const orderedClusters = [];

    for (const n of sceneNodes) {
      const key = n.data?.groupKey || `solo-${n.id}`;
      if (!clusterMap.has(key)) {
        const cluster = {
          groupKey: n.data?.groupKey || "",
          groupLabel: n.data?.groupLabel || n.data?.title || "Scene Group",
          nodeIds: [],
        };
        clusterMap.set(key, cluster);
        orderedClusters.push(cluster);
      }
      clusterMap.get(key).nodeIds.push(n.id);
    }
    return orderedClusters;
  }

  // No explicit groupKeys: split into connected components, and split long linear components at safe boundaries
  const undirected = new Map(sceneNodes.map((n) => [n.id, new Set()]));
  rawOut.forEach((list, src) => {
    for (const e of list) {
      if (undirected.has(src) && undirected.has(e.target)) {
        undirected.get(src).add(e.target);
        undirected.get(e.target).add(src);
      }
    }
  });

  const visited = new Set();
  const clusters = [];

  for (const n of sceneNodes) {
    if (visited.has(n.id)) continue;
    const compIds = [];
    const q = [n.id];
    visited.add(n.id);
    while (q.length > 0) {
      const curr = q.shift();
      compIds.push(curr);
      for (const nb of undirected.get(curr) || []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          q.push(nb);
        }
      }
    }
    compIds.sort((a, b) => originalOrder.get(a) - originalOrder.get(b));

    // Only split long components into row chunks if they are strictly linear segments beyond maxColsPerRow
    if (compIds.length <= maxColsPerRow) {
      clusters.push({ groupKey: "", groupLabel: "", nodeIds: compIds });
      continue;
    }

    // Walk topological columns to find safe cut boundaries (columns with exactly 1 node)
    const compSet = new Set(compIds);
    const colOf = new Map(compIds.map((id) => [id, 0]));
    const inDeg = new Map(
      compIds.map((id) => [id, (rawIn.get(id) || []).filter((e) => compSet.has(e.source)).length])
    );
    const tq = compIds.filter((id) => inDeg.get(id) === 0);
    const seenTopo = new Set();
    while (tq.length > 0) {
      const u = tq.shift();
      if (seenTopo.has(u)) continue;
      seenTopo.add(u);
      const uc = colOf.get(u);
      for (const e of rawOut.get(u) || []) {
        if (!compSet.has(e.target)) continue;
        if (uc + 1 > colOf.get(e.target)) colOf.set(e.target, uc + 1);
        const nd = inDeg.get(e.target) - 1;
        inDeg.set(e.target, nd);
        if (nd === 0) tq.push(e.target);
      }
    }

    const maxC = Math.max(0, ...compIds.map((id) => colOf.get(id) || 0));
    if (maxC + 1 <= maxColsPerRow) {
      clusters.push({ groupKey: "", groupLabel: "", nodeIds: compIds });
      continue;
    }

    const byCol = Array.from({ length: maxC + 1 }, () => []);
    compIds.forEach((id) => byCol[colOf.get(id) || 0].push(id));

    let curIds = [];
    let curCols = 0;
    for (let c = 0; c <= maxC; c += 1) {
      const colNodes = byCol[c];
      // Start a new cluster only at a clean single-node linear boundary once we reach maxColsPerRow
      if (curCols >= maxColsPerRow && colNodes.length === 1 && curIds.length > 0) {
        clusters.push({ groupKey: "", groupLabel: "", nodeIds: curIds });
        curIds = [];
        curCols = 0;
      }
      curIds.push(...colNodes);
      curCols += 1;
    }
    if (curIds.length > 0) {
      clusters.push({ groupKey: "", groupLabel: "", nodeIds: curIds });
    }
  }

  return clusters;
}

/**
 * 2D Storyboard Row-Wrap Auto-Layout with Unreal-Style Group Frames.
 * Arranges stories in clean 4-5 column storyboard rows that wrap vertically, keeps branching
 * diamonds intact, generates/refits subtle sceneGroup frames, realigns reroute elbow joints,
 * and applies smoothstep routing on cross-row wrap edges.
 */
export function autoLayoutStoryboard(nodes, edges, options = {}) {
  const { createGroups = false, maxColsPerRow = 4 } = options;

  if (!Array.isArray(nodes) || nodes.length === 0) {
    return { nodes: nodes || [], edges: edges || [] };
  }

  const { sceneNodes, groupNodes, virtualEdges, rerouteChains } = extractSceneGraph(nodes, edges);
  if (sceneNodes.length === 0) {
    return { nodes, edges };
  }

  const sceneMap = new Map(sceneNodes.map((n) => [n.id, n]));
  const originalOrder = new Map(sceneNodes.map((n, idx) => [n.id, idx]));
  const heights = new Map(sceneNodes.map((n) => [n.id, estimateNodeHeight(n)]));

  const rawOut = new Map(sceneNodes.map((n) => [n.id, []]));
  const rawIn = new Map(sceneNodes.map((n) => [n.id, []]));

  for (const ve of virtualEdges) {
    if (sceneMap.has(ve.source) && sceneMap.has(ve.target) && ve.source !== ve.target) {
      rawOut.get(ve.source).push(ve);
      rawIn.get(ve.target).push(ve);
    }
  }

  rawOut.forEach((edgeList, parentId) => {
    const choices = sceneMap.get(parentId)?.data?.choices || [];
    const choiceOrder = new Map(choices.map((c, idx) => [c.id, idx]));
    edgeList.sort((a, b) => {
      const idxA = choiceOrder.has(a.sourceHandle) ? choiceOrder.get(a.sourceHandle) : 999;
      const idxB = choiceOrder.has(b.sourceHandle) ? choiceOrder.get(b.sourceHandle) : 999;
      return idxA - idxB || originalOrder.get(a.target) - originalOrder.get(b.target);
    });
  });

  // 1. Build logical Storyboard Clusters & lay out each cluster internally
  const rawClusters = buildStoryboardClusters(
    sceneNodes,
    rawOut,
    rawIn,
    originalOrder,
    maxColsPerRow
  );

  const existingGroupsByKey = new Map();
  const manualGroups = [];
  for (const g of groupNodes) {
    if (g.data?.groupKey) existingGroupsByKey.set(g.data.groupKey, g);
    else manualGroups.push(g);
  }

  const laidClusters = rawClusters.map((c) => {
    const dag = layoutClusterDAG(c.nodeIds, sceneMap, rawOut, rawIn, heights, originalOrder);
    const needsGroupFrame =
      Boolean(c.groupKey) &&
      (createGroups || existingGroupsByKey.has(c.groupKey)) &&
      (c.nodeIds.length >= 2 || dag.branchCount > 0);
    return {
      ...c,
      ...dag,
      needsGroupFrame,
      boxW: dag.width + (needsGroupFrame ? GROUP_PAD_X * 2 : 0),
      boxH: dag.height + (needsGroupFrame ? GROUP_PAD_TOP + GROUP_PAD_BOTTOM : 0),
    };
  });

  // 2. Pack clusters into balanced 2D Storyboard Rows (4-5 cols per row, wrapping cleanly downward)
  const storyboardRows = [];
  let currentRow = [];
  let currentRowCols = 0;

  for (const cl of laidClusters) {
    const isLargeBranchingCluster = cl.branchCount > 0 && cl.colCount >= 3;
    const wouldOverflow = currentRowCols > 0 && currentRowCols + cl.colCount > maxColsPerRow;
    const prevWasLargeBranch =
      currentRow.length > 0 &&
      currentRow[currentRow.length - 1].branchCount > 0 &&
      currentRow[currentRow.length - 1].colCount >= 3;

    if (currentRow.length > 0 && (wouldOverflow || isLargeBranchingCluster || prevWasLargeBranch)) {
      storyboardRows.push(currentRow);
      currentRow = [];
      currentRowCols = 0;
    }

    currentRow.push(cl);
    currentRowCols += cl.colCount;
  }
  if (currentRow.length > 0) {
    storyboardRows.push(currentRow);
  }

  // 3. Assign global (x, y) coordinates row by row + generate/refit group frames
  const finalPositions = new Map();
  const generatedGroups = [];
  let groupColorIdx = 0;
  let cursorRowY = START_Y;

  for (const row of storyboardRows) {
    // Align every cluster in a Storyboard Row along one shared horizontal handle centerline
    // (accounting for asymmetric GROUP_PAD_TOP vs GROUP_PAD_BOTTOM so ungrouped cards and
    // framed scenes connect with dead-straight horizontal wires!)
    const maxAboveCenter = Math.max(
      ...row.map((cl) => (cl.needsGroupFrame ? GROUP_PAD_TOP : 0) + cl.height / 2)
    );
    const maxBelowCenter = Math.max(
      ...row.map((cl) => cl.height / 2 + (cl.needsGroupFrame ? GROUP_PAD_BOTTOM : 0))
    );
    const rowCenterY = cursorRowY + maxAboveCenter;
    const rowHeight = maxAboveCenter + maxBelowCenter;
    let cursorX = START_X;

    for (const cl of row) {
      const innerOriginX = cursorX + (cl.needsGroupFrame ? GROUP_PAD_X : 0);
      const innerOriginY = Math.round(rowCenterY - cl.height / 2);
      const boxTopY = innerOriginY - (cl.needsGroupFrame ? GROUP_PAD_TOP : 0);

      for (const id of cl.nodeIds) {
        const lp = cl.localPos.get(id);
        finalPositions.set(id, {
          x: Math.round(innerOriginX + lp.x),
          y: Math.round(innerOriginY + lp.y),
        });
      }

      if (cl.needsGroupFrame) {
        const existing = existingGroupsByKey.get(cl.groupKey);
        const frameColor =
          existing?.data?.color || GROUP_FRAME_COLORS[groupColorIdx % GROUP_FRAME_COLORS.length];
        groupColorIdx += 1;

        generatedGroups.push({
          id: existing?.id || `group-${cl.groupKey}`,
          type: "sceneGroup",
          zIndex: -10,
          dragHandle: ".scene-group-header",
          selectable: true,
          position: {
            x: Math.round(cursorX),
            y: Math.round(boxTopY),
          },
          data: {
            title: existing?.data?.title || cl.groupLabel || "Scene Group",
            groupKey: cl.groupKey,
            color: frameColor,
            width: Math.round(cl.boxW),
            height: Math.round(cl.boxH),
            sceneCount: cl.nodeIds.length,
            branchCount: cl.branchCount,
          },
        });
      }

      cursorX += cl.boxW + CLUSTER_GAP_X;
    }

    cursorRowY += rowHeight + STORYBOARD_ROW_GAP;
  }

  // 4. Realign user-placed reroute elbow joints cleanly along their connected segments
  for (const chain of rerouteChains) {
    const srcPos = finalPositions.get(chain.sourceId);
    const tgtPos = finalPositions.get(chain.targetId);
    if (!srcPos || !tgtPos) continue;

    const srcNode = sceneMap.get(chain.sourceId);
    const srcH = heights.get(chain.sourceId) || 240;
    const tgtH = heights.get(chain.targetId) || 240;

    let srcAnchorY = srcPos.y + srcH / 2;
    const choices = srcNode?.data?.choices || [];
    if (choices.length > 0 && chain.sourceHandle) {
      const cIdx = choices.findIndex((c) => c.id === chain.sourceHandle);
      if (cIdx >= 0) {
        const choicesTop = srcPos.y + srcH - (choices.length * 46 + 44);
        srcAnchorY = choicesTop + cIdx * 46 + 20;
      }
    }

    const startX = srcPos.x + NODE_WIDTH;
    const startY = srcAnchorY;
    const endX = tgtPos.x;
    const endY = tgtPos.y + tgtH / 2;
    const count = chain.rerouteIds.length;

    chain.rerouteIds.forEach((rId, idx) => {
      const t = (idx + 1) / (count + 1);
      const rx = Math.round(startX + (endX - startX) * t - 14);
      const ry = Math.round(startY + (endY - startY) * t - 14);
      finalPositions.set(rId, { x: rx, y: ry });
    });
  }

  // 5. Assemble final nodes (group frames first at zIndex: -10, then positioned scene & reroute nodes)
  const positionedNonGroups = nodes
    .filter((n) => n.type !== "sceneGroup")
    .map((n) => ({
      ...n,
      position: finalPositions.get(n.id) || n.position,
    }));

  const finalNodes = [...manualGroups, ...generatedGroups, ...positionedNonGroups];

  // 6. Upgrade row-wrap edges (target sits on a lower storyboard row to the left) to smoothstep
  const updatedEdges = (edges || []).map((e) => {
    const sp = finalPositions.get(e.source);
    const tp = finalPositions.get(e.target);
    if (sp && tp && tp.y > sp.y + 120 && tp.x < sp.x) {
      return e.type === "smoothstep" ? e : { ...e, type: "smoothstep" };
    }
    return e;
  });

  return { nodes: finalNodes, edges: updatedEdges };
}

/**
 * Backward-compatible node-array wrapper around autoLayoutStoryboard.
 */
export function autoLayoutHorizontal(nodes, edges) {
  return autoLayoutStoryboard(nodes, edges, { createGroups: false }).nodes;
}
