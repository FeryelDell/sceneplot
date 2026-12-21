const START_X = 80;
const START_Y = 60;
const NODE_WIDTH = 320;
const COL_GAP = 440; // 320px card + 120px crisp wire routing corridor
const ROW_GAP = 72;  // Generous >= 64px vertical clearance between stacked cards
const COMPONENT_GAP = 128;

export function estimateNodeHeight(node) {
  if (!node || node.type === "reroute") return 28;
  const data = node.data || {};

  // Header: two-row stacked when title or mood pill is present
  const hasSubRow = Boolean(data.title) || (!data.image && Boolean(data.mood));
  let height = hasSubRow ? 78 : 54;

  if (data.image) height += 136;
  if (data.location || data.audioCue) height += 36;

  // Beats body (DialogueNode previews up to 3 beats + optional expand button)
  const beats = Array.isArray(data.beats) ? data.beats : [];
  const previewBeats = beats.slice(0, 3);
  if (previewBeats.length === 0) {
    height += 48;
  } else {
    height += 24; // beat-stack padding
    for (const beat of previewBeats) {
      const textLen = String(beat?.text || "").length;
      const wrappedLines = Math.max(1, Math.min(4, Math.ceil(textLen / 36)));
      const speakerRow = beat?.type === "action" || beat?.type === "sfx" ? 8 : 26;
      height += speakerRow + wrappedLines * 19 + 18;
    }
    if (beats.length > 3) height += 36;
  }

  if (Array.isArray(data.tags) && data.tags.length > 0) height += 34;
  if (data.notes) height += 46;

  const choiceCount = Array.isArray(data.choices) ? data.choices.length : 0;
  if (choiceCount > 0) {
    height += 20 + choiceCount * 46;
  } else if (data.kind === "ending") {
    height += 42;
  }

  // Reserve space for collapse bar + breathing cushion
  height += 36;
  return Math.max(240, Math.round(height));
}

/**
 * Resolves scene-to-scene virtual edges by stepping cleanly through any reroute joints,
 * while recording each reroute chain so elbow joints can be realigned after layout.
 */
function extractSceneGraph(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const sceneNodes = nodes.filter((n) => n.type !== "reroute");
  const rerouteSet = new Set(nodes.filter((n) => n.type === "reroute").map((n) => n.id));

  const outByNode = new Map();
  edges.forEach((e) => {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) return;
    if (!outByNode.has(e.source)) outByNode.set(e.source, []);
    outByNode.get(e.source).push(e);
  });

  const virtualEdges = [];
  const rerouteChains = []; // { sourceId, sourceHandle, targetId, rerouteIds: [] }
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

      // Walk through chained reroute joints safely (guarding against cycles)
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

  return { sceneNodes, rerouteSet, virtualEdges, rerouteChains };
}

/**
 * Resolves vertical overlaps in a column while keeping each node as close as possible
 * to its desired center Y (symmetric around parents or midpoint of reconverging branches).
 */
