import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { apiRequest } from "./api";
import DialogueNode from "./DialogueNode";
import ThemePicker from "./ThemePicker";
import CanvasDock from "./CanvasDock";
import CastModal from "./CastModal";
import { THEMES } from "./themes";
import { compressImageToDataUrl } from "./imageUtils";
import { autoLayoutHorizontal } from "./layoutUtils";
import BeatListEditor from "./BeatListEditor";
import { createBeat, getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import { createBlankStarterGraph, createDemoGraph } from "./demoScript";
import {
  IconArrowLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsDownUp,
  IconChevronsUpDown,
  IconDownload,
  IconFileText,
  IconGitBranch,
  IconGrid,
  IconHelpCircle,
  IconImage,
  IconLayoutTree,
  IconMap,
  IconMessageSquare,
  IconNote,
  IconPlus,
  IconRedo,
  IconSearch,
  IconUndo,
  IconUpload,
  IconUsers,
  IconX,
} from "./Icons";
import { useAnimatedPresence } from "./motionUtils";
import {
  AutosavePill,
  ElasticSegmentedTabs,
  ExpandableSearch,
  HoldToConfirmButton,
  IconSwap,
  MorphSaveButton,
  PanelReveal,
  ShimmerHandoff,
  StudioSelect,
  TextSwap,
} from "./MotionPrimitives";

const AUTOSAVE_STORAGE_KEY = "sceneplot_autosave";

function readInitialAutosave() {
  try {
    const saved = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (saved === null) return true;
    return saved === "true";
  } catch {
    return true;
  }
}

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

function RailToolButton({
  icon,
  label,
  shortcut,
  badge,
  active = false,
  accent = false,
  kickType = "pop",
  hideTooltip = false,
  onClick,
  ariaPressed,
  ariaExpanded,
  ariaHaspopup,
}) {
  const [kickId, setKickId] = useState(0);

  function handleClick(e) {
    setKickId((n) => n + 1);
    onClick?.(e);
  }

  return (
    <div className="tool-rail-item">
      <button
        type="button"
        onClick={handleClick}
        aria-label={label}
        aria-pressed={ariaPressed}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHaspopup}
        className={`tool-rail-btn t-press t-press--icon ${active ? "is-active" : ""} ${accent ? "is-accent" : ""}`.trim()}
      >
        <span
          key={kickId}
          className={`tool-rail-icon ${kickId > 0 ? `is-kick-${kickType}` : ""}`.trim()}
          aria-hidden="true"
        >
          {icon}
        </span>
        {badge !== undefined && badge !== null && badge > 0 && (
          <span className="tool-rail-badge tabular" aria-hidden="true">
            {badge > 99 ? "99" : badge}
          </span>
        )}
      </button>
      {!hideTooltip && (
        <span className="tool-rail-tooltip" role="tooltip">
          <span>{label}</span>
          {shortcut && <kbd className="kbd">{shortcut}</kbd>}
        </span>
      )}
    </div>
  );
}

const EDGE_TYPES = [
  { id: "default", label: "Curved" },
  { id: "smoothstep", label: "Stepped" },
  { id: "straight", label: "Straight" },
];

