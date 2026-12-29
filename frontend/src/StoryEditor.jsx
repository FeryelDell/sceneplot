import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  MiniMap,
  ViewportPortal,
  addEdge,
  reconnectEdge,
  useNodesState,
  useEdgesState,
  useReactFlowStoreApi,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { apiRequest } from "./api";
import CustomEdge from "./CustomEdge";
import DialogueNode, { NodeKindGlyph } from "./DialogueNode";
import RerouteNode from "./RerouteNode";
import SceneGroupNode from "./SceneGroupNode";
import SceneStudioModal from "./SceneStudioModal";
import MediaPositionPicker from "./MediaPositionPicker";
import { EditorCanvasContext } from "./EditorCanvasContext";
import ThemePicker from "./ThemePicker";
import AccountMenu from "./AccountMenu";
import CanvasDock from "./CanvasDock";
import CastModal from "./CastModal";
import ScriptImportModal from "./ScriptImportModal";
import MobileStoryDraft from "./MobileStoryDraft";
import { normalizeSpeakerKey } from "./scriptImporter";
import { compressImageToDataUrl } from "./imageUtils";
import {
  GROUP_FRAME_COLORS,
  autoLayoutStoryboard,
  estimateNodeHeight,
} from "./layoutUtils";
import BeatListEditor from "./BeatListEditor";
import { createBeat, getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import { createBlankStarterGraph, createDemoGraph } from "./demoScript";
import {
  BrandMark,
  IconArrowLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsDownUp,
  IconChevronsUpDown,
  IconCopy,
  IconDownload,
  IconExpandStudio,
  IconFileImport,
  IconFileText,
  IconFrame,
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

const WIRE_COLOR_PRESETS = [
  { id: "default", label: "Default", hint: "Theme neutral", value: "" },
  { id: "amber", label: "Amber", hint: "Main path", value: "#F0B94B" },
  { id: "crimson", label: "Crimson", hint: "Danger / Lockout", value: "#E05263" },
  { id: "emerald", label: "Emerald", hint: "Reward / Safe", value: "#4EA89B" },
  { id: "slate", label: "Slate-Blue", hint: "Investigation / Lore", value: "#7EA6F6" },
  { id: "violet", label: "Violet", hint: "Secret / Hidden", value: "#9D7BFF" },
  { id: "coral", label: "Coral", hint: "Timed / Urgent", value: "#F07B3F" },
];

const WIRE_STYLES = [
  { id: "solid", label: "Solid" },
  { id: "dashed", label: "Dashed" },
  { id: "flow", label: "Flow" },
];

function resolveWireLineStyle(edge) {
  if (edge?.data?.lineStyle) return edge.data.lineStyle;
  return edge?.animated ? "flow" : "solid";
}

const edgeTypes = {
  default: CustomEdge,
  smoothstep: CustomEdge,
  straight: CustomEdge,
  story: CustomEdge,
};

function toChangeList(changes) {
  if (!changes) return [];
  if (Array.isArray(changes)) return changes;
  if (typeof changes.toArray === "function") return changes.toArray();
  return Array.from(changes);
}

function getNodeHandleOffset(node, handleType, handleId, internalNode = null) {
  if (!node) return { x: 0, y: 0 };
  if (node.type === "reroute") return { x: 14, y: 14 };

  const boundsList =
    handleType === "source"
      ? internalNode?.internals?.handleBounds?.source
      : internalNode?.internals?.handleBounds?.target;
  if (Array.isArray(boundsList) && boundsList.length > 0) {
    const matched = handleId
      ? boundsList.find((h) => h.id === handleId) || boundsList[0]
      : boundsList[0];
    if (matched && typeof matched.y === "number") {
      return {
        x: (matched.x || 0) + (matched.width || 0) / 2,
        y: matched.y + (matched.height || 0) / 2,
      };
    }
  }

  const w = node.measured?.width || 320;
  const h = node.measured?.height || estimateNodeHeight(node);
  const x = handleType === "source" ? w : 0;

  if (handleType === "source" && handleId) {
    const choices = node.data?.choices || [];
    const cIdx = choices.findIndex((c) => c.id === handleId);
    if (cIdx >= 0) {
      const bottomReserve = choices.length * 44 + 24;
      return { x, y: Math.max(40, h - bottomReserve + cIdx * 44 + 22) };
    }
  }

  return { x, y: h / 2 };
}

function NodesStoreBridge({ storeRef }) {
  const storeApi = useReactFlowStoreApi();
  useEffect(() => {
    storeRef.current = storeApi?.nodesStore || null;
    return () => {
      storeRef.current = null;
    };
  }, [storeApi, storeRef]);
  return null;
}

/**
 * Bulletproof watchdog mounted inside <ReactFlow> that clears any stuck/ghost marquee selection
 * if pointer release happens outside the pane, over floating controls, on blur, or with no buttons held.
 */
function MarqueeSelectionWatchdog() {
  const storeApi = useReactFlowStoreApi();
  const optionsStore = storeApi?.optionsStore;
  const selectionStore = storeApi?.selectionStore;

  useEffect(() => {
    if (!optionsStore || !selectionStore) return;

    function clearIfStuck() {
      const optState = typeof optionsStore.getState === "function" ? optionsStore.getState() : null;
      const selState = typeof selectionStore.getState === "function" ? selectionStore.getState() : null;
      const isActive = Boolean(optState && "userSelectionActive" in optState && optState.userSelectionActive);
      const hasRect = Boolean(selState && "userSelectionRect" in selState && selState.userSelectionRect);
      if (isActive && typeof optionsStore.setState === "function") {
        optionsStore.setState({ userSelectionActive: false });
      }
      if (hasRect && typeof selectionStore.setState === "function") {
        selectionStore.setState({ userSelectionRect: null });
      }
    }

    function onPointerMove(e) {
      if (e.buttons === 0) {
        clearIfStuck();
      }
    }

    function onKeyDown(e) {
      if (e.key === "Escape") {
        clearIfStuck();
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        clearIfStuck();
      }
    }

    window.addEventListener("pointerup", clearIfStuck);
    window.addEventListener("mouseup", clearIfStuck);
    window.addEventListener("pointercancel", clearIfStuck);
    window.addEventListener("blur", clearIfStuck);
    window.addEventListener("contextmenu", clearIfStuck);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pointerup", clearIfStuck);
      window.removeEventListener("mouseup", clearIfStuck);
      window.removeEventListener("pointercancel", clearIfStuck);
      window.removeEventListener("blur", clearIfStuck);
      window.removeEventListener("contextmenu", clearIfStuck);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [optionsStore, selectionStore]);

  return null;
}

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

const nodeTypes = {
  dialogue: DialogueNode,
  reroute: RerouteNode,
  sceneGroup: SceneGroupNode,
};

const EMPTY_MATCH_IDS = [];
const EMPTY_MATCH_SET = new Set();
const SNAP_GRID = [24, 24];
const MULTI_SELECT_KEYS = ["Shift", "Meta", "Control"];
const PAN_ON_DRAG_MIDDLE = [1];

function getMinimapNodeColor(n) {
  if (n.type === "sceneGroup") return "color-mix(in srgb, var(--accent) 16%, transparent)";
  if (n.type === "reroute") return "color-mix(in srgb, var(--text-muted) 55%, transparent)";
  const kind = n.data?.kind || "dialogue";
  if (kind === "narration") return "var(--kind-narration)";
  if (kind === "action") return "var(--kind-action)";
  if (kind === "ending") return "var(--kind-ending)";
  return "var(--kind-dialogue)";
}

function cleanEdgePayloadData(data) {
  const clean = {};
  if (data?.color) clean.color = data.color;
  if (data?.lineStyle) clean.lineStyle = data.lineStyle;
  return clean;
}

function healEdgesForRemovedReroutes(removedIdSet, allNodes, currentEdges) {
  const rerouteIds = new Set(
    allNodes
      .filter((n) => n.type === "reroute" && removedIdSet.has(n.id))
      .map((n) => n.id)
  );
  if (rerouteIds.size === 0) {
    return currentEdges.filter(
      (e) => !removedIdSet.has(e.source) && !removedIdSet.has(e.target)
    );
  }

  let workingEdges = [...currentEdges];
  const stamp = Date.now().toString(36);
  let healSeq = 0;

  for (const rId of rerouteIds) {
    const incoming = workingEdges.filter((e) => e.target === rId);
    const outgoing = workingEdges.filter((e) => e.source === rId);
    const remaining = workingEdges.filter((e) => e.source !== rId && e.target !== rId);

    const existingSigs = new Set(
      remaining.map((e) => `${e.source}|${e.sourceHandle || ""}|${e.target}`)
    );

    const healed = [];
    for (const inE of incoming) {
      for (const outE of outgoing) {
        if (inE.source === outE.target) continue;
        const sig = `${inE.source}|${inE.sourceHandle || ""}|${outE.target}`;
        if (existingSigs.has(sig)) continue;
        existingSigs.add(sig);
        healSeq += 1;

        const mergedData = {
          ...cleanEdgePayloadData(outE.data),
          ...cleanEdgePayloadData(inE.data),
        };
        const mergedLabel = (inE.label || outE.label || "").trim();

        healed.push({
          id: `edge-heal-${stamp}-${healSeq}`,
          source: inE.source,
          ...(inE.sourceHandle ? { sourceHandle: inE.sourceHandle } : {}),
          target: outE.target,
          ...(inE.type || outE.type ? { type: inE.type || outE.type } : {}),
          ...(mergedLabel ? { label: mergedLabel } : {}),
          animated: inE.animated !== undefined ? Boolean(inE.animated) : Boolean(outE.animated),
          ...(Object.keys(mergedData).length > 0 ? { data: mergedData } : {}),
        });
      }
    }
    workingEdges = [...remaining, ...healed];
  }

  return workingEdges.filter(
    (e) => !removedIdSet.has(e.source) && !removedIdSet.has(e.target)
  );
}

const NODE_KINDS = [
  { id: "dialogue", label: "Dialogue" },
  { id: "narration", label: "Narration" },
  { id: "action", label: "Action" },
  { id: "ending", label: "Ending" },
];

// BFS graph traversal strictly from topology key (never runs on node position/selection drag)
function computeGraphVisibilityFromKey(topologyKey) {
  const [nodesPart = "", edgesPart = ""] = topologyKey.split("\x1e");
  const nodeEntries = nodesPart
    ? nodesPart.split("\n").map((line) => {
        const [id, isReroute, isCollapsed] = line.split("\t");
        return { id, isReroute: isReroute === "1", collapsed: isCollapsed === "1" };
      })
    : [];
  const edgeEntries = edgesPart
    ? edgesPart.split("\n").map((line) => {
        const [id, source, target] = line.split("\t");
        return { id, source, target };
      })
    : [];

  const childrenByParent = new Map();
  const incomingCount = new Map();
  const rerouteIdSet = new Set();
  const collapsedSet = new Set();

  for (const n of nodeEntries) {
    childrenByParent.set(n.id, []);
    incomingCount.set(n.id, 0);
    if (n.isReroute) rerouteIdSet.add(n.id);
    if (n.collapsed) collapsedSet.add(n.id);
  }

  for (const e of edgeEntries) {
    if (childrenByParent.has(e.source) && incomingCount.has(e.target)) {
      childrenByParent.get(e.source).push(e.target);
      incomingCount.set(e.target, incomingCount.get(e.target) + 1);
    }
  }

  // 1. Count unique downstream scene descendants per node (excluding reroute joints for clean "Collapse (N)" badges)
  const descendantCounts = new Map();
  for (const startNode of nodeEntries) {
    if (rerouteIdSet.has(startNode.id)) {
      descendantCounts.set(startNode.id, 0);
      continue;
    }
    const visited = new Set();
    const queue = [...(childrenByParent.get(startNode.id) || [])];
    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === startNode.id || visited.has(curr)) continue;
      visited.add(curr);
      (childrenByParent.get(curr) || []).forEach((next) => queue.push(next));
    }
    let sceneCount = 0;
    visited.forEach((id) => {
      if (!rerouteIdSet.has(id)) sceneCount += 1;
    });
    descendantCounts.set(startNode.id, sceneCount);
  }

  // 2. Walk from root nodes (0 incoming edges) and stop at any collapsed node
  const hiddenNodeIds = new Set();
  const hiddenEdgeIds = new Set();

  if (collapsedSet.size > 0) {
    const visible = new Set();
    const queue = [];

    for (const n of nodeEntries) {
      if ((incomingCount.get(n.id) || 0) === 0) {
        visible.add(n.id);
        queue.push(n.id);
      }
    }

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

    for (const n of nodeEntries) {
      if (!visible.has(n.id)) hiddenNodeIds.add(n.id);
    }

    for (const e of edgeEntries) {
      if (hiddenNodeIds.has(e.source) || hiddenNodeIds.has(e.target) || collapsedSet.has(e.source)) {
        hiddenEdgeIds.add(e.id);
      }
    }
  }

  return { hiddenNodeIds, hiddenEdgeIds, descendantCounts };
}

function normalizeNodeList(rawNodes) {
  return rawNodes.map((n) => {
    if (n.type === "reroute") {
      return {
        ...n,
        type: "reroute",
        data: {
          color: n.data?.color ?? "",
        },
      };
    }
    if (n.type === "sceneGroup") {
      const gw = Math.max(240, Math.round(n.data?.width || 440));
      const gh = Math.max(180, Math.round(n.data?.height || 320));
      return {
        ...n,
        type: "sceneGroup",
        zIndex: -10,
        dragHandle: ".scene-group-header",
        selectable: true,
        initialWidth: gw,
        initialHeight: gh,
        data: {
          title: n.data?.title || "Scene Group",
          groupKey: n.data?.groupKey || "",
          color: n.data?.color || "#F0B94B",
          width: gw,
          height: gh,
          sceneCount: n.data?.sceneCount || 0,
          branchCount: n.data?.branchCount || 0,
        },
      };
    }
    const beats = getNodeBeats(n.data);
    return {
      ...n,
      type: "dialogue",
      initialWidth: 320,
      data: {
        kind: n.data?.kind ?? "dialogue",
        title: n.data?.title ?? "",
        speaker: getNodeLeadSpeaker({ ...n.data, beats }),
        characterId: n.data?.characterId ?? "",
        mood: n.data?.mood ?? "",
        location: n.data?.location ?? "",
        audioCue: n.data?.audioCue ?? "",
        image: n.data?.image ?? "",
        ...(n.data?.imagePosition ? { imagePosition: n.data.imagePosition } : {}),
        tags: Array.isArray(n.data?.tags) ? n.data.tags : [],
        notes: n.data?.notes ?? "",
        collapsed: Boolean(n.data?.collapsed),
        beats,
        choices: n.data?.choices ?? [],
        ...(n.data?.groupKey ? { groupKey: n.data.groupKey } : {}),
        ...(n.data?.groupLabel ? { groupLabel: n.data.groupLabel } : {}),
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

function StoryEditor({
  project,
  isLoading = false,
  isGuest,
  user = null,
  token,
  onOpenGuide,
  onBack,
  onGoHome,
  onLogout,
  onLogoutAll,
  onProjectSaved,
}) {
  const initialGraph = useMemo(
    () => resolveInitialGraph(project, isGuest),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialGraph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialGraph.edges);
  const isDraggingRef = useRef(false);
  const [isDraggingNode, setIsDraggingNode] = useState(false);
  const [derivedNodes, setDerivedNodes] = useState(nodes);
  if (!isDraggingNode && derivedNodes !== nodes) {
    setDerivedNodes(nodes);
  }
  const [cast, setCast] = useState(initialGraph.cast);
  const [storyTitle, setStoryTitle] = useState(project.title || "Untitled story");

  const [castOpen, setCastOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [studioNodeId, setStudioNodeId] = useState(null);
  const [rfInstance, setRfInstance] = useState(null);
  const [hydratedKey, setHydratedKey] = useState(null);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [isSpacePanning, setIsSpacePanning] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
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
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 767px)").matches
      : false
  );
  const [mobileViewMode, setMobileViewMode] = useState("draft"); // "draft" | "canvas"
  const [searchOpen, setSearchOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [undoKick, setUndoKick] = useState(0);
  const [redoKick, setRedoKick] = useState(0);
  const [canvasQuery, setCanvasQuery] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const addMenuContainerRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const groupDragRef = useRef(null);
  const magneticSnapRef = useRef(null);
  const alignGuideRef = useRef(null);
  const nodesStoreRef = useRef(null);
  const inspectorPaneRef = useRef(null);
  const tabScrollMapRef = useRef({});
  const editTickRef = useRef(0);
  const saveResetTimerRef = useRef(null);
  const wasLoadingRef = useRef(isLoading);
  const clipboardFallbackRef = useRef(null);
  const pasteCascadeRef = useRef({ sig: "", count: 0 });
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

  // Responsive Mobile Draft Mode listener (< 768px defaults to vertical Draft Mode)
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    function handleMediaChange(e) {
      setIsMobileViewport(e.matches);
      if (e.matches) {
        setMobileViewMode("draft");
      } else {
        setTimeout(() => {
          rfInstance?.fitView({ padding: 0.2, duration: 240 });
        }, 80);
      }
    }
    mq.addEventListener("change", handleMediaChange);
    return () => mq.removeEventListener("change", handleMediaChange);
  }, [rfInstance]);

  // Fit 2D canvas whenever switching from Mobile Draft Mode to 2D Map
  useEffect(() => {
    if (isMobileViewport && mobileViewMode === "canvas" && rfInstance) {
      const timer = setTimeout(() => {
        rfInstance.fitView({ padding: 0.18, duration: 220 });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isMobileViewport, mobileViewMode, rfInstance]);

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

  const handleSelectionChange = useCallback(({ nodes: selNodes = [], edges: selEdges = [] } = {}) => {
    const visibleSelNodes = (Array.isArray(selNodes) ? selNodes : []).filter((n) => !n.hidden);
    const visibleSelEdges = (Array.isArray(selEdges) ? selEdges : []).filter((e) => !e.hidden);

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

  const handleNodesChangeWrapped = useCallback(
    (changes) => {
      const changeList = toChangeList(changes);
      const removedIds = changeList
        .filter((c) => c?.type === "remove")
        .map((c) => c.id);
      if (removedIds.length > 0) {
        const currentNodes = latestRef.current.nodes || [];
        const removedSet = new Set(removedIds);
        const hasRerouteRemoval = currentNodes.some(
          (n) => n.type === "reroute" && removedSet.has(n.id)
        );
        if (hasRerouteRemoval) {
          setEdges((prev) => healEdgesForRemovedReroutes(removedSet, currentNodes, prev));
        }
        setSelectedNodeId((prev) => (prev && removedSet.has(prev) ? null : prev));
        setSelectedNodeIds((prev) =>
          prev.some((id) => removedSet.has(id)) ? prev.filter((id) => !removedSet.has(id)) : prev
        );
        setStudioNodeId((prev) => (prev && removedSet.has(prev) ? null : prev));
      }
      onNodesChange(changes);
      const hasMutation = changeList.some(
        (c) => c?.type === "remove" || (c?.type === "position" && c.dragging === false)
      );
      if (hasMutation) {
        markDirty("Unsaved changes");
      }
    },
    [onNodesChange, setEdges, markDirty]
  );

  const handleEdgesChangeWrapped = useCallback(
    (changes) => {
      const changeList = toChangeList(changes);
      const removedEdgeIds = changeList
        .filter((c) => c?.type === "remove")
        .map((c) => c.id);
      if (removedEdgeIds.length > 0) {
        const removedSet = new Set(removedEdgeIds);
        setSelectedEdgeId((prev) => (prev && removedSet.has(prev) ? null : prev));
      }
      onEdgesChange(changes);
      const hasMutation = removedEdgeIds.length > 0;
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
    () => derivedNodes.some((n) => Boolean(n.data?.collapsed)),
    [derivedNodes]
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
    const { nodes: arrangedNodes, edges: arrangedEdges } = autoLayoutStoryboard(nodes, edges, {
      createGroups: false,
    });
    setNodes(arrangedNodes);
    setEdges(arrangedEdges);
    markDirty("Storyboard arranged");
    setTimeout(() => {
      rfInstance?.fitView({ padding: 0.18, duration: 300 });
    }, 40);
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

  function handleImportScript({ nodes: importedNodes, edges: importedEdges, cast: importedCast, stats, mode }) {
    pushHistory();

    const existingByKey = new Map(
      cast.map((c) => [normalizeSpeakerKey(c.name), c])
    );
    const charIdRemap = new Map();
    const resolvedImportCast = [];
    const newOnlyCast = [];

    for (const impChar of importedCast || []) {
      const key = normalizeSpeakerKey(impChar.name);
      const match = existingByKey.get(key);
      if (match) {
        charIdRemap.set(impChar.id, match.id);
        resolvedImportCast.push(match);
      } else {
        resolvedImportCast.push(impChar);
        newOnlyCast.push(impChar);
      }
    }

    const remappedNodes = (importedNodes || []).map((n) => {
      if (n.type === "reroute" || n.type === "sceneGroup") {
        return { ...n, selected: false };
      }
      const remappedBeats = getNodeBeats(n.data).map((b) => {
        const nextCharId = b.characterId ? charIdRemap.get(b.characterId) || b.characterId : "";
        return { ...b, characterId: nextCharId };
      });
      const nextNodeCharId = n.data?.characterId
        ? charIdRemap.get(n.data.characterId) || n.data.characterId
        : "";
      return {
        ...n,
        selected: false,
        data: {
          ...n.data,
          characterId: nextNodeCharId,
          beats: remappedBeats,
        },
      };
    });

    const normalizedImportNodes = normalizeNodeList(remappedNodes);
    const safeEdges = Array.isArray(importedEdges) ? importedEdges : [];

    if (mode === "append" && nodes.length > 0) {
      const maxY = Math.max(...nodes.map((n) => n.position?.y || 0));
      const minImportY = Math.min(...normalizedImportNodes.map((n) => n.position?.y || 0));
      const offsetY = Math.round(maxY + 420 - minImportY);
      const shiftedNodes = normalizedImportNodes.map((n) => ({
        ...n,
        position: {
          x: Math.round(n.position?.x || 0),
          y: Math.round((n.position?.y || 0) + offsetY),
        },
      }));

      setCast((prev) => [...prev, ...newOnlyCast]);
      setNodes((prev) => [
        ...prev.map((n) => (n.selected ? { ...n, selected: false } : n)),
        ...shiftedNodes,
      ]);
      setEdges((prev) => [...prev, ...safeEdges]);
    } else {
      setCast(resolvedImportCast);
      setNodes(normalizedImportNodes);
      setEdges(safeEdges);
    }

    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    setImportOpen(false);

    const sceneCount = stats?.sceneCount || normalizedImportNodes.length;
    markDirty(`Imported ${sceneCount} ${sceneCount === 1 ? "scene" : "scenes"}`);

    setTimeout(() => {
      rfInstance?.fitView({ padding: 0.18, duration: 320 });
    }, 60);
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

  function handleUpdateSelectedEdgeData(dataPatch, extraEdgePatch = {}) {
    setEdges((prev) =>
      prev.map((e) =>
        e.id === selectedEdgeId
          ? {
              ...e,
              ...extraEdgePatch,
              data: {
                ...(e.data || {}),
                ...dataPatch,
              },
            }
          : e
      )
    );
    markDirty("Unsaved changes");
  }

  const handleSelectEdgeById = useCallback(
    (edgeId) => {
      setSelectedEdgeId(edgeId);
      setSelectedNodeId(null);
      setSelectedNodeIds([]);
      setNodes((prev) =>
        prev.some((n) => n.selected)
          ? prev.map((n) => (n.selected ? { ...n, selected: false } : n))
          : prev
      );
      setEdges((prev) =>
        prev.map((e) => {
          const shouldSelect = e.id === edgeId;
          return Boolean(e.selected) === shouldSelect ? e : { ...e, selected: shouldSelect };
        })
      );
    },
    [setNodes, setEdges]
  );

  const handleDeleteSelectedEdge = useCallback(() => {
    if (!selectedEdgeId) return;
    pushHistory();
    setEdges((prev) => prev.filter((e) => e.id !== selectedEdgeId));
    setSelectedEdgeId(null);
    markDirty("Wire deleted");
  }, [selectedEdgeId, pushHistory, setEdges, markDirty]);

  const handleInsertRerouteOnEdge = useCallback(
    (edgeId, mouseEvent = null) => {
      const currentNodes = latestRef.current.nodes || [];
      const currentEdges = latestRef.current.edges || [];
      const targetEdge = currentEdges.find((e) => e.id === edgeId);
      if (!targetEdge) return;

      let flowPos = null;
      if (
        mouseEvent &&
        typeof mouseEvent.clientX === "number" &&
        rfInstance?.screenToFlowPosition
      ) {
        const pt = rfInstance.screenToFlowPosition({
          x: mouseEvent.clientX,
          y: mouseEvent.clientY,
        });
        flowPos = { x: Math.round(pt.x - 14), y: Math.round(pt.y - 14) };
      } else {
        const src = currentNodes.find((n) => n.id === targetEdge.source);
        const tgt = currentNodes.find((n) => n.id === targetEdge.target);
        const sx = (src?.position?.x || 0) + (src?.type === "reroute" ? 14 : 320);
        const sy = (src?.position?.y || 0) + (src?.type === "reroute" ? 14 : 110);
        const tx = (tgt?.position?.x || sx + 120) + (tgt?.type === "reroute" ? 14 : 0);
        const ty = (tgt?.position?.y || sy) + (tgt?.type === "reroute" ? 14 : 110);
        flowPos = {
          x: Math.round((sx + tx) / 2 - 14),
          y: Math.round((sy + ty) / 2 - 14),
        };
      }

      pushHistory();
      const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const rerouteId = `reroute-${stamp}`;
      const cleanData = cleanEdgePayloadData(targetEdge.data);

      const rerouteNode = {
        id: rerouteId,
        type: "reroute",
        selected: true,
        position: flowPos,
        data: {
          color: cleanData.color || "",
        },
      };

      const firstSegment = {
        id: `edge-${stamp}-a`,
        source: targetEdge.source,
        ...(targetEdge.sourceHandle ? { sourceHandle: targetEdge.sourceHandle } : {}),
        target: rerouteId,
        ...(targetEdge.type ? { type: targetEdge.type } : {}),
        ...(targetEdge.label ? { label: targetEdge.label } : {}),
        animated: Boolean(targetEdge.animated),
        ...(Object.keys(cleanData).length > 0 ? { data: { ...cleanData } } : {}),
      };

      const secondSegment = {
        id: `edge-${stamp}-b`,
        source: rerouteId,
        target: targetEdge.target,
        ...(targetEdge.type ? { type: targetEdge.type } : {}),
        animated: Boolean(targetEdge.animated),
        ...(Object.keys(cleanData).length > 0 ? { data: { ...cleanData } } : {}),
      };

      setNodes((prev) => [
        ...prev.map((n) => (n.selected ? { ...n, selected: false } : n)),
        rerouteNode,
      ]);
      setEdges((prev) =>
        prev.flatMap((e) =>
          e.id === edgeId
            ? [firstSegment, secondSegment]
            : e.selected
              ? [{ ...e, selected: false }]
              : [e]
        )
      );
      setSelectedNodeId(rerouteId);
      setSelectedNodeIds([rerouteId]);
      setSelectedEdgeId(null);
      markDirty("Elbow joint added");
    },
    [rfInstance, pushHistory, setNodes, setEdges, markDirty]
  );

  function handleUpdateRerouteColor(rerouteId, nextColor) {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === rerouteId ? { ...n, data: { ...(n.data || {}), color: nextColor } } : n
      )
    );
    setEdges((prev) =>
      prev.map((e) =>
        e.source === rerouteId || e.target === rerouteId
          ? { ...e, data: { ...(e.data || {}), color: nextColor } }
          : e
      )
    );
    markDirty("Unsaved changes");
  }

  const handleDeleteGroupFrame = useCallback(
    (groupId) => {
      if (!groupId) return;
      pushHistory();
      setNodes((prev) => prev.filter((n) => n.id !== groupId));
      setSelectedNodeId((prev) => (prev === groupId ? null : prev));
      setSelectedNodeIds((prev) => prev.filter((id) => id !== groupId));
      markDirty("Group frame removed");
    },
    [pushHistory, setNodes, markDirty]
  );

  const handleResizeGroupStart = useCallback(() => {
    canvasWrapRef.current?.classList.add("is-interacting");
    pushHistory();
  }, [pushHistory]);

  const handleResizeGroup = useCallback(
    (groupId, rect) => {
      if (!groupId || !rect) return;
      const shouldSnap = Boolean(latestRef.current.snapToGrid);
      const grid = 24;
      let { x, y, width, height } = rect;

      if (shouldSnap) {
        const dir = rect.dir || "";
        if (dir.includes("w") && typeof rect.anchorRight === "number") {
          const snappedX = Math.round(x / grid) * grid;
          width = Math.max(260, rect.anchorRight - snappedX);
          x = rect.anchorRight - width;
        } else if (dir.includes("e")) {
          width = Math.max(260, Math.round(width / grid) * grid);
        }

        if (dir.includes("n") && typeof rect.anchorBottom === "number") {
          const snappedY = Math.round(y / grid) * grid;
          height = Math.max(180, rect.anchorBottom - snappedY);
          y = rect.anchorBottom - height;
        } else if (dir.includes("s")) {
          height = Math.max(180, Math.round(height / grid) * grid);
        }
      }

      const finalX = Math.round(x);
      const finalY = Math.round(y);
      const finalW = Math.max(260, Math.round(width));
      const finalH = Math.max(180, Math.round(height));

      setNodes((prev) =>
        prev.map((n) =>
          n.id === groupId
            ? {
                ...n,
                position: { x: finalX, y: finalY },
                data: {
                  ...n.data,
                  width: finalW,
                  height: finalH,
                },
              }
            : n
        )
      );
    },
    [setNodes]
  );

  const handleResizeGroupEnd = useCallback(() => {
    canvasWrapRef.current?.classList.remove("is-interacting");
    markDirty("Group frame resized");
  }, [markDirty]);

  function handleAddGroupFrame() {
    pushHistory();
    setAddMenuOpen(false);
    const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const groupId = `group-${stamp}`;
    const existingGroupCount = nodes.filter((n) => n.type === "sceneGroup").length;
    const color = GROUP_FRAME_COLORS[existingGroupCount % GROUP_FRAME_COLORS.length];

    const selectedIdSet = new Set(selectedNodeIds);
    const selectedSceneCards = nodes.filter(
      (n) =>
        selectedIdSet.has(n.id) &&
        n.type !== "sceneGroup" &&
        n.type !== "reroute"
    );

    let gx = 60;
    let gy = 60;
    let gw = 460;
    let gh = 340;
    let title = `Group ${existingGroupCount + 1}`;
    let sceneCount = 0;
    let branchCount = 0;

    if (selectedSceneCards.length > 0) {
      const minX = Math.min(...selectedSceneCards.map((n) => n.position?.x || 0));
      const minY = Math.min(...selectedSceneCards.map((n) => n.position?.y || 0));
      const maxX = Math.max(...selectedSceneCards.map((n) => (n.position?.x || 0) + 320));
      const maxY = Math.max(
        ...selectedSceneCards.map((n) => (n.position?.y || 0) + estimateNodeHeight(n))
      );
      gx = Math.round(minX - 40);
      gy = Math.round(minY - 64);
      gw = Math.round(maxX - minX + 80);
      gh = Math.round(maxY - minY + 104);
      title = selectedSceneCards[0].data?.title || title;
      sceneCount = selectedSceneCards.length;
      branchCount = selectedSceneCards.filter((n) => (n.data?.choices?.length || 0) > 0).length;
    } else if (rfInstance?.screenToFlowPosition) {
      const center = rfInstance.screenToFlowPosition({
        x: window.innerWidth * 0.42,
        y: window.innerHeight * 0.48,
      });
      gx = Math.round(center.x - gw / 2);
      gy = Math.round(center.y - gh / 2);
    }

    const newGroup = {
      id: groupId,
      type: "sceneGroup",
      zIndex: -10,
      dragHandle: ".scene-group-header",
      selectable: true,
      selected: true,
      initialWidth: gw,
      initialHeight: gh,
      position: { x: gx, y: gy },
      data: {
        title,
        groupKey: "",
        color,
        width: gw,
        height: gh,
        sceneCount,
        branchCount,
      },
    };

    setNodes((prev) => [
      newGroup,
      ...prev.map((n) => (n.selected ? { ...n, selected: false } : n)),
    ]);
    setSelectedNodeId(groupId);
    setSelectedNodeIds([groupId]);
    setSelectedEdgeId(null);
    markDirty("Group frame added");
  }

  // Topology-only visibility key gated by derivedNodes so dragging (x, y) triggers ZERO scans or BFS
  const visibilityKey = useMemo(
    () =>
      `${derivedNodes
        .filter((n) => n.type !== "sceneGroup")
        .map((n) => `${n.id}\t${n.type === "reroute" ? 1 : 0}\t${n.data?.collapsed ? 1 : 0}`)
        .join("\n")}\x1e${edges.map((e) => `${e.id}\t${e.source}\t${e.target}`).join("\n")}`,
    [derivedNodes, edges]
  );

  const { hiddenNodeIds, hiddenEdgeIds, descendantCounts } = useMemo(
    () => computeGraphVisibilityFromKey(visibilityKey),
    [visibilityKey]
  );

  // Canvas search: match scene title, lead speaker, beat speakers/lines, location, mood, or tags (frozen during drag)
  const normalizedQuery = canvasQuery.trim().toLowerCase();
  const hasSearch = normalizedQuery.length > 0;
  const matchingNodeIds = useMemo(() => {
    if (!hasSearch) return EMPTY_MATCH_IDS;
    return derivedNodes
      .filter((n) => {
        if (n.type === "reroute" || n.type === "sceneGroup") return false;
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
  }, [derivedNodes, normalizedQuery, hasSearch]);

  const matchingIdSet = useMemo(
    () => (matchingNodeIds.length === 0 ? EMPTY_MATCH_SET : new Set(matchingNodeIds)),
    [matchingNodeIds]
  );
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
    setNodes((prev) =>
      prev.map((n) => {
        const shouldSelect = n.id === targetId;
        return Boolean(n.selected) === shouldSelect ? n : { ...n, selected: shouldSelect };
      })
    );
  }

  const handleQuickAddConnected = useCallback((parentId, sourceHandle = null) => {
    latestRef.current.quickAddFrom?.(parentId, sourceHandle);
  }, []);

  // Memoized Cast lookup maps + Context value so nodes/edges NEVER need per-frame data cloning
  const { castById, castByName } = useMemo(() => {
    const byId = new Map();
    const byName = new Map();
    for (const c of cast) {
      if (c.id) byId.set(c.id, c);
      const nameKey = (c.name || "").trim().toLowerCase();
      if (nameKey) byName.set(nameKey, c);
    }
    return { castById: byId, castByName: byName };
  }, [cast]);

  // Memoized choice-handle -> wire-color map keyed strictly by edge color signature (never rebuilt on node drag/pan/zoom)
  const choiceWireColorKey = useMemo(() => {
    const parts = [];
    for (const e of edges) {
      if (e.sourceHandle && e.data?.color) {
        parts.push(`${e.source}:${e.sourceHandle}=${e.data.color}`);
      }
    }
    return parts.join("|");
  }, [edges]);

  const choiceWireColors = useMemo(() => {
    const map = new Map();
    if (!choiceWireColorKey) return map;
    for (const entry of choiceWireColorKey.split("|")) {
      const eqIdx = entry.indexOf("=");
      if (eqIdx > 0) {
        map.set(entry.slice(0, eqIdx), entry.slice(eqIdx + 1));
      }
    }
    return map;
  }, [choiceWireColorKey]);

  const canvasContextValue = useMemo(
    () => ({
      cast,
      castById,
      castByName,
      choiceWireColors,
      descendantCounts,
      searchMatchSet: matchingIdSet,
      activeMatchNodeId,
      hasSearch,
      onToggleCollapse: handleToggleCollapse,
      onQuickAddConnected: handleQuickAddConnected,
      onSelectEdge: handleSelectEdgeById,
      onInsertReroute: handleInsertRerouteOnEdge,
      onDeleteGroup: handleDeleteGroupFrame,
      onResizeGroupStart: handleResizeGroupStart,
      onResizeGroup: handleResizeGroup,
      onResizeGroupEnd: handleResizeGroupEnd,
    }),
    [
      cast,
      castById,
      castByName,
      choiceWireColors,
      descendantCounts,
      matchingIdSet,
      activeMatchNodeId,
      hasSearch,
      handleToggleCollapse,
      handleQuickAddConnected,
      handleSelectEdgeById,
      handleInsertRerouteOnEdge,
      handleDeleteGroupFrame,
      handleResizeGroupStart,
      handleResizeGroup,
      handleResizeGroupEnd,
    ]
  );

  // Zero-allocation passthrough when nothing is collapsed; exact === reference preservation for visible nodes
  const displayNodes = useMemo(() => {
    if (hiddenNodeIds.size === 0) return nodes;
    return nodes.map((n) => {
      if (n.type === "sceneGroup") return n;
      const shouldHide = hiddenNodeIds.has(n.id);
      return Boolean(n.hidden) === shouldHide ? n : { ...n, hidden: shouldHide };
    });
  }, [nodes, hiddenNodeIds]);

  const displayEdges = useMemo(() => {
    if (hiddenEdgeIds.size === 0) return edges;
    return edges.map((e) => {
      const shouldHide = hiddenEdgeIds.has(e.id);
      return Boolean(e.hidden) === shouldHide ? e : { ...e, hidden: shouldHide };
    });
  }, [edges, hiddenEdgeIds]);

  const interactEndTimerRef = useRef(null);

  // Zero-re-render DOM class toggle pausing ambient animations during drag / pan / zoom
  const handleInteractionStart = useCallback(() => {
    if (interactEndTimerRef.current) {
      window.clearTimeout(interactEndTimerRef.current);
      interactEndTimerRef.current = null;
    }
    canvasWrapRef.current?.classList.add("is-interacting");
  }, []);

  const handleInteractionEnd = useCallback(() => {
    if (interactEndTimerRef.current) {
      window.clearTimeout(interactEndTimerRef.current);
      interactEndTimerRef.current = null;
    }
    canvasWrapRef.current?.classList.remove("is-interacting");
  }, []);

  // Debounce removing .is-interacting across consecutive scroll-wheel zoom notches
  const handleMoveEnd = useCallback(() => {
    if (interactEndTimerRef.current) {
      window.clearTimeout(interactEndTimerRef.current);
    }
    interactEndTimerRef.current = window.setTimeout(() => {
      interactEndTimerRef.current = null;
      canvasWrapRef.current?.classList.remove("is-interacting");
    }, 180);
  }, []);

  const hideAlignGuide = useCallback(() => {
    const el = alignGuideRef.current;
    if (el) el.style.display = "none";
  }, []);

  const showAlignGuide = useCallback((y, x1, x2) => {
    const el = alignGuideRef.current;
    if (!el) return;
    const left = Math.min(x1, x2);
    const width = Math.max(24, Math.abs(x2 - x1));
    el.style.display = "block";
    el.style.top = `${Math.round(y)}px`;
    el.style.left = `${Math.round(left)}px`;
    el.style.width = `${Math.round(width)}px`;
  }, []);

  const handleNodeDragStart = useCallback(
    (_, draggedNode) => {
      isDraggingRef.current = true;
      setIsDraggingNode(true);
      handleInteractionStart();
      pushHistory();
      hideAlignGuide();
      magneticSnapRef.current = null;

      if (draggedNode?.type === "sceneGroup") {
        const currentNodes = latestRef.current.nodes || [];
        const gx = draggedNode.position?.x || 0;
        const gy = draggedNode.position?.y || 0;
        const gw = draggedNode.data?.width || 440;
        const gh = draggedNode.data?.height || 320;
        const enclosed = new Set();

        for (const n of currentNodes) {
          if (n.type === "sceneGroup" || n.id === draggedNode.id) continue;
          const w = n.type === "reroute" ? 28 : 320;
          const h = n.type === "reroute" ? 28 : estimateNodeHeight(n);
          const cx = (n.position?.x || 0) + w / 2;
          const cy = (n.position?.y || 0) + h / 2;
          if (cx >= gx && cx <= gx + gw && cy >= gy && cy <= gy + gh) {
            enclosed.add(n.id);
          }
        }

        groupDragRef.current = {
          groupId: draggedNode.id,
          lastX: gx,
          lastY: gy,
          childIds: enclosed,
        };
      } else {
        groupDragRef.current = null;

        // Pre-compute connected neighbor handle centers ONCE at drag start for 60 FPS magnetic snap
        const currentNodes = latestRef.current.nodes || [];
        const currentEdges = latestRef.current.edges || [];
        const nodeById = new Map(currentNodes.map((n) => [n.id, n]));
        const nodeLookup = nodesStoreRef.current?.getState?.()?.nodeLookup || null;
        const targets = [];

        for (const e of currentEdges) {
          if (e.source === draggedNode.id && e.target !== draggedNode.id) {
            const tgt = nodeById.get(e.target);
            if (!tgt || tgt.type === "sceneGroup") continue;
            const dragOff = getNodeHandleOffset(
              draggedNode,
              "source",
              e.sourceHandle,
              nodeLookup?.get(draggedNode.id)
            );
            const nbOff = getNodeHandleOffset(tgt, "target", null, nodeLookup?.get(tgt.id));
            const neighborY = (tgt.position?.y || 0) + nbOff.y;
            const neighborX = (tgt.position?.x || 0) + nbOff.x;
            targets.push({
              snapPosY: neighborY - dragOff.y,
              lineY: neighborY,
              neighborX,
              dragOffX: dragOff.x,
            });
          } else if (e.target === draggedNode.id && e.source !== draggedNode.id) {
            const src = nodeById.get(e.source);
            if (!src || src.type === "sceneGroup") continue;
            const dragOff = getNodeHandleOffset(
              draggedNode,
              "target",
              null,
              nodeLookup?.get(draggedNode.id)
            );
            const nbOff = getNodeHandleOffset(
              src,
              "source",
              e.sourceHandle,
              nodeLookup?.get(src.id)
            );
            const neighborY = (src.position?.y || 0) + nbOff.y;
            const neighborX = (src.position?.x || 0) + nbOff.x;
            targets.push({
              snapPosY: neighborY - dragOff.y,
              lineY: neighborY,
              neighborX,
              dragOffX: dragOff.x,
            });
          }
        }

        if (targets.length > 0) {
          magneticSnapRef.current = {
            nodeId: draggedNode.id,
            targets,
            activeSnapY: null,
          };
        }
      }
    },
    [handleInteractionStart, pushHistory, hideAlignGuide]
  );

  const handleNodeDrag = useCallback(
    (event, draggedNode) => {
      const activeGroup = groupDragRef.current;
      if (activeGroup && draggedNode && activeGroup.groupId === draggedNode.id) {
        const nx = draggedNode.position?.x || 0;
        const ny = draggedNode.position?.y || 0;
        const dx = nx - activeGroup.lastX;
        const dy = ny - activeGroup.lastY;
        if (dx === 0 && dy === 0) return;

        activeGroup.lastX = nx;
        activeGroup.lastY = ny;
        if (activeGroup.childIds.size === 0) return;

        setNodes((prev) =>
          prev.map((n) =>
            activeGroup.childIds.has(n.id)
              ? {
                  ...n,
                  position: {
                    x: (n.position?.x || 0) + dx,
                    y: (n.position?.y || 0) + dy,
                  },
                }
              : n
          )
        );
        return;
      }

      // Magnetic Handle Alignment Snap (±14px, Alt bypasses)
      const snapCtx = magneticSnapRef.current;
      if (!snapCtx || !draggedNode || snapCtx.nodeId !== draggedNode.id) return;

      if (event?.altKey) {
        snapCtx.activeSnapY = null;
        hideAlignGuide();
        return;
      }

      const currY = draggedNode.position?.y || 0;
      const currX = draggedNode.position?.x || 0;
      let bestTarget = null;
      let bestDelta = 14.01;

      for (const t of snapCtx.targets) {
        const delta = Math.abs(currY - t.snapPosY);
        if (delta <= 14 && delta < bestDelta) {
          bestDelta = delta;
          bestTarget = t;
        }
      }

      if (bestTarget) {
        const snappedY = Math.round(bestTarget.snapPosY);
        snapCtx.activeSnapY = snappedY;
        showAlignGuide(bestTarget.lineY, currX + bestTarget.dragOffX, bestTarget.neighborX);

        if (Math.abs(currY - snappedY) > 0.25) {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === draggedNode.id
                ? { ...n, position: { x: currX, y: snappedY } }
                : n
            )
          );
        }
      } else {
        snapCtx.activeSnapY = null;
        hideAlignGuide();
      }
    },
    [setNodes, showAlignGuide, hideAlignGuide]
  );

  const handleNodeDragStop = useCallback(
    (_, draggedNode) => {
      const snapCtx = magneticSnapRef.current;
      if (
        snapCtx &&
        draggedNode &&
        snapCtx.nodeId === draggedNode.id &&
        snapCtx.activeSnapY !== null
      ) {
        const lockY = snapCtx.activeSnapY;
        const currX = draggedNode.position?.x || 0;
        setNodes((prev) =>
          prev.map((n) =>
            n.id === draggedNode.id && Math.abs((n.position?.y || 0) - lockY) > 0.25
              ? { ...n, position: { x: currX, y: lockY } }
              : n
          )
        );
      }

      groupDragRef.current = null;
      magneticSnapRef.current = null;
      isDraggingRef.current = false;
      setIsDraggingNode(false);
      hideAlignGuide();
      handleInteractionEnd();
    },
    [setNodes, hideAlignGuide, handleInteractionEnd]
  );

  useEffect(() => {
    function clearInteracting() {
      groupDragRef.current = null;
      magneticSnapRef.current = null;
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsDraggingNode(false);
      }
      hideAlignGuide();
      if (interactEndTimerRef.current) {
        window.clearTimeout(interactEndTimerRef.current);
        interactEndTimerRef.current = null;
      }
      canvasWrapRef.current?.classList.remove("is-interacting");
    }
    window.addEventListener("blur", clearInteracting);
    window.addEventListener("pointerup", clearInteracting);
    return () => {
      if (interactEndTimerRef.current) {
        window.clearTimeout(interactEndTimerRef.current);
        interactEndTimerRef.current = null;
      }
      window.removeEventListener("blur", clearInteracting);
      window.removeEventListener("pointerup", clearInteracting);
    };
  }, [hideAlignGuide]);

  const handleNodeDoubleClick = useCallback(
    (e, node) => {
      if (!node || node.type === "reroute" || node.type === "sceneGroup") return;
      if (e?.target?.closest?.("button, input, textarea, select, .react-flow__handle")) return;
      setSelectedNodeId(node.id);
      setSelectedNodeIds([node.id]);
      setSelectedEdgeId(null);
      setStudioNodeId(node.id);
    },
    []
  );

  const handleNodeClick = useCallback(
    (e, node) => {
      if (e.shiftKey || e.ctrlKey || e.metaKey) return;
      setSelectedNodeId(node.id);
      setSelectedNodeIds([node.id]);
      setSelectedEdgeId(null);
      setNodes((prev) =>
        prev.some((n) => (n.id === node.id ? !n.selected : Boolean(n.selected)))
          ? prev.map((n) => {
              const shouldSelect = n.id === node.id;
              return Boolean(n.selected) === shouldSelect ? n : { ...n, selected: shouldSelect };
            })
          : prev
      );
    },
    [setNodes]
  );

  const handleEdgeClick = useCallback(
    (_, edge) => {
      handleSelectEdgeById(edge.id);
    },
    [handleSelectEdgeById]
  );

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
  }, []);

  const sceneNodeCount = useMemo(
    () => derivedNodes.filter((n) => n.type !== "reroute" && n.type !== "sceneGroup").length,
    [derivedNodes]
  );

  // Scene Studio modal target + adjacent connected Prev/Next scenes (transparently stepping through reroutes)
  const studioNode = useMemo(
    () =>
      studioNodeId
        ? derivedNodes.find(
            (n) => n.id === studioNodeId && n.type !== "reroute" && n.type !== "sceneGroup"
          ) || null
        : null,
    [studioNodeId, derivedNodes]
  );

  const { studioPrevNode, studioNextNode } = useMemo(() => {
    if (!studioNode) return { studioPrevNode: null, studioNextNode: null };
    const nodeById = new Map(derivedNodes.map((n) => [n.id, n]));

    function findConnectedScene(startId, direction) {
      const visited = new Set([startId]);
      const queue = [startId];
      while (queue.length > 0) {
        const curr = queue.shift();
        const stepEdges =
          direction === "prev"
            ? edges.filter((e) => e.target === curr)
            : edges.filter((e) => e.source === curr);
        for (const e of stepEdges) {
          const nextId = direction === "prev" ? e.source : e.target;
          if (visited.has(nextId)) continue;
          visited.add(nextId);
          const candidate = nodeById.get(nextId);
          if (!candidate || candidate.type === "sceneGroup") continue;
          if (candidate.type === "reroute") {
            queue.push(nextId);
          } else {
            return candidate;
          }
        }
      }
      return null;
    }

    return {
      studioPrevNode: findConnectedScene(studioNode.id, "prev"),
      studioNextNode: findConnectedScene(studioNode.id, "next"),
    };
  }, [studioNode, derivedNodes, edges]);

  const selectedNode = useMemo(
    () =>
      selectedNodeId && !hiddenNodeIds.has(selectedNodeId)
        ? derivedNodes.find((n) => n.id === selectedNodeId) || null
        : null,
    [selectedNodeId, hiddenNodeIds, derivedNodes]
  );

  const selectedNodes = useMemo(
    () =>
      selectedNodeIds
        .filter((id) => !hiddenNodeIds.has(id))
        .map((id) => derivedNodes.find((n) => n.id === id))
        .filter(Boolean),
    [selectedNodeIds, hiddenNodeIds, derivedNodes]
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

  const handleConnectStart = useCallback(() => {
    setIsConnecting(true);
  }, []);

  const handleConnectEnd = useCallback(() => {
    setIsConnecting(false);
  }, []);

  const onReconnect = useCallback(
    (oldEdge, newConnection) => {
      pushHistory();
      setEdges((eds) => reconnectEdge(oldEdge, newConnection, eds));
      markDirty("Unsaved changes");
    },
    [pushHistory, setEdges, markDirty]
  );

  function updateNodeDataById(targetId, updater) {
    if (!targetId) return;
    setNodes((prev) =>
      prev.map((node) =>
        node.id === targetId ? { ...node, data: updater(node.data) } : node
      )
    );
    markDirty("Unsaved changes");
  }

  function updateSelectedNodeData(updater) {
    updateNodeDataById(selectedNodeId, updater);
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
      ...prev.map((n) => {
        const shouldUncollapse = n.id === parentId && Boolean(n.data?.collapsed);
        if (!n.selected && !shouldUncollapse) return n;
        return {
          ...n,
          selected: false,
          ...(shouldUncollapse ? { data: { ...n.data, collapsed: false } } : {}),
        };
      }),
      newNode,
    ]);
    setEdges((prev) => [...prev, newEdge]);
    setSelectedNodeId(id);
    setSelectedNodeIds([id]);
    setSelectedEdgeId(null);
    markDirty("Scene added");
  }

  // Always spawn new nodes dead-center in the visible canvas viewport
  function handleAddNode(template = "blank") {
    pushHistory();
    setAddMenuOpen(false);
    const id = `node-${Date.now()}`;

    const rect = canvasWrapRef.current?.getBoundingClientRect();
    const screenX = rect ? rect.left + rect.width / 2 : window.innerWidth * 0.45;
    const screenY = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.5;
    const centerFlow = rfInstance?.screenToFlowPosition
      ? rfInstance.screenToFlowPosition({ x: screenX, y: screenY })
      : { x: 240, y: 180 };

    let x = Math.round(centerFlow.x - 160);
    let y = Math.round(centerFlow.y - 95);

    // Subtle cascade only when tapping N repeatedly at the exact same spot
    while (
      nodes.some(
        (n) =>
          n.type !== "sceneGroup" &&
          Math.abs((n.position?.x || 0) - x) <= 8 &&
          Math.abs((n.position?.y || 0) - y) <= 8
      )
    ) {
      x += 20;
      y += 20;
    }

    const newNode = createTemplateSceneNode(id, x, y, nodes.length + 1, template);
    setNodes((prev) => [
      ...prev.map((n) => (n.selected ? { ...n, selected: false } : n)),
      newNode,
    ]);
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

  function handleAddChoice(targetId = selectedNodeId) {
    const newChoice = { id: `choice-${Date.now()}`, text: "New player choice..." };
    updateNodeDataById(targetId, (d) => ({
      ...d,
      choices: [...(d.choices || []), newChoice],
    }));
  }

  function handleChoiceTextChange(choiceId, text, targetId = selectedNodeId) {
    updateNodeDataById(targetId, (d) => ({
      ...d,
      choices: (d.choices || []).map((c) => (c.id === choiceId ? { ...c, text } : c)),
    }));
  }

  function handleChoiceConditionChange(choiceId, condition, targetId = selectedNodeId) {
    updateNodeDataById(targetId, (d) => ({
      ...d,
      choices: (d.choices || []).map((c) => (c.id === choiceId ? { ...c, condition } : c)),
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

  function handleDeleteChoice(choiceId, targetId = selectedNodeId) {
    updateNodeDataById(targetId, (d) => ({
      ...d,
      choices: (d.choices || []).filter((c) => c.id !== choiceId),
    }));
    setEdges((prev) =>
      prev.filter((e) => !(e.source === targetId && e.sourceHandle === choiceId))
    );
  }

  function handleDeleteNodeById(targetId) {
    if (!targetId) return;
    pushHistory();
    const targetNode = nodes.find((n) => n.id === targetId);
    const removedSet = new Set([targetId]);
    setNodes((prev) => prev.filter((n) => n.id !== targetId));
    setEdges((prev) => healEdgesForRemovedReroutes(removedSet, nodes, prev));
    setSelectedNodeId((prev) => (prev === targetId ? null : prev));
    setSelectedNodeIds((prev) => prev.filter((id) => id !== targetId));
    setStudioNodeId((prev) => (prev === targetId ? null : prev));
    markDirty(targetNode?.type === "reroute" ? "Wire healed" : "Scene deleted");
  }

  function handleSelectNodeFromDraft(nodeId) {
    setSelectedNodeId(nodeId);
    setSelectedNodeIds(nodeId ? [nodeId] : []);
    setSelectedEdgeId(null);
    setNodes((prev) =>
      prev.some((n) => (n.id === nodeId ? !n.selected : Boolean(n.selected)))
        ? prev.map((n) => {
            const shouldSelect = n.id === nodeId;
            return Boolean(n.selected) === shouldSelect ? n : { ...n, selected: shouldSelect };
          })
        : prev
    );
  }

  // Mobile Draft Mode: "+ Quick Beat" with clean horizontal PC coordinates (parent.x + 380, collision-free y)
  function handleMobileQuickAddBeat(afterNodeId = null) {
    pushHistory();
    const id = `node-${Date.now()}`;
    const sceneOnlyNodes = nodes.filter((n) => n.type !== "sceneGroup" && n.type !== "reroute");
    const parentNode = afterNodeId ? sceneOnlyNodes.find((n) => n.id === afterNodeId) || null : null;

    let targetX = 80;
    let targetY = 80;
    let sourceHandle;

    if (parentNode) {
      const outgoingEdges = edges.filter((e) => e.source === parentNode.id);
      const siblingNodes = outgoingEdges
        .map((e) => sceneOnlyNodes.find((n) => n.id === e.target))
        .filter(Boolean);

      targetX = Math.round((parentNode.position?.x || 0) + 380);
      const preferredY =
        siblingNodes.length > 0
          ? Math.max(...siblingNodes.map((n) => n.position?.y || 0)) + 340
          : parentNode.position?.y || 80;
      targetY = findNonOverlappingY(targetX, preferredY, sceneOnlyNodes, 340);

      const choices = parentNode.data?.choices || [];
      if (choices.length > 0) {
        const usedHandles = new Set(outgoingEdges.map((e) => e.sourceHandle).filter(Boolean));
        const freeChoice = choices.find((c) => !usedHandles.has(c.id));
        if (freeChoice) {
          sourceHandle = freeChoice.id;
        }
      }
    }

    const newNode = createTemplateSceneNode(id, targetX, targetY, sceneOnlyNodes.length + 1, "blank");

    setNodes((prev) => [
      ...prev.map((n) => {
        const shouldUncollapse = parentNode && n.id === parentNode.id && Boolean(n.data?.collapsed);
        if (!n.selected && !shouldUncollapse) return n;
        return {
          ...n,
          selected: false,
          ...(shouldUncollapse ? { data: { ...n.data, collapsed: false } } : {}),
        };
      }),
      newNode,
    ]);

    if (parentNode) {
      const newEdge = {
        id: `edge-${parentNode.id}-${id}`,
        source: parentNode.id,
        ...(sourceHandle ? { sourceHandle } : {}),
        target: id,
        animated: true,
      };
      setEdges((prev) => [...prev, newEdge]);
    }

    setSelectedNodeId(id);
    setSelectedNodeIds([id]);
    setSelectedEdgeId(null);
    markDirty("Beat added");
    return id;
  }

  // Mobile Draft Mode: "+ Branch Choice" — adds a choice on parent card + spawns wired horizontal PC beat
  function handleMobileAddBranchChoice(parentNodeId) {
    const sceneOnlyNodes = nodes.filter((n) => n.type !== "sceneGroup" && n.type !== "reroute");
    const parentNode = sceneOnlyNodes.find((n) => n.id === parentNodeId);
    if (!parentNode) return null;

    pushHistory();
    const stamp = Date.now();
    const choiceId = `choice-${stamp}`;
    const newNodeId = `node-${stamp}-b`;
    const outgoingEdges = edges.filter((e) => e.source === parentNodeId);
    const siblingNodes = outgoingEdges
      .map((e) => sceneOnlyNodes.find((n) => n.id === e.target))
      .filter(Boolean);

    const targetX = Math.round((parentNode.position?.x || 0) + 380);
    const preferredY =
      siblingNodes.length > 0
        ? Math.max(...siblingNodes.map((n) => n.position?.y || 0)) + 340
        : parentNode.position?.y || 80;
    const targetY = findNonOverlappingY(targetX, preferredY, sceneOnlyNodes, 340);

    const existingChoicesCount = (parentNode.data?.choices || []).length;
    const newChoice = {
      id: choiceId,
      text: `Choice ${existingChoicesCount + 1}`,
    };

    const newNode = createTemplateSceneNode(
      newNodeId,
      targetX,
      targetY,
      sceneOnlyNodes.length + 1,
      "blank"
    );

    const newEdge = {
      id: `edge-${parentNodeId}-${choiceId}-${newNodeId}`,
      source: parentNodeId,
      sourceHandle: choiceId,
      target: newNodeId,
      animated: true,
    };

    setNodes((prev) => [
      ...prev.map((n) => {
        if (n.id === parentNodeId) {
          return {
            ...n,
            selected: false,
            data: {
              ...n.data,
              collapsed: false,
              choices: [...(n.data?.choices || []), newChoice],
            },
          };
        }
        return n.selected ? { ...n, selected: false } : n;
      }),
      newNode,
    ]);
    setEdges((prev) => [...prev, newEdge]);
    setSelectedNodeId(newNodeId);
    setSelectedNodeIds([newNodeId]);
    setSelectedEdgeId(null);
    markDirty("Branch choice added");
    return newNodeId;
  }

  function handleMobileSpawnSceneForChoice(parentNodeId, choiceId) {
    const sceneOnlyNodes = nodes.filter((n) => n.type !== "sceneGroup" && n.type !== "reroute");
    const parentNode = sceneOnlyNodes.find((n) => n.id === parentNodeId);
    if (!parentNode) return null;

    pushHistory();
    const newNodeId = `node-${Date.now()}`;
    const outgoingEdges = edges.filter((e) => e.source === parentNodeId);
    const siblingNodes = outgoingEdges
      .map((e) => sceneOnlyNodes.find((n) => n.id === e.target))
      .filter(Boolean);

    const targetX = Math.round((parentNode.position?.x || 0) + 380);
    const preferredY =
      siblingNodes.length > 0
        ? Math.max(...siblingNodes.map((n) => n.position?.y || 0)) + 340
        : parentNode.position?.y || 80;
    const targetY = findNonOverlappingY(targetX, preferredY, sceneOnlyNodes, 340);

    const newNode = createTemplateSceneNode(
      newNodeId,
      targetX,
      targetY,
      sceneOnlyNodes.length + 1,
      "blank"
    );
    const newEdge = {
      id: `edge-${parentNodeId}-${choiceId}-${newNodeId}`,
      source: parentNodeId,
      sourceHandle: choiceId,
      target: newNodeId,
      animated: true,
    };

    setNodes((prev) => [
      ...prev.map((n) => (n.selected ? { ...n, selected: false } : n)),
      newNode,
    ]);
    setEdges((prev) => [
      ...prev.filter((e) => !(e.source === parentNodeId && e.sourceHandle === choiceId)),
      newEdge,
    ]);
    setSelectedNodeId(newNodeId);
    setSelectedNodeIds([newNodeId]);
    setSelectedEdgeId(null);
    markDirty("Linked scene created");
    return newNodeId;
  }

  function handleMobileLinkChoiceToTarget(sourceNodeId, choiceId, targetNodeId) {
    pushHistory();
    setEdges((prev) => {
      const withoutOld = prev.filter(
        (e) => !(e.source === sourceNodeId && e.sourceHandle === choiceId)
      );
      if (!targetNodeId) return withoutOld;
      return [
        ...withoutOld,
        {
          id: `edge-${sourceNodeId}-${choiceId}-${targetNodeId}-${Date.now()}`,
          source: sourceNodeId,
          sourceHandle: choiceId,
          target: targetNodeId,
          animated: true,
        },
      ];
    });
    markDirty(targetNodeId ? "Choice linked" : "Choice unlinked");
  }

  function handleDeleteNode() {
    if (!selectedNodeId) return;
    handleDeleteNodeById(selectedNodeId);
  }

  function handleDeleteSelectedNodes() {
    if (selectedNodeIds.length === 0) return;
    pushHistory();
    const toDelete = new Set(selectedNodeIds);
    const allReroutes = selectedNodeIds.every(
      (id) => nodes.find((n) => n.id === id)?.type === "reroute"
    );
    setNodes((prev) => prev.filter((n) => !toDelete.has(n.id)));
    setEdges((prev) => healEdgesForRemovedReroutes(toDelete, nodes, prev));
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    markDirty(
      allReroutes
        ? "Wire healed"
        : `Deleted ${toDelete.size} ${toDelete.size === 1 ? "scene" : "scenes"}`
    );
  }

  // --- n8n-style JSON Clipboard Copy, Paste & Select-All ---
  function buildClipboardPayload(targetNodes) {
    const nodeIdSet = new Set(targetNodes.map((n) => n.id));
    const cleanedNodes = targetNodes.map((n) => {
      if (n.type === "reroute") {
        return {
          id: n.id,
          type: "reroute",
          position: {
            x: Math.round(n.position?.x || 0),
            y: Math.round(n.position?.y || 0),
          },
          data: {
            color: n.data?.color || "",
          },
        };
      }
      if (n.type === "sceneGroup") {
        return {
          id: n.id,
          type: "sceneGroup",
          zIndex: -10,
          dragHandle: ".scene-group-header",
          position: {
            x: Math.round(n.position?.x || 0),
            y: Math.round(n.position?.y || 0),
          },
          data: {
            title: n.data?.title || "Scene Group",
            groupKey: n.data?.groupKey || "",
            color: n.data?.color || "#F0B94B",
            width: Math.round(n.data?.width || 440),
            height: Math.round(n.data?.height || 320),
            sceneCount: n.data?.sceneCount || 0,
            branchCount: n.data?.branchCount || 0,
          },
        };
      }
      const beats = getNodeBeats(n.data).map((b) => ({
        id: b.id,
        type: b.type || "dialogue",
        speaker: b.speaker || "",
        characterId: b.characterId || "",
        delivery: b.delivery || "",
        text: b.text || "",
      }));
      return {
        id: n.id,
        type: "dialogue",
        position: {
          x: Math.round(n.position?.x || 0),
          y: Math.round(n.position?.y || 0),
        },
        data: {
          kind: n.data?.kind ?? "dialogue",
          title: n.data?.title ?? "",
          speaker: getNodeLeadSpeaker({ ...n.data, beats }),
          characterId: n.data?.characterId ?? "",
          mood: n.data?.mood ?? "",
          location: n.data?.location ?? "",
          audioCue: n.data?.audioCue ?? "",
          image: n.data?.image ?? "",
          ...(n.data?.imagePosition ? { imagePosition: n.data.imagePosition } : {}),
          tags: Array.isArray(n.data?.tags) ? [...n.data.tags] : [],
          notes: n.data?.notes ?? "",
          collapsed: Boolean(n.data?.collapsed),
          beats,
          choices: Array.isArray(n.data?.choices)
            ? n.data.choices.map((c) => ({
                id: c.id,
                text: c.text || "",
                ...(c.condition ? { condition: c.condition } : {}),
              }))
            : [],
        },
      };
    });

    const cleanedEdges = edges
      .filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target))
      .map((e) => {
        const cleanData = {};
        if (e.data?.color) cleanData.color = e.data.color;
        if (e.data?.lineStyle) cleanData.lineStyle = e.data.lineStyle;
        return {
          id: e.id,
          source: e.source,
          ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
          target: e.target,
          ...(e.type ? { type: e.type } : {}),
          ...(e.label ? { label: e.label } : {}),
          ...(e.animated !== undefined ? { animated: Boolean(e.animated) } : {}),
          ...(Object.keys(cleanData).length > 0 ? { data: cleanData } : {}),
        };
      });

    // Include only cast entries referenced by the copied nodes (by characterId or lowercase speaker name)
    const referencedCharIds = new Set();
    const referencedNames = new Set();
    cleanedNodes.forEach((n) => {
      if (n.type === "reroute" || n.type === "sceneGroup") return;
      if (n.data.characterId) referencedCharIds.add(n.data.characterId);
      if (n.data.speaker) referencedNames.add(n.data.speaker.trim().toLowerCase());
      n.data.beats.forEach((b) => {
        if (b.characterId) referencedCharIds.add(b.characterId);
        if (b.speaker) referencedNames.add(b.speaker.trim().toLowerCase());
      });
    });

    const referencedCast = cast
      .filter(
        (c) =>
          referencedCharIds.has(c.id) ||
          referencedNames.has((c.name || "").trim().toLowerCase())
      )
      .map((c) => ({
        id: c.id,
        name: c.name || "",
        role: c.role || "",
        color: c.color || "",
        avatar: c.avatar || "",
        bio: c.bio || "",
      }));

    return {
      format: "sceneplot-clipboard",
      version: 1,
      nodes: cleanedNodes,
      edges: cleanedEdges,
      cast: referencedCast,
    };
  }

  function handleSelectAllVisibleNodes() {
    const visibleIds = nodes.filter((n) => !hiddenNodeIds.has(n.id)).map((n) => n.id);
    if (visibleIds.length === 0) return;
    const visibleSet = new Set(visibleIds);
    setNodes((prev) => prev.map((n) => ({ ...n, selected: visibleSet.has(n.id) })));
    setEdges((prev) => prev.map((e) => (e.selected ? { ...e, selected: false } : e)));
    setSelectedNodeIds(visibleIds);
    setSelectedNodeId(visibleIds.length === 1 ? visibleIds[0] : null);
    setSelectedEdgeId(null);
    setSaveStatus(`Selected ${visibleIds.length} ${visibleIds.length === 1 ? "scene" : "scenes"}`);
  }

  async function handleCopySelection({ fallbackToAll = false } = {}) {
    const activeIds =
      selectedNodeIds.length > 0
        ? selectedNodeIds
        : selectedNodeId
          ? [selectedNodeId]
          : fallbackToAll
            ? nodes.filter((n) => !hiddenNodeIds.has(n.id)).map((n) => n.id)
            : [];

    if (activeIds.length === 0) return;
    const activeSet = new Set(activeIds);
    const targetNodes = nodes.filter((n) => activeSet.has(n.id) && !hiddenNodeIds.has(n.id));
    if (targetNodes.length === 0) return;

    const payload = buildClipboardPayload(targetNodes);
    const jsonText = JSON.stringify(payload, null, 2);
    clipboardFallbackRef.current = jsonText;
    pasteCascadeRef.current = { sig: "", count: 0 };

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(jsonText);
      }
    } catch {
      // In-memory fallback already saved
    }

    setSaveStatus(
      `Copied ${targetNodes.length} ${targetNodes.length === 1 ? "scene" : "scenes"} (JSON)`
    );
  }

  function parseClipboardWorkflow(rawText) {
    if (!rawText || typeof rawText !== "string") return null;
    const trimmed = rawText.trim();
    if (!trimmed.startsWith("{")) return null;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== "object") return null;

    let rawNodes = null;
    let rawEdges = [];
    let rawCast = [];

    if (parsed.format === "sceneplot-clipboard" && Array.isArray(parsed.nodes)) {
      rawNodes = parsed.nodes;
      rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
      rawCast = Array.isArray(parsed.cast) ? parsed.cast : [];
    } else if (parsed.graph_data && Array.isArray(parsed.graph_data.nodes)) {
      rawNodes = parsed.graph_data.nodes;
      rawEdges = Array.isArray(parsed.graph_data.edges) ? parsed.graph_data.edges : [];
      rawCast = Array.isArray(parsed.graph_data.cast) ? parsed.graph_data.cast : [];
    }

    if (!Array.isArray(rawNodes) || rawNodes.length === 0) return null;
    const validNodes = rawNodes.filter((n) => n && typeof n === "object" && typeof n.id === "string");
    if (validNodes.length === 0) return null;

    return { nodes: validNodes, edges: rawEdges, cast: rawCast };
  }

  async function handlePasteWorkflow(rawTextFromEvent = null) {
    let rawText = rawTextFromEvent;
    if (!rawText) {
      try {
        if (navigator.clipboard?.readText) {
          rawText = await navigator.clipboard.readText();
        }
      } catch {
        rawText = clipboardFallbackRef.current;
      }
    }
    if (!rawText && clipboardFallbackRef.current) {
      rawText = clipboardFallbackRef.current;
    }

    const parsed = parseClipboardWorkflow(rawText);
    if (!parsed) return;

    pushHistory();

    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // 1. Merge missing cast characters (matching by id or lowercase name)
    const castIdMap = new Map();
    const existingCastById = new Map(cast.map((c) => [c.id, c]));
    const existingCastByName = new Map(
      cast.map((c) => [(c.name || "").trim().toLowerCase(), c])
    );
    const addedCast = [];

    parsed.cast.forEach((c, idx) => {
      if (!c || typeof c !== "object") return;
      const byId = c.id ? existingCastById.get(c.id) : null;
      const nameKey = (c.name || "").trim().toLowerCase();
      const byName = nameKey ? existingCastByName.get(nameKey) : null;
      const matched = byId || byName;

      if (matched) {
        if (c.id) castIdMap.set(c.id, matched.id);
      } else {
        const newCharId = `char-${stamp}-${idx}`;
        const newChar = {
          id: newCharId,
          name: c.name || "Character",
          role: c.role || "",
          color: c.color || "#F0B94B",
          avatar: c.avatar || "",
          bio: c.bio || "",
        };
        if (c.id) castIdMap.set(c.id, newCharId);
        existingCastById.set(newCharId, newChar);
        if (nameKey) existingCastByName.set(nameKey, newChar);
        addedCast.push(newChar);
      }
    });

    // 2. Determine clean paste offset:
    //    - If original nodes/coordinates already exist on this canvas -> cascade (+48, +48)
    //    - Otherwise (different/empty story) -> center cluster cleanly in the current viewport
    const normalizedInput = normalizeNodeList(parsed.nodes);
    const existingIds = new Set(nodes.map((n) => n.id));
    const overlapsExisting = normalizedInput.some(
      (p) =>
        existingIds.has(p.id) ||
        nodes.some(
          (ex) =>
            Math.abs((ex.position?.x || 0) - (p.position?.x || 0)) < 16 &&
            Math.abs((ex.position?.y || 0) - (p.position?.y || 0)) < 16
        )
    );

    let offsetX = 0;
    let offsetY = 0;
    const payloadSig = parsed.nodes.map((n) => n.id).join(",");

    if (overlapsExisting) {
      const nextCount =
        pasteCascadeRef.current.sig === payloadSig ? pasteCascadeRef.current.count + 1 : 1;
      pasteCascadeRef.current = { sig: payloadSig, count: nextCount };
      offsetX = 48 * nextCount;
      offsetY = 48 * nextCount;
    } else if (rfInstance?.screenToFlowPosition) {
      const xs = normalizedInput.map((n) => n.position?.x || 0);
      const ys = normalizedInput.map((n) => n.position?.y || 0);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs) + 320;
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys) + 220;
      const clusterCx = (minX + maxX) / 2;
      const clusterCy = (minY + maxY) / 2;
      const viewCenter = rfInstance.screenToFlowPosition({
        x: window.innerWidth * 0.42,
        y: window.innerHeight * 0.48,
      });
      offsetX = Math.round(viewCenter.x - clusterCx);
      offsetY = Math.round(viewCenter.y - clusterCy);
      pasteCascadeRef.current = { sig: payloadSig, count: 0 };
    }

    // 3. Deterministic ID remapping for nodes, beats, choices, and edges
    const nodeIdMap = new Map();
    const choiceIdMap = new Map();

    const pastedNodes = normalizedInput.map((n, nIdx) => {
      if (n.type === "reroute") {
        const newNodeId = `reroute-${stamp}-${nIdx}`;
        nodeIdMap.set(n.id, newNodeId);
        return {
          ...n,
          id: newNodeId,
          type: "reroute",
          selected: true,
          position: {
            x: Math.round((n.position?.x || 0) + offsetX),
            y: Math.round((n.position?.y || 0) + offsetY),
          },
          data: {
            color: n.data?.color || "",
          },
        };
      }
      if (n.type === "sceneGroup") {
        const newNodeId = `group-${stamp}-${nIdx}`;
        nodeIdMap.set(n.id, newNodeId);
        return {
          ...n,
          id: newNodeId,
          type: "sceneGroup",
          zIndex: -10,
          dragHandle: ".scene-group-header",
          selected: true,
          position: {
            x: Math.round((n.position?.x || 0) + offsetX),
            y: Math.round((n.position?.y || 0) + offsetY),
          },
          data: {
            ...n.data,
          },
        };
      }
      const newNodeId = `node-${stamp}-${nIdx}`;
      nodeIdMap.set(n.id, newNodeId);

      const remappedChoices = (n.data.choices || []).map((c, cIdx) => {
        const newChoiceId = `choice-${stamp}-${nIdx}-${cIdx}`;
        if (c.id) {
          choiceIdMap.set(`${n.id}:${c.id}`, newChoiceId);
        }
        return {
          ...c,
          id: newChoiceId,
        };
      });

      const remappedBeats = (n.data.beats || []).map((b, bIdx) => ({
        ...b,
        id: `beat-${stamp}-${nIdx}-${bIdx}`,
        characterId: b.characterId ? castIdMap.get(b.characterId) || b.characterId : "",
      }));

      return {
        ...n,
        id: newNodeId,
        selected: true,
        position: {
          x: Math.round((n.position?.x || 0) + offsetX),
          y: Math.round((n.position?.y || 0) + offsetY),
        },
        data: {
          ...n.data,
          characterId: n.data.characterId
            ? castIdMap.get(n.data.characterId) || n.data.characterId
            : "",
          beats: remappedBeats,
          choices: remappedChoices,
        },
      };
    });

    const pastedEdges = parsed.edges
      .filter((e) => e && nodeIdMap.has(e.source) && nodeIdMap.has(e.target))
      .map((e, eIdx) => {
        const newSource = nodeIdMap.get(e.source);
        const newTarget = nodeIdMap.get(e.target);
        const remappedHandle = e.sourceHandle
          ? choiceIdMap.get(`${e.source}:${e.sourceHandle}`) || e.sourceHandle
          : undefined;
        const cleanData = {};
        if (e.data?.color) cleanData.color = e.data.color;
        if (e.data?.lineStyle) cleanData.lineStyle = e.data.lineStyle;

        return {
          id: `edge-${stamp}-${eIdx}`,
          source: newSource,
          ...(remappedHandle ? { sourceHandle: remappedHandle } : {}),
          target: newTarget,
          ...(e.type ? { type: e.type } : {}),
          ...(e.label ? { label: e.label } : {}),
          animated: e.animated !== undefined ? Boolean(e.animated) : true,
          ...(Object.keys(cleanData).length > 0 ? { data: cleanData } : {}),
        };
      });

    if (addedCast.length > 0) {
      setCast((prev) => [...prev, ...addedCast]);
    }

    const newIds = pastedNodes.map((n) => n.id);
    setNodes((prev) => [...prev.map((n) => (n.selected ? { ...n, selected: false } : n)), ...pastedNodes]);
    setEdges((prev) => [
      ...prev.map((e) => (e.selected ? { ...e, selected: false } : e)),
      ...pastedEdges,
    ]);
    setSelectedNodeIds(newIds);
    setSelectedNodeId(newIds.length === 1 ? newIds[0] : null);
    setSelectedEdgeId(null);
    markDirty(`Pasted ${pastedNodes.length} ${pastedNodes.length === 1 ? "scene" : "scenes"}`);
  }

  async function handleSave() {
    if (savePhase === "saving") return true;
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
      return true;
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
      return true;
    } catch (err) {
      await minTrackBeat;
      setSaveStatus(`Save failed: ${err.message}`);
      setSavePhase("error");
      saveResetTimerRef.current = setTimeout(() => setSavePhase("idle"), 1800);
      return false;
    }
  }

  // Keep latest state in a ref so global keyboard shortcuts, autosave & search pan never read stale closures
  latestRef.current = {
    nodes,
    edges,
    hiddenNodeIds,
    selectedNodeId,
    selectedNodeIds,
    selectedEdgeId,
    castOpen,
    importOpen,
    snapToGrid,
    isDirty,
    savePhase,
    handleSave,
    handleUndo,
    handleRedo,
    pushHistory,
    markDirty,
    handleAddNode,
    handleFitCanvasView,
    handleDeleteSelectedEdge,
    handleDeleteNode,
    handleDeleteSelectedNodes,
    handleSelectAllVisibleNodes,
    handleCopySelection,
    handlePasteWorkflow,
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

        // Let normal text Undo/Redo/Copy/Paste/Select-All work when typing inside editable controls or modals
        if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
        if (latestRef.current.castOpen || document.querySelector('[role="dialog"]')) return;

        if (key === "z" && !e.shiftKey) {
          e.preventDefault();
          latestRef.current.handleUndo();
        } else if (key === "y" || (key === "z" && e.shiftKey)) {
          e.preventDefault();
          latestRef.current.handleRedo();
        } else if (key === "a") {
          e.preventDefault();
          latestRef.current.handleSelectAllVisibleNodes();
        } else if (key === "c") {
          const hasTextSelection = Boolean(window.getSelection?.()?.toString().trim());
          const hasNodeSelection =
            (latestRef.current.selectedNodeIds?.length || 0) > 0 ||
            Boolean(latestRef.current.selectedNodeId);
          if (!hasTextSelection && hasNodeSelection) {
            e.preventDefault();
            latestRef.current.handleCopySelection();
          }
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

      // Single-key canvas shortcuts (N = New scene, F = Fit view, / = Search, ? = Field Manual, Delete/Backspace = Delete selection)
      if (e.altKey || e.repeat) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      if (
        latestRef.current.castOpen ||
        latestRef.current.importOpen ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        const curEdges = latestRef.current.edges || [];
        const selectedEdgeIds = new Set();
        if (latestRef.current.selectedEdgeId) {
          selectedEdgeIds.add(latestRef.current.selectedEdgeId);
        }
        for (const edge of curEdges) {
          if (edge.selected) selectedEdgeIds.add(edge.id);
        }

        if (selectedEdgeIds.size > 0) {
          e.preventDefault();
          latestRef.current.pushHistory();
          setEdges((prev) => prev.filter((edge) => !selectedEdgeIds.has(edge.id)));
          setSelectedEdgeId(null);
          latestRef.current.markDirty(
            selectedEdgeIds.size === 1 ? "Wire deleted" : `Deleted ${selectedEdgeIds.size} wires`
          );
          return;
        }

        const curNodes = latestRef.current.nodes || [];
        const hiddenIds = latestRef.current.hiddenNodeIds || EMPTY_MATCH_SET;
        const nodeIdSet = new Set(curNodes.map((n) => n.id));
        const deleteSet = new Set();

        for (const id of latestRef.current.selectedNodeIds || []) {
          if (nodeIdSet.has(id)) deleteSet.add(id);
        }
        if (latestRef.current.selectedNodeId && nodeIdSet.has(latestRef.current.selectedNodeId)) {
          deleteSet.add(latestRef.current.selectedNodeId);
        }
        for (const n of curNodes) {
          if (n.selected && !n.hidden && (n.type === "sceneGroup" || !hiddenIds.has(n.id))) {
            deleteSet.add(n.id);
          }
        }

        const idsToDelete = Array.from(deleteSet);
        if (idsToDelete.length > 0) {
          e.preventDefault();
          latestRef.current.pushHistory();
          const deletedNodes = curNodes.filter((n) => deleteSet.has(n.id));
          setNodes((prev) => prev.filter((n) => !deleteSet.has(n.id)));
          setEdges((prev) => healEdgesForRemovedReroutes(deleteSet, curNodes, prev));
          setSelectedNodeId(null);
          setSelectedNodeIds([]);
          setSelectedEdgeId(null);
          setStudioNodeId((prev) => (prev && deleteSet.has(prev) ? null : prev));

          const allReroutes = deletedNodes.every((n) => n.type === "reroute");
          const allGroups = deletedNodes.every((n) => n.type === "sceneGroup");
          latestRef.current.markDirty(
            allReroutes
              ? "Wire healed"
              : allGroups
                ? "Frame removed"
                : idsToDelete.length === 1
                  ? "Scene deleted"
                  : `Deleted ${idsToDelete.length} scenes`
          );
          return;
        }
      }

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
      setIsConnecting(false);
    }

    function onVisibilityChange() {
      if (document.hidden) {
        setIsSpacePanning(false);
        setIsConnecting(false);
      }
    }

    function onPaste(e) {
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      if (latestRef.current.castOpen || document.querySelector('[role="dialog"]')) return;
      const clipText = e.clipboardData?.getData("text/plain") || "";
      if (clipText) {
        // Only intercept if the clipboard text is actually Sceneplot JSON
        const trimmed = clipText.trim();
        if (trimmed.startsWith("{")) {
          e.preventDefault();
          latestRef.current.handlePasteWorkflow(clipText);
        }
      } else {
        latestRef.current.handlePasteWorkflow(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("paste", onPaste);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [setNodes, setEdges]);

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

  async function handleGoHomeClick() {
    if (!isGuest && autosave && isDirty && savePhase !== "saving") {
      await handleSave();
    }
    onGoHome?.();
  }

  async function handleBackClick() {
    if (!isGuest && autosave && isDirty && savePhase !== "saving") {
      await handleSave();
    }
    onBack?.();
  }

  const showMobileDraft = isMobileViewport && mobileViewMode === "draft";

  return (
    <div className={`editor-shell ${isMobileViewport ? "is-mobile-editor" : ""}`.trim()}>
      {/* Clean Top Bar: Compact single-row mobile header (<768px) or 3-zone desktop header */}
      {isMobileViewport ? (
        <header className="editor-header editor-header--mobile">
          <div className="editor-mobile-header-left">
            <button
              type="button"
              onClick={handleBackClick}
              className="btn-ghost btn-sm editor-mobile-back-btn t-press"
              aria-label={isGuest ? "Back to home" : "Back to stories"}
            >
              <IconArrowLeft size={15} />
              <span className="editor-mobile-back-label">{isGuest ? "Home" : "Stories"}</span>
            </button>

            <input
              type="text"
              value={storyTitle}
              onChange={(e) => {
                setStoryTitle(e.target.value);
                markDirty("");
              }}
              aria-label="Story title"
              placeholder="Untitled story"
              className="editor-mobile-title-input"
            />

            <button
              type="button"
              onClick={handleSave}
              disabled={savePhase === "saving"}
              className={`editor-mobile-save-dot-btn ${syncModeClass} t-press`.trim()}
              title={
                saveStatus ||
                (isGuest
                  ? "Save locally"
                  : isDirty
                    ? "Unsaved changes — tap to save"
                    : "Saved to cloud")
              }
              aria-label={isDirty ? "Unsaved changes, tap to save" : `Save status: ${syncModeLabel}`}
            >
              <span className="editor-mode-dot" aria-hidden="true" />
            </button>
          </div>

          <div className="editor-mobile-header-right">
            <div className="mobile-mode-toggle" role="tablist" aria-label="Editor view mode">
              <button
                type="button"
                role="tab"
                aria-selected={mobileViewMode === "draft"}
                onClick={() => setMobileViewMode("draft")}
                className={`mobile-mode-btn ${mobileViewMode === "draft" ? "is-active" : ""}`.trim()}
              >
                Draft
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileViewMode === "canvas"}
                onClick={() => setMobileViewMode("canvas")}
                className={`mobile-mode-btn ${mobileViewMode === "canvas" ? "is-active" : ""}`.trim()}
              >
                2D Map
              </button>
            </div>

            <AccountMenu
              user={user}
              isGuest={isGuest}
              variant="editor"
              hasUnsavedChanges={!isGuest && isDirty}
              autosave={autosave}
              onSaveBeforeLogout={handleSave}
              onLogout={onLogout}
              onLogoutAll={onLogoutAll}
            />
          </div>
        </header>
      ) : (
        <header className="editor-header">
          <div className="editor-header-left">
            {onGoHome && (
              <button
                type="button"
                onClick={handleGoHomeClick}
                className="editor-brand-home-btn brand-lockup--interactive"
                title="Back to home"
                aria-label="Back to home"
              >
                <BrandMark size={26} />
              </button>
            )}

            <button type="button" onClick={handleBackClick} className="btn-ghost btn-sm t-press">
              <IconArrowLeft size={15} />
              <span>{isGuest ? "Home" : "Stories"}</span>
            </button>

            <span className="editor-header-divider" aria-hidden="true" />

            <div className="editor-title-group">
              <div className="editor-title-sizer">
                <span className="editor-title-mirror" aria-hidden="true">
                  {storyTitle || "Untitled story"}
                </span>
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
              </div>

              <span
                className={`editor-sync-badge ${syncModeClass}`}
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

            <ThemePicker />

            <AccountMenu
              user={user}
              isGuest={isGuest}
              variant="editor"
              hasUnsavedChanges={!isGuest && isDirty}
              autosave={autosave}
              onSaveBeforeLogout={handleSave}
              onLogout={onLogout}
              onLogoutAll={onLogoutAll}
            />
          </div>
        </header>
      )}

      {/* Workspace: Mobile Draft Mode (<768px default) OR Desktop Left Rail + React Flow + Inspector */}
      <ShimmerHandoff
        loading={isEditorLoading}
        skeleton={<EditorWorkspaceSkeleton />}
        className="t-shimmer-handoff--editor"
      >
        {showMobileDraft ? (
          <MobileStoryDraft
            nodes={nodes}
            edges={edges}
            cast={cast}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNodeFromDraft}
            onUpdateNodeData={updateNodeDataById}
            onQuickAddBeat={handleMobileQuickAddBeat}
            onAddBranchChoice={handleMobileAddBranchChoice}
            onAddChoice={(nodeId) => handleAddChoice(nodeId)}
            onChoiceTextChange={(nodeId, choiceId, text) =>
              handleChoiceTextChange(choiceId, text, nodeId)
            }
            onChoiceConditionChange={(nodeId, choiceId, cond) =>
              handleChoiceConditionChange(choiceId, cond, nodeId)
            }
            onDeleteChoice={(nodeId, choiceId) => handleDeleteChoice(choiceId, nodeId)}
            onLinkChoiceToTarget={handleMobileLinkChoiceToTarget}
            onSpawnSceneForChoice={handleMobileSpawnSceneForChoice}
            onDeleteNodeById={handleDeleteNodeById}
            onTidyLayout={handleAutoArrange}
            onSave={handleSave}
            savePhase={savePhase}
            isDirty={isDirty}
            isGuest={isGuest}
            onOpenCast={() => setCastOpen(true)}
            onOpenImport={() => setImportOpen(true)}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
        ) : (
        <div className="editor-workspace">
          {/* Dedicated 48px Left Vertical Tool Rail (Unreal / n8n Style) */}
          <nav
            className="editor-tool-rail"
            aria-label="Canvas tools"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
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
                  <button
                    type="button"
                    role="menuitem"
                    className="rail-add-menu-item t-press"
                    onClick={handleAddGroupFrame}
                  >
                    <span className="rail-add-menu-icon">
                      <IconFrame size={15} />
                    </span>
                    <span className="rail-add-menu-copy">
                      <span className="rail-add-menu-title">Add group frame</span>
                      <span className="rail-add-menu-desc">
                        {selectedNodes.some((n) => n.type !== "sceneGroup" && n.type !== "reroute")
                          ? "Wrap selected scenes in a frame"
                          : "Unreal-style comment frame"}
                      </span>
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
              icon={<IconFileImport size={16} />}
              label="Import script"
              active={importOpen}
              kickType="pop"
              onClick={() => setImportOpen(true)}
            />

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
          <div
            ref={canvasWrapRef}
            className={`editor-canvas-wrap ${isConnecting ? "is-connecting" : ""}`.trim()}
          >
            {/* Floating Search Bar expanding cleanly alongside the left rail */}
            {(searchOpen || Boolean(canvasQuery)) && (
              <div
                className="rail-search-popover"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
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

            <EditorCanvasContext.Provider value={canvasContextValue}>
              <ReactFlow
                nodes={displayNodes}
                edges={displayEdges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onInit={setRfInstance}
                onNodesChange={handleNodesChangeWrapped}
                onEdgesChange={handleEdgesChangeWrapped}
                onNodeDragStart={handleNodeDragStart}
                onNodeDrag={handleNodeDrag}
                onNodeDragStop={handleNodeDragStop}
                onMoveStart={handleInteractionStart}
                onMoveEnd={handleMoveEnd}
                onConnect={onConnect}
                onConnectStart={handleConnectStart}
                onConnectEnd={handleConnectEnd}
                onReconnect={onReconnect}
                onReconnectStart={handleConnectStart}
                onReconnectEnd={handleConnectEnd}
                onSelectionChange={handleSelectionChange}
                onlyRenderVisibleElements={nodes.length > 120}
                selectionOnDrag={isMobileViewport ? false : !isSpacePanning}
                selectionMode="partial"
                panOnDrag={isMobileViewport ? true : isSpacePanning ? true : PAN_ON_DRAG_MIDDLE}
                multiSelectionKeyCode={MULTI_SELECT_KEYS}
                deleteKeyCode={null}
                snapToGrid={snapToGrid}
                snapGrid={SNAP_GRID}
                className={[
                  isSpacePanning ? "is-space-panning" : "",
                  isConnecting ? "is-connecting" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onNodeClick={handleNodeClick}
                onNodeDoubleClick={handleNodeDoubleClick}
                onEdgeClick={handleEdgeClick}
                onPaneClick={handlePaneClick}
                colorMode="dark"
                fitView
              >
                <MarqueeSelectionWatchdog />
                <NodesStoreBridge storeRef={nodesStoreRef} />
                <ViewportPortal>
                  <div ref={alignGuideRef} className="magnetic-align-guide" aria-hidden="true" />
                </ViewportPortal>
                <Background
                  id="grid-dots"
                  className="rf-bg-layer rf-bg-dots"
                  variant={BackgroundVariant.Dots}
                  gap={24}
                  size={1.25}
                  color="var(--dot-color)"
                />
                <Background
                  id="grid-lines-minor"
                  className="rf-bg-layer rf-bg-lines"
                  variant={BackgroundVariant.Lines}
                  gap={24}
                  size={1}
                  color="var(--dot-color)"
                />
                <Background
                  id="grid-lines-major"
                  className="rf-bg-layer rf-bg-lines"
                  variant={BackgroundVariant.Lines}
                  gap={120}
                  size={1}
                  color="var(--grid-major)"
                />
                <Background
                  id="grid-cross"
                  className="rf-bg-layer rf-bg-cross"
                  variant={BackgroundVariant.Cross}
                  gap={24}
                  size={1.25}
                  color="var(--dot-color)"
                />
                <CanvasDock
                  nodeCount={sceneNodeCount}
                  edgeCount={edges.length}
                  isSpacePanning={isSpacePanning}
                />
                {showMinimap && !isMobileViewport && (
                  <MiniMap
                    pannable={true}
                    zoomable={true}
                    nodeStrokeWidth={0}
                    nodeBorderRadius={4}
                    nodeColor={getMinimapNodeColor}
                    maskColor="var(--minimap-mask, rgba(6, 10, 20, 0.58))"
                    maskStrokeColor="var(--accent)"
                    maskStrokeWidth={1.5}
                  />
                )}
              </ReactFlow>
            </EditorCanvasContext.Provider>

            {isMobileViewport && (
              <div
                className="mobile-canvas-bar"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {selectedNode && selectedNode.type !== "reroute" && selectedNode.type !== "sceneGroup" && (
                  <button
                    type="button"
                    onClick={() => setStudioNodeId(selectedNode.id)}
                    className="btn-primary btn-sm t-press mobile-canvas-bar-btn"
                  >
                    <IconExpandStudio size={14} />
                    <span>Edit scene</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAutoArrange}
                  className="btn-secondary btn-sm t-press mobile-canvas-bar-btn"
                >
                  <IconLayoutTree size={14} />
                  <span>Tidy layout</span>
                </button>
                <button
                  type="button"
                  onClick={handleFitCanvasView}
                  className="btn-secondary btn-sm t-press mobile-canvas-bar-btn"
                >
                  <span>Fit</span>
                </button>
              </div>
            )}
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
                      <h3 className="inspector-title">Wire / Connection</h3>
                      <button
                        type="button"
                        onClick={handleDeleteSelectedEdge}
                        className="btn-danger btn-sm t-press"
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
                            return src
                              ? src.type === "reroute"
                                ? "Elbow joint"
                                : src.data?.title || getNodeLeadSpeaker(src.data)
                              : selectedEdge.source;
                          })()}
                        </span>
                      </div>
                      <div className="inspector-wire-row">
                        <span className="inspector-wire-key">To</span>
                        <span className="inspector-wire-val">
                          {(() => {
                            const tgt = nodes.find((n) => n.id === selectedEdge.target);
                            return tgt
                              ? tgt.type === "reroute"
                                ? "Elbow joint"
                                : tgt.data?.title || getNodeLeadSpeaker(tgt.data)
                              : selectedEdge.target;
                          })()}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleInsertRerouteOnEdge(selectedEdge.id, null)}
                        className="btn-secondary btn-sm t-press"
                        style={{ width: "100%", marginTop: "4px" }}
                        title="Insert a draggable elbow joint at the midpoint of this wire (or double-click any wire)"
                      >
                        <IconPlus size={14} />
                        <span>Add elbow joint</span>
                      </button>
                    </div>

                    <div className="inspector-card">
                      <label className="field">
                        <span className="field-label">Wire label</span>
                        <input
                          type="text"
                          placeholder="Trust ≥ 3, Requires Keycard, Secret route"
                          value={selectedEdge.label || ""}
                          onChange={(e) => handleUpdateSelectedEdge({ label: e.target.value })}
                        />
                      </label>

                      <div className="field">
                        <div className="wire-color-head">
                          <span className="field-label">Wire color</span>
                          <span className="wire-color-caption">
                            {(() => {
                              const currentColor = selectedEdge.data?.color || "";
                              const activePreset =
                                WIRE_COLOR_PRESETS.find((p) => p.value === currentColor) ||
                                WIRE_COLOR_PRESETS[0];
                              return `${activePreset.label} · ${activePreset.hint}`;
                            })()}
                          </span>
                        </div>
                        <div className="wire-swatch-grid" role="radiogroup" aria-label="Wire color">
                          {WIRE_COLOR_PRESETS.map((preset) => {
                            const isActive = (selectedEdge.data?.color || "") === preset.value;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                aria-label={`${preset.label} — ${preset.hint}`}
                                title={`${preset.label} — ${preset.hint}`}
                                onClick={() => handleUpdateSelectedEdgeData({ color: preset.value })}
                                className={`wire-swatch-btn t-press ${isActive ? "is-active" : ""} ${!preset.value ? "is-default" : ""}`.trim()}
                                style={preset.value ? { "--swatch-color": preset.value } : undefined}
                              >
                                <span className="wire-swatch-dot" aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="field">
                        <span className="field-label">Wire style</span>
                        <div className="segmented-grid-3">
                          {WIRE_STYLES.map((ws) => {
                            const isActive = resolveWireLineStyle(selectedEdge) === ws.id;
                            return (
                              <button
                                key={ws.id}
                                type="button"
                                onClick={() =>
                                  handleUpdateSelectedEdgeData(
                                    { lineStyle: ws.id },
                                    { animated: ws.id === "flow" }
                                  )
                                }
                                className={`segment-btn segment-btn-center t-press ${isActive ? "is-active" : ""}`}
                              >
                                {ws.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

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
                                className={`segment-btn segment-btn-center t-press ${isActive ? "is-active" : ""}`}
                              >
                                {et.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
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
                              className="inspector-kind-glyph"
                              style={{ color: `var(--kind-${n.data?.kind || "dialogue"})` }}
                            >
                              <NodeKindGlyph kind={n.data?.kind || "dialogue"} size={14} />
                            </span>
                            <span className="inspector-bulk-item-title">
                              {n.type === "reroute"
                                ? "Elbow joint"
                                : n.type === "sceneGroup"
                                  ? n.data?.title || "Group frame"
                                  : n.data?.title || getNodeLeadSpeaker(n.data)}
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
                        onClick={() => handleCopySelection()}
                        className="btn-secondary btn-sm t-press"
                        style={{ width: "100%" }}
                        title="Copy selected scenes & wires as JSON (Ctrl+C)"
                      >
                        <IconCopy size={14} />
                        <span>Copy JSON</span>
                      </button>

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
                        <span>Copy / Paste workflow</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">Ctrl</kbd>
                          <kbd className="kbd">C</kbd>
                          <kbd className="kbd">V</kbd>
                        </span>
                      </div>
                      <div className="shortcut-row">
                        <span>Select all scenes</span>
                        <span className="shortcut-keys">
                          <kbd className="kbd">Ctrl</kbd>
                          <kbd className="kbd">A</kbd>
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
                      <div className="shortcut-tip">
                        Tip: Double-click any scene card to open Scene Studio · Double-click any
                        wire to add an elbow joint
                      </div>
                    </div>
                  </div>
                ) : selectedNode.type === "sceneGroup" ? (
                  <>
                    <div className="inspector-head">
                      <h3 className="inspector-title">Scene group frame</h3>
                      <button
                        type="button"
                        onClick={() => handleDeleteGroupFrame(selectedNode.id)}
                        className="btn-danger btn-sm t-press"
                        title="Remove group frame without deleting any scene cards inside"
                      >
                        Remove frame
                      </button>
                    </div>

                    <div className="inspector-card">
                      <p className="inspector-empty-text">
                        Drag the top bar of this frame to move all enclosed scenes together. Removing
                        the frame keeps every card inside untouched.
                      </p>

                      <label className="field">
                        <span className="field-label">Group title</span>
                        <input
                          type="text"
                          value={selectedNode.data?.title || ""}
                          placeholder="Act I · Opening Sequence"
                          onChange={(e) =>
                            updateSelectedNodeData((d) => ({ ...d, title: e.target.value }))
                          }
                        />
                      </label>

                      <div className="field">
                        <span className="field-label">Frame tint</span>
                        <div className="wire-swatch-grid" role="radiogroup" aria-label="Group frame color">
                          {GROUP_FRAME_COLORS.map((hex) => {
                            const isActive = (selectedNode.data?.color || "#F0B94B") === hex;
                            return (
                              <button
                                key={hex}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                aria-label={`Select tint ${hex}`}
                                title={hex}
                                onClick={() => updateSelectedNodeData((d) => ({ ...d, color: hex }))}
                                className={`wire-swatch-btn t-press ${isActive ? "is-active" : ""}`.trim()}
                                style={{ "--swatch-color": hex }}
                              >
                                <span className="wire-swatch-dot" aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="segmented-grid-2">
                        <label className="field">
                          <span className="field-label">Width (px)</span>
                          <input
                            type="number"
                            min={240}
                            step={40}
                            value={Math.round(selectedNode.data?.width || 440)}
                            onChange={(e) =>
                              updateSelectedNodeData((d) => ({
                                ...d,
                                width: Math.max(240, Number(e.target.value) || 440),
                              }))
                            }
                          />
                        </label>
                        <label className="field">
                          <span className="field-label">Height (px)</span>
                          <input
                            type="number"
                            min={180}
                            step={40}
                            value={Math.round(selectedNode.data?.height || 320)}
                            onChange={(e) =>
                              updateSelectedNodeData((d) => ({
                                ...d,
                                height: Math.max(180, Number(e.target.value) || 320),
                              }))
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </>
                ) : selectedNode.type === "reroute" ? (
                  <>
                    <div className="inspector-head">
                      <h3 className="inspector-title">Wire elbow joint</h3>
                      <button
                        type="button"
                        onClick={handleDeleteNode}
                        className="btn-danger btn-sm t-press"
                        title="Remove joint and heal wire back into a direct connection"
                      >
                        Remove joint
                      </button>
                    </div>

                    <div className="inspector-card">
                      <p className="inspector-empty-text">
                        Drag this joint to bend wires cleanly around scene cards. Press{" "}
                        <kbd className="kbd">Delete</kbd> to heal the wire back into a direct link.
                      </p>

                      <div className="field">
                        <span className="field-label">Joint &amp; wire color</span>
                        <div className="wire-swatch-grid" role="radiogroup" aria-label="Joint color">
                          {WIRE_COLOR_PRESETS.map((preset) => {
                            const isActive = (selectedNode.data?.color || "") === preset.value;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                aria-label={`${preset.label} — ${preset.hint}`}
                                title={`${preset.label} — ${preset.hint}`}
                                onClick={() => handleUpdateRerouteColor(selectedNode.id, preset.value)}
                                className={`wire-swatch-btn t-press ${isActive ? "is-active" : ""} ${!preset.value ? "is-default" : ""}`.trim()}
                                style={preset.value ? { "--swatch-color": preset.value } : undefined}
                              >
                                <span className="wire-swatch-dot" aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="inspector-head">
                      <h3 className="inspector-title">Node inspector</h3>
                      <div className="inspector-head-actions">
                        <button
                          type="button"
                          onClick={() => setStudioNodeId(selectedNode.id)}
                          className="btn-primary btn-sm t-press"
                          title="Open full-screen Scene Studio (or double-click card)"
                          aria-label="Open Scene Studio"
                        >
                          <IconExpandStudio size={13} />
                          <span>Open studio</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySelection()}
                          className="btn-secondary btn-icon t-press t-press--icon"
                          title="Copy scene as JSON (Ctrl+C)"
                          aria-label="Copy scene as JSON"
                        >
                          <IconCopy size={13} />
                        </button>
                        <HoldToConfirmButton
                          onConfirm={handleDeleteNode}
                          className="btn-sm"
                          holdingLabel="Hold..."
                          title="Press and hold to delete node"
                          ariaLabel="Hold to delete node"
                        >
                          Delete
                        </HoldToConfirmButton>
                      </div>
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
                                    data-kind={k.id}
                                    style={{ "--btn-kind-color": `var(--kind-${k.id})` }}
                                    onClick={() => updateSelectedNodeData((d) => ({ ...d, kind: k.id }))}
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

                          <label className="field">
                            <span className="field-label">Scene title</span>
                            <input
                              type="text"
                              placeholder="Act I — Basement Stairs"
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
                              <MediaPositionPicker
                                src={selectedNode.data.image}
                                position={selectedNode.data.imagePosition}
                                onChange={(nextPos) =>
                                  updateSelectedNodeData((d) => ({
                                    ...d,
                                    imagePosition: nextPos,
                                  }))
                                }
                                onRemove={() =>
                                  updateSelectedNodeData((d) => ({
                                    ...d,
                                    image: "",
                                    imagePosition: { x: 50, y: 50 },
                                  }))
                                }
                              />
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
                              placeholder="Old House · Basement"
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
                                  placeholder="Tag or condition (Open door, Leave the house)"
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
        )}
      </ShimmerHandoff>

      <ScriptImportModal
        open={importOpen}
        mode="editor"
        onClose={() => setImportOpen(false)}
        onImport={handleImportScript}
      />

      <SceneStudioModal
        open={Boolean(studioNode)}
        node={studioNode}
        cast={cast}
        prevNode={studioPrevNode}
        nextNode={studioNextNode}
        onJumpToNode={(nextId) => {
          setStudioNodeId(nextId);
          setSelectedNodeId(nextId);
          setSelectedNodeIds([nextId]);
        }}
        onUpdateNodeData={updateNodeDataById}
        onAddChoice={(nodeId) => handleAddChoice(nodeId)}
        onChoiceTextChange={(nodeId, choiceId, text) =>
          handleChoiceTextChange(choiceId, text, nodeId)
        }
        onChoiceConditionChange={(nodeId, choiceId, cond) =>
          handleChoiceConditionChange(choiceId, cond, nodeId)
        }
        onDeleteChoice={(nodeId, choiceId) => handleDeleteChoice(choiceId, nodeId)}
        onOpenCast={() => setCastOpen(true)}
        onClose={() => setStudioNodeId(null)}
      />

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

export default memo(StoryEditor);
