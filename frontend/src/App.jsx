import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { apiRequest, registerUnauthorizedHandler } from "./api";
import StoryEditor from "./StoryEditor";
import AuthScreen from "./AuthScreen";
import AccountMenu from "./AccountMenu";
import StoryPreviewSvg from "./StoryPreviewSvg";
import { buildStoryPreview } from "./storyPreview";
import { applyTheme, getCurrentTheme } from "./themes";
import ThemePicker from "./ThemePicker";
import FieldManualModal from "./FieldManualModal";
import ScriptImportModal from "./ScriptImportModal";
import LandingIntro from "./LandingIntro";
import HomePage from "./HomePage";
import {
  BrandMark,
  IconArrowRight,
  IconFileImport,
  IconPlus,
} from "./Icons";
import {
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
  shouldPlayIntro,
} from "./motionUtils";

const ONBOARDING_STORAGE_KEY = "sceneplot_onboarding_done";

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
              <div
                className="skel-line skel-shimmer"
                style={{ height: "20px", width: i === 1 ? "58%" : "72%" }}
              />
              <div
                className="skel-line skel-shimmer"
                style={{ height: "14px", width: "40%", marginTop: "8px" }}
              />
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

function createInitialGuestProject() {
  const demoGraph = createDemoGraph();
  return {
    id: "guest-demo",
    title: DEMO_PROJECT_TITLE,
    _isDemo: true,
    graph_data: demoGraph,
    preview: buildStoryPreview(demoGraph),
  };
}

/**
 * Protected route wrapper for /editor/:storyId.
 * Supports both instant navigation from Dashboard/Import and direct URL / F5 hard refreshes.
 */
