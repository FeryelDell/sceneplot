import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import BeatListEditor from "./BeatListEditor";
import { BEAT_TYPE_MAP, findCastForBeat, getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import { MoodGlyph, NodeKindGlyph } from "./DialogueNode";
import ThemePicker from "./ThemePicker";
import {
  IconArrowRight,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCornerDownRight,
  IconFileImport,
  IconGitBranch,
  IconLayoutTree,
  IconMapPin,
  IconPlus,
  IconRedo,
  IconUndo,
  IconUsers,
  IconVolume,
  IconX,
} from "./Icons";
import { HoldToConfirmButton, StudioSelect } from "./MotionPrimitives";
import { prefersReducedMotion } from "./motionUtils";

const NODE_KINDS = [
  { id: "dialogue", label: "Dialogue" },
  { id: "narration", label: "Narration" },
  { id: "action", label: "Action" },
  { id: "ending", label: "Ending" },
];

const MOOD_OPTIONS = [
  { value: "", label: "None" },
  { value: "Neutral", label: "Neutral", swatch: "#8B96AA" },
  { value: "Tense", label: "Tense", swatch: "#F07B3F" },
  { value: "Mysterious", label: "Mysterious", swatch: "#9D7BFF" },
  { value: "Angry", label: "Angry", swatch: "#E5484D" },
  { value: "Cold", label: "Cold / Distant", swatch: "#A8DCFF" },
  { value: "Hopeful", label: "Hopeful", swatch: "#4EC99B" },
  { value: "Melancholic", label: "Melancholic", swatch: "#5B8DEF" },
  { value: "Urgent", label: "Urgent", swatch: "#FF6B4A" },
  { value: "Sarcastic", label: "Sarcastic", swatch: "#94D15A" },
];

const MOOD_COLOR_MAP = {
  cold: "#A8DCFF",
  angry: "#F04D4D",
  tense: "#F07B3F",
  mysterious: "#9D7BFF",
  hopeful: "#4EC99B",
  melancholic: "#5B8DEF",
  urgent: "#FF6B4A",
  sarcastic: "#94D15A",
};

const KIND_LABELS = {
  dialogue: "Dialogue",
  narration: "Narration",
  action: "Action",
  ending: "Ending",
};

function compareByCanvasPos(a, b) {
  const ax = a?.position?.x ?? 0;
  const bx = b?.position?.x ?? 0;
  if (Math.abs(ax - bx) > 24) return ax - bx;
  const ay = a?.position?.y ?? 0;
  const by = b?.position?.y ?? 0;
  return ay - by;
}

/**
 * Traverses the React Flow graph from start/root scene nodes in topological/flow order,
 * stepping transparently across reroute elbow nodes, skipping sceneGroup frames,
 * and falling back to left-to-right (x, y) order for disconnected or cyclic nodes.
 */
function buildDraftThread(nodes, edges) {
  const safeNodes = Array.isArray(nodes) ? nodes : [];
  const safeEdges = Array.isArray(edges) ? edges : [];

  const nodeMap = new Map(safeNodes.map((n) => [n.id, n]));
  const rerouteSet = new Set(safeNodes.filter((n) => n.type === "reroute").map((n) => n.id));
  const sceneNodes = safeNodes.filter((n) => n.type !== "reroute" && n.type !== "sceneGroup");
  const sceneMap = new Map(sceneNodes.map((n) => [n.id, n]));

  const rawOut = new Map();
  for (const e of safeEdges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue;
    if (!rawOut.has(e.source)) rawOut.set(e.source, []);
    rawOut.get(e.source).push(e);
  }

  // Collapse reroute chains into direct virtual edges between scene nodes
  const virtualEdges = [];
  const seenSig = new Set();

  for (const sNode of sceneNodes) {
    const startEdges = rawOut.get(sNode.id) || [];
    for (const edge of startEdges) {
      if (!rerouteSet.has(edge.target)) {
        if (sceneMap.has(edge.target) && edge.target !== sNode.id) {
          const sig = `${sNode.id}|${edge.sourceHandle || ""}|${edge.target}`;
          if (!seenSig.has(sig)) {
            seenSig.add(sig);
            virtualEdges.push({
              source: sNode.id,
              sourceHandle: edge.sourceHandle || "",
              target: edge.target,
            });
          }
        }
        continue;
      }

      const queue = [{ currId: edge.target, visited: new Set([edge.target]) }];
      while (queue.length > 0) {
        const { currId, visited } = queue.shift();
        for (const ne of rawOut.get(currId) || []) {
          if (rerouteSet.has(ne.target)) {
            if (!visited.has(ne.target)) {
              const nextVisited = new Set(visited);
              nextVisited.add(ne.target);
              queue.push({ currId: ne.target, visited: nextVisited });
            }
          } else if (sceneMap.has(ne.target) && ne.target !== sNode.id) {
            const sig = `${sNode.id}|${edge.sourceHandle || ""}|${ne.target}`;
            if (!seenSig.has(sig)) {
              seenSig.add(sig);
              virtualEdges.push({
                source: sNode.id,
                sourceHandle: edge.sourceHandle || "",
                target: ne.target,
              });
            }
          }
        }
      }
    }
  }

  const outMap = new Map(sceneNodes.map((n) => [n.id, []]));
  const inDegree = new Map(sceneNodes.map((n) => [n.id, 0]));
  const connectionsByNode = new Map(
    sceneNodes.map((n) => [
      n.id,
      { choiceTargets: new Map(), linearTargets: [], incomingCount: 0 },
    ])
  );

  for (const ve of virtualEdges) {
    outMap.get(ve.source).push(ve);
    inDegree.set(ve.target, (inDegree.get(ve.target) || 0) + 1);
    const srcConn = connectionsByNode.get(ve.source);
    const tgtConn = connectionsByNode.get(ve.target);
    if (tgtConn) tgtConn.incomingCount += 1;

    if (ve.sourceHandle) {
      if (!srcConn.choiceTargets.has(ve.sourceHandle)) {
        srcConn.choiceTargets.set(ve.sourceHandle, ve.target);
      }
    } else if (!srcConn.linearTargets.includes(ve.target)) {
      srcConn.linearTargets.push(ve.target);
    }
  }

  // Sort outgoing edges per node: choice array order first, then target canvas (y, x)
  for (const sNode of sceneNodes) {
    const choices = sNode.data?.choices || [];
    const choiceOrder = new Map(choices.map((c, idx) => [c.id, idx]));
    outMap.get(sNode.id).sort((a, b) => {
      const idxA = choiceOrder.has(a.sourceHandle) ? choiceOrder.get(a.sourceHandle) : 999;
      const idxB = choiceOrder.has(b.sourceHandle) ? choiceOrder.get(b.sourceHandle) : 999;
      if (idxA !== idxB) return idxA - idxB;
      const nodeA = sceneMap.get(a.target);
      const nodeB = sceneMap.get(b.target);
      const ay = nodeA?.position?.y ?? 0;
      const by = nodeB?.position?.y ?? 0;
      if (Math.abs(ay - by) > 12) return ay - by;
      return (nodeA?.position?.x ?? 0) - (nodeB?.position?.x ?? 0);
    });
  }

  // Topological / flow order with natural thread continuity
  const ordered = [];
  const visited = new Set();
  const remIn = new Map(inDegree);

  const initialRoots = sceneNodes
    .filter((n) => (remIn.get(n.id) || 0) === 0)
    .sort(compareByCanvasPos);

  const readyStack = [...initialRoots].reverse();

  function drainReady() {
    while (readyStack.length > 0) {
      const curr = readyStack.pop();
      if (!curr || visited.has(curr.id)) continue;
      visited.add(curr.id);
      ordered.push(curr);

      const newlyReady = [];
      for (const edge of outMap.get(curr.id) || []) {
        const tgtId = edge.target;
        if (visited.has(tgtId)) continue;
        const nextDeg = (remIn.get(tgtId) || 1) - 1;
        remIn.set(tgtId, nextDeg);
        if (nextDeg <= 0) {
          const tgtNode = sceneMap.get(tgtId);
          if (tgtNode) newlyReady.push(tgtNode);
        }
      }

      // Push in reverse so the first choice/linear child pops next
      for (let i = newlyReady.length - 1; i >= 0; i -= 1) {
        readyStack.push(newlyReady[i]);
      }
    }
  }

  drainReady();

  // Fallback for cycles or disconnected subgraphs: pick leftmost/topmost remaining node
  while (ordered.length < sceneNodes.length) {
    const remaining = sceneNodes
      .filter((n) => !visited.has(n.id))
      .sort(compareByCanvasPos);
    if (remaining.length === 0) break;
    readyStack.push(remaining[0]);
    drainReady();
  }

  return { orderedNodes: ordered, connectionsByNode, sceneMap };
}

function getSceneDisplayTitle(node, fallbackIndex = null) {
  if (!node) return "Untitled scene";
  const title = (node.data?.title || "").trim();
  if (title) return title;
  const speaker = getNodeLeadSpeaker(node.data);
  if (speaker && speaker !== "Scene") return speaker;
  return fallbackIndex !== null ? `Scene ${fallbackIndex + 1}` : "Untitled scene";
}

function MobileSceneSheet({
  node,
  orderedNodes,
  connections,
  cast,
  onUpdateNodeData,
  onAddChoice,
  onChoiceTextChange,
  onChoiceConditionChange,
  onDeleteChoice,
  onLinkChoiceToTarget,
  onSpawnSceneForChoice,
  onDeleteNodeById,
  onOpenCast,
  onJumpToNode,
  onClose,
}) {
  const sheetBodyRef = useRef(null);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (sheetBodyRef.current) {
      sheetBodyRef.current.scrollTop = 0;
    }
  }, [node?.id]);

  if (!node) return null;

  const data = node.data || {};
  const kindKey = data.kind || "dialogue";
  const beats = getNodeBeats(data);
  const choices = data.choices || [];
  const currentIdx = orderedNodes.findIndex((n) => n.id === node.id);
  const prevNode = currentIdx > 0 ? orderedNodes[currentIdx - 1] : null;
  const nextNode =
    currentIdx >= 0 && currentIdx < orderedNodes.length - 1
      ? orderedNodes[currentIdx + 1]
      : null;

  const targetOptions = [
    { value: "", label: "Unlinked" },
    ...orderedNodes
      .filter((n) => n.id !== node.id)
      .map((n, idx) => ({
        value: n.id,
        label: getSceneDisplayTitle(n, idx),
      })),
  ];

  return (
    <div className="msd-sheet-backdrop" onClick={onClose} role="presentation">
      <div
        className="msd-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Edit scene"
      >
        <div className="msd-sheet-handle-bar" aria-hidden="true">
          <span className="msd-sheet-handle" />
        </div>

        <div className="msd-sheet-header">
          <div className="msd-sheet-header-left">
            <span
              className="studio-kind-badge"
              style={{ "--studio-kind-color": `var(--kind-${kindKey})` }}
            >
              <NodeKindGlyph kind={kindKey} size={13} />
              <span>{KIND_LABELS[kindKey] || "Dialogue"}</span>
            </span>
            {currentIdx >= 0 && (
              <span className="msd-sheet-pos tabular">
                {currentIdx + 1} / {orderedNodes.length}
              </span>
            )}
          </div>

          <div className="msd-sheet-header-right">
            <button
              type="button"
              className="btn-ghost btn-icon msd-sheet-nav-btn t-press"
              disabled={!prevNode}
              onClick={() => prevNode && onJumpToNode?.(prevNode.id)}
              aria-label="Previous scene"
              title="Previous scene"
            >
              <IconChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="btn-ghost btn-icon msd-sheet-nav-btn t-press"
              disabled={!nextNode}
              onClick={() => nextNode && onJumpToNode?.(nextNode.id)}
              aria-label="Next scene"
              title="Next scene"
            >
              <IconChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-primary btn-sm msd-sheet-done-btn t-press"
            >
              <IconCheck size={14} />
              <span>Done</span>
            </button>
          </div>
        </div>

        <div ref={sheetBodyRef} className="msd-sheet-body">
          {/* Scene Title & Type */}
          <div className="inspector-card msd-sheet-card">
            <label className="field">
              <span className="field-label">Scene title</span>
              <input
                type="text"
                placeholder="Act I — Basement Stairs"
                value={data.title || ""}
                onChange={(e) =>
                  onUpdateNodeData(node.id, (d) => ({ ...d, title: e.target.value }))
                }
              />
            </label>

            <div className="field">
              <span className="field-label">Node type</span>
              <div className="segmented-grid-2">
                {NODE_KINDS.map((k) => {
                  const isActive = kindKey === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      data-kind={k.id}
                      style={{ "--btn-kind-color": `var(--kind-${k.id})` }}
                      onClick={() => onUpdateNodeData(node.id, (d) => ({ ...d, kind: k.id }))}
                      className={`segment-btn segment-btn-kind t-press ${isActive ? "is-active" : ""}`}
                    >
                      <span className="segment-kind-icon" aria-hidden="true">
                        <NodeKindGlyph kind={k.id} size={15} />
                      </span>
                      <span>{k.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Mood</span>
              <StudioSelect
                ariaLabel="Scene mood"
                value={data.mood || ""}
                options={MOOD_OPTIONS}
                placeholder="None"
                onChange={(nextMood) =>
                  onUpdateNodeData(node.id, (d) => ({ ...d, mood: nextMood }))
                }
              />
            </div>

            <div className="msd-sheet-meta-stack">
              <label className="field">
                <span className="field-label">Location</span>
                <input
                  type="text"
                  placeholder="Old House · Basement"
                  value={data.location || ""}
                  onChange={(e) =>
                    onUpdateNodeData(node.id, (d) => ({ ...d, location: e.target.value }))
                  }
                />
              </label>

              <label className="field">
                <span className="field-label">Audio cue</span>
                <input
                  type="text"
                  placeholder="rain_loop.wav"
                  value={data.audioCue || ""}
                  onChange={(e) =>
                    onUpdateNodeData(node.id, (d) => ({ ...d, audioCue: e.target.value }))
                  }
                />
              </label>
            </div>
          </div>

          {/* Dialogue / Script Lines */}
          <div className="inspector-card msd-sheet-card">
            <BeatListEditor
              beats={beats}
              cast={cast}
              onOpenCast={onOpenCast}
              onChangeBeats={(nextBeats) => {
                const firstWithChar = nextBeats.find((b) => b.characterId);
                onUpdateNodeData(node.id, (d) => ({
                  ...d,
                  beats: nextBeats,
                  speaker: getNodeLeadSpeaker({ ...d, beats: nextBeats }),
                  characterId: firstWithChar?.characterId || "",
                }));
              }}
            />
          </div>

          {/* Choices & Target Links */}
          <div className="inspector-card msd-sheet-card">
            <div className="inspector-head">
              <span className="field-label">Choices ({choices.length})</span>
              <button
                type="button"
                onClick={() => onAddChoice?.(node.id)}
                className="btn-secondary btn-sm t-press"
              >
                <IconPlus size={14} />
                <span>Add choice</span>
              </button>
            </div>

            {choices.length === 0 ? (
              <p className="inspector-empty-text">
                No choices yet. Add choices to branch this scene into multiple paths.
              </p>
            ) : (
              <div className="msd-sheet-choices">
                {choices.map((choice) => {
                  const linkedTargetId = connections?.choiceTargets?.get(choice.id) || "";
                  return (
                    <div key={choice.id} className="choice-editor-card">
                      <div className="choice-editor-row">
                        <input
                          type="text"
                          placeholder="Choice text"
                          value={choice.text}
                          onChange={(e) =>
                            onChoiceTextChange?.(node.id, choice.id, e.target.value)
                          }
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteChoice?.(node.id, choice.id)}
                          className="btn-danger btn-icon"
                          title="Remove choice"
                          aria-label="Remove choice"
                        >
                          <IconX />
                        </button>
                      </div>

                      <input
                        type="text"
                        placeholder="Tag or condition (Open door, Trust ≥ 2)"
                        value={choice.condition || ""}
                        onChange={(e) =>
                          onChoiceConditionChange?.(node.id, choice.id, e.target.value)
                        }
                      />

                      <div className="msd-choice-link-row">
                        <StudioSelect
                          size="sm"
                          ariaLabel={`Target scene for ${choice.text || "choice"}`}
                          value={linkedTargetId}
                          options={targetOptions}
                          placeholder="Link to scene..."
                          onChange={(nextTargetId) =>
                            onLinkChoiceToTarget?.(node.id, choice.id, nextTargetId)
                          }
                        />
                        {!linkedTargetId && (
                          <button
                            type="button"
                            className="btn-secondary btn-sm t-press msd-spawn-target-btn"
                            onClick={() => {
                              const newId = onSpawnSceneForChoice?.(node.id, choice.id);
                              if (newId) onJumpToNode?.(newId);
                            }}
                          >
                            <IconPlus size={13} />
                            <span>New scene</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Director Notes & Danger Zone */}
          <div className="inspector-card msd-sheet-card">
            <label className="field">
              <span className="field-label">Director notes</span>
              <textarea
                rows={2}
                placeholder="Camera angle, VFX cue, cutscene trigger"
                value={data.notes || ""}
                onChange={(e) =>
                  onUpdateNodeData(node.id, (d) => ({ ...d, notes: e.target.value }))
                }
              />
            </label>

            {orderedNodes.length > 1 && (
              <div className="msd-sheet-danger">
                <HoldToConfirmButton
                  onConfirm={() => {
                    onDeleteNodeById?.(node.id);
                    onClose?.();
                  }}
                  className="btn-sm"
                  holdingLabel="Hold to delete..."
                  title="Press and hold to delete scene"
                  ariaLabel="Hold to delete scene"
                >
                  Delete scene
                </HoldToConfirmButton>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileStoryDraft({
  nodes,
  edges,
  cast,
  selectedNodeId,
  onSelectNode,
  onUpdateNodeData,
  onQuickAddBeat,
  onAddBranchChoice,
  onAddChoice,
  onChoiceTextChange,
  onChoiceConditionChange,
  onDeleteChoice,
  onLinkChoiceToTarget,
  onSpawnSceneForChoice,
  onDeleteNodeById,
  onTidyLayout,
  onSave,
  savePhase,
  isDirty,
  isGuest,
  onOpenCast,
  onOpenImport,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) {
  const [editingNodeId, setEditingNodeId] = useState(null);
  const [highlightedNodeId, setHighlightedNodeId] = useState(null);
  const cardRefs = useRef(new Map());
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(highlightTimerRef.current);
  }, []);

  const { orderedNodes, connectionsByNode, sceneMap } = useMemo(
    () => buildDraftThread(nodes, edges),
    [nodes, edges]
  );

  const totalBranchCount = useMemo(
    () =>
      orderedNodes.reduce(
        (sum, n) => sum + ((n.data?.choices?.length || 0) > 0 ? 1 : 0),
        0
      ),
    [orderedNodes]
  );

  const editingNode = useMemo(
    () => (editingNodeId ? sceneMap.get(editingNodeId) || null : null),
    [editingNodeId, sceneMap]
  );

  const scrollToSceneCard = useCallback((nodeId) => {
    if (!nodeId) return;
    onSelectNode?.(nodeId);
    setHighlightedNodeId(nodeId);
    clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedNodeId(null), 1400);

    requestAnimationFrame(() => {
      const el = cardRefs.current.get(nodeId);
      if (el) {
        el.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
        });
      }
    });
  }, [onSelectNode]);

  function handleQuickBeatClick() {
    const anchorId =
      (selectedNodeId && sceneMap.has(selectedNodeId) ? selectedNodeId : null) ||
      orderedNodes[orderedNodes.length - 1]?.id ||
      null;
    const newId = onQuickAddBeat?.(anchorId);
    if (newId) {
      setTimeout(() => scrollToSceneCard(newId), 40);
    }
  }

  function handleBranchChoiceClick(e, parentId) {
    e.stopPropagation();
    const newId = onAddBranchChoice?.(parentId);
    if (newId) {
      setTimeout(() => scrollToSceneCard(newId), 40);
    }
  }

  return (
    <div className="msd-shell">
      {/* Compact Scrollable Utility Strip */}
      <div className="msd-toolbar" role="toolbar" aria-label="Mobile draft tools">
        <div className="msd-toolbar-scroll">
          <button
            type="button"
            onClick={onSave}
            disabled={savePhase === "saving"}
            className={`msd-tool-pill t-press ${isDirty ? "is-accent" : ""}`.trim()}
          >
            <span
              className={`msd-save-dot ${
                savePhase === "saving"
                  ? "is-saving"
                  : savePhase === "error"
                    ? "is-error"
                    : isDirty
                      ? "is-dirty"
                      : "is-synced"
              }`}
              aria-hidden="true"
            />
            <span>
              {savePhase === "saving"
                ? "Saving..."
                : savePhase === "saved"
                  ? "Saved"
                  : isGuest
                    ? "Save local"
                    : "Save"}
            </span>
          </button>

          <button
            type="button"
            onClick={onTidyLayout}
            className="msd-tool-pill t-press"
            title="Auto-arrange cards cleanly for desktop 2D canvas"
          >
            <IconLayoutTree size={14} />
            <span>Tidy PC Layout</span>
          </button>

          <button
            type="button"
            onClick={onOpenCast}
            className="msd-tool-pill t-press"
          >
            <IconUsers size={14} />
            <span>Cast{cast.length > 0 ? ` (${cast.length})` : ""}</span>
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className="msd-tool-pill t-press"
          >
            <IconFileImport size={14} />
            <span>Import</span>
          </button>

          <div className="msd-tool-undo-group">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="msd-tool-icon-btn t-press"
              aria-label="Undo"
              title="Undo"
            >
              <IconUndo size={15} />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="msd-tool-icon-btn t-press"
              aria-label="Redo"
              title="Redo"
            >
              <IconRedo size={15} />
            </button>
          </div>

          <ThemePicker />
        </div>
      </div>

      {/* Story Thread Summary Bar */}
      <div className="msd-thread-meta tabular">
        <span>
          <strong>{orderedNodes.length}</strong>{" "}
          {orderedNodes.length === 1 ? "scene" : "scenes"}
        </span>
        <span className="msd-meta-sep" aria-hidden="true">·</span>
        <span>
          <strong>{totalBranchCount}</strong>{" "}
          {totalBranchCount === 1 ? "branch point" : "branch points"}
        </span>
        <span className="msd-meta-sep" aria-hidden="true">·</span>
        <span>Tap any card to edit</span>
      </div>

      {/* Vertical Beat-Sheet Spine & Cards */}
      <div className="msd-scroll-area">
        {orderedNodes.length === 0 ? (
          <div className="msd-empty">
            <p className="empty-studio-title">No scenes yet</p>
            <p className="empty-studio-text">
              Tap + Quick Beat below to start drafting your story.
            </p>
          </div>
        ) : (
          <ol className="msd-timeline" aria-label="Story beats in flow order">
            {orderedNodes.map((node, index) => {
              const data = node.data || {};
              const kindKey = data.kind || "dialogue";
              const kindLabel = KIND_LABELS[kindKey] || "Dialogue";
              const moodKey = (data.mood || "").trim().toLowerCase();
              const moodColor = MOOD_COLOR_MAP[moodKey] || "";
              const beats = getNodeBeats(data);
              const previewBeats = beats.slice(0, 3);
              const choices = data.choices || [];
              const conn = connectionsByNode.get(node.id);
              const linearTargets = conn?.linearTargets || [];
              const isSelected = selectedNodeId === node.id;
              const isHighlighted = highlightedNodeId === node.id;
              const displayTitle = getSceneDisplayTitle(node, index);

              return (
                <li
                  key={node.id}
                  ref={(el) => {
                    if (el) cardRefs.current.set(node.id, el);
                    else cardRefs.current.delete(node.id);
                  }}
                  className="msd-timeline-item"
                >
                  <span
                    className={`msd-spine-node tabular ${isSelected ? "is-selected" : ""}`.trim()}
                    style={{ "--msd-kind-color": `var(--kind-${kindKey})` }}
                    aria-hidden="true"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <article
                    className={`msd-card ${isSelected ? "is-selected" : ""} ${
                      isHighlighted ? "is-highlighted" : ""
                    }`.trim()}
                    style={{ "--msd-kind-color": `var(--kind-${kindKey})` }}
                    onClick={() => {
                      onSelectNode?.(node.id);
                      setEditingNodeId(node.id);
                    }}
                  >
                    {/* Card Header */}
                    <div className="msd-card-head">
                      <h2 className="msd-card-title">{displayTitle}</h2>
                      <span
                        className="msd-kind-badge"
                        style={{ "--msd-kind-color": `var(--kind-${kindKey})` }}
                      >
                        <NodeKindGlyph kind={kindKey} size={12} />
                        <span>{kindLabel}</span>
                      </span>
                    </div>

                    {/* Mood + Location + Audio Metadata Row */}
                    {(data.mood || data.location || data.audioCue) && (
                      <div className="msd-card-meta-row">
                        {data.mood && (
                          <span
                            className={`node-mood-pill ${moodColor ? "has-mood-color" : ""}`.trim()}
                            style={moodColor ? { "--mood-color": moodColor } : undefined}
                          >
                            <MoodGlyph mood={moodKey} />
                            <span>{data.mood}</span>
                          </span>
                        )}
                        {data.location && (
                          <span className="msd-meta-chip">
                            <IconMapPin size={12} />
                            <span>{data.location}</span>
                          </span>
                        )}
                        {data.audioCue && (
                          <span className="msd-meta-chip">
                            <IconVolume size={12} />
                            <span>{data.audioCue}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Dialogue / Beat Preview */}
                    <div className="msd-card-beats">
                      {previewBeats.length === 0 ? (
                        <p className="msd-beat-placeholder">Tap to write dialogue or action...</p>
                      ) : (
                        previewBeats.map((beat) => {
                          const meta = BEAT_TYPE_MAP[beat.type] || BEAT_TYPE_MAP.dialogue;
                          const matchedChar = findCastForBeat(beat, cast);
                          const speakerColor = matchedChar?.color || meta.color;
                          const hasText = Boolean((beat.text || "").trim());

                          if (beat.type === "sfx") {
                            return (
                              <div key={beat.id} className="beat-sfx msd-beat-row">
                                <span className="beat-sfx-label">SFX</span>
                                <span>{hasText ? beat.text : "(sound cue)"}</span>
                              </div>
                            );
                          }

                          if (beat.type === "ui") {
                            return (
                              <div key={beat.id} className="beat-ui msd-beat-row">
                                <div className="beat-ui-header">
                                  <span>{beat.speaker || "UI"}</span>
                                  {beat.delivery && (
                                    <span className="beat-ui-delivery">· {beat.delivery}</span>
                                  )}
                                </div>
                                <div>{hasText ? beat.text : "(UI message)"}</div>
                              </div>
                            );
                          }

                          if (beat.type === "action") {
                            return (
                              <div key={beat.id} className="beat-item beat-action msd-beat-row">
                                {hasText ? beat.text : "(stage action)"}
                              </div>
                            );
                          }

                          return (
                            <div
                              key={beat.id}
                              className={`beat-item msd-beat-row ${
                                beat.type === "thought" ? "beat-thought" : ""
                              }`.trim()}
                            >
                              {beat.speaker && (
                                <div className="beat-speaker-line">
                                  <span className="beat-speaker-name">
                                    <span
                                      className="speaker-tick"
                                      style={{ background: speakerColor }}
                                    />
                                    {beat.speaker}
                                  </span>
                                  {beat.delivery && (
                                    <span className="beat-delivery">{beat.delivery}</span>
                                  )}
                                </div>
                              )}
                              <div className={hasText ? "msd-beat-text" : "msd-beat-placeholder"}>
                                {hasText ? beat.text : "Tap to write line..."}
                              </div>
                            </div>
                          );
                        })
                      )}

                      {beats.length > 3 && (
                        <span className="msd-more-beats tabular">
                          +{beats.length - 3} more {beats.length - 3 === 1 ? "line" : "lines"}
                        </span>
                      )}
                    </div>

                    {/* Choice Chips or Linear Continuation Chip */}
                    {choices.length > 0 ? (
                      <div className="msd-choice-chips" onClick={(e) => e.stopPropagation()}>
                        {choices.map((choice) => {
                          const targetId = conn?.choiceTargets?.get(choice.id) || "";
                          const targetNode = targetId ? sceneMap.get(targetId) : null;
                          const targetIdx = targetNode
                            ? orderedNodes.findIndex((n) => n.id === targetNode.id)
                            : -1;
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              className={`msd-choice-chip t-press ${
                                targetNode ? "is-linked" : "is-unlinked"
                              }`.trim()}
                              onClick={() => {
                                if (targetNode) {
                                  scrollToSceneCard(targetNode.id);
                                } else {
                                  const spawnedId = onSpawnSceneForChoice?.(node.id, choice.id);
                                  if (spawnedId) {
                                    setTimeout(() => scrollToSceneCard(spawnedId), 40);
                                  }
                                }
                              }}
                            >
                              <span className="msd-choice-chip-left">
                                <IconCornerDownRight size={13} />
                                <span className="msd-choice-chip-text">
                                  {choice.text || "Untitled choice"}
                                </span>
                              </span>
                              <span className="msd-choice-chip-target">
                                <IconArrowRight size={12} />
                                <span>
                                  {targetNode
                                    ? getSceneDisplayTitle(targetNode, targetIdx)
                                    : "Create scene"}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      linearTargets.length > 0 && (
                        <div className="msd-choice-chips" onClick={(e) => e.stopPropagation()}>
                          {linearTargets.map((targetId) => {
                            const targetNode = sceneMap.get(targetId);
                            if (!targetNode) return null;
                            const targetIdx = orderedNodes.findIndex((n) => n.id === targetNode.id);
                            return (
                              <button
                                key={targetId}
                                type="button"
                                className="msd-choice-chip msd-choice-chip--linear t-press"
                                onClick={() => scrollToSceneCard(targetNode.id)}
                              >
                                <span className="msd-choice-chip-left">
                                  <span className="msd-linear-label">Flows to</span>
                                </span>
                                <span className="msd-choice-chip-target">
                                  <IconArrowRight size={12} />
                                  <span>{getSceneDisplayTitle(targetNode, targetIdx)}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )
                    )}

                    {/* Card Footer Quick Actions */}
                    <div className="msd-card-footer" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="msd-card-branch-btn t-press"
                        onClick={(e) => handleBranchChoiceClick(e, node.id)}
                      >
                        <IconGitBranch size={13} />
                        <span>+ Branch Choice</span>
                      </button>

                      <button
                        type="button"
                        className="msd-card-edit-btn t-press"
                        onClick={() => {
                          onSelectNode?.(node.id);
                          setEditingNodeId(node.id);
                        }}
                      >
                        <span>Edit</span>
                        <IconChevronRight size={14} />
                      </button>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Sticky Thumb-Friendly "+ Quick Beat" Floating Action Button */}
      <button
        type="button"
        onClick={handleQuickBeatClick}
        className="btn-primary msd-fab t-press"
        aria-label="Add quick beat"
      >
        <IconPlus size={18} />
        <span>Quick Beat</span>
      </button>

      {/* Full-Screen Mobile Bottom-Sheet Editor */}
      {editingNode && (
        <MobileSceneSheet
          node={editingNode}
          orderedNodes={orderedNodes}
          connections={connectionsByNode.get(editingNode.id)}
          cast={cast}
          onUpdateNodeData={onUpdateNodeData}
          onAddChoice={onAddChoice}
          onChoiceTextChange={onChoiceTextChange}
          onChoiceConditionChange={onChoiceConditionChange}
          onDeleteChoice={onDeleteChoice}
          onLinkChoiceToTarget={onLinkChoiceToTarget}
          onSpawnSceneForChoice={onSpawnSceneForChoice}
          onDeleteNodeById={onDeleteNodeById}
          onOpenCast={onOpenCast}
          onJumpToNode={(nextId) => {
            onSelectNode?.(nextId);
            setEditingNodeId(nextId);
          }}
          onClose={() => setEditingNodeId(null)}
        />
      )}
    </div>
  );
}

export default memo(MobileStoryDraft);
