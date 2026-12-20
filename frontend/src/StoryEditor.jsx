import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
  Panel,
  addEdge,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { apiRequest } from "./api";
import DialogueNode from "./DialogueNode";
import ThemePicker from "./ThemePicker";
import CanvasDock from "./CanvasDock";
import CastModal, { DEFAULT_CAST } from "./CastModal";
import { THEMES } from "./themes";
import { compressImageToDataUrl } from "./imageUtils";
import { autoLayoutHorizontal } from "./layoutUtils";
import BeatListEditor from "./BeatListEditor";
import { createBeat, getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import {
  IconArrowLeft,
  IconChevronsDownUp,
  IconChevronsUpDown,
  IconLayoutTree,
  IconPlus,
  IconRedo,
  IconUndo,
  IconUpload,
  IconUsers,
  IconX,
} from "./Icons";
import {
  ElasticSegmentedTabs,
  ExpandableSearch,
  HoldToConfirmButton,
  MorphSaveButton,
  PanelReveal,
  RollingNumber,
  ShimmerHandoff,
  TextSwap,
} from "./MotionPrimitives";

function EditorWorkspaceSkeleton() {
  return (
    <div className="editor-skeleton-workspace" aria-hidden="true">
      <div className="editor-skeleton-canvas">
        <div className="editor-skeleton-graph">
          <div className="editor-skeleton-node">
            <div className="editor-skeleton-node-head">
              <div className="skel-line skel-shimmer" style={{ height: "14px", width: "54%" }} />
              <div className="skel-line skel-shimmer" style={{ height: "12px", width: "22%" }} />
            </div>
            <div className="editor-skeleton-node-body">
              <div className="skel-line skel-shimmer" style={{ height: "12px", width: "88%" }} />
              <div className="skel-line skel-shimmer" style={{ height: "12px", width: "74%" }} />
              <div className="skel-line skel-shimmer" style={{ height: "12px", width: "62%", marginTop: "6px" }} />
            </div>
          </div>

          <div className="editor-skeleton-col">
            {[0, 1].map((idx) => (
              <div key={idx} className="editor-skeleton-node">
                <div className="editor-skeleton-node-head">
                  <div className="skel-line skel-shimmer" style={{ height: "14px", width: idx === 0 ? "46%" : "58%" }} />
                  <div className="skel-line skel-shimmer" style={{ height: "12px", width: "20%" }} />
                </div>
                <div className="editor-skeleton-node-body">
                  <div className="skel-line skel-shimmer" style={{ height: "12px", width: "84%" }} />
                  <div className="skel-line skel-shimmer" style={{ height: "12px", width: "66%" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className="editor-skeleton-inspector">
        <div className="skel-line skel-shimmer" style={{ height: "18px", width: "44%" }} />
        <div className="skel-pill skel-shimmer" style={{ height: "38px", width: "100%" }} />
        <div className="skel-line skel-shimmer" style={{ height: "12px", width: "28%", marginTop: "4px" }} />
        <div className="skel-pill skel-shimmer" style={{ height: "36px", width: "100%" }} />
        <div className="skel-line skel-shimmer" style={{ height: "12px", width: "36%", marginTop: "4px" }} />
        <div className="skel-pill skel-shimmer" style={{ height: "96px", width: "100%" }} />
      </aside>
    </div>
  );
}

const EDGE_TYPES = [
  { id: "default", label: "Curved" },
  { id: "smoothstep", label: "Stepped" },
  { id: "straight", label: "Straight" },
];

const MOOD_OPTIONS = [
  "",
  "Neutral",
  "Tense",
  "Mysterious",
  "Angry",
  "Hopeful",
  "Melancholic",
  "Urgent",
  "Sarcastic",
];

const GRID_VARIANTS = {
  dots: BackgroundVariant.Dots,
  lines: BackgroundVariant.Lines,
  cross: BackgroundVariant.Cross,
};

const nodeTypes = {
  dialogue: DialogueNode,
};

const NODE_KINDS = [
  { id: "dialogue", label: "Dialogue" },
  { id: "narration", label: "Narration" },
  { id: "action", label: "Action" },
  { id: "ending", label: "Ending" },
];

const STARTER_NODES = [
  {
    id: "node-start",
    type: "dialogue",
    position: { x: 60, y: 172 },
    data: {
      kind: "narration",
      title: "Case #04 · Apartment 3B",
      speaker: "Detective",
      tags: ["Act I", "Investigation"],
      beats: [
        {
          id: "beat-start-1",
          type: "action",
          speaker: "",
          delivery: "",
          text: "Missing three days. No forced entry — just two notebooks in different handwriting on the kitchen table.",
        },
        {
          id: "beat-start-2",
          type: "dialogue",
          speaker: "Detective",
          delivery: "examining the table",
          text: "Same apartment, two completely different routines. Whoever packed this bag didn't write the warning.",
        },
      ],
      choices: [
        { id: "choice-thread", text: "Compare the handwriting threads", condition: "Thread" },
        { id: "choice-audio", text: "Play the 02:14 AM voicemail", condition: "Audio" },
      ],
    },
  },
  {
    id: "node-branch-a",
    type: "dialogue",
    position: { x: 472, y: 24 },
    data: {
      kind: "narration",
      title: "Thread Match · Two Hands",
      speaker: "Detective",
      tags: ["Deduction"],
      beats: [
        {
          id: "beat-a-1",
          type: "sfx",
          speaker: "",
          delivery: "",
          text: "Pages flip — ink pressure shifts mid-entry",
        },
        {
          id: "beat-a-2",
          type: "thought",
          speaker: "Detective",
          delivery: "internal",
          text: "One hand lists bus times. The other only writes warnings — she dissociated before she left.",
        },
        {
          id: "beat-a-3",
          type: "ui",
          speaker: "Thread linked",
          delivery: "Split Timeline",
          text: "Handwriting split logged to Case #04",
        },
      ],
      choices: [],
    },
  },
  {
    id: "node-branch-b",
    type: "dialogue",
    position: { x: 472, y: 348 },
    data: {
      kind: "dialogue",
      title: "Voicemail · 02:14 AM",
      speaker: "Unknown Voice",
      tags: ["Audio"],
      beats: [
        {
          id: "beat-b-1",
          type: "sfx",
          speaker: "",
          delivery: "",
          text: "Line crackle — distant platform chime",
        },
        {
          id: "beat-b-2",
          type: "dialogue",
          speaker: "Unknown Voice",
          delivery: "calm, steady",
          text: "Stop searching the apartment. She asked me to keep her safe until morning.",
        },
        {
          id: "beat-b-3",
          type: "ui",
          speaker: "Clue added",
          delivery: "Central Station, Platform 4",
          text: "Voicemail timestamp verified at 02:14 AM",
        },
      ],
      choices: [],
    },
  },
];

const STARTER_EDGES = [
  {
    id: "edge-start-a",
    source: "node-start",
    sourceHandle: "choice-thread",
    target: "node-branch-a",
    animated: true,
  },
  {
    id: "edge-start-b",
    source: "node-start",
    sourceHandle: "choice-audio",
    target: "node-branch-b",
    animated: true,
  },
];

// BFS graph traversal: computes which nodes/edges are hidden by collapsed parents
function computeGraphVisibility(nodes, edges) {
  const childrenByParent = new Map();
  const incomingCount = new Map();

  nodes.forEach((n) => {
    childrenByParent.set(n.id, []);
    incomingCount.set(n.id, 0);
  });

  edges.forEach((e) => {
    if (childrenByParent.has(e.source) && incomingCount.has(e.target)) {
      childrenByParent.get(e.source).push(e.target);
      incomingCount.set(e.target, incomingCount.get(e.target) + 1);
    }
  });

  // 1. Count unique downstream descendants per node (for the "Collapse (N)" badge)
  const descendantCounts = new Map();
  nodes.forEach((startNode) => {
    const visited = new Set();
    const queue = [...(childrenByParent.get(startNode.id) || [])];
    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === startNode.id || visited.has(curr)) continue;
      visited.add(curr);
      (childrenByParent.get(curr) || []).forEach((next) => queue.push(next));
    }
    descendantCounts.set(startNode.id, visited.size);
  });

  // 2. Walk from root nodes (0 incoming edges) and stop at any collapsed node
  const collapsedSet = new Set(nodes.filter((n) => n.data?.collapsed).map((n) => n.id));
  const visible = new Set();
  const queue = [];

  nodes.forEach((n) => {
    if ((incomingCount.get(n.id) || 0) === 0) {
      visible.add(n.id);
      queue.push(n.id);
    }
  });

  while (queue.length > 0) {
    const curr = queue.shift();
    if (collapsedSet.has(curr)) continue;
    (childrenByParent.get(curr) || []).forEach((childId) => {
      if (!visible.has(childId)) {
        visible.add(childId);
        queue.push(childId);
      }
    });
  }

  const hiddenNodeIds = new Set();
  if (collapsedSet.size > 0) {
    nodes.forEach((n) => {
      if (!visible.has(n.id)) hiddenNodeIds.add(n.id);
    });
  }

  const hiddenEdgeIds = new Set();
  edges.forEach((e) => {
    if (hiddenNodeIds.has(e.source) || hiddenNodeIds.has(e.target) || collapsedSet.has(e.source)) {
      hiddenEdgeIds.add(e.id);
    }
  });

  return { hiddenNodeIds, hiddenEdgeIds, descendantCounts };
}

function normalizeNodes(rawNodes) {
  if (!rawNodes || rawNodes.length === 0) return STARTER_NODES;
  return rawNodes.map((n) => {
    const beats = getNodeBeats(n.data);
    return {
      ...n,
      type: "dialogue",
      data: {
        kind: n.data?.kind ?? "dialogue",
        title: n.data?.title ?? "",
        speaker: getNodeLeadSpeaker({ ...n.data, beats }),
        characterId: n.data?.characterId ?? "",
        mood: n.data?.mood ?? "",
        location: n.data?.location ?? "",
        audioCue: n.data?.audioCue ?? "",
        image: n.data?.image ?? "",
        tags: Array.isArray(n.data?.tags) ? n.data.tags : [],
        notes: n.data?.notes ?? "",
        collapsed: Boolean(n.data?.collapsed),
        beats,
        choices: n.data?.choices ?? [],
      },
    };
  });
}

export default function StoryEditor({
  project,
  isLoading = false,
  isGuest,
  token,
  theme,
  onThemeChange,
  onOpenGuide,
  onBack,
  onProjectSaved,
}) {
  const hasSavedNodes = project.graph_data?.nodes?.length > 0;
  const [nodes, setNodes, onNodesChange] = useNodesState(() =>
    normalizeNodes(project.graph_data?.nodes)
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(
    hasSavedNodes ? project.graph_data?.edges || [] : STARTER_EDGES
  );
  const [cast, setCast] = useState(() =>
    Array.isArray(project.graph_data?.cast) ? project.graph_data.cast : DEFAULT_CAST
  );
  const [castOpen, setCastOpen] = useState(false);
  const [rfInstance, setRfInstance] = useState(null);
  const [hydratedKey, setHydratedKey] = useState(null);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [inspectorTab, setInspectorTab] = useState("scene");
  const [imageError, setImageError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [savePhase, setSavePhase] = useState("idle");
  const [canvasQuery, setCanvasQuery] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const saveResetTimerRef = useRef(null);
  const wasLoadingRef = useRef(isLoading);
  const currentLoadKey = `${project.id}-${isLoading ? "loading" : "ready"}`;
  const isEditorLoading = isLoading || hydratedKey !== currentLoadKey;

  // Sync graph data once when async project fetch completes
  useEffect(() => {
    if (wasLoadingRef.current && !isLoading) {
      const loadedNodes = project.graph_data?.nodes;
      const loadedHasNodes = loadedNodes?.length > 0;
      setNodes(normalizeNodes(loadedNodes));
      setEdges(loadedHasNodes ? project.graph_data?.edges || [] : STARTER_EDGES);
      setCast(Array.isArray(project.graph_data?.cast) ? project.graph_data.cast : DEFAULT_CAST);
      requestAnimationFrame(() => {
        rfInstance?.fitView({ padding: 0.2, duration: 240 });
      });
    }
    wasLoadingRef.current = isLoading;
  }, [isLoading, project, rfInstance, setNodes, setEdges]);

  // Smooth initial obsidian skeleton -> canvas handoff
  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => setHydratedKey(currentLoadKey), rfInstance ? 160 : 280);
    return () => clearTimeout(timer);
  }, [isLoading, rfInstance, currentLoadKey]);

  useEffect(() => {
    return () => clearTimeout(saveResetTimerRef.current);
  }, []);

  const inspectorKey = selectedEdgeId
    ? `edge-${selectedEdgeId}`
    : selectedNodeId
      ? `node-${selectedNodeId}`
      : "empty";

  // Undo / Redo snapshot stack (capped at 40 steps)
  const [history, setHistory] = useState({ past: [], future: [] });
  const latestRef = useRef({});

  const pushHistory = useCallback(() => {
    const snap = structuredClone({
      nodes: latestRef.current.nodes || [],
      edges: latestRef.current.edges || [],
    });
    setHistory((h) => ({
      past: [...h.past.slice(-39), snap],
      future: [],
    }));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      const current = structuredClone({
        nodes: latestRef.current.nodes || [],
        edges: latestRef.current.edges || [],
      });
      setNodes(previous.nodes);
      setEdges(previous.edges);
      setSaveStatus("Undid last change");
      return {
        past: h.past.slice(0, -1),
        future: [current, ...h.future.slice(0, 39)],
      };
    });
  }, [setNodes, setEdges]);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      const current = structuredClone({
        nodes: latestRef.current.nodes || [],
        edges: latestRef.current.edges || [],
      });
      setNodes(next.nodes);
      setEdges(next.edges);
      setSaveStatus("Redid change");
      return {
        past: [...h.past.slice(-39), current],
        future: h.future.slice(1),
      };
    });
  }, [setNodes, setEdges]);

  const activeThemeObj = THEMES.find((t) => t.id === theme) || THEMES[0];

  const handleToggleCollapse = useCallback(
    (nodeId) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, collapsed: !n.data?.collapsed } }
            : n
        )
      );
      setSaveStatus("Unsaved changes");
    },
    [setNodes]
  );

  function handleSetAllCollapsed(collapsed) {
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: { ...n.data, collapsed },
      }))
    );
  }

  function handleAutoArrange() {
    pushHistory();
    setNodes((prev) => autoLayoutHorizontal(prev, edges));
    setSaveStatus("Mindmap arranged");
    setTimeout(() => rfInstance?.fitView({ padding: 0.2, duration: 300 }), 40);
  }

  // Cast CRUD (renaming a character syncs all matching nodes automatically)
  function handleAddCharacter(newChar) {
    setCast((prev) => [...prev, newChar]);
    setSaveStatus("Unsaved changes");
  }

  function handleUpdateCharacter(charId, patch) {
    const oldChar = cast.find((c) => c.id === charId);
    setCast((prev) => prev.map((c) => (c.id === charId ? { ...c, ...patch } : c)));
    if (patch.name !== undefined && oldChar && patch.name !== oldChar.name) {
      setNodes((prev) =>
        prev.map((n) => {
          const updatedBeats = getNodeBeats(n.data).map((b) =>
            b.characterId === charId || b.speaker === oldChar.name
              ? { ...b, characterId: charId, speaker: patch.name }
              : b
          );
          return {
            ...n,
            data: {
              ...n.data,
              beats: updatedBeats,
              speaker: getNodeLeadSpeaker({ ...n.data, beats: updatedBeats }),
            },
          };
        })
      );
    }
    setSaveStatus("Unsaved changes");
  }

  function handleDeleteCharacter(charId) {
    setCast((prev) => prev.filter((c) => c.id !== charId));
    setSaveStatus("Unsaved changes");
  }

  // Wire Editing Handlers
  function handleUpdateSelectedEdge(patch) {
    setEdges((prev) =>
      prev.map((e) => (e.id === selectedEdgeId ? { ...e, ...patch } : e))
    );
    setSaveStatus("Unsaved changes");
  }

  function handleDeleteSelectedEdge() {
    if (!selectedEdgeId) return;
    pushHistory();
    setEdges((prev) => prev.filter((e) => e.id !== selectedEdgeId));
    setSelectedEdgeId(null);
    setSaveStatus("Unsaved changes");
  }

  const { hiddenNodeIds, hiddenEdgeIds, descendantCounts } = useMemo(
    () => computeGraphVisibility(nodes, edges),
    [nodes, edges]
  );

  // Canvas search: match scene title, lead speaker, beat speakers/lines, location, mood, or tags
  const normalizedQuery = canvasQuery.trim().toLowerCase();
  const matchingNodeIds = useMemo(() => {
    if (!normalizedQuery) return [];
    return nodes
      .filter((n) => {
        const data = n.data || {};
        const beats = getNodeBeats(data);
        const haystack = [
          data.title,
          data.speaker,
          getNodeLeadSpeaker(data),
          data.location,
          data.mood,
          ...(Array.isArray(data.tags) ? data.tags : []),
          ...beats.flatMap((b) => [b.speaker, b.text, b.delivery]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .map((n) => n.id);
  }, [nodes, normalizedQuery]);

  const matchingIdSet = useMemo(() => new Set(matchingNodeIds), [matchingNodeIds]);
  const safeMatchIndex =
    matchingNodeIds.length > 0 ? activeMatchIndex % matchingNodeIds.length : 0;
  const activeMatchNodeId =
    matchingNodeIds.length > 0 ? matchingNodeIds[safeMatchIndex] : null;

  const focusNodeOnCanvas = useCallback(
    (nodeId) => {
      if (!nodeId || !rfInstance) return;
      const currentNodes = latestRef.current.nodes || [];
      const currentHidden = latestRef.current.hiddenNodeIds || new Set();
      const target = currentNodes.find((n) => n.id === nodeId);
      if (!target) return;
      if (currentHidden.has(nodeId)) {
        setNodes((prev) =>
          prev.map((n) =>
            n.data?.collapsed ? { ...n, data: { ...n.data, collapsed: false } } : n
          )
        );
      }
      const zoom = Math.max(rfInstance.getZoom(), 0.88);
      rfInstance.setCenter(target.position.x + 160, target.position.y + 90, {
        zoom,
        duration: 300,
      });
    },
    [rfInstance, setNodes]
  );

  useEffect(() => {
    if (activeMatchNodeId) {
      focusNodeOnCanvas(activeMatchNodeId);
    }
  }, [activeMatchNodeId, normalizedQuery, focusNodeOnCanvas]);

  function handleCycleSearchMatch(delta) {
    if (matchingNodeIds.length === 0) return;
    const nextIdx =
      (safeMatchIndex + delta + matchingNodeIds.length) % matchingNodeIds.length;
    setActiveMatchIndex(nextIdx);
    const targetId = matchingNodeIds[nextIdx];
    focusNodeOnCanvas(targetId);
    setSelectedNodeId(targetId);
    setSelectedEdgeId(null);
  }

  const handleQuickAddConnected = useCallback((parentId) => {
    latestRef.current.quickAddFrom?.(parentId);
  }, []);

  // Inject live cast portraits, colors, search highlights & collapse metadata without polluting saved JSON
  const displayNodes = useMemo(() => {
    const castById = new Map(cast.map((c) => [c.id, c]));
    const castByName = new Map(
      cast.map((c) => [(c.name || "").trim().toLowerCase(), c])
    );
    const hasSearch = normalizedQuery.length > 0;

    return nodes.map((n) => {
      const matchedChar =
        (n.data?.characterId && castById.get(n.data.characterId)) ||
        castByName.get((n.data?.speaker || "").trim().toLowerCase()) ||
        null;
      const isMatch = hasSearch && matchingIdSet.has(n.id);

      return {
        ...n,
        hidden: hiddenNodeIds.has(n.id),
        data: {
          ...n.data,
          _cast: cast,
          castColor: matchedChar?.color || "",
          castAvatar: matchedChar?.avatar || "",
          descendantCount: descendantCounts.get(n.id) || 0,
          onToggleCollapse: handleToggleCollapse,
          onQuickAddConnected: handleQuickAddConnected,
          searchMatch: isMatch,
          searchActive: isMatch && n.id === activeMatchNodeId,
          searchDimmed: hasSearch && !isMatch,
        },
      };
    });
  }, [
    nodes,
    cast,
    hiddenNodeIds,
    descendantCounts,
    handleToggleCollapse,
    handleQuickAddConnected,
    normalizedQuery,
    matchingIdSet,
    activeMatchNodeId,
  ]);

  const displayEdges = useMemo(
    () =>
      edges.map((e) => ({
        ...e,
        hidden: hiddenEdgeIds.has(e.id),
        labelStyle: {
          fill: "var(--text-main)",
          fontSize: 12,
          fontWeight: 500,
          fontFamily: "var(--font-mono)",
        },
        labelBgStyle: {
          fill: "var(--bg-panel)",
          stroke: "var(--border)",
          fillOpacity: 0.96,
        },
        labelBgPadding: [8, 4],
        labelBgBorderRadius: 6,
      })),
    [edges, hiddenEdgeIds]
  );

  const selectedNode =
    selectedNodeId && !hiddenNodeIds.has(selectedNodeId)
      ? nodes.find((n) => n.id === selectedNodeId)
      : null;

  const selectedEdge =
    selectedEdgeId && !hiddenEdgeIds.has(selectedEdgeId)
      ? edges.find((e) => e.id === selectedEdgeId)
      : null;

  const onConnect = useCallback(
    (connection) => {
      pushHistory();
      setEdges((eds) => addEdge({ ...connection, animated: true }, eds));
      setSaveStatus("Unsaved changes");
    },
    [pushHistory, setEdges]
  );

  function updateSelectedNodeData(updater) {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === selectedNodeId ? { ...node, data: updater(node.data) } : node
      )
    );
    setSaveStatus("Unsaved changes");
  }

  function findNonOverlappingY(targetX, preferredY, existingNodes) {
    const columnNodes = existingNodes.filter((n) => Math.abs(n.position.x - targetX) < 340);
    if (columnNodes.length === 0) return preferredY;
    const minSep = 260;
    let candidate = preferredY;
    let step = 1;
    const collides = (yVal) => columnNodes.some((n) => Math.abs(n.position.y - yVal) < minSep);
    while (collides(candidate) && step < 20) {
      const dir = step % 2 === 1 ? 1 : -1;
      const mag = Math.ceil(step / 2) * minSep;
      candidate = preferredY + dir * mag;
      step += 1;
    }
    return Math.round(candidate);
  }

  function createEmptySceneNode(id, x, y) {
    return {
      id,
      type: "dialogue",
      selected: true,
      position: { x: Math.round(x), y: Math.round(y) },
      data: {
        kind: "dialogue",
        title: "",
        speaker: cast[0]?.name || "Character",
        characterId: cast[0]?.id || "",
        beats: [
          createBeat("dialogue", {
            speaker: cast[0]?.name || "Character",
            characterId: cast[0]?.id || "",
            text: "Write dialogue line here...",
          }),
        ],
        choices: [],
      },
    };
  }

  // Slide-out "+" button on selected node: spawn cleanly to the right, wire an edge, and select immediately
  function quickAddFrom(parentId) {
    const parentNode = nodes.find((n) => n.id === parentId);
    if (!parentNode) return;
    pushHistory();

    const id = `node-${Date.now()}`;
    const outgoingEdges = edges.filter((e) => e.source === parentId);
    const siblingCount = outgoingEdges.length;
    const targetX = parentNode.position.x + 380;
    const rawOffsetY =
      siblingCount === 0
        ? 0
        : (siblingCount % 2 === 1 ? 1 : -1) * Math.ceil(siblingCount / 2) * 260;
    const targetY = findNonOverlappingY(targetX, parentNode.position.y + rawOffsetY, nodes);

    const choices = parentNode.data?.choices || [];
    let sourceHandle;
    if (choices.length > 0) {
      const usedHandles = new Set(outgoingEdges.map((e) => e.sourceHandle).filter(Boolean));
      const freeChoice = choices.find((c) => !usedHandles.has(c.id)) || choices[choices.length - 1];
      sourceHandle = freeChoice?.id;
    }

    const newNode = createEmptySceneNode(id, targetX, targetY);
    const newEdge = {
      id: `edge-${parentId}-${id}`,
      source: parentId,
      ...(sourceHandle ? { sourceHandle } : {}),
      target: id,
      animated: true,
    };

    setNodes((prev) => [
      ...prev.map((n) => ({
        ...n,
        selected: false,
        data: n.id === parentId && n.data?.collapsed ? { ...n.data, collapsed: false } : n.data,
      })),
      newNode,
    ]);
    setEdges((prev) => [...prev, newEdge]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setSaveStatus("Unsaved changes");
  }

  // Spawn horizontally to the right of the selected node, or near the current viewport center
  function handleAddNode() {
    pushHistory();
    const id = `node-${Date.now()}`;
    let x = 120 + nodes.length * 40;
    let y = 140 + (nodes.length % 3) * 180;

    if (selectedNode) {
      const siblingCount = edges.filter((e) => e.source === selectedNode.id).length;
      const offsetDirection = siblingCount % 2 === 0 ? -1 : 1;
      const tier = Math.ceil(siblingCount / 2);
      x = selectedNode.position.x + 380;
      const preferredY = selectedNode.position.y + (siblingCount === 0 ? 0 : offsetDirection * tier * 240);
      y = findNonOverlappingY(x, preferredY, nodes);
    } else if (rfInstance?.screenToFlowPosition) {
      const centerFlow = rfInstance.screenToFlowPosition({
        x: window.innerWidth * 0.42,
        y: window.innerHeight * 0.48,
      });
      x = centerFlow.x - 160;
      y = findNonOverlappingY(x, centerFlow.y - 90, nodes);
    }

    const newNode = createEmptySceneNode(id, x, y);
    setNodes((prev) => [...prev.map((n) => ({ ...n, selected: false })), newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setSaveStatus("Unsaved changes");
  }

  function handleFitCanvasView() {
    rfInstance?.fitView({ padding: 0.2, duration: 280 });
  }

  function handleAddChoice() {
    const newChoice = { id: `choice-${Date.now()}`, text: "New player choice..." };
    updateSelectedNodeData((d) => ({
      ...d,
      choices: [...(d.choices || []), newChoice],
    }));
  }

  function handleChoiceTextChange(choiceId, text) {
    updateSelectedNodeData((d) => ({
      ...d,
      choices: d.choices.map((c) => (c.id === choiceId ? { ...c, text } : c)),
    }));
  }

  function handleChoiceConditionChange(choiceId, condition) {
    updateSelectedNodeData((d) => ({
      ...d,
      choices: d.choices.map((c) => (c.id === choiceId ? { ...c, condition } : c)),
    }));
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError("");
    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      updateSelectedNodeData((d) => ({ ...d, image: compressedDataUrl }));
    } catch (err) {
      setImageError(err.message);
    } finally {
      e.target.value = "";
    }
  }

  function handleDeleteChoice(choiceId) {
    updateSelectedNodeData((d) => ({
      ...d,
      choices: d.choices.filter((c) => c.id !== choiceId),
    }));
    setEdges((prev) =>
      prev.filter((e) => !(e.source === selectedNodeId && e.sourceHandle === choiceId))
    );
  }

  function handleDeleteNode() {
    pushHistory();
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) =>
      prev.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId)
    );
    setSelectedNodeId(null);
    setSaveStatus("Unsaved changes");
  }

  async function handleSave() {
    if (savePhase === "saving") return;
    clearTimeout(saveResetTimerRef.current);

    const updatedGraph = { nodes, edges, cast };
    setSavePhase("saving");
    setSaveStatus("Saving...");

    const minTrackBeat = new Promise((resolve) => setTimeout(resolve, 420));

    if (isGuest) {
      onProjectSaved({ ...project, graph_data: updatedGraph });
      await minTrackBeat;
      setSaveStatus("Saved locally (Guest)");
      setSavePhase("saved");
      saveResetTimerRef.current = setTimeout(() => setSavePhase("idle"), 1400);
      return;
    }

    try {
      const [updated] = await Promise.all([
        apiRequest(
          `/projects/${project.id}`,
          {
            method: "PUT",
            body: JSON.stringify({
              title: project.title,
              graph_data: updatedGraph,
            }),
          },
          token
        ),
        minTrackBeat,
      ]);
      onProjectSaved(updated);
      setSaveStatus("Saved to cloud");
      setSavePhase("saved");
      saveResetTimerRef.current = setTimeout(() => setSavePhase("idle"), 1400);
    } catch (err) {
      await minTrackBeat;
      setSaveStatus(`Save failed: ${err.message}`);
      setSavePhase("error");
      saveResetTimerRef.current = setTimeout(() => setSavePhase("idle"), 1800);
    }
  }

  // Keep latest state in a ref so global keyboard shortcuts and search pan never read stale closures
  latestRef.current = {
    nodes,
    edges,
    hiddenNodeIds,
    castOpen,
    handleSave,
    handleUndo,
    handleRedo,
    handleAddNode,
    handleFitCanvasView,
    quickAddFrom,
  };

  useEffect(() => {
    function isEditableTarget(el) {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (el.isContentEditable) return true;
      return Boolean(el.closest?.('input, textarea, select, [contenteditable="true"]'));
    }

    function onKeyDown(e) {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (mod) {
        if (key === "s") {
          e.preventDefault();
          latestRef.current.handleSave();
          return;
        }

        // Let normal text Undo/Redo work when typing inside editable controls
        if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

        if (key === "z" && !e.shiftKey) {
          e.preventDefault();
          latestRef.current.handleUndo();
        } else if (key === "y" || (key === "z" && e.shiftKey)) {
          e.preventDefault();
          latestRef.current.handleRedo();
        }
        return;
      }

      // Single-key canvas shortcuts (N = New scene, F = Fit view)
      if (e.altKey || e.repeat) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      if (latestRef.current.castOpen || document.querySelector('[role="dialog"]')) return;

      if (key === "n") {
        e.preventDefault();
        latestRef.current.handleAddNode();
      } else if (key === "f") {
        e.preventDefault();
        latestRef.current.handleFitCanvasView();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="editor-shell">
      {/* Studio Top Bar */}
      <header className="editor-header">
        <div className="editor-header-left">
          <button type="button" onClick={onBack} className="btn-ghost btn-sm">
            <IconArrowLeft />
            <span>Stories</span>
          </button>
          <span className="editor-header-divider" aria-hidden="true" />
          <div className="editor-project-meta">
            <span className="editor-project-title">{project.title}</span>
            <span className="editor-save-status">
              <TextSwap
                text={saveStatus || (isGuest ? "Guest sandbox" : `Project #${project.id}`)}
              />
            </span>
          </div>
        </div>

        <div className="editor-header-right">
          <ExpandableSearch
            value={canvasQuery}
            onChange={(nextVal) => {
              setCanvasQuery(nextVal);
              setActiveMatchIndex(0);
            }}
            placeholder="Find scene or speaker..."
            ariaLabel="Search scenes or speakers on canvas"
            matchCount={normalizedQuery ? matchingNodeIds.length : null}
            activeMatchIndex={safeMatchIndex}
            onSubmitNext={() => handleCycleSearchMatch(1)}
            onSubmitPrev={() => handleCycleSearchMatch(-1)}
            expandedWidth={208}
          />

          <div className="editor-btn-group">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              className="btn-ghost btn-icon t-press t-press--icon"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <IconUndo />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              className="btn-ghost btn-icon t-press t-press--icon"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
            >
              <IconRedo />
            </button>
          </div>

          <button type="button" onClick={() => setCastOpen(true)} className="btn-secondary btn-sm t-press">
            <IconUsers />
            <span className="tabular">
              Cast (<RollingNumber value={cast.length} />)
            </span>
          </button>

          <ThemePicker theme={theme} onChange={onThemeChange} />

          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="guide-trigger-btn t-press"
              title="Open Field Manual"
              aria-label="Open Field Manual"
            >
              <span className="guide-q-mark" aria-hidden="true">?</span>
              <span>Guide</span>
            </button>
          )}

          <button type="button" onClick={handleAddNode} className="btn-secondary btn-sm t-press">
            <IconPlus />
            <span>Add node</span>
          </button>
          <MorphSaveButton
            status={savePhase}
            onClick={handleSave}
            idleLabel="Save story"
            savedLabel="Saved"
            title="Save story (Ctrl+S)"
          />
        </div>
      </header>

      {/* Workspace: Canvas + Right Inspector */}
      <ShimmerHandoff
        loading={isEditorLoading}
        skeleton={<EditorWorkspaceSkeleton />}
        className="t-shimmer-handoff--editor"
      >
      <div className="editor-workspace">
        <div className="editor-canvas-wrap">
          <ReactFlow
            nodes={displayNodes}
            edges={displayEdges}
            nodeTypes={nodeTypes}
            onInit={setRfInstance}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeDragStart={pushHistory}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
            }}
            onEdgeClick={(_, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            colorMode={activeThemeObj.mode}
            fitView
          >
            <Background
              id="grid-minor"
              variant={GRID_VARIANTS[activeThemeObj.grid] || BackgroundVariant.Dots}
              gap={activeThemeObj.grid === "lines" ? 24 : 24}
              size={activeThemeObj.grid === "lines" ? 1 : 1.25}
              color="var(--dot-color)"
            />
            {activeThemeObj.grid === "lines" && (
              <Background
                id="grid-major"
                variant={BackgroundVariant.Lines}
                gap={120}
                size={1}
                color="var(--grid-major)"
              />
            )}
            <CanvasDock />
            <MiniMap nodeColor="var(--accent)" maskColor="rgba(0, 0, 0, 0.35)" />

            {/* Unified Top-Left Canvas Dock (Stats & Tree Actions) */}
            <Panel position="top-left">
              <div className="canvas-dock" role="toolbar" aria-label="Story graph actions">
                <div className="dock-stat">
                  <span>
                    <strong>
                      <RollingNumber value={nodes.length} />
                    </strong>{" "}
                    {nodes.length === 1 ? "node" : "nodes"}
                  </span>
                  <span>·</span>
                  <span>
                    <strong>
                      <RollingNumber value={edges.length} />
                    </strong>{" "}
                    {edges.length === 1 ? "link" : "links"}
                  </span>
                </div>

                <span className="dock-divider" aria-hidden="true" />

                <button
                  type="button"
                  className="dock-btn"
                  onClick={() => handleSetAllCollapsed(false)}
                  title="Expand all branches"
                >
                  <IconChevronsUpDown />
                  <span>Expand all</span>
                </button>
                <button
                  type="button"
                  className="dock-btn"
                  onClick={() => handleSetAllCollapsed(true)}
                  title="Collapse all branches"
                >
                  <IconChevronsDownUp />
                  <span>Collapse all</span>
                </button>

                <span className="dock-divider" aria-hidden="true" />

                <button
                  type="button"
                  className="dock-btn dock-btn-accent"
                  onClick={handleAutoArrange}
                  title="Arrange branches left to right"
                >
                  <IconLayoutTree />
                  <span>Auto-arrange</span>
                </button>
              </div>
            </Panel>
          </ReactFlow>
        </div>

        {/* Right-Hand Node & Wire Inspector */}
        <aside className="inspector-pane">
          <PanelReveal key={inspectorKey} className="inspector-reveal-shell">
            {selectedEdge ? (
            <>
              <div className="inspector-head">
                <h3 className="inspector-title">Wire inspector</h3>
                <button
                  type="button"
                  onClick={handleDeleteSelectedEdge}
                  className="btn-danger btn-sm"
                >
                  Delete wire
                </button>
              </div>

              <div className="inspector-wire-card">
                <div className="inspector-wire-row">
                  <span className="inspector-wire-key">From</span>
                  <span className="inspector-wire-val">
                    {(() => {
                      const src = nodes.find((n) => n.id === selectedEdge.source);
                      return src ? src.data?.title || getNodeLeadSpeaker(src.data) : selectedEdge.source;
                    })()}
                  </span>
                </div>
                <div className="inspector-wire-row">
                  <span className="inspector-wire-key">To</span>
                  <span className="inspector-wire-val">
                    {(() => {
                      const tgt = nodes.find((n) => n.id === selectedEdge.target);
                      return tgt ? tgt.data?.title || getNodeLeadSpeaker(tgt.data) : selectedEdge.target;
                    })()}
                  </span>
                </div>
              </div>

              <label className="field">
                <span className="field-label">Wire label</span>
                <input
                  type="text"
                  placeholder="Trust +10, secret route"
                  value={selectedEdge.label || ""}
                  onChange={(e) => handleUpdateSelectedEdge({ label: e.target.value })}
                />
              </label>

              <div className="field">
                <span className="field-label">Wire shape</span>
                <div className="segmented-grid-3">
                  {EDGE_TYPES.map((et) => {
                    const isActive = (selectedEdge.type || "default") === et.id;
                    return (
                      <button
                        key={et.id}
                        type="button"
                        onClick={() => handleUpdateSelectedEdge({ type: et.id })}
                        className={`segment-btn segment-btn-center ${isActive ? "is-active" : ""}`}
                      >
                        {et.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "13px",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(selectedEdge.animated)}
                  onChange={(e) => handleUpdateSelectedEdge({ animated: e.target.checked })}
                />
                <span>Animated flow dashes</span>
              </label>
            </>
          ) : !selectedNode ? (
            <div className="inspector-empty">
              <p className="inspector-empty-title">No selection</p>
              <p className="inspector-empty-text">
                Select a scene card to edit beats, media, and choices, or select a wire to label or restyle it.
              </p>

              <div className="inspector-shortcuts">
                <div className="shortcut-row">
                  <span>New scene</span>
                  <span className="shortcut-keys">
                    <kbd className="kbd">N</kbd>
                  </span>
                </div>
                <div className="shortcut-row">
                  <span>Fit canvas</span>
                  <span className="shortcut-keys">
                    <kbd className="kbd">F</kbd>
                  </span>
                </div>
                <div className="shortcut-row">
                  <span>Save story</span>
                  <span className="shortcut-keys">
                    <kbd className="kbd">Ctrl</kbd>
                    <kbd className="kbd">S</kbd>
                  </span>
                </div>
                <div className="shortcut-row">
                  <span>Undo</span>
                  <span className="shortcut-keys">
                    <kbd className="kbd">Ctrl</kbd>
                    <kbd className="kbd">Z</kbd>
                  </span>
                </div>
                <div className="shortcut-row">
                  <span>Redo</span>
                  <span className="shortcut-keys">
                    <kbd className="kbd">Ctrl</kbd>
                    <kbd className="kbd">Y</kbd>
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="inspector-head">
                <h3 className="inspector-title">Node inspector</h3>
                <HoldToConfirmButton
                  onConfirm={handleDeleteNode}
                  className="btn-sm"
                  holdingLabel="Hold to delete..."
                  title="Press and hold to delete node"
                  ariaLabel="Hold to delete node"
                >
                  Delete node
                </HoldToConfirmButton>
              </div>

              {/* Inspector Mode Tabs */}
              <ElasticSegmentedTabs
                options={[
                  {
                    id: "scene",
                    label: "Script",
                    badge: getNodeBeats(selectedNode.data).length,
                  },
                  { id: "media", label: "Media" },
                  {
                    id: "choices",
                    label: "Choices",
                    badge: (selectedNode.data.choices || []).length,
                  },
                ]}
                value={inspectorTab}
                onChange={setInspectorTab}
                ariaLabel="Inspector sections"
                fullWidth
              />

              {/* TAB 1: SCENE & DIALOGUE */}
              {inspectorTab === "scene" && (
                <>
                  <div className="field">
                    <span className="field-label">Node type</span>
                    <div className="segmented-grid-2">
                      {NODE_KINDS.map((k) => {
                        const isActive = (selectedNode.data.kind || "dialogue") === k.id;
                        return (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => updateSelectedNodeData((d) => ({ ...d, kind: k.id }))}
                            className={`segment-btn ${isActive ? "is-active" : ""}`}
                          >
                            <span
                              className="kind-dot"
                              style={{ background: `var(--kind-${k.id})` }}
                            />
                            <span>{k.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="field">
                    <span className="field-label">Scene title</span>
                    <input
                      type="text"
                      placeholder="Act I — Rainy office"
                      value={selectedNode.data.title || ""}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({ ...d, title: e.target.value }))
                      }
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">Mood</span>
                    <select
                      value={selectedNode.data.mood || ""}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({ ...d, mood: e.target.value }))
                      }
                    >
                      {MOOD_OPTIONS.map((m) => (
                        <option key={m || "none"} value={m}>
                          {m || "None"}
                        </option>
                      ))}
                    </select>
                  </label>

                  <BeatListEditor
                    beats={getNodeBeats(selectedNode.data)}
                    cast={cast}
                    onOpenCast={() => setCastOpen(true)}
                    onChangeBeats={(nextBeats) => {
                      const firstWithChar = nextBeats.find((b) => b.characterId);
                      updateSelectedNodeData((d) => ({
                        ...d,
                        beats: nextBeats,
                        speaker: getNodeLeadSpeaker({ ...d, beats: nextBeats }),
                        characterId: firstWithChar?.characterId || "",
                      }));
                    }}
                  />

                  <label className="field">
                    <span className="field-label">Director notes</span>
                    <textarea
                      rows={2}
                      placeholder="Camera angle, VFX cue, cutscene trigger"
                      value={selectedNode.data.notes || ""}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({ ...d, notes: e.target.value }))
                      }
                      style={{ resize: "vertical" }}
                    />
                  </label>
                </>
              )}

              {/* TAB 2: SCENE IMAGE & WORLD METADATA */}
              {inspectorTab === "media" && (
                <>
                  <div className="field">
                    <span className="field-label">Scene artwork</span>

                    {selectedNode.data.image ? (
                      <div className="media-preview-box">
                        <img src={selectedNode.data.image} alt="Scene preview" />
                        <button
                          type="button"
                          onClick={() => updateSelectedNodeData((d) => ({ ...d, image: "" }))}
                          className="media-remove-btn"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <label className="upload-dropzone">
                        <span className="upload-dropzone-cta">
                          <IconUpload />
                          <span>Upload scene image</span>
                        </span>
                        <span className="upload-dropzone-hint">
                          Compressed automatically for saves
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          style={{ display: "none" }}
                        />
                      </label>
                    )}

                    {imageError && <span className="field-error">{imageError}</span>}

                    <input
                      type="url"
                      placeholder="Paste image URL"
                      value={selectedNode.data.image?.startsWith("data:") ? "" : selectedNode.data.image || ""}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({ ...d, image: e.target.value }))
                      }
                    />
                  </div>

                  <label className="field">
                    <span className="field-label">Location</span>
                    <input
                      type="text"
                      placeholder="Sector 4 rooftop"
                      value={selectedNode.data.location || ""}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({ ...d, location: e.target.value }))
                      }
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">Audio cue</span>
                    <input
                      type="text"
                      placeholder="rain_ambience_loop.wav"
                      value={selectedNode.data.audioCue || ""}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({ ...d, audioCue: e.target.value }))
                      }
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">Tags (comma separated)</span>
                    <input
                      type="text"
                      placeholder="main-quest, clue, boss-intro"
                      value={(selectedNode.data.tags || []).join(", ")}
                      onChange={(e) =>
                        updateSelectedNodeData((d) => ({
                          ...d,
                          tags: e.target.value
                            .split(",")
                            .map((t) => t.trim())
                            .filter(Boolean),
                        }))
                      }
                    />
                  </label>
                </>
              )}

              {/* TAB 3: BRANCHING CHOICES & CONDITIONS */}
              {inspectorTab === "choices" && (
                <div className="field" style={{ gap: "12px" }}>
                  <div className="inspector-head">
                    <span className="field-label">Branch outputs</span>
                    <button
                      type="button"
                      onClick={handleAddChoice}
                      className="btn-secondary btn-sm"
                    >
                      <IconPlus />
                      <span>Add choice</span>
                    </button>
                  </div>

                  {(selectedNode.data.choices || []).length === 0 ? (
                    <p className="inspector-empty-text">
                      No choices yet. Without choices, the node flows linearly from its right handle.
                    </p>
                  ) : (
                    selectedNode.data.choices.map((choice) => (
                      <div key={choice.id} className="choice-editor-card">
                        <div className="choice-editor-row">
                          <input
                            type="text"
                            placeholder="Choice text"
                            value={choice.text}
                            onChange={(e) => handleChoiceTextChange(choice.id, e.target.value)}
                            style={{ flex: 1 }}
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteChoice(choice.id)}
                            className="btn-danger btn-icon"
                            title="Remove choice"
                            aria-label="Remove choice"
                          >
                            <IconX />
                          </button>
                        </div>
                        <input
                          type="text"
                          placeholder="Condition (Has keycard, Speech 12)"
                          value={choice.condition || ""}
                          onChange={(e) => handleChoiceConditionChange(choice.id, e.target.value)}
                          style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
                        />
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
          </PanelReveal>
        </aside>
      </div>
      </ShimmerHandoff>

      <CastModal
        open={castOpen}
        cast={cast}
        onClose={() => setCastOpen(false)}
        onAddCharacter={handleAddCharacter}
        onUpdateCharacter={handleUpdateCharacter}
        onDeleteCharacter={handleDeleteCharacter}
      />
    </div>
  );
}