const MOOD_OPTIONS = [
  { value: "", label: "None" },
  { value: "Neutral", label: "Neutral", swatch: "#8B96AA" },
  { value: "Tense", label: "Tense", swatch: "#F07B3F" },
  { value: "Mysterious", label: "Mysterious", swatch: "#9D7BFF" },
  { value: "Angry", label: "Angry", swatch: "#E5484D" },
  { value: "Hopeful", label: "Hopeful", swatch: "#4EC99B" },
  { value: "Melancholic", label: "Melancholic", swatch: "#5B8DEF" },
  { value: "Urgent", label: "Urgent", swatch: "#FF6B4A" },
  { value: "Sarcastic", label: "Sarcastic", swatch: "#94D15A" },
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

function normalizeNodeList(rawNodes) {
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

function resolveInitialGraph(project, isGuest) {
  const savedNodes = project?.graph_data?.nodes;
  if (Array.isArray(savedNodes) && savedNodes.length > 0) {
    return {
      nodes: normalizeNodeList(savedNodes),
      edges: Array.isArray(project.graph_data?.edges) ? project.graph_data.edges : [],
      cast: Array.isArray(project.graph_data?.cast) ? project.graph_data.cast : [],
    };
  }

  if (isGuest && project?._isDemo) {
    const demo = createDemoGraph();
    return {
      nodes: normalizeNodeList(demo.nodes),
      edges: demo.edges,
      cast: demo.cast,
    };
  }

  const blank = createBlankStarterGraph();
  return {
    nodes: normalizeNodeList(blank.nodes),
    edges: blank.edges,
    cast: blank.cast,
  };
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
  const initialGraph = useMemo(
    () => resolveInitialGraph(project, isGuest),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialGraph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialGraph.edges);
  const [cast, setCast] = useState(initialGraph.cast);
  const [storyTitle, setStoryTitle] = useState(project.title || "Untitled story");

  const [castOpen, setCastOpen] = useState(false);
  const [rfInstance, setRfInstance] = useState(null);
  const [hydratedKey, setHydratedKey] = useState(null);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [isSpacePanning, setIsSpacePanning] = useState(false);
  const [inspectorTab, setInspectorTab] = useState("scene");
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [imageError, setImageError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [savePhase, setSavePhase] = useState("idle");
  const [isDirty, setIsDirty] = useState(false);
  const [editTick, setEditTick] = useState(0);

  const [autosave, setAutosave] = useState(readInitialAutosave);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [undoKick, setUndoKick] = useState(0);
  const [redoKick, setRedoKick] = useState(0);
  const [canvasQuery, setCanvasQuery] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const addMenuContainerRef = useRef(null);
  const inspectorPaneRef = useRef(null);
  const tabScrollMapRef = useRef({});
  const editTickRef = useRef(0);
  const saveResetTimerRef = useRef(null);
  const wasLoadingRef = useRef(isLoading);
  const addMenuPresence = useAnimatedPresence(addMenuOpen, "--dropdown-close-dur", 150);
  const currentLoadKey = `${project.id}-${isLoading ? "loading" : "ready"}`;
  const isEditorLoading = isLoading || hydratedKey !== currentLoadKey;

  const markDirty = useCallback((message = "Unsaved changes") => {
    editTickRef.current += 1;
    setIsDirty(true);
    setEditTick(editTickRef.current);
    if (message) setSaveStatus(message);
  }, []);

  // Close the "+ Add scene" rail menu on outside click or Escape
  useEffect(() => {
    if (!addMenuOpen) return;
    function handleOutside(e) {
      if (addMenuContainerRef.current && !addMenuContainerRef.current.contains(e.target)) {
        setAddMenuOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === "Escape") setAddMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [addMenuOpen]);

  // Preserve & restore scroll position inside each Inspector tab (Script / Media / Choices)
  const handleSelectInspectorTab = useCallback(
    (nextTab) => {
      const pane = inspectorPaneRef.current;
      const prevKey = `${selectedNodeId || "none"}:${inspectorTab}`;
      if (pane) {
        tabScrollMapRef.current[prevKey] = pane.scrollTop;
      }
      setInspectorTab(nextTab);
    },
    [inspectorTab, selectedNodeId]
  );

  useLayoutEffect(() => {
    const pane = inspectorPaneRef.current;
    if (!pane) return;
    const key = `${selectedNodeId || "none"}:${inspectorTab}`;
    pane.scrollTop = tabScrollMapRef.current[key] || 0;
  }, [inspectorTab, selectedNodeId]);

  // Sync graph data once when async project fetch completes
  useEffect(() => {
    if (wasLoadingRef.current && !isLoading) {
      const nextGraph = resolveInitialGraph(project, isGuest);
      setNodes(nextGraph.nodes);
      setEdges(nextGraph.edges);
      setCast(nextGraph.cast);
      setStoryTitle(project.title || "Untitled story");
      setIsDirty(false);
      setSaveStatus("");
      requestAnimationFrame(() => {
        rfInstance?.fitView({ padding: 0.2, duration: 240 });
      });
    }
    wasLoadingRef.current = isLoading;
  }, [isLoading, isGuest, project, rfInstance, setNodes, setEdges]);

  // Smooth initial obsidian skeleton -> canvas handoff
  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => setHydratedKey(currentLoadKey), rfInstance ? 160 : 280);
    return () => clearTimeout(timer);
  }, [isLoading, rfInstance, currentLoadKey]);

  useEffect(() => {
    return () => clearTimeout(saveResetTimerRef.current);
  }, []);

  function handleToggleAutosave(nextVal) {
    setAutosave(nextVal);
    try {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, String(nextVal));
    } catch {
      // Ignore storage errors
    }
    setSaveStatus(nextVal ? "Autosave on" : "Manual save");
  }

  const isBulkSelection = selectedNodeIds.length > 1;
  const inspectorKey = selectedEdgeId
    ? `edge-${selectedEdgeId}`
    : isBulkSelection
      ? `bulk-${selectedNodeIds.length}`
      : selectedNodeId
        ? `node-${selectedNodeId}`
        : "empty";

  const handleSelectionChange = useCallback(({ nodes: selNodes = [], edges: selEdges = [] }) => {
    const visibleSelNodes = selNodes.filter((n) => !n.hidden);
    const visibleSelEdges = selEdges.filter((e) => !e.hidden);

    if (visibleSelNodes.length > 1) {
      setSelectedNodeIds(visibleSelNodes.map((n) => n.id));
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    } else if (visibleSelNodes.length === 1) {
      const onlyId = visibleSelNodes[0].id;
      setSelectedNodeIds([onlyId]);
      setSelectedNodeId(onlyId);
      setSelectedEdgeId(null);
    } else if (visibleSelEdges.length === 1) {
      setSelectedNodeIds([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(visibleSelEdges[0].id);
    } else {
      setSelectedNodeIds([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    }
  }, []);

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
    setUndoKick((n) => n + 1);
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      const current = structuredClone({
        nodes: latestRef.current.nodes || [],
        edges: latestRef.current.edges || [],
      });
      setNodes(previous.nodes);
      setEdges(previous.edges);
      markDirty("Undid last change");
      return {
        past: h.past.slice(0, -1),
        future: [current, ...h.future.slice(0, 39)],
      };
    });
  }, [setNodes, setEdges, markDirty]);

  const handleRedo = useCallback(() => {
    setRedoKick((n) => n + 1);
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      const current = structuredClone({
        nodes: latestRef.current.nodes || [],
        edges: latestRef.current.edges || [],
      });
      setNodes(next.nodes);
      setEdges(next.edges);
      markDirty("Redid change");
      return {
        past: [...h.past.slice(-39), current],
        future: h.future.slice(1),
      };
    });
  }, [setNodes, setEdges, markDirty]);

  const activeThemeObj = THEMES.find((t) => t.id === theme) || THEMES[0];

  const handleNodesChangeWrapped = useCallback(
    (changes) => {
      onNodesChange(changes);
      const hasMutation = changes.some(
        (c) => c.type === "remove" || (c.type === "position" && c.dragging === false)
      );
      if (hasMutation) {
        markDirty("Unsaved changes");
      }
    },
    [onNodesChange, markDirty]
  );

  const handleEdgesChangeWrapped = useCallback(
    (changes) => {
      onEdgesChange(changes);
      const hasMutation = changes.some((c) => c.type === "remove");
      if (hasMutation) {
        markDirty("Unsaved changes");
      }
    },
    [onEdgesChange, markDirty]
  );

  const handleToggleCollapse = useCallback(
    (nodeId) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, collapsed: !n.data?.collapsed } }
            : n
        )
      );
      markDirty("Unsaved changes");
    },
    [setNodes, markDirty]
  );

  const anyBranchCollapsed = useMemo(
    () => nodes.some((n) => Boolean(n.data?.collapsed)),
    [nodes]
  );

  function handleToggleAllCollapsed() {
    const nextCollapsed = !anyBranchCollapsed;
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        data: { ...n.data, collapsed: nextCollapsed },
      }))
    );
    markDirty(nextCollapsed ? "Branches collapsed" : "Branches expanded");
  }

  function handleAutoArrange() {
    pushHistory();
    setNodes((prev) => autoLayoutHorizontal(prev, edges));
    markDirty("Graph arranged");
    setTimeout(() => rfInstance?.fitView({ padding: 0.2, duration: 300 }), 40);
  }

  function handleExportJson() {
    const cleanTitle = (storyTitle || project.title || "sceneplot-story").trim();
    const safeSlug = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "story";

    const payload = {
      title: cleanTitle,
      exportedAt: new Date().toISOString(),
      version: 1,
      graph_data: {
        nodes,
        edges,
        cast,
      },
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeSlug}.sceneplot.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setSaveStatus("Exported JSON");
  }

  // Cast CRUD (renaming a character syncs all matching nodes automatically)
  function handleAddCharacter(newChar) {
    setCast((prev) => [...prev, newChar]);
    markDirty("Unsaved changes");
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
    markDirty("Unsaved changes");
  }

  function handleDeleteCharacter(charId) {
    setCast((prev) => prev.filter((c) => c.id !== charId));
    markDirty("Unsaved changes");
  }

  // Wire Editing Handlers
  function handleUpdateSelectedEdge(patch) {
    setEdges((prev) =>
      prev.map((e) => (e.id === selectedEdgeId ? { ...e, ...patch } : e))
    );
    markDirty("Unsaved changes");
  }

  function handleDeleteSelectedEdge() {
    if (!selectedEdgeId) return;
    pushHistory();
    setEdges((prev) => prev.filter((e) => e.id !== selectedEdgeId));
    setSelectedEdgeId(null);
    markDirty("Unsaved changes");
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
    setSelectedNodeIds([targetId]);
    setSelectedEdgeId(null);
    setNodes((prev) => prev.map((n) => ({ ...n, selected: n.id === targetId })));
  }

  const handleQuickAddConnected = useCallback((parentId, sourceHandle = null) => {
    latestRef.current.quickAddFrom?.(parentId, sourceHandle);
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

  const selectedNodes = useMemo(
    () =>
      selectedNodeIds
        .filter((id) => !hiddenNodeIds.has(id))
        .map((id) => nodes.find((n) => n.id === id))
        .filter(Boolean),
    [selectedNodeIds, hiddenNodeIds, nodes]
  );

  const selectedEdge =
    selectedEdgeId && !hiddenNodeIds.has(selectedEdgeId)
      ? edges.find((e) => e.id === selectedEdgeId)
      : null;

  const onConnect = useCallback(
    (connection) => {
      pushHistory();
      setEdges((eds) => addEdge({ ...connection, animated: true }, eds));
      markDirty("Unsaved changes");
    },
    [pushHistory, setEdges, markDirty]
  );

  function updateSelectedNodeData(updater) {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === selectedNodeId ? { ...node, data: updater(node.data) } : node
      )
    );
    markDirty("Unsaved changes");
  }

  function findNonOverlappingY(targetX, preferredY, existingNodes, minSep = 380) {
    const columnNodes = existingNodes.filter((n) => Math.abs(n.position.x - targetX) < 360);
    if (columnNodes.length === 0) return Math.round(preferredY);
    let candidate = preferredY;
    let step = 1;
    const collides = (yVal) => columnNodes.some((n) => Math.abs(n.position.y - yVal) < minSep);
    while (collides(candidate) && step < 24) {
      candidate = preferredY + step * minSep;
      step += 1;
    }
    return Math.round(candidate);
  }

  function createTemplateSceneNode(id, x, y, indexNum = null, template = "blank") {
    const leadChar = cast[0] || null;
    const secondChar = cast[1] || null;
    const stamp = Date.now();

    if (template === "dialogue") {
      return {
        id,
        type: "dialogue",
        selected: true,
        position: { x: Math.round(x), y: Math.round(y) },
        data: {
          kind: "dialogue",
          title: indexNum ? `Scene ${indexNum} · Exchange` : "Dialogue exchange",
          speaker: leadChar?.name || "Speaker A",
          characterId: leadChar?.id || "",
          mood: "",
          location: "",
          audioCue: "",
          image: "",
          tags: [],
          notes: "",
          collapsed: false,
          beats: [
            createBeat("dialogue", {
              id: `beat-${stamp}-1`,
              speaker: leadChar?.name || "Speaker A",
              characterId: leadChar?.id || "",
              delivery: "quietly",
              text: "",
            }),
            createBeat("dialogue", {
              id: `beat-${stamp}-2`,
              speaker: secondChar?.name || "Speaker B",
              characterId: secondChar?.id || "",
              delivery: "",
              text: "",
            }),
          ],
          choices: [],
        },
      };
    }

    if (template === "crossroads") {
      return {
        id,
        type: "dialogue",
        selected: true,
        position: { x: Math.round(x), y: Math.round(y) },
        data: {
          kind: "narration",
          title: indexNum ? `Scene ${indexNum} · Crossroads` : "Decision crossroads",
          speaker: leadChar?.name || "",
          characterId: leadChar?.id || "",
          mood: "Tense",
          location: "",
          audioCue: "",
          image: "",
          tags: ["Crossroads"],
          notes: "",
          collapsed: false,
          beats: [
            createBeat("action", {
              id: `beat-${stamp}-1`,
              speaker: "",
              characterId: "",
              text: "Set up the high-stakes moment before the player chooses.",
            }),
            createBeat("dialogue", {
              id: `beat-${stamp}-2`,
              speaker: leadChar?.name || "Character",
              characterId: leadChar?.id || "",
              delivery: "urgent",
              text: "",
            }),
          ],
          choices: [
            { id: `choice-${stamp}-a`, text: "Route A choice", condition: "Path A" },
            { id: `choice-${stamp}-b`, text: "Route B choice", condition: "Path B" },
          ],
        },
      };
    }

    return {
      id,
      type: "dialogue",
      selected: true,
      position: { x: Math.round(x), y: Math.round(y) },
      data: {
        kind: "dialogue",
        title: indexNum ? `Scene ${indexNum}` : "",
        speaker: leadChar?.name || "",
        characterId: leadChar?.id || "",
        mood: "",
        location: "",
        audioCue: "",
        image: "",
        tags: [],
        notes: "",
        collapsed: false,
        beats: [
          createBeat("dialogue", {
            speaker: leadChar?.name || "",
            characterId: leadChar?.id || "",
            text: "",
          }),
        ],
        choices: [],
      },
    };
  }

  // Hover-to-spawn on yellow output handle: spawn cleanly in next column (+420x, >= 360px vertical separation)
  function quickAddFrom(parentId, explicitSourceHandle = null) {
    const parentNode = nodes.find((n) => n.id === parentId);
    if (!parentNode) return;
    pushHistory();

    const id = `node-${Date.now()}`;
    const outgoingEdges = edges.filter((e) => e.source === parentId);
    const siblingNodes = outgoingEdges
      .map((e) => nodes.find((n) => n.id === e.target))
      .filter(Boolean);

    const targetX = parentNode.position.x + 420;
    const preferredY =
      siblingNodes.length > 0
        ? Math.max(...siblingNodes.map((n) => n.position.y)) + 380
        : parentNode.position.y;
    const targetY = findNonOverlappingY(targetX, preferredY, nodes, 380);

    const choices = parentNode.data?.choices || [];
    let sourceHandle = explicitSourceHandle || undefined;
    if (!sourceHandle && choices.length > 0) {
      const usedHandles = new Set(outgoingEdges.map((e) => e.sourceHandle).filter(Boolean));
      const freeChoice = choices.find((c) => !usedHandles.has(c.id)) || choices[choices.length - 1];
      sourceHandle = freeChoice?.id;
    }

    const newNode = createTemplateSceneNode(id, targetX, targetY, nodes.length + 1, "blank");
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
    setSelectedNodeIds([id]);
    setSelectedEdgeId(null);
    markDirty("Scene added");
  }

  // Spawn horizontally to the right of the selected node, or near the current viewport center
  function handleAddNode(template = "blank") {
    pushHistory();
    setAddMenuOpen(false);
    const id = `node-${Date.now()}`;
    let x = 120 + nodes.length * 40;
    let y = 140 + (nodes.length % 3) * 180;

    if (selectedNode) {
      const outgoingEdges = edges.filter((e) => e.source === selectedNode.id);
      const siblingNodes = outgoingEdges
        .map((e) => nodes.find((n) => n.id === e.target))
        .filter(Boolean);
      x = selectedNode.position.x + 420;
      const preferredY =
        siblingNodes.length > 0
          ? Math.max(...siblingNodes.map((n) => n.position.y)) + 380
          : selectedNode.position.y;
      y = findNonOverlappingY(x, preferredY, nodes, 380);
    } else if (rfInstance?.screenToFlowPosition) {
      const centerFlow = rfInstance.screenToFlowPosition({
        x: window.innerWidth * 0.42,
        y: window.innerHeight * 0.48,
      });
      x = centerFlow.x - 160;
      y = findNonOverlappingY(x, centerFlow.y - 90, nodes, 360);
    }

    const newNode = createTemplateSceneNode(id, x, y, nodes.length + 1, template);
    setNodes((prev) => [...prev.map((n) => ({ ...n, selected: false })), newNode]);
    setSelectedNodeId(id);
    setSelectedNodeIds([id]);
    setSelectedEdgeId(null);
    markDirty(
      template === "crossroads"
        ? "Crossroads added"
        : template === "dialogue"
          ? "Dialogue scene added"
          : "Scene added"
    );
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
    setSelectedNodeIds([]);
    markDirty("Scene deleted");
  }

  function handleDeleteSelectedNodes() {
    if (selectedNodeIds.length === 0) return;
    pushHistory();
    const toDelete = new Set(selectedNodeIds);
    setNodes((prev) => prev.filter((n) => !toDelete.has(n.id)));
    setEdges((prev) =>
      prev.filter((e) => !toDelete.has(e.source) && !toDelete.has(e.target))
    );
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    markDirty(`Deleted ${toDelete.size} ${toDelete.size === 1 ? "scene" : "scenes"}`);
  }

  async function handleSave() {
    if (savePhase === "saving") return;
    clearTimeout(saveResetTimerRef.current);

    const tickAtStart = editTickRef.current;
    const safeTitle = storyTitle.trim() || "Untitled story";
    const updatedGraph = { nodes, edges, cast };
    setSavePhase("saving");
    setSaveStatus("Saving...");

    const minTrackBeat = new Promise((resolve) => setTimeout(resolve, 420));

    if (isGuest) {
      onProjectSaved({ ...project, title: safeTitle, graph_data: updatedGraph });
      await minTrackBeat;
      if (editTickRef.current === tickAtStart) {
        setIsDirty(false);
      }
      setSaveStatus("Saved locally");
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
              title: safeTitle,
              graph_data: updatedGraph,
            }),
          },
          token
        ),
        minTrackBeat,
      ]);
      onProjectSaved(updated);
      if (editTickRef.current === tickAtStart) {
        setIsDirty(false);
      }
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

  // Keep latest state in a ref so global keyboard shortcuts, autosave & search pan never read stale closures
  latestRef.current = {
    nodes,
    edges,
    hiddenNodeIds,
    castOpen,
    isDirty,
    savePhase,
    handleSave,
    handleUndo,
    handleRedo,
    handleAddNode,
    handleFitCanvasView,
    quickAddFrom,
    onOpenGuide,
  };

  // Autosave: debounced 4s after typing/editing pauses when signed-in & autosave is ON
  useEffect(() => {
    if (!autosave || isGuest || !isDirty || isLoading) return;
    const timer = setTimeout(() => {
      if (latestRef.current.isDirty && latestRef.current.savePhase !== "saving") {
        latestRef.current.handleSave();
      }
    }, 4000);
    return () => clearTimeout(timer);
  }, [autosave, isGuest, isDirty, editTick, isLoading]);

  // Autosave: 30-second periodic safety net during continuous typing
  useEffect(() => {
    if (!autosave || isGuest || !isDirty || isLoading) return;
    const interval = setInterval(() => {
      if (latestRef.current.isDirty && latestRef.current.savePhase !== "saving") {
        latestRef.current.handleSave();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [autosave, isGuest, isDirty, isLoading]);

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

      // Spacebar hand-pan mode (strictly ignored inside inputs, textareas, selects, contenteditables, or modals)
      if (e.code === "Space" || e.key === " ") {
        if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
        if (latestRef.current.castOpen || document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        if (!e.repeat) {
          setIsSpacePanning(true);
        }
        return;
      }

      // Single-key canvas shortcuts (N = New scene, F = Fit view, / = Search, ? = Field Manual)
      if (e.altKey || e.repeat) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      if (latestRef.current.castOpen || document.querySelector('[role="dialog"]')) return;

      if (key === "n") {
        e.preventDefault();
        latestRef.current.handleAddNode();
      } else if (key === "f") {
        e.preventDefault();
        latestRef.current.handleFitCanvasView();
      } else if (e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "?") {
        e.preventDefault();
        latestRef.current.onOpenGuide?.();
      }
    }

    function onKeyUp(e) {
      if (e.code === "Space" || e.key === " ") {
        setIsSpacePanning(false);
      }
    }

    function onWindowBlur() {
      setIsSpacePanning(false);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, []);

  const syncModeClass = isGuest
    ? "is-guest"
    : savePhase === "saving"
      ? "is-syncing"
      : savePhase === "error"
        ? "is-error"
        : isDirty
          ? "is-dirty"
          : "is-synced";

  const syncModeLabel = isGuest
    ? "Guest"
    : savePhase === "saving"
      ? "Syncing"
      : savePhase === "error"
        ? "Error"
        : isDirty
          ? "Unsaved"
          : "Cloud";

  return (
    <div className="editor-shell">
      {/* Clean 3-Zone Top Bar (52px height, zero clutter) */}
      <header className="editor-header">
        <div className="editor-header-left">
          <button type="button" onClick={onBack} className="btn-ghost btn-sm t-press">
            <IconArrowLeft size={15} />
            <span>Stories</span>
          </button>

          <span className="editor-header-divider" aria-hidden="true" />

          <input
            type="text"
            value={storyTitle}
            onChange={(e) => {
              setStoryTitle(e.target.value);
              markDirty("");
            }}
            aria-label="Story title"
            placeholder="Untitled story"
            className="editor-title-input"
          />

          <span
            className={`editor-mode-pill ${syncModeClass}`}
            title={
              isGuest
                ? "Guest sandbox — edits stay in this browser session"
                : isDirty
                  ? "Unsaved changes"
                  : "Synced with your Sceneplot cloud account"
            }
          >
            <span className="editor-mode-dot" aria-hidden="true" />
            <span>{syncModeLabel}</span>
          </span>
        </div>

        <div className="editor-header-center" aria-live="polite">
          {saveStatus && (
            <span className="editor-save-status">
              <TextSwap text={saveStatus} />
            </span>
          )}
        </div>

        <div className="editor-header-right">
          <div className="editor-btn-group">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              className="btn-ghost btn-icon t-press t-press--icon"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <span
                key={undoKick}
                className={`tool-rail-icon ${undoKick > 0 ? "is-kick-undo" : ""}`.trim()}
                aria-hidden="true"
              >
                <IconUndo size={15} />
              </span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              className="btn-ghost btn-icon t-press t-press--icon"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
            >
              <span
                key={redoKick}
                className={`tool-rail-icon ${redoKick > 0 ? "is-kick-redo" : ""}`.trim()}
                aria-hidden="true"
              >
                <IconRedo size={15} />
              </span>
            </button>
          </div>

          <AutosavePill
            checked={autosave}
            onChange={handleToggleAutosave}
            title={
              isGuest
                ? `Autosave ${autosave ? "ON" : "OFF"} (applies automatically when signed in)`
                : autosave
                  ? "Autosave ON — saves automatically after edits pause"
                  : "Autosave OFF — save manually or with Ctrl+S"
            }
          />

          <MorphSaveButton
            status={savePhase}
            onClick={handleSave}
            idleLabel="Save story"
            savedLabel="Saved"
            title="Save story (Ctrl+S)"
          />

          <ThemePicker theme={theme} onChange={onThemeChange} />
        </div>
      </header>

      {/* Workspace: Left Vertical Tool Rail + Canvas + Collapsible Right Inspector */}
      <ShimmerHandoff
        loading={isEditorLoading}
        skeleton={<EditorWorkspaceSkeleton />}
        className="t-shimmer-handoff--editor"
      >
        <div className="editor-workspace">
          {/* Dedicated 48px Left Vertical Tool Rail (Unreal / n8n Style) */}
          <nav className="editor-tool-rail" aria-label="Canvas tools">
            <div ref={addMenuContainerRef} className="tool-rail-add-anchor">
              <RailToolButton
                icon={
                  <span className={`rail-plus-glyph ${addMenuOpen ? "is-open" : ""}`.trim()}>
                    <IconPlus size={16} />
                  </span>
                }
                label="Add scene"
                shortcut="N"
                accent
                active={addMenuOpen}
                hideTooltip={addMenuOpen}
                ariaExpanded={addMenuOpen}
                ariaHaspopup="menu"
                kickType="pop"
                onClick={() => setAddMenuOpen((prev) => !prev)}
              />

              {addMenuPresence.mounted && (
                <div
                  className={`rail-add-menu t-dropdown ${addMenuPresence.stateClass}`.trim()}
                  data-origin="top-left"
                  role="menu"
                  aria-label="Add scene template"
                >
                  <div className="rail-add-menu-head">
                    <span>Add to canvas</span>
                    <kbd className="kbd">N</kbd>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="rail-add-menu-item t-press"
                    onClick={() => handleAddNode("blank")}
                  >
                    <span className="rail-add-menu-icon">
                      <IconFileText size={15} />
                    </span>
                    <span className="rail-add-menu-copy">
                      <span className="rail-add-menu-title">Blank scene</span>
                      <span className="rail-add-menu-desc">Clean card with 1 line</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="rail-add-menu-item t-press"
                    onClick={() => handleAddNode("dialogue")}
                  >
                    <span className="rail-add-menu-icon is-dialogue">
                      <IconMessageSquare size={15} />
                    </span>
                    <span className="rail-add-menu-copy">
                      <span className="rail-add-menu-title">Dialogue lines</span>
                      <span className="rail-add-menu-desc">2-line speaker exchange</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="rail-add-menu-item t-press"
                    onClick={() => handleAddNode("crossroads")}
                  >
                    <span className="rail-add-menu-icon is-crossroads">
                      <IconGitBranch size={15} />
                    </span>
                    <span className="rail-add-menu-copy">
                      <span className="rail-add-menu-title">Branching crossroads</span>
                      <span className="rail-add-menu-desc">Setup + 2 wired choice ports</span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            <RailToolButton
              icon={<IconUsers size={16} />}
              label="Cast Manager"
              badge={cast.length}
              active={castOpen}
              kickType="pop"
              onClick={() => setCastOpen(true)}
            />

            <RailToolButton
              icon={<IconSearch size={16} />}
              label="Search canvas"
              shortcut="/"
              active={searchOpen || Boolean(canvasQuery)}
              ariaPressed={searchOpen || Boolean(canvasQuery)}
              kickType="pop"
              onClick={() => setSearchOpen((prev) => !prev)}
            />

            <span className="tool-rail-divider" aria-hidden="true" />

            <RailToolButton
              icon={<IconLayoutTree size={16} />}
              label="Auto-arrange"
              kickType="nudge-right"
              onClick={handleAutoArrange}
            />

            <RailToolButton
              icon={
                <IconSwap
                  state={anyBranchCollapsed ? "b" : "a"}
                  iconA={<IconChevronsDownUp size={16} />}
                  iconB={<IconChevronsUpDown size={16} />}
                />
              }
              label={anyBranchCollapsed ? "Expand all" : "Collapse all"}
              active={anyBranchCollapsed}
              kickType="pop"
              onClick={handleToggleAllCollapsed}
            />

            <RailToolButton
              icon={<IconGrid size={16} />}
              label="Snap to grid"
              active={snapToGrid}
              ariaPressed={snapToGrid}
              kickType="pop"
              onClick={() => {
                setSnapToGrid((prev) => {
                  const next = !prev;
                  setSaveStatus(next ? "Grid snap on" : "Grid snap off");
                  return next;
                });
              }}
            />

            <RailToolButton
              icon={<IconMap size={16} />}
              label="Toggle minimap"
              active={showMinimap}
              ariaPressed={showMinimap}
              kickType="pop"
              onClick={() => setShowMinimap((prev) => !prev)}
            />

            <span className="tool-rail-divider" aria-hidden="true" />

            <RailToolButton
              icon={<IconDownload size={16} />}
              label="Export JSON"
              kickType="nudge-down"
              onClick={handleExportJson}
            />

            {onOpenGuide && (
              <RailToolButton
                icon={<IconHelpCircle size={16} />}
                label="Field Manual"
                shortcut="?"
                kickType="pop"
                onClick={onOpenGuide}
              />
            )}
          </nav>

          {/* Main React Flow Canvas */}
          <div className="editor-canvas-wrap">
            {/* Floating Search Bar expanding cleanly alongside the left rail */}
            {(searchOpen || Boolean(canvasQuery)) && (
              <div className="rail-search-popover">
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
                  expandedWidth={256}
                  forceOpen={searchOpen}
                  onRequestClose={() => setSearchOpen(false)}
                />
              </div>
            )}

            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              nodeTypes={nodeTypes}
              onInit={setRfInstance}
              onNodesChange={handleNodesChangeWrapped}
              onEdgesChange={handleEdgesChangeWrapped}
              onNodeDragStart={pushHistory}
              onConnect={onConnect}
              onSelectionChange={handleSelectionChange}
              selectionOnDrag={!isSpacePanning}
              selectionMode="partial"
              panOnDrag={isSpacePanning ? true : [1]}
              multiSelectionKeyCode={["Shift", "Meta", "Control"]}
              snapToGrid={snapToGrid}
              snapGrid={[24, 24]}
              className={isSpacePanning ? "is-space-panning" : ""}
              onNodeClick={(e, node) => {
                if (e.shiftKey || e.ctrlKey || e.metaKey) return;
                setSelectedNodeId(node.id);
                setSelectedNodeIds([node.id]);
                setSelectedEdgeId(null);
                setNodes((prev) =>
                  prev.some((n) => (n.id === node.id ? !n.selected : Boolean(n.selected)))
                    ? prev.map((n) => ({ ...n, selected: n.id === node.id }))
                    : prev
                );
              }}
              onEdgeClick={(_, edge) => {
                setSelectedEdgeId(edge.id);
                setSelectedNodeId(null);
                setSelectedNodeIds([]);
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedNodeIds([]);
                setSelectedEdgeId(null);
              }}
              colorMode={activeThemeObj.mode}
              fitView
            >
              <Background
                id="grid-minor"
                variant={GRID_VARIANTS[activeThemeObj.grid] || BackgroundVariant.Dots}
                gap={24}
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
              <CanvasDock
                nodeCount={nodes.length}
                edgeCount={edges.length}
                isSpacePanning={isSpacePanning}
              />
              {showMinimap && (
                <MiniMap nodeColor="var(--accent)" maskColor="rgba(0, 0, 0, 0.35)" />
              )}
            </ReactFlow>
          </div>

          {/* Collapsible Right-Hand Node & Wire Inspector */}
          <div className={`inspector-shell ${inspectorCollapsed ? "is-collapsed" : ""}`.trim()}>
            <button
              type="button"
              onClick={() => setInspectorCollapsed((prev) => !prev)}
              className="inspector-collapse-tab t-press"
              aria-expanded={!inspectorCollapsed}
              aria-label={inspectorCollapsed ? "Expand inspector" : "Collapse inspector"}
              title={inspectorCollapsed ? "Expand inspector" : "Collapse inspector"}
            >
              {inspectorCollapsed ? (
                <IconChevronLeft size={14} />
              ) : (
                <IconChevronRight size={14} />
              )}
            </button>

            <aside ref={inspectorPaneRef} className="inspector-pane" aria-hidden={inspectorCollapsed}>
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

                    <div className="inspector-card">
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

                    <div className="inspector-card">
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

                      <label className="inspector-checkbox-row">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedEdge.animated)}
                          onChange={(e) => handleUpdateSelectedEdge({ animated: e.target.checked })}
                        />
                        <span>Animated flow dashes</span>
                      </label>
                    </div>
                  </>
                ) : selectedNodes.length > 1 ? (
                  <>
                    <div className="inspector-head">
                      <h3 className="inspector-title">Bulk selection</h3>
                      <span className="inspector-bulk-pill tabular">
                        {selectedNodes.length} scenes
                      </span>
                    </div>

                    <div className="inspector-card">
                      <p className="inspector-empty-text">
                        {selectedNodes.length} scenes selected — drag any selected card to move
                        together.
                      </p>

                      <div className="inspector-bulk-list">
                        {selectedNodes.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            className="inspector-bulk-item t-press"
                            onClick={() => {
                              setSelectedNodeId(n.id);
                              setSelectedNodeIds([n.id]);
                              setNodes((prev) =>
                                prev.map((item) => ({ ...item, selected: item.id === n.id }))
                              );
                            }}
                          >
                            <span
                              className="kind-dot"
                              style={{ background: `var(--kind-${n.data?.kind || "dialogue"})` }}
                            />
                            <span className="inspector-bulk-item-title">
                              {n.data?.title || getNodeLeadSpeaker(n.data)}
                            </span>
                          </button>
                        ))}
                        {selectedNodes.length > 6 && (
                          <span className="inspector-bulk-more">
                            +{selectedNodes.length - 6} more scenes
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="inspector-card inspector-bulk-actions">
                      <button
                        type="button"
                        onClick={handleAutoArrange}
                        className="btn-secondary btn-sm t-press"
                        style={{ width: "100%" }}
                      >
                        <IconLayoutTree size={14} />
                        <span>Auto-arrange</span>
                      </button>

                      <HoldToConfirmButton
                        onConfirm={handleDeleteSelectedNodes}
                        className="btn-sm"
                        holdingLabel="Hold to delete..."
                        title={`Press and hold to delete ${selectedNodes.length} selected scenes`}
                        ariaLabel={`Hold to delete ${selectedNodes.length} selected scenes`}
                      >
                        Delete {selectedNodes.length} selected
                      </HoldToConfirmButton>
                    </div>
                  </>
                ) : !selectedNode ? (
                  <div className="inspector-empty">
                    <p className="inspector-empty-title">No selection</p>
                    <p className="inspector-empty-text">
                      Select a scene card to edit script lines, media, and choices, or drag on the
                      canvas to box-select multiple scenes.
                    </p>

                    <div className="inspector-card inspector-shortcuts-card">
                      <div className="shortcut-row">
                        <span>Box-select</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">Drag</kbd>
                        </span>
                      </div>
                      <div className="shortcut-row">
                        <span>Pan canvas</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">Space</kbd>
                          <kbd className="kbd">Drag</kbd>
                        </span>
                      </div>
                      <div className="shortcut-row">
                        <span>New scene</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">N</kbd>
                        </span>
                      </div>
                      <div className="shortcut-row">
                        <span>Search canvas</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">/</kbd>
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
                        <span>Undo / Redo</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">Ctrl</kbd>
                          <kbd className="kbd">Z</kbd>
                          <kbd className="kbd">Y</kbd>
                        </span>
                      </div>
                      <div className="shortcut-row">
                        <span>Field Manual</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">?</kbd>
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

                    {/* Inspector Mode Tabs with Icons & Tab Scroll Memory */}
                    <ElasticSegmentedTabs
                      options={[
                        {
                          id: "scene",
                          label: "Script",
                          icon: <IconNote size={13} />,
                          badge: getNodeBeats(selectedNode.data).length,
                        },
                        {
                          id: "media",
                          label: "Media",
                          icon: <IconImage size={13} />,
                        },
                        {
                          id: "choices",
                          label: "Choices",
                          icon: <IconGitBranch size={13} />,
                          badge: (selectedNode.data.choices || []).length,
                        },
                      ]}
                      value={inspectorTab}
                      onChange={handleSelectInspectorTab}
                      ariaLabel="Inspector sections"
                      fullWidth
                    />

                    {/* TAB 1: SCENE & DIALOGUE */}
                    {inspectorTab === "scene" && (
                      <>
                        <div className="inspector-card">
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
                              placeholder="Act II — Evidence Room"
                              value={selectedNode.data.title || ""}
                              onChange={(e) =>
                                updateSelectedNodeData((d) => ({ ...d, title: e.target.value }))
                              }
                            />
                          </label>

                          <div className="field">
                            <span className="field-label">Mood</span>
                            <StudioSelect
                              ariaLabel="Scene mood"
                              value={selectedNode.data.mood || ""}
                              options={MOOD_OPTIONS}
                              placeholder="None"
                              onChange={(nextMood) =>
                                updateSelectedNodeData((d) => ({ ...d, mood: nextMood }))
                              }
                            />
                          </div>
                        </div>

                        <div className="inspector-card">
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
                        </div>

                        <div className="inspector-card">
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
                        </div>
                      </>
                    )}

                    {/* TAB 2: SCENE IMAGE & WORLD METADATA */}
                    {inspectorTab === "media" && (
                      <>
                        <div className="inspector-card">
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
                        </div>

                        <div className="inspector-card">
                          <label className="field">
                            <span className="field-label">Location</span>
                            <input
                              type="text"
                              placeholder="Evidence Room · Vault B"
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
                              placeholder="vault_hum_loop.wav"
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
                              placeholder="Act II, Crossroads, Consequence"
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
                        </div>
                      </>
                    )}

                    {/* TAB 3: BRANCHING CHOICES & CONDITIONS */}
                    {inspectorTab === "choices" && (
                      <div className="inspector-card">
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
                              No choices yet. Without choices, the node flows linearly from its
                              yellow right handle.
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
                                  placeholder="Tag or condition (By the Book, Accomplice)"
                                  value={choice.condition || ""}
                                  onChange={(e) => handleChoiceConditionChange(choice.id, e.target.value)}
                                  style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
                                />
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </PanelReveal>
            </aside>
          </div>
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
