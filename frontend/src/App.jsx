import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "./api";
import StoryEditor from "./StoryEditor";
import { applyTheme, getSavedTheme } from "./themes";
import ThemePicker from "./ThemePicker";
import FieldManualModal from "./FieldManualModal";
import {
  BrandMark,
  IconArrowRight,
  IconCornerDownRight,
  IconPlus,
  IconRotateCcw,
} from "./Icons";
import {
  ElasticSegmentedTabs,
  ExpandableSearch,
  HoldToConfirmButton,
  MagneticButton,
  RollingNumber,
  ShimmerHandoff,
  SquashToggle,
  TextSwap,
} from "./MotionPrimitives";
import { handleSheenMove } from "./motionUtils";

const AUTH_MODE_TABS = [
  { id: "login", label: "Sign in" },
  { id: "register", label: "Create account" },
];

function DashboardSkeletonGrid() {
  return (
    <div className="project-grid" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="project-card skel-project-card">
          <div className="skel-project-art skel-shimmer">
            <span className="skel-mini-node" />
            <span className="skel-mini-node" />
          </div>
          <div className="skel-project-body">
            <div>
              <div className="skel-line skel-shimmer" style={{ height: "20px", width: i === 1 ? "58%" : "72%" }} />
              <div className="skel-line skel-shimmer" style={{ height: "14px", width: "40%", marginTop: "8px" }} />
            </div>
            <div className="skel-project-actions">
              <div className="skel-pill skel-shimmer" style={{ height: "32px", width: "118px" }} />
              <div className="skel-pill skel-shimmer" style={{ height: "32px", width: "96px" }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const ONBOARDING_STORAGE_KEY = "sceneplot_onboarding_done";

function formatUpdatedAt(isoString) {
  if (!isoString) return "Local session";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Recently updated";
  return `Edited ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function getInitialStagePositions(width, height) {
  const safeW = Math.max(width || 720, 340);
  const safeH = Math.max(height || 440, 360);
  const compact = safeW < 640;

  if (compact) {
    return {
      source: { x: 12, y: 12 },
      branchA: { x: 12, y: 272 },
      branchB: { x: 12, y: 400 },
    };
  }

  const totalW = 304 + 68 + 292;
  const startX = Math.max(12, Math.round((safeW - totalW) / 2));
  const centerY = Math.max(24, Math.round((safeH - 310) / 2));

  return {
    source: { x: startX, y: Math.max(16, centerY + 12) },
    branchA: { x: startX + 372, y: Math.max(12, centerY - 12) },
    branchB: { x: startX + 372, y: Math.max(168, centerY + 148) },
  };
}

function makeCubicBezier(from, to) {
  const dx = Math.max(48, Math.abs(to.x - from.x) * 0.48);
  return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${(from.x + dx).toFixed(1)} ${from.y.toFixed(1)}, ${(to.x - dx).toFixed(1)} ${to.y.toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

function LoginGraphPreview() {
  const canvasRef = useRef(null);
  const sourceCardRef = useRef(null);
  const branchACardRef = useRef(null);
  const branchBCardRef = useRef(null);
  const choiceOpenRef = useRef(null);
  const choiceIgnoreRef = useRef(null);
  const dragRef = useRef(null);
  const hasMovedRef = useRef(false);

  const [positions, setPositions] = useState(() => getInitialStagePositions(720, 440));
  const [anchors, setAnchors] = useState({ sourceW: 304, openY: 222, ignoreY: 258 });
  const [draggingId, setDraggingId] = useState(null);
  const [hasDragged, setHasDragged] = useState(false);
  const [activeBranch, setActiveBranch] = useState("open");
  const [playBeat, setPlayBeat] = useState(false);

  const measureLayout = useCallback(() => {
    const canvas = canvasRef.current;
    const srcCard = sourceCardRef.current;
    if (srcCard) {
      const openBtn = choiceOpenRef.current;
      const ignoreBtn = choiceIgnoreRef.current;
      const srcRect = srcCard.getBoundingClientRect();
      const openY = openBtn
        ? openBtn.getBoundingClientRect().top - srcRect.top + openBtn.offsetHeight / 2
        : 222;
      const ignoreY = ignoreBtn
        ? ignoreBtn.getBoundingClientRect().top - srcRect.top + ignoreBtn.offsetHeight / 2
        : 258;
      setAnchors({
        sourceW: srcCard.offsetWidth || 304,
        openY,
        ignoreY,
      });
    }

    if (canvas && !hasMovedRef.current) {
      setPositions(getInitialStagePositions(canvas.clientWidth, canvas.clientHeight));
    }
  }, []);

  useLayoutEffect(() => {
    measureLayout();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureLayout());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [measureLayout]);

  function handleCardPointerDown(cardId, e) {
    if (e.target.closest("button")) return;
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    const current = positions[cardId];
    dragRef.current = {
      cardId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: current.x,
      origY: current.y,
      cardW: el.offsetWidth || 292,
      cardH: el.offsetHeight || 140,
    };
    setDraggingId(cardId);
  }

  function handleCardPointerMove(cardId, e) {
    const drag = dragRef.current;
    if (!drag || drag.cardId !== cardId) return;
    const canvas = canvasRef.current;
    const maxW = canvas ? canvas.clientWidth : 720;
    const maxH = canvas ? canvas.clientHeight : 440;
    const nextX = Math.max(4, Math.min(maxW - drag.cardW - 4, drag.origX + (e.clientX - drag.startX)));
    const nextY = Math.max(4, Math.min(maxH - drag.cardH - 4, drag.origY + (e.clientY - drag.startY)));

    if (!hasMovedRef.current && (Math.abs(e.clientX - drag.startX) > 3 || Math.abs(e.clientY - drag.startY) > 3)) {
      hasMovedRef.current = true;
      setHasDragged(true);
    }

    setPositions((prev) => ({
      ...prev,
      [cardId]: { x: Math.round(nextX), y: Math.round(nextY) },
    }));
  }

  function handleCardPointerUp(cardId, e) {
    const drag = dragRef.current;
    if (!drag || drag.cardId !== cardId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dragRef.current = null;
    setDraggingId(null);
  }

  function handleResetLayout() {
    hasMovedRef.current = false;
    setHasDragged(false);
    const canvas = canvasRef.current;
    setPositions(getInitialStagePositions(canvas?.clientWidth || 720, canvas?.clientHeight || 440));
  }

  const openFrom = {
    x: positions.source.x + anchors.sourceW,
    y: positions.source.y + anchors.openY,
  };
  const ignoreFrom = {
    x: positions.source.x + anchors.sourceW,
    y: positions.source.y + anchors.ignoreY,
  };
  const branchATo = {
    x: positions.branchA.x,
    y: positions.branchA.y + 26,
  };
  const branchBTo = {
    x: positions.branchB.x,
    y: positions.branchB.y + 26,
  };

  const pathOpen = makeCubicBezier(openFrom, branchATo);
  const pathIgnore = makeCubicBezier(ignoreFrom, branchBTo);
  const activePath = activeBranch === "open" ? pathOpen : pathIgnore;

  const isBranchOpen = activeBranch === "open";

  return (
    <div className="auth-stage" aria-label="Interactive scene graph preview">
      <div className="stage-top-bar">
        <div className="stage-toolbar tabular">
          <span>
            <strong>
              <RollingNumber value={3} />
            </strong>{" "}
            scenes
          </span>
          <span>·</span>
          <span>
            <strong>
              <RollingNumber value={2} />
            </strong>{" "}
            branches
          </span>
          <span>·</span>
          <span>Act I</span>
        </div>

        <div className="stage-controls">
          {hasDragged && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="stage-play-btn t-press"
              title="Reset card positions"
            >
              <IconRotateCcw />
              <span>Reset</span>
            </button>
          )}
          <SquashToggle
            checked={playBeat}
            onChange={setPlayBeat}
            label="Play beat"
            ariaLabel="Toggle play beat preview"
          />
        </div>
      </div>

      <div ref={canvasRef} className="stage-canvas">
        {/* Live SVG Bézier Threads + Traveling Signal Pulse */}
        <svg className="stage-wires-svg" aria-hidden="true">
          <path
            d={pathOpen}
            className={`stage-wire-path ${isBranchOpen ? "is-active" : "is-dimmed"}`}
          />
          <path
            d={pathIgnore}
            className={`stage-wire-path ${!isBranchOpen ? "is-active" : "is-dimmed"}`}
          />
          <path id="stage-wire-active" d={activePath} fill="none" stroke="none" />
          <circle r="6.5" className="stage-wire-pulse-ring">
            <animateMotion dur="1.9s" repeatCount="indefinite" rotate="auto">
              <mpath href="#stage-wire-active" />
            </animateMotion>
          </circle>
          <circle r="3.2" className="stage-wire-pulse">
            <animateMotion dur="1.9s" repeatCount="indefinite" rotate="auto">
              <mpath href="#stage-wire-active" />
            </animateMotion>
          </circle>
        </svg>

        {/* Source Scene Card */}
        <div
          ref={sourceCardRef}
          className={`stage-card stage-card-source has-sheen is-selected ${draggingId === "source" ? "is-dragging" : ""}`.trim()}
          style={{ transform: `translate3d(${positions.source.x}px, ${positions.source.y}px, 0)` }}
          onMouseMove={handleSheenMove}
          onPointerDown={(e) => handleCardPointerDown("source", e)}
          onPointerMove={(e) => handleCardPointerMove("source", e)}
          onPointerUp={(e) => handleCardPointerUp("source", e)}
          onPointerCancel={(e) => handleCardPointerUp("source", e)}
        >
          <span className="card-sheen" aria-hidden="true" />
          <div className="stage-card-head">
            <span className="stage-card-title">Scene 1 — Rainy office</span>
            <span className="stage-card-kind">
              <span className="kind-dot" style={{ background: "var(--kind-narration)" }} />
              Narration
            </span>
          </div>
          <div className="stage-card-body">
            <div className="beat-item beat-action">
              Rain taps against the window. A sealed dossier sits on the desk.
            </div>
            <div className="beat-item">
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-action)" }} />
                  Mira
                </span>
                <span className="beat-delivery">quietly</span>
              </div>
              <div>No return address. Nobody leaves paper files unless it is trouble.</div>
            </div>
          </div>
          <div className="stage-card-choices">
            <button
              ref={choiceOpenRef}
              type="button"
              onClick={() => setActiveBranch("open")}
              className={`stage-choice-btn ${isBranchOpen ? "is-active" : ""}`.trim()}
              aria-pressed={isBranchOpen}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <span className="node-choice-icon">
                  <IconCornerDownRight />
                </span>
                Break the seal
              </span>
              <span className="stage-choice-dot" />
            </button>
            <button
              ref={choiceIgnoreRef}
              type="button"
              onClick={() => setActiveBranch("ignore")}
              className={`stage-choice-btn ${!isBranchOpen ? "is-active" : ""}`.trim()}
              aria-pressed={!isBranchOpen}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <span className="node-choice-icon">
                  <IconCornerDownRight />
                </span>
                Leave it untouched
              </span>
              <span className="stage-choice-dot" />
            </button>
          </div>
        </div>

        {/* Branch A: The keycard */}
        <div
          ref={branchACardRef}
          className={`stage-card has-sheen ${isBranchOpen ? "is-active-branch" : "is-dimmed"} ${draggingId === "branchA" ? "is-dragging" : ""}`.trim()}
          style={{ transform: `translate3d(${positions.branchA.x}px, ${positions.branchA.y}px, 0)` }}
          onMouseMove={handleSheenMove}
          onClick={() => setActiveBranch("open")}
          onPointerDown={(e) => handleCardPointerDown("branchA", e)}
          onPointerMove={(e) => handleCardPointerMove("branchA", e)}
          onPointerUp={(e) => handleCardPointerUp("branchA", e)}
          onPointerCancel={(e) => handleCardPointerUp("branchA", e)}
        >
          <span className="card-sheen" aria-hidden="true" />
          <span className="stage-in-port" aria-hidden="true" />
          <div className="stage-card-head">
            <span className="stage-card-title">The keycard</span>
            <span className="stage-card-kind">
              <span className="kind-dot" style={{ background: "var(--kind-dialogue)" }} />
              Dialogue
            </span>
          </div>
          <div className="stage-card-body">
            <div className="beat-item">
              <div className="beat-speaker-line">
                <span className="beat-speaker-name">
                  <span className="speaker-tick" style={{ background: "var(--kind-dialogue)" }} />
                  Mira
                </span>
              </div>
              <div>Inside is a matte-black keycard and one coordinate in Sector 4.</div>
            </div>
          </div>
        </div>

        {/* Branch B: Incoming alert */}
        <div
          ref={branchBCardRef}
          className={`stage-card has-sheen ${!isBranchOpen ? "is-active-branch" : "is-dimmed"} ${draggingId === "branchB" ? "is-dragging" : ""}`.trim()}
          style={{ transform: `translate3d(${positions.branchB.x}px, ${positions.branchB.y}px, 0)` }}
          onMouseMove={handleSheenMove}
          onClick={() => setActiveBranch("ignore")}
          onPointerDown={(e) => handleCardPointerDown("branchB", e)}
          onPointerMove={(e) => handleCardPointerMove("branchB", e)}
          onPointerUp={(e) => handleCardPointerUp("branchB", e)}
          onPointerCancel={(e) => handleCardPointerUp("branchB", e)}
        >
          <span className="card-sheen" aria-hidden="true" />
          <span className="stage-in-port" aria-hidden="true" />
          <div className="stage-card-head">
            <span className="stage-card-title">Incoming alert</span>
            <span className="stage-card-kind">
              <span className="kind-dot" style={{ background: "var(--kind-action)" }} />
              Action
            </span>
          </div>
          <div className="stage-card-body">
            <div className="beat-sfx">
              <span className="beat-sfx-label">SFX</span>
              <span>Phone vibrates twice on wood</span>
            </div>
            <div className="beat-ui">
              <div className="beat-ui-header">
                <span>Unknown</span>
                <span className="beat-ui-delivery">· SMS</span>
              </div>
              <div>Look out the window.</div>
            </div>
          </div>
        </div>
      </div>

      <div className="stage-bottom-bar">
        <div className="stage-beat-preview-wrap" data-open={playBeat ? "true" : "false"}>
          <div className="stage-beat-preview t-panel-slide" data-open={playBeat ? "true" : "false"}>
            <div style={{ minWidth: 0 }}>
              <div className="stage-beat-preview-meta">
                <TextSwap
                  text={
                    isBranchOpen
                      ? "Keycard reveal · Mira (quietly)"
                      : "SFX + Incoming SMS · Unknown"
                  }
                />
              </div>
              <div className="stage-beat-preview-text">
                <TextSwap
                  text={
                    isBranchOpen
                      ? "Inside is a matte-black keycard and one coordinate in Sector 4."
                      : "Phone vibrates twice on wood — SMS: \"Look out the window.\""
                  }
                />
              </div>
            </div>
            <span className="stage-beat-preview-tag">
              <TextSwap text={isBranchOpen ? "SECTOR 4" : "SMS ALERT"} />
            </span>
          </div>
        </div>

        <div className="stage-caption">
          <span>Drag cards or pick a choice to preview</span>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [theme, setTheme] = useState(getSavedTheme);

  const [token, setToken] = useState(() => localStorage.getItem("sceneplot_token"));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("sceneplot_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [isGuest, setIsGuest] = useState(false);

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [projects, setProjects] = useState([]);
  const [loadedToken, setLoadedToken] = useState(null);
  const [storyQuery, setStoryQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [activeProject, setActiveProject] = useState(null);
  const [guideOpen, setGuideOpen] = useState(
    () =>
      Boolean(localStorage.getItem("sceneplot_token")) &&
      localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "true"
  );

  const projectsLoading = Boolean(token) && loadedToken !== token;

  // Sync HTML data-theme attribute whenever theme changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const openGuideIfFirstVisit = useCallback(() => {
    if (localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "true") {
      setGuideOpen(true);
    }
  }, []);

  const handleCloseGuide = useCallback(() => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
    setGuideOpen(false);
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiRequest("/projects", {}, token)
      .then((data) => {
        if (!cancelled) setProjects(data);
      })
      .catch(() => {
        if (!cancelled) handleLogout();
      })
      .finally(() => {
        if (!cancelled) setLoadedToken(token);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const filteredProjects = useMemo(() => {
    const q = storyQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => (p.title || "").toLowerCase().includes(q));
  }, [projects, storyQuery]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setError("");
    const endpoint = isRegister ? "/register" : "/login";

    try {
      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("sceneplot_token", data.access_token);
      localStorage.setItem("sceneplot_user", JSON.stringify(data.user));
      setToken(data.access_token);
      setUser(data.user);
      setIsGuest(false);
      setEmail("");
      setPassword("");
      openGuideIfFirstVisit();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleGuestMode() {
    setIsGuest(true);
    setProjects([
      {
        id: Date.now(),
        title: "Demo Quest (Guest Sandbox)",
        graph_data: { nodes: [], edges: [] },
      },
    ]);
    openGuideIfFirstVisit();
  }

  function handleLogout() {
    localStorage.removeItem("sceneplot_token");
    localStorage.removeItem("sceneplot_user");
    setToken(null);
    setLoadedToken(null);
    setUser(null);
    setIsGuest(false);
    setProjects([]);
    setStoryQuery("");
    setActiveProject(null);
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    setError("");
    if (!newTitle.trim()) {
      setError("Enter a story title first");
      return;
    }

    if (isGuest) {
      const localProj = {
        id: Date.now(),
        title: newTitle.trim(),
        graph_data: { nodes: [], edges: [] },
      };
      setProjects((prev) => [localProj, ...prev]);
      setNewTitle("");
      return;
    }

    try {
      const created = await apiRequest(
        "/projects",
        {
          method: "POST",
          body: JSON.stringify({
            title: newTitle.trim(),
            graph_data: { nodes: [], edges: [] },
          }),
        },
        token
      );
      setProjects((prev) => [created, ...prev]);
      setNewTitle("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleOpenProject(proj) {
    if (isGuest) {
      setActiveProject(proj);
      return;
    }

    setError("");
    setActiveProject({ ...proj, _loading: true });
    try {
      const fullProject = await apiRequest(`/projects/${proj.id}`, {}, token);
      setActiveProject(fullProject);
    } catch (err) {
      setActiveProject(null);
      setError(err.message);
    }
  }

  async function handleDeleteProject(projectId) {
    if (isGuest) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      return;
    }

    try {
      await apiRequest(`/projects/${projectId}`, { method: "DELETE" }, token);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err) {
      setError(err.message);
    }
  }

  // --- SCREEN 1: AUTH / GUEST GATE ---
  if (!token && !isGuest) {
    return (
      <div className="auth-shell">
        <header className="auth-topbar">
          <div className="brand-lockup">
            <BrandMark />
            <span className="brand-wordmark">Sceneplot</span>
          </div>
          <ThemePicker theme={theme} onChange={setTheme} />
        </header>

        <main className="auth-split">
          <section className="auth-pane">
            <div className="auth-form-wrap">
              <h1 className="auth-heading">
                {isRegister ? "Create a script workspace" : "Write branching game scripts"}
              </h1>
              <p className="auth-subhead">
                {isRegister
                  ? "Map dialogue beats, character casts, and player choices on one canvas"
                  : "Sign in to open your narrative projects and synced scene graphs"}
              </p>

              <ElasticSegmentedTabs
                options={AUTH_MODE_TABS}
                value={isRegister ? "register" : "login"}
                onChange={(mode) => {
                  setIsRegister(mode === "register");
                  setError("");
                }}
                ariaLabel="Authentication mode"
                fullWidth
                className="auth-mode-tabs"
              />

              <form onSubmit={handleAuthSubmit} className="auth-form">
                <label className="field">
                  <span className="field-label">Email</span>
                  <input
                    type="email"
                    placeholder="you@studio.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>

                <label className="field">
                  <span className="field-label">Password</span>
                  <input
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>

                {error && <p className="field-error">{error}</p>}

                <MagneticButton type="submit" className="btn-primary auth-submit">
                  {isRegister ? "Create account" : "Sign in"}
                </MagneticButton>
              </form>

              <div className="auth-secondary-row">
                <button type="button" onClick={handleGuestMode} className="btn-secondary btn-sm">
                  Try guest sandbox
                </button>
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  No account required to explore
                </span>
              </div>
            </div>
          </section>

          <LoginGraphPreview />
        </main>
      </div>
    );
  }

  // --- SCREEN 2: STORY EDITOR CANVAS ---
  if (activeProject) {
    return (
      <>
        <StoryEditor
          project={activeProject}
          isLoading={Boolean(activeProject._loading)}
          isGuest={isGuest}
          token={token}
          theme={theme}
          onThemeChange={setTheme}
          onOpenGuide={() => setGuideOpen(true)}
          onBack={() => setActiveProject(null)}
          onProjectSaved={(updatedProject) => {
            setActiveProject(updatedProject);
            setProjects((prev) =>
              prev.map((p) => (p.id === updatedProject.id ? updatedProject : p))
            );
          }}
        />
        <FieldManualModal
          open={guideOpen}
          onClose={handleCloseGuide}
          theme={theme}
          onThemeChange={setTheme}
        />
      </>
    );
  }

  // --- SCREEN 3: PROJECTS DASHBOARD ---
  return (
    <div>
      <nav className="studio-nav">
        <div className="brand-lockup">
          <BrandMark />
          <span className="brand-wordmark">Sceneplot</span>
        </div>

        <div className="studio-nav-right">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="guide-trigger-btn t-press"
            title="Open Field Manual"
            aria-label="Open Field Manual"
          >
            <span className="guide-q-mark" aria-hidden="true">?</span>
            <span>Guide</span>
          </button>

          <ThemePicker theme={theme} onChange={setTheme} />

          <div className="account-chip" title={isGuest ? "Guest sandbox" : user?.email}>
            <span className="account-avatar">
              {isGuest ? "G" : (user?.email || "U").charAt(0).toUpperCase()}
            </span>
            <span>{isGuest ? "Guest sandbox" : user?.email}</span>
          </div>

          <button type="button" onClick={handleLogout} className="btn-ghost t-press">
            {isGuest ? "Exit" : "Sign out"}
          </button>
        </div>
      </nav>

      <main className="workspace-main">
        <div className="workspace-header">
          <div>
            <h1 className="workspace-title">Stories</h1>
            <p className="workspace-subtitle">
              {projects.length === 1
                ? "1 narrative workspace"
                : `${projects.length} narrative workspaces`}
              {isGuest ? " · Local sandbox" : " · Synced to cloud"}
            </p>
          </div>

          <div className="workspace-header-actions">
            <ExpandableSearch
              value={storyQuery}
              onChange={setStoryQuery}
              placeholder="Filter stories..."
              ariaLabel="Filter stories by title"
              matchCount={storyQuery.trim() ? filteredProjects.length : null}
              expandedWidth={220}
            />

            <form onSubmit={handleCreateProject} className="create-bar">
              <input
                type="text"
                placeholder="Story title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
              <MagneticButton type="submit" className="btn-primary">
                <IconPlus />
                <span>New story</span>
              </MagneticButton>
            </form>
          </div>
        </div>

        {error && (
          <p className="field-error" style={{ marginBottom: "16px" }}>
            {error}
          </p>
        )}

        <ShimmerHandoff loading={projectsLoading} skeleton={<DashboardSkeletonGrid />}>
          {projects.length === 0 ? (
            <div className="empty-studio">
              <p className="empty-studio-title">No stories yet</p>
              <p className="empty-studio-text">
                Enter a title above to create your first branching script
              </p>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="empty-studio">
              <p className="empty-studio-title">No matching stories</p>
              <p className="empty-studio-text" style={{ marginBottom: "14px" }}>
                No titles match &ldquo;{storyQuery.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setStoryQuery("")}
                className="btn-secondary btn-sm"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="project-grid">
              {filteredProjects.map((proj) => (
                <article key={proj.id} className="project-card">
                  <div className="project-card-art" onClick={() => handleOpenProject(proj)}>
                    <span className="project-card-index">
                      {isGuest ? "Sandbox" : `#${proj.id}`}
                    </span>
                    <svg width="208" height="72" viewBox="0 0 208 72" fill="none" aria-hidden="true">
                      <path
                        d="M56 36 C80 36, 80 18, 104 18 M56 36 C80 36, 80 54, 104 54 M156 18 L180 18"
                        stroke="var(--edge-color)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                      <rect
                        x="8"
                        y="24"
                        width="48"
                        height="24"
                        rx="6"
                        fill="var(--node-solid, var(--bg-panel))"
                        stroke="var(--border-strong)"
                        strokeWidth="1"
                      />
                      <rect x="8" y="29" width="2.5" height="14" rx="1" fill="var(--kind-narration)" />
                      <rect
                        x="104"
                        y="6"
                        width="52"
                        height="24"
                        rx="6"
                        fill="var(--node-solid, var(--bg-panel))"
                        stroke="var(--border-strong)"
                        strokeWidth="1"
                      />
                      <rect x="104" y="11" width="2.5" height="14" rx="1" fill="var(--kind-dialogue)" />
                      <rect
                        x="104"
                        y="42"
                        width="52"
                        height="24"
                        rx="6"
                        fill="var(--node-solid, var(--bg-panel))"
                        stroke="var(--border-strong)"
                        strokeWidth="1"
                      />
                      <rect x="104" y="47" width="2.5" height="14" rx="1" fill="var(--kind-action)" />
                      <circle
                        cx="188"
                        cy="18"
                        r="8"
                        fill="var(--node-solid, var(--bg-panel))"
                        stroke="var(--kind-ending)"
                        strokeWidth="1.25"
                      />
                    </svg>
                  </div>

                  <div className="project-card-body">
                    <div>
                      <h2 className="project-card-title">{proj.title}</h2>
                      <p className="project-card-meta">{formatUpdatedAt(proj.updated_at)}</p>
                    </div>

                    <div className="project-card-actions">
                      <button
                        type="button"
                        onClick={() => handleOpenProject(proj)}
                        className="btn-secondary btn-sm"
                      >
                        <span>Open studio</span>
                        <IconArrowRight />
                      </button>
                      <HoldToConfirmButton
                        onConfirm={() => handleDeleteProject(proj.id)}
                        className="btn-ghost btn-sm"
                        holdingLabel="Hold to delete..."
                        title={`Press and hold to delete "${proj.title}"`}
                        ariaLabel={`Hold to delete ${proj.title}`}
                      >
                        Delete story
                      </HoldToConfirmButton>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </ShimmerHandoff>
      </main>

      <FieldManualModal
        open={guideOpen}
        onClose={handleCloseGuide}
        theme={theme}
        onThemeChange={setTheme}
      />
    </div>
  );
}

export default App;