function StoryEditorRoute({
  token,
  user,
  projects,
  onOpenGuide,
  onGoHome,
  onLogout,
  onLogoutAll,
  onProjectSaved,
}) {
  const { storyId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const numericId = Number(storyId);
  const isValidId = Number.isInteger(numericId) && numericId > 0;

  const summaryMatch = useMemo(
    () =>
      location.state?.prefetchedMeta &&
      String(location.state.prefetchedMeta.id) === String(storyId)
        ? location.state.prefetchedMeta
        : projects.find((p) => String(p.id) === String(storyId)) || null,
    [location.state, projects, storyId]
  );

  // Keyed fetch result so changing storyId immediately enters loading state without setState-in-effect
  const [fetchState, setFetchState] = useState({
    key: null,
    project: null,
  });

  const targetKey = `${storyId}:${token}`;
  const hasLoadedTarget = fetchState.key === targetKey && Boolean(fetchState.project);

  useEffect(() => {
    if (!token) return;
    if (!isValidId) {
      navigate("/stories", {
        replace: true,
        state: { notice: "Invalid story link." },
      });
      return;
    }
    if (hasLoadedTarget) return;

    let cancelled = false;
    apiRequest(`/projects/${numericId}`, {}, token)
      .then((fullProject) => {
        if (!cancelled) {
          setFetchState({ key: targetKey, project: fullProject });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // 401 is handled globally by registerUnauthorizedHandler -> /login
        if (err.status !== 401) {
          navigate("/stories", {
            replace: true,
            state: { notice: err.message || "Story not found or inaccessible." },
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, isValidId, numericId, hasLoadedTarget, targetKey, navigate]);

  const handleBack = useCallback(() => {
    navigate("/stories");
  }, [navigate]);

  const handleSaved = useCallback(
    (updatedProject) => {
      setFetchState({ key: targetKey, project: updatedProject });
      onProjectSaved(updatedProject);
    },
    [targetKey, onProjectSaved]
  );

  const placeholderProject = useMemo(
    () => ({
      id: isValidId ? numericId : storyId,
      title: summaryMatch?.title || "Loading story...",
      graph_data: { nodes: [], edges: [] },
    }),
    [isValidId, numericId, storyId, summaryMatch?.title]
  );

  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isValidId) {
    return <Navigate to="/stories" replace />;
  }

  const activeProject = hasLoadedTarget ? fetchState.project : placeholderProject;

  return (
    <StoryEditor
      key={storyId}
      project={activeProject}
      isLoading={!hasLoadedTarget}
      isGuest={false}
      user={user}
      token={token}
      onOpenGuide={onOpenGuide}
      onBack={handleBack}
      onGoHome={onGoHome}
      onLogout={onLogout}
      onLogoutAll={onLogoutAll}
      onProjectSaved={handleSaved}
    />
  );
}

/**
 * Public route wrapper for /editor/guest (accessible without logging in).
 */
function GuestEditorRoute({ onOpenGuide, onGoHome }) {
  const navigate = useNavigate();
  const [guestProject, setGuestProject] = useState(createInitialGuestProject);

  const handleBack = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const handleExitGuest = useCallback(() => {
    navigate("/", { replace: true });
  }, [navigate]);

  const handleGuestSaved = useCallback((updatedProject) => {
    setGuestProject({
      ...updatedProject,
      preview:
        updatedProject.preview ||
        (updatedProject.graph_data ? buildStoryPreview(updatedProject.graph_data) : undefined),
    });
  }, []);

  return (
    <StoryEditor
      key="guest-sandbox"
      project={guestProject}
      isLoading={false}
      isGuest={true}
      user={null}
      token={null}
      onOpenGuide={onOpenGuide}
      onBack={handleBack}
      onGoHome={onGoHome}
      onLogout={handleExitGuest}
      onLogoutAll={handleExitGuest}
      onProjectSaved={handleGuestSaved}
    />
  );
}

/**
 * Protected Stories Dashboard route (/stories).
 */
function StoriesDashboardRoute({
  user,
  projects,
  projectsLoading,
  error,
  onClearError,
  onSetError,
  onCreateProject,
  onImportNewStory,
  onDeleteProject,
  onOpenGuide,
  onGoHome,
  onLogout,
  onLogoutAll,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [storyQuery, setStoryQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [createPhase, setCreatePhase] = useState("idle");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [dashboardScrolled, setDashboardScrolled] = useState(false);
  const createTimerRef = useRef(null);

  const routeNotice = location.state?.notice || "";

  useEffect(() => {
    return () => {
      clearTimeout(createTimerRef.current);
    };
  }, []);

  useEffect(() => {
    function onScroll() {
      setDashboardScrolled(window.scrollY > 56);
    }
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const filteredProjects = useMemo(() => {
    const q = storyQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => (p.title || "").toLowerCase().includes(q));
  }, [projects, storyQuery]);

  async function handleCreateSubmit(e) {
    e.preventDefault();
    if (createPhase === "submitting") return;
    clearTimeout(createTimerRef.current);
    onClearError();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      onSetError("Enter a story title first");
      return;
    }

    const minTrackBeat = new Promise((resolve) => setTimeout(resolve, 360));
    setCreatePhase("submitting");

    try {
      await Promise.all([onCreateProject(trimmed), minTrackBeat]);
      setNewTitle("");
      setCreatePhase("done");
      createTimerRef.current = setTimeout(() => setCreatePhase("idle"), 1100);
    } catch (err) {
      await minTrackBeat;
      onSetError(err.message);
      setCreatePhase("error");
      createTimerRef.current = setTimeout(() => setCreatePhase("idle"), 1400);
    }
  }

  async function handleImportSubmit(payload) {
    const created = await onImportNewStory(payload);
    setImportModalOpen(false);
    if (created?.id) {
      navigate(`/editor/${created.id}`, {
        state: { prefetchedMeta: created },
      });
    }
  }

  function handleOpenProject(proj) {
    onClearError();
    navigate(`/editor/${proj.id}`, {
      state: { prefetchedMeta: proj },
    });
  }

  const displayError = error || routeNotice;

  return (
    <div className="dashboard-shell">
      <nav className={`studio-nav ${dashboardScrolled ? "is-scrolled" : ""}`.trim()}>
        <div className="studio-nav-left">
          <button
            type="button"
            onClick={onGoHome}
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
            className={`studio-nav-sticky-title ${dashboardScrolled ? "is-visible" : ""}`.trim()}
            tabIndex={dashboardScrolled ? 0 : -1}
            aria-hidden={!dashboardScrolled}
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
            onClick={onOpenGuide}
            className="guide-trigger-btn t-press"
            title="Open Field Manual"
            aria-label="Open Field Manual"
          >
            <span className="guide-q-mark" aria-hidden="true">?</span>
            <span>Guide</span>
          </button>

          <ThemePicker />

          <AccountMenu
            user={user}
            isGuest={false}
            variant="dashboard"
            onLogout={onLogout}
            onLogoutAll={onLogoutAll}
          />
        </div>
      </nav>

      <main className="workspace-main">
        <div className="workspace-header">
          <div className={`workspace-heading-group ${dashboardScrolled ? "is-collapsed" : ""}`.trim()}>
            <h1 className="workspace-title">Your stories</h1>
            <p className="workspace-subtitle">
              {projects.length === 1
                ? "1 narrative workspace"
                : `${projects.length} narrative workspaces`}
              {" · Synced to cloud"}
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

            <form onSubmit={handleCreateSubmit} className="create-bar">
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

        {displayError && (
          <p className="field-error" style={{ marginBottom: "16px" }}>
            {displayError}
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
                const preview =
                  proj.preview ||
                  (proj.graph_data ? buildStoryPreview(proj.graph_data) : null);
                const sceneCount = preview?.stats?.sceneCount;
                const metaLine =
                  typeof sceneCount === "number"
                    ? `${sceneCount} ${sceneCount === 1 ? "scene" : "scenes"} · ${formatUpdatedAt(proj.updated_at)}`
                    : formatUpdatedAt(proj.updated_at);

                return (
                  <article key={proj.id} className="project-card">
                    <div className="project-card-art" onClick={() => handleOpenProject(proj)}>
                      <span className="project-card-index">#{proj.id}</span>
                      <StoryPreviewSvg preview={preview} />
                    </div>

                    <div className="project-card-body">
                      <div>
                        <h2 className="project-card-title">{proj.title}</h2>
                        <p className="project-card-meta tabular">{metaLine}</p>
                      </div>

                      <div className="project-card-actions">
                        <button
                          type="button"
                          onClick={() => handleOpenProject(proj)}
                          className="btn-secondary btn-sm project-open-btn t-press"
                        >
                          <span className="project-open-sweep" aria-hidden="true" />
                          <span>Open studio</span>
                          <IconArrowRight />
                        </button>
                        <HoldToConfirmButton
                          onConfirm={() => onDeleteProject(proj.id)}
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

      <ScriptImportModal
        open={importModalOpen}
        mode="dashboard"
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportSubmit}
      />
    </div>
  );
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationPathRef = useRef(location.pathname);

  useEffect(() => {
    locationPathRef.current = location.pathname;
  }, [location.pathname]);

  const [token, setToken] = useState(() => localStorage.getItem("sceneplot_token"));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("sceneplot_user");
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Act 1 preloader (once per browser session on "/", skipped under prefers-reduced-motion)
  const [introActive, setIntroActive] = useState(
    () =>
      location.pathname === "/" &&
      !localStorage.getItem("sceneplot_token") &&
      shouldPlayIntro()
  );
  const [introRunId, setIntroRunId] = useState(0);
  const [heroSettled, setHeroSettled] = useState(
    () =>
      location.pathname !== "/" ||
      Boolean(localStorage.getItem("sceneplot_token")) ||
      !shouldPlayIntro()
  );

  const [sessionNotice, setSessionNotice] = useState("");
  const [dashboardError, setDashboardError] = useState("");
  const [authCrossfading, setAuthCrossfading] = useState(false);

  const [projects, setProjects] = useState([]);
  const [loadedToken, setLoadedToken] = useState(null);
  const [guideOpen, setGuideOpen] = useState(
    () =>
      Boolean(localStorage.getItem("sceneplot_token")) &&
      localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "true"
  );

  const isAuthenticated = Boolean(token);
  const projectsLoading = Boolean(token) && loadedToken !== token;

  // Apply initial saved theme attribute once on mount (subsequent theme swaps run directly via themes.js without re-rendering App or StoryEditor)
  useEffect(() => {
    applyTheme(getCurrentTheme());
  }, []);

  // Scroll to top cleanly when switching between top-level pages
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  const handleOpenGuide = useCallback(() => {
    setGuideOpen(true);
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

  const handleGoHome = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const handleLaunchGuest = useCallback(() => {
    openGuideIfFirstVisit();
    navigate("/editor/guest");
  }, [navigate, openGuideIfFirstVisit]);

  const handleOpenAuth = useCallback(
    (mode = "login") => {
      setDashboardError("");
      navigate("/login", { state: { mode } });
    },
    [navigate]
  );

  const handleOpenDashboard = useCallback(() => {
    navigate("/stories");
  }, [navigate]);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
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

  const clearLocalSession = useCallback(
    (options = {}) => {
      const { redirectTo = "/login", notice = "", preserveFrom = false } = options;
      localStorage.removeItem("sceneplot_token");
      localStorage.removeItem("sceneplot_user");
      setToken(null);
      setLoadedToken(null);
      setUser(null);
      setProjects([]);
      setDashboardError("");
      setAuthCrossfading(false);
      setSessionNotice(notice);
      setIntroActive(false);
      setHeroSettled(true);

      const currentPath = locationPathRef.current;
      const fromPath =
        preserveFrom &&
        (currentPath === "/stories" ||
          (currentPath.startsWith("/editor/") && currentPath !== "/editor/guest"))
          ? currentPath
          : undefined;

      navigate(redirectTo, {
        replace: true,
        state: fromPath ? { from: fromPath } : undefined,
      });
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    const activeToken = token;
    if (activeToken) {
      await apiRequest(
        "/auth/logout",
        { method: "POST", skipAuthRedirect: true },
        activeToken
      ).catch(() => {});
    }
    clearLocalSession({ redirectTo: "/login", notice: "" });
  }, [token, clearLocalSession]);

  const handleLogoutAll = useCallback(async () => {
    const activeToken = token;
    if (activeToken) {
      await apiRequest(
        "/auth/logout-all",
        { method: "POST", skipAuthRedirect: true },
        activeToken
      );
    }
    clearLocalSession({
      redirectTo: "/login",
      notice: "Signed out of all devices. Sign in again to continue.",
    });
  }, [token, clearLocalSession]);

  // Global 401 Unauthorized handler: clear auth state and redirect cleanly to /login
  useEffect(() => {
    return registerUnauthorizedHandler(() => {
      clearLocalSession({
        redirectTo: "/login",
        notice: "Your session expired. Please sign in again.",
        preserveFrom: true,
      });
    });
  }, [clearLocalSession]);

  // Fetch user's stories whenever authenticated
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiRequest("/projects", {}, token)
      .then((data) => {
        if (!cancelled) setProjects(data);
      })
      .catch((err) => {
        if (!cancelled && err.status !== 401) {
          setDashboardError(err.message || "Could not load your stories.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedToken(token);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAuthSuccess = useCallback(
    (data) => {
      localStorage.setItem("sceneplot_token", data.access_token);
      localStorage.setItem("sceneplot_user", JSON.stringify(data.user));
      setToken(data.access_token);
      setUser(data.user);
      setSessionNotice("");
      setDashboardError("");
      openGuideIfFirstVisit();

      const fromTarget =
        typeof location.state?.from === "string" &&
        location.state.from.startsWith("/") &&
        location.state.from !== "/login"
          ? location.state.from
          : "/stories";
      navigate(fromTarget, { replace: true });
    },
    [location.state, navigate, openGuideIfFirstVisit]
  );

  const handleCreateProject = useCallback(
    async (title) => {
      const blankGraph = createBlankStarterGraph();
      const created = await apiRequest(
        "/projects",
        {
          method: "POST",
          body: JSON.stringify({
            title,
            graph_data: blankGraph,
          }),
        },
        token
      );
      setProjects((prev) => [created, ...prev]);
      return created;
    },
    [token]
  );

  const handleImportNewStory = useCallback(
    async ({ title, nodes, edges, cast }) => {
      setDashboardError("");
      const cleanTitle = (title || "Imported story").trim();
      const graphData = { nodes, edges, cast };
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
      return created;
    },
    [token]
  );

  const handleDeleteProject = useCallback(
    async (projectId) => {
      try {
        await apiRequest(`/projects/${projectId}`, { method: "DELETE" }, token);
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
      } catch (err) {
        if (err.status !== 401) {
          setDashboardError(err.message);
        }
      }
    },
    [token]
  );

  const handleProjectSaved = useCallback((updatedProject) => {
    const withPreview = {
      ...updatedProject,
      preview:
        updatedProject.preview ||
        (updatedProject.graph_data ? buildStoryPreview(updatedProject.graph_data) : undefined),
    };
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === withPreview.id);
      if (!exists) return [withPreview, ...prev];
      return prev.map((p) => (p.id === withPreview.id ? withPreview : p));
    });
  }, []);

  const clearDashboardError = useCallback(() => setDashboardError(""), []);
  const clearSessionNotice = useCallback(() => setSessionNotice(""), []);

  const authInitialMode = location.state?.mode === "register" ? "register" : "login";

  return (
    <>
      {introActive && location.pathname === "/" && (
        <LandingIntro
          key={introRunId}
          active={introActive}
          runId={introRunId}
          onSettleStart={handleIntroSettleStart}
          onComplete={handleIntroComplete}
        />
      )}

      <Routes>
        <Route
          path="/"
          element={
            <div className="hp-view-stage">
              <HomePage
                onLaunchGuest={handleLaunchGuest}
                onOpenAuth={handleOpenAuth}
                onOpenDashboard={handleOpenDashboard}
                isAuthenticated={isAuthenticated}
                onReplayIntro={handleReplayIntro}
                heroSettled={heroSettled}
              />
            </div>
          }
        />

        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to="/stories" replace />
            ) : (
              <div className={`hp-view-stage ${authCrossfading ? "is-exiting" : ""}`.trim()}>
                <AuthScreen
                  key={authInitialMode}
                  initialMode={authInitialMode}
                  onBackHome={handleGoHome}
                  onAuthSuccess={handleAuthSuccess}
                  onStartGuest={handleLaunchGuest}
                  onCrossfadeStart={setAuthCrossfading}
                  sessionNotice={sessionNotice}
                  onClearSessionNotice={clearSessionNotice}
                />
              </div>
            )
          }
        />

        <Route
          path="/stories"
          element={
            isAuthenticated ? (
              <StoriesDashboardRoute
                user={user}
                projects={projects}
                projectsLoading={projectsLoading}
                error={dashboardError}
                onClearError={clearDashboardError}
                onSetError={setDashboardError}
                onCreateProject={handleCreateProject}
                onImportNewStory={handleImportNewStory}
                onDeleteProject={handleDeleteProject}
                onOpenGuide={handleOpenGuide}
                onGoHome={handleGoHome}
                onLogout={handleLogout}
                onLogoutAll={handleLogoutAll}
              />
            ) : (
              <Navigate to="/login" state={{ from: "/stories" }} replace />
            )
          }
        />

        <Route
          path="/editor/guest"
          element={
            <GuestEditorRoute
              onOpenGuide={handleOpenGuide}
              onGoHome={handleGoHome}
            />
          }
        />

        <Route
          path="/editor/:storyId"
          element={
            isAuthenticated ? (
              <StoryEditorRoute
                token={token}
                user={user}
                projects={projects}
                onOpenGuide={handleOpenGuide}
                onGoHome={handleGoHome}
                onLogout={handleLogout}
                onLogoutAll={handleLogoutAll}
                onProjectSaved={handleProjectSaved}
              />
            ) : (
              <Navigate to="/login" state={{ from: location.pathname }} replace />
            )
          }
        />

        <Route
          path="*"
          element={<Navigate to={isAuthenticated ? "/stories" : "/"} replace />}
        />
      </Routes>

      <FieldManualModal open={guideOpen} onClose={handleCloseGuide} />
    </>
  );
}

export default App;