function packColumnWithoutOverlap(items, heights) {
  if (items.length === 0) return;

  // Sort by desired top-to-bottom order
  items.sort((a, b) => a.desiredCenterY - b.desiredCenterY || a.tieBreak - b.tieBreak);

  // Build non-overlapping contiguous blocks and center each block around its members' average desire
  const blocks = [];
  for (const item of items) {
    const h = heights.get(item.id);
    const idealTop = item.desiredCenterY - h / 2;
    blocks.push({
      items: [item],
      totalHeight: h,
      top: idealTop,
    });

    // Merge overlapping previous blocks and re-center the merged block
    while (blocks.length >= 2) {
      const prev = blocks[blocks.length - 2];
      const curr = blocks[blocks.length - 1];
      if (prev.top + prev.totalHeight + ROW_GAP <= curr.top) break;

      const mergedItems = [...prev.items, ...curr.items];
      const mergedHeight =
        mergedItems.reduce((sum, it) => sum + heights.get(it.id), 0) +
        ROW_GAP * (mergedItems.length - 1);

      // Find top that minimizes squared distance to each member's ideal center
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

export function autoLayoutHorizontal(nodes, edges) {
  if (!Array.isArray(nodes) || nodes.length === 0) return nodes;

  const { sceneNodes, virtualEdges, rerouteChains } = extractSceneGraph(nodes, edges);
  if (sceneNodes.length === 0) return nodes;

  const sceneMap = new Map(sceneNodes.map((n) => [n.id, n]));
  const originalOrder = new Map(sceneNodes.map((n, idx) => [n.id, idx]));
  const heights = new Map(sceneNodes.map((n) => [n.id, estimateNodeHeight(n)]));

  // Build adjacency sorted by choice handle order so branch fans stay top-to-bottom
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
      return idxA - idxB || (originalOrder.get(a.target) - originalOrder.get(b.target));
    });
  });

  // 1. Split into weakly connected components so disconnected story islands stack cleanly
  const undirected = new Map(sceneNodes.map((n) => [n.id, new Set()]));
  for (const ve of virtualEdges) {
    if (undirected.has(ve.source) && undirected.has(ve.target)) {
      undirected.get(ve.source).add(ve.target);
      undirected.get(ve.target).add(ve.source);
    }
  }

  const visitedComp = new Set();
  const components = [];
  for (const n of sceneNodes) {
    if (visitedComp.has(n.id)) continue;
    const compIds = [];
    const queue = [n.id];
    visitedComp.add(n.id);
    while (queue.length > 0) {
      const curr = queue.shift();
      compIds.push(curr);
      for (const nb of undirected.get(curr) || []) {
        if (!visitedComp.has(nb)) {
          visitedComp.add(nb);
          queue.push(nb);
        }
      }
    }
    compIds.sort((a, b) => originalOrder.get(a) - originalOrder.get(b));
    components.push(compIds);
  }

  const finalPositions = new Map();
  let componentOffsetY = START_Y;

  for (const compIds of components) {
    const compSet = new Set(compIds);

    // 2. Break any cycles via DFS from roots to obtain a clean DAG
    const roots = compIds.filter((id) => (rawIn.get(id) || []).length === 0);
    const dfsStarts = roots.length > 0 ? roots : [compIds[0]];
    const dfsState = new Map(); // 0=unvisited, 1=visiting, 2=done
    const dagOut = new Map(compIds.map((id) => [id, []]));
    const dagIn = new Map(compIds.map((id) => [id, []]));

    function dfsBreakCycles(u) {
      dfsState.set(u, 1);
      for (const edge of rawOut.get(u) || []) {
        const v = edge.target;
        if (!compSet.has(v)) continue;
        const st = dfsState.get(v) || 0;
        if (st === 1) continue; // Ignore back-edge
        dagOut.get(u).push(edge);
        dagIn.get(v).push(edge);
        if (st === 0) dfsBreakCycles(v);
      }
      dfsState.set(u, 2);
    }

    for (const r of dfsStarts) {
      if (!dfsState.get(r)) dfsBreakCycles(r);
    }
    for (const id of compIds) {
      if (!dfsState.get(id)) dfsBreakCycles(id);
    }

    // 3. Longest-path topological column assignment so reconvergence nodes sit strictly right of all branches
    const inDeg = new Map(compIds.map((id) => [id, dagIn.get(id).length]));
    const col = new Map(compIds.map((id) => [id, 0]));
    const topoQueue = compIds.filter((id) => inDeg.get(id) === 0);
    const topoOrder = [];

    while (topoQueue.length > 0) {
      const u = topoQueue.shift();
      topoOrder.push(u);
      const uCol = col.get(u);
      for (const edge of dagOut.get(u)) {
        const v = edge.target;
        if (uCol + 1 > col.get(v)) {
          col.set(v, uCol + 1);
        }
        const nextDeg = inDeg.get(v) - 1;
        inDeg.set(v, nextDeg);
        if (nextDeg === 0) topoQueue.push(v);
      }
    }

    const maxCol = Math.max(0, ...compIds.map((id) => col.get(id) || 0));
    const columns = Array.from({ length: maxCol + 1 }, () => []);
    for (const id of compIds) {
      columns[col.get(id) || 0].push(id);
    }

    // 4. Forward column-by-column placement:
    //    - Branch fans spread symmetrically around parent center
    //    - Reconvergence nodes center at exact midpoint of all incoming parents
    const nodeY = new Map();
    const colItems = [];

    for (let c = 0; c <= maxCol; c += 1) {
      const ids = columns[c];
      // Pre-compute symmetric branch fan slots for parents in earlier columns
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
          // Preserve parent's choice order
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
          // Reconvergence node: center vertically at midpoint of incoming parents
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

    // 5. Backward centering pass (right-to-left): gently re-center branching parents
    //    around their children's actual vertical span without ever introducing overlaps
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

        // Clamp strictly within available slot between previous and next node in this column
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

    // 6. Normalize component vertical bounds and commit scene positions
    const minY = Math.min(...compIds.map((id) => nodeY.get(id)));
    let maxBottom = 0;

    for (const id of compIds) {
      const x = START_X + (col.get(id) || 0) * COL_GAP;
      const y = Math.round(componentOffsetY + (nodeY.get(id) - minY));
      finalPositions.set(id, { x, y });
      maxBottom = Math.max(maxBottom, y + heights.get(id));
    }

    componentOffsetY = maxBottom + COMPONENT_GAP;
  }

  // 7. Realign user-placed reroute elbow joints cleanly along their connected segments
  for (const chain of rerouteChains) {
    const srcPos = finalPositions.get(chain.sourceId);
    const tgtPos = finalPositions.get(chain.targetId);
    if (!srcPos || !tgtPos) continue;

    const srcNode = sceneMap.get(chain.sourceId);
    const srcH = heights.get(chain.sourceId) || 240;
    const tgtH = heights.get(chain.targetId) || 240;

    // Estimate source handle Y (if branching choice handle, approximate vertical slot near bottom)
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

  return nodes.map((n) => ({
    ...n,
    position: finalPositions.get(n.id) || n.position,
  }));
}
