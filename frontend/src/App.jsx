import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "./api";
import StoryEditor from "./StoryEditor";
import { applyTheme, getSavedTheme } from "./themes";
import ThemePicker from "./ThemePicker";
import FieldManualModal from "./FieldManualModal";
import ScriptImportModal from "./ScriptImportModal";
import LandingIntro from "./LandingIntro";
import HomePage from "./HomePage";
import BackstageStage from "./BackstageStage";
import {
  BrandMark,
  IconArrowLeft,
  IconArrowRight,
  IconFileImport,
  IconPlus,
} from "./Icons";
import {
  ElasticSegmentedTabs,
  ExpandableSearch,
  HoldToConfirmButton,
  MorphSubmitButton,
  ShimmerHandoff,
} from "./MotionPrimitives";
import {
  DEMO_PROJECT_TITLE,
  createBlankStarterGraph,
  createDemoGraph,
} from "./demoScript";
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

  // Editorial homepage ("home") <-> split login ("auth"), plus signed-in return-to-home support
  const [authView, setAuthView] = useState("home");
  const [showHome, setShowHome] = useState(false);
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
  const [authPhase, setAuthPhase] = useState("idle"); // "idle" | "submitting" | "done" | "error"
  const [authCrossfading, setAuthCrossfading] = useState(false);
  const [createPhase, setCreatePhase] = useState("idle"); // "idle" | "submitting" | "done" | "error"
  const [openingProjectId, setOpeningProjectId] = useState(null);
  const [dashboardScrolled, setDashboardScrolled] = useState(false);

  const authTimerRef = useRef(null);
  const createTimerRef = useRef(null);

  const [projects, setProjects] = useState([]);
  const [loadedToken, setLoadedToken] = useState(null);
  const [storyQuery, setStoryQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [activeProject, setActiveProject] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(
    () =>
      Boolean(localStorage.getItem("sceneplot_token")) &&
      localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "true"
  );

  const isAuthenticated = Boolean(token);
  const projectsLoading = Boolean(token) && loadedToken !== token;
  const isDashboardScreen = Boolean(token || isGuest) && !activeProject && !showHome;

  useEffect(() => {
    return () => {
      clearTimeout(authTimerRef.current);
      clearTimeout(createTimerRef.current);
    };
  }, []);

  // Track scroll position on the Stories Dashboard for the collapsing sticky title
  useEffect(() => {
    if (!isDashboardScreen) return;
    function onScroll() {
      setDashboardScrolled(window.scrollY > 56);
    }
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [isDashboardScreen]);

  const showStickyDashboardTitle = isDashboardScreen && dashboardScrolled;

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

  const handleLogout = useCallback(() => {
    localStorage.removeItem("sceneplot_token");
    localStorage.removeItem("sceneplot_user");
    setToken(null);
    setLoadedToken(null);
    setUser(null);
    setIsGuest(false);
    setProjects([]);
    setStoryQuery("");
    setActiveProject(null);
    setOpeningProjectId(null);
    setAuthPhase("idle");
    setAuthCrossfading(false);
    setAuthView("home");
    setViewPhase("idle");
    setIntroActive(false);
    setHeroSettled(true);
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
        if (!cancelled) {
          setLoadedToken(token);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, handleLogout]);

  const filteredProjects = useMemo(() => {
    const q = storyQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => (p.title || "").toLowerCase().includes(q));
  }, [projects, storyQuery]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    if (authPhase === "submitting" || authPhase === "done") return;
    clearTimeout(authTimerRef.current);
    setError("");
    setAuthPhase("submitting");

    const endpoint = isRegister ? "/register" : "/login";
    const minTrackBeat = new Promise((resolve) => setTimeout(resolve, 420));

    try {
      const [data] = await Promise.all([
        apiRequest(endpoint, {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }),
        minTrackBeat,
      ]);

      setAuthPhase("done");
      const holdMs = prefersReducedMotion() ? 120 : 480;
      const fadeMs = prefersReducedMotion() ? 0 : 180;

      authTimerRef.current = setTimeout(() => {
        setAuthCrossfading(true);
        authTimerRef.current = setTimeout(() => {
          localStorage.setItem("sceneplot_token", data.access_token);
          localStorage.setItem("sceneplot_user", JSON.stringify(data.user));
          setToken(data.access_token);
          setUser(data.user);
          setIsGuest(false);
          setShowHome(false);
          setEmail("");
          setPassword("");
          setAuthPhase("idle");
          setAuthCrossfading(false);
          openGuideIfFirstVisit();
        }, fadeMs);
      }, holdMs);
    } catch (err) {
      await minTrackBeat;
      setError(err.message);
      setAuthPhase("error");
      authTimerRef.current = setTimeout(() => setAuthPhase("idle"), 1400);
    }
  }

  function handleGuestMode(options = {}) {
    const demoProj = {
      id: Date.now(),
      title: DEMO_PROJECT_TITLE,
      _isDemo: true,
      graph_data: createDemoGraph(),
    };
    setIsGuest(true);
    setShowHome(false);
    setProjects([demoProj]);
    if (options.openImmediately) {
      setActiveProject(demoProj);
    }
    openGuideIfFirstVisit();
  }

  function handleNavigateHome() {
    setActiveProject(null);
    setAuthView("home");
    setShowHome(true);
    setViewPhase("entering");
    window.scrollTo({ top: 0 });
    viewTimersRef.current.forEach((id) => clearTimeout(id));
    const tDone = setTimeout(() => setViewPhase("idle"), 320);
    viewTimersRef.current = [tDone];
  }

  function handleReturnToDashboard() {
    setActiveProject(null);
    setShowHome(false);
    window.scrollTo({ top: 0 });
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    if (createPhase === "submitting") return;
    clearTimeout(createTimerRef.current);
    setError("");
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setError("Enter a story title first");
      return;
    }

    const blankGraph = createBlankStarterGraph();
    const minTrackBeat = new Promise((resolve) => setTimeout(resolve, 360));
    setCreatePhase("submitting");

    if (isGuest) {
      await minTrackBeat;
      const localProj = {
        id: Date.now(),
        title: trimmed,
        _isDemo: false,
        graph_data: blankGraph,
      };
      setProjects((prev) => [localProj, ...prev]);
      setNewTitle("");
      setCreatePhase("done");
      createTimerRef.current = setTimeout(() => setCreatePhase("idle"), 1100);
      return;
    }

    try {
      const [created] = await Promise.all([
        apiRequest(
          "/projects",
          {
            method: "POST",
            body: JSON.stringify({
              title: trimmed,
              graph_data: blankGraph,
            }),
          },
          token
        ),
        minTrackBeat,
      ]);
      setProjects((prev) => [created, ...prev]);
      setNewTitle("");
      setCreatePhase("done");
      createTimerRef.current = setTimeout(() => setCreatePhase("idle"), 1100);
    } catch (err) {
      await minTrackBeat;
      setError(err.message);
      setCreatePhase("error");
      createTimerRef.current = setTimeout(() => setCreatePhase("idle"), 1400);
    }
  }

  async function handleImportNewStory({ title, nodes, edges, cast }) {
    setError("");
    const cleanTitle = (title || "Imported story").trim();
    const graphData = { nodes, edges, cast };

    if (isGuest) {
      const localProj = {
        id: Date.now(),
        title: cleanTitle,
        _isDemo: false,
        graph_data: graphData,
      };
      setProjects((prev) => [localProj, ...prev]);
      setImportModalOpen(false);
      setActiveProject(localProj);
      return;
    }

    const created = await apiRequest(
      "/projects",
      {
        method: "POST",
        body: JSON.stringify({
          title: cleanTitle,
          graph_data: graphData,
        }),
      },
      token
    );
    setProjects((prev) => [created, ...prev]);
    setImportModalOpen(false);
    setActiveProject(created);
  }

  async function handleOpenProject(proj) {
    if (openingProjectId !== null) return;
    if (isGuest) {
      setActiveProject(proj);
      return;
    }

    setError("");
    setOpeningProjectId(proj.id);

    const inlineBeat = prefersReducedMotion() ? 0 : 220;
    const minSweep = new Promise((resolve) => setTimeout(resolve, inlineBeat));

    try {
      const fetchPromise = apiRequest(`/projects/${proj.id}`, {}, token);
      await minSweep;
      setActiveProject({ ...proj, _loading: true });
      const fullProject = await fetchPromise;
      setActiveProject(fullProject);
    } catch (err) {
      setActiveProject(null);
      setError(err.message);
    } finally {
      setOpeningProjectId(null);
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

  // --- SCREEN 1: PUBLIC LANDING HOMEPAGE & AUTH GATE (also accessible while signed in without logging out) ---
  if ((!token && !isGuest) || showHome) {
    const viewStageClass = [
      "hp-view-stage",
      viewPhase === "exiting" || authCrossfading ? "is-exiting" : "",
      viewPhase === "entering" ? "is-entering" : "",
    ]
      .filter(Boolean)
      .join(" ");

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
          {authView === "home" || showHome ? (
            <HomePage
              theme={theme}
              onThemeChange={handleThemeChange}
              onLaunchGuest={() => handleGuestMode({ openImmediately: true })}
              onOpenAuth={(mode) => {
                setShowHome(false);
                transitionPublicView("auth", mode);
              }}
              onOpenDashboard={handleReturnToDashboard}
              isAuthenticated={isAuthenticated}
              onReplayIntro={handleReplayIntro}
              heroSettled={heroSettled}
            />
          ) : (
            <div className="auth-shell">
              <header className="auth-topbar">
                <div className="auth-topbar-left">
                  <button
                    type="button"
                    onClick={() => transitionPublicView("home")}
                    className="brand-lockup-btn brand-lockup brand-lockup--interactive"
                    title="Back to home"
                    aria-label="Back to Sceneplot home"
                  >
                    <BrandMark size={32} />
                    <span className="brand-wordmark">Sceneplot</span>
                  </button>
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

                      <MorphSubmitButton
                        type="submit"
                        status={authPhase}
                        idleLabel={isRegister ? "Create account" : "Sign in"}
                        doneLabel={isRegister ? "Account created" : "Signed in"}
                        errorLabel={isRegister ? "Retry sign up" : "Retry sign in"}
                        fullWidth
                        className="auth-submit-morph"
                      />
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
          key={activeProject.id}
          project={activeProject}
          isLoading={Boolean(activeProject._loading)}
          isGuest={isGuest}
          token={token}
          theme={theme}
          onThemeChange={handleThemeChange}
          onOpenGuide={() => setGuideOpen(true)}
          onBack={() => setActiveProject(null)}
          onGoHome={handleNavigateHome}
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
    <div className="dashboard-shell">
      <nav className={`studio-nav ${showStickyDashboardTitle ? "is-scrolled" : ""}`.trim()}>
        <div className="studio-nav-left">
          <button
            type="button"
            onClick={handleNavigateHome}
            className="brand-lockup-btn brand-lockup brand-lockup--interactive"
            title="Back to home"
            aria-label="Back to Sceneplot home"
          >
            <BrandMark size={32} />
            <span className="brand-wordmark">Sceneplot</span>
          </button>

          <button
            type="button"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: prefersReducedMotion() ? "auto" : "smooth",
              })
            }
            className={`studio-nav-sticky-title ${showStickyDashboardTitle ? "is-visible" : ""}`.trim()}
            tabIndex={showStickyDashboardTitle ? 0 : -1}
            aria-hidden={!showStickyDashboardTitle}
            title="Scroll back to top"
          >
            <span className="studio-nav-sticky-sep" aria-hidden="true">/</span>
            <span>Your stories</span>
            <span className="studio-nav-sticky-count tabular">{projects.length}</span>
          </button>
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
          <div className={`workspace-heading-group ${showStickyDashboardTitle ? "is-collapsed" : ""}`.trim()}>
            <h1 className="workspace-title">Your stories</h1>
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
                disabled={createPhase === "submitting"}
                required
              />
              <MorphSubmitButton
                type="submit"
                status={createPhase}
                idleLabel="New story"
                doneLabel="Created"
                errorLabel="Retry"
                icon={<IconPlus size={15} />}
                className="create-story-morph"
              />
            </form>

            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="btn-secondary btn-sm dashboard-import-btn t-press"
              title="Import a .docx, .txt, .md, or Google Docs script"
            >
              <IconFileImport size={15} />
              <span>Import script</span>
            </button>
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
              {filteredProjects.map((proj) => {
                const isOpening = openingProjectId === proj.id;
                return (
                <article
                  key={proj.id}
                  className={`project-card ${isOpening ? "is-opening" : ""}`.trim()}
                  aria-busy={isOpening}
                >
                  {isOpening && (
                    <div className="project-card-progress t-progress" aria-hidden="true">
                      <div className="t-progress-sweep" />
                    </div>
                  )}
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
                      <p className="project-card-meta">
                        {isOpening ? "Opening studio..." : formatUpdatedAt(proj.updated_at)}
                      </p>
                    </div>

                    <div className="project-card-actions">
                      <button
                        type="button"
                        onClick={() => handleOpenProject(proj)}
                        disabled={openingProjectId !== null}
                        className={`btn-secondary btn-sm project-open-btn t-press ${isOpening ? "is-opening" : ""}`.trim()}
                      >
                        <span className="project-open-sweep" aria-hidden="true" />
                        <span>{isOpening ? "Opening..." : "Open studio"}</span>
                        {!isOpening && <IconArrowRight />}
                      </button>
                      <HoldToConfirmButton
                        onConfirm={() => handleDeleteProject(proj.id)}
                        disabled={isOpening}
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
                );
              })}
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

      <ScriptImportModal
        open={importModalOpen}
        mode="dashboard"
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportNewStory}
      />
    </div>
  );
}

export default App;
