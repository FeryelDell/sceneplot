import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "./api";
import StoryEditor from "./StoryEditor";
import { applyTheme, getSavedTheme } from "./themes";
import ThemePicker from "./ThemePicker";
import FieldManualModal from "./FieldManualModal";
import LandingIntro from "./LandingIntro";
import HomePage from "./HomePage";
import BackstageStage from "./BackstageStage";
import {
  BrandMark,
  IconArrowLeft,
  IconArrowRight,
  IconPlus,
} from "./Icons";
import {
  ElasticSegmentedTabs,
  ExpandableSearch,
  HoldToConfirmButton,
  MagneticButton,
  ShimmerHandoff,
} from "./MotionPrimitives";
import {
  prefersReducedMotion,
  runThemeCircularWipe,
  shouldPlayIntro,
} from "./motionUtils";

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

function LoginGraphPreview() {
  return <BackstageStage variant="login" />;
}

function App() {
  const [theme, setTheme] = useState(getSavedTheme);

  const [token, setToken] = useState(() => localStorage.getItem("sceneplot_token"));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("sceneplot_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [isGuest, setIsGuest] = useState(false);

  // Logged-out experience: editorial homepage ("home") <-> split login ("auth")
  const [authView, setAuthView] = useState("home");
  const [viewPhase, setViewPhase] = useState("idle");
  const viewTimersRef = useRef([]);

  // Act 1 preloader (once per browser session, skipped under prefers-reduced-motion)
  const [introActive, setIntroActive] = useState(
    () => !localStorage.getItem("sceneplot_token") && shouldPlayIntro()
  );
  const [introRunId, setIntroRunId] = useState(0);
  const [heroSettled, setHeroSettled] = useState(
    () => Boolean(localStorage.getItem("sceneplot_token")) || !shouldPlayIntro()
  );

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

  const handleThemeChange = useCallback(
    (nextTheme, sourceEvent) => {
      if (nextTheme === theme) return;
      runThemeCircularWipe(sourceEvent, () => {
        applyTheme(nextTheme);
        setTheme(nextTheme);
      });
    },
    [theme]
  );

  useEffect(() => {
    return () => {
      viewTimersRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  const transitionPublicView = useCallback(
    (nextView, authMode = null) => {
      if (authMode === "register") {
        setIsRegister(true);
        setError("");
      } else if (authMode === "login") {
        setIsRegister(false);
        setError("");
      }

      if (nextView === authView) return;

      viewTimersRef.current.forEach((id) => clearTimeout(id));
      viewTimersRef.current = [];

      if (prefersReducedMotion()) {
        setAuthView(nextView);
        setViewPhase("idle");
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }

      setViewPhase("exiting");
      const tSwap = setTimeout(() => {
        setAuthView(nextView);
        window.scrollTo({ top: 0, behavior: "auto" });
        setViewPhase("entering");

        const tIdle = setTimeout(() => {
          setViewPhase("idle");
        }, 320);
        viewTimersRef.current.push(tIdle);
      }, 150);

      viewTimersRef.current.push(tSwap);
    },
    [authView]
  );

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setAuthView("home");
    setViewPhase("idle");
    if (prefersReducedMotion()) {
      setHeroSettled(true);
      return;
    }
    setHeroSettled(false);
    setIntroRunId((n) => n + 1);
    setIntroActive(true);
  }, []);

  const handleIntroSettleStart = useCallback(() => {
    setHeroSettled(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroActive(false);
    setHeroSettled(true);
  }, []);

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

  function handleGuestMode(options = {}) {
    const demoProj = {
      id: Date.now(),
      title: "DISSOCIATED — Case #04 (Guest Sandbox)",
      graph_data: { nodes: [], edges: [] },
    };
    setIsGuest(true);
    setProjects([demoProj]);
    if (options.openImmediately) {
      setActiveProject(demoProj);
    }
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
    setAuthView("home");
    setViewPhase("idle");
    setIntroActive(false);
    setHeroSettled(true);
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

  // --- SCREEN 1: PUBLIC LANDING HOMEPAGE & AUTH GATE ---
  if (!token && !isGuest) {
    const viewStageClass =
      viewPhase === "exiting"
        ? "hp-view-stage is-exiting"
        : viewPhase === "entering"
          ? "hp-view-stage is-entering"
          : "hp-view-stage";

    return (
      <>
        {introActive && (
          <LandingIntro
            key={introRunId}
            active={introActive}
            runId={introRunId}
            onSettleStart={handleIntroSettleStart}
            onComplete={handleIntroComplete}
          />
        )}

        <div className={viewStageClass}>
          {authView === "home" ? (
            <HomePage
              theme={theme}
              onThemeChange={handleThemeChange}
              onLaunchGuest={() => handleGuestMode({ openImmediately: true })}
              onOpenAuth={(mode) => transitionPublicView("auth", mode)}
              onReplayIntro={handleReplayIntro}
              heroSettled={heroSettled}
            />
          ) : (
            <div className="auth-shell">
              <header className="auth-topbar">
                <div className="auth-topbar-left">
                  <div className="brand-lockup">
                    <BrandMark />
                    <span className="brand-wordmark">Sceneplot</span>
                  </div>
                  <span className="auth-topbar-sep" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => transitionPublicView("home")}
                    className="btn-ghost btn-sm auth-overview-btn t-press"
                  >
                    <IconArrowLeft size={14} />
                    <span>Overview</span>
                  </button>
                </div>
                <ThemePicker theme={theme} onChange={handleThemeChange} />
              </header>

              <main className="auth-split">
                <section className="auth-pane">
                  <div className="auth-form-wrap">
                    <h1 className="auth-heading">
                      {isRegister ? "Create an account" : "Sign in to Sceneplot"}
                    </h1>
                    <p className="auth-subhead">
                      {isRegister
                        ? "Save RPG dialogue graphs, character casts, and branching choices to your account"
                        : "Open your saved scripts and dialogue graphs"}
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
                      <button
                        type="button"
                        onClick={() => handleGuestMode({ openImmediately: true })}
                        className="btn-secondary btn-sm"
                      >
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
          )}
        </div>
      </>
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
          onThemeChange={handleThemeChange}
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

          <ThemePicker theme={theme} onChange={handleThemeChange} />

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
