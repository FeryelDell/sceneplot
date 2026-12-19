import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import StoryEditor from "./StoryEditor";
import { applyTheme, getSavedTheme } from "./themes";
import ThemePicker from "./ThemePicker";
import { BrandMark, IconArrowRight, IconCornerDownRight, IconPlus } from "./Icons";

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
  return (
    <div className="auth-stage" aria-hidden="true">
      <div className="stage-toolbar tabular">
        <span>
          <strong>3</strong> scenes
        </span>
        <span>·</span>
        <span>
          <strong>2</strong> branches
        </span>
        <span>·</span>
        <span>Act I</span>
      </div>

      <div className="stage-graph">
        {/* Source Scene Card */}
        <div className="stage-card is-selected">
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
            <div className="stage-choice-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <span className="node-choice-icon">
                  <IconCornerDownRight />
                </span>
                Break the seal
              </span>
              <span className="stage-choice-dot" />
            </div>
            <div className="stage-choice-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <span className="node-choice-icon">
                  <IconCornerDownRight />
                </span>
                Leave it untouched
              </span>
              <span className="stage-choice-dot" />
            </div>
          </div>
        </div>

        {/* Connecting Bézier Threads */}
        <svg className="stage-wires" viewBox="0 0 64 296" fill="none">
          <path
            d="M0 220 C32 220, 32 74, 64 74"
            stroke="var(--accent)"
            strokeWidth="1.75"
          />
          <path
            d="M0 256 C32 256, 32 218, 64 218"
            stroke="var(--edge-color)"
            strokeWidth="1.75"
          />
        </svg>

        {/* Downstream Branch Cards */}
        <div className="stage-branches">
          <div className="stage-card">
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

          <div className="stage-card">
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
      </div>

      <div className="stage-caption">
        <span>Switch themes above to preview the canvas</span>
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
  const [newTitle, setNewTitle] = useState("");
  const [activeProject, setActiveProject] = useState(null);

  // Sync HTML data-theme attribute whenever theme changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!token) return;
    apiRequest("/projects", {}, token)
      .then((data) => setProjects(data))
      .catch(() => handleLogout());
  }, [token]);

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
  }

  function handleLogout() {
    localStorage.removeItem("sceneplot_token");
    localStorage.removeItem("sceneplot_user");
    setToken(null);
    setUser(null);
    setIsGuest(false);
    setProjects([]);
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

    try {
      const fullProject = await apiRequest(`/projects/${proj.id}`, {}, token);
      setActiveProject(fullProject);
    } catch (err) {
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

                <button type="submit" className="btn-primary auth-submit">
                  {isRegister ? "Create account" : "Sign in"}
                </button>
              </form>

              <div className="auth-secondary-row">
                <button type="button" onClick={handleGuestMode} className="btn-secondary btn-sm">
                  Try guest sandbox
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(!isRegister);
                    setError("");
                  }}
                  className="btn-link"
                >
                  {isRegister ? "Sign in instead" : "Create account"}
                </button>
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
      <StoryEditor
        project={activeProject}
        isGuest={isGuest}
        token={token}
        theme={theme}
        onThemeChange={setTheme}
        onBack={() => setActiveProject(null)}
        onProjectSaved={(updatedProject) => {
          setActiveProject(updatedProject);
          setProjects((prev) =>
            prev.map((p) => (p.id === updatedProject.id ? updatedProject : p))
          );
        }}
      />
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
          <ThemePicker theme={theme} onChange={setTheme} />

          <div className="account-chip" title={isGuest ? "Guest sandbox" : user?.email}>
            <span className="account-avatar">
              {isGuest ? "G" : (user?.email || "U").charAt(0).toUpperCase()}
            </span>
            <span>{isGuest ? "Guest sandbox" : user?.email}</span>
          </div>

          <button type="button" onClick={handleLogout} className="btn-ghost">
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

          <form onSubmit={handleCreateProject} className="create-bar">
            <input
              type="text"
              placeholder="Story title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary">
              <IconPlus />
              <span>New story</span>
            </button>
          </form>
        </div>

        {error && (
          <p className="field-error" style={{ marginBottom: "16px" }}>
            {error}
          </p>
        )}

        {projects.length === 0 ? (
          <div className="empty-studio">
            <p className="empty-studio-title">No stories yet</p>
            <p className="empty-studio-text">
              Enter a title above to create your first branching script
            </p>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((proj) => (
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
                      fill="var(--node-bg)"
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
                      fill="var(--node-bg)"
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
                      fill="var(--node-bg)"
                      stroke="var(--border-strong)"
                      strokeWidth="1"
                    />
                    <rect x="104" y="47" width="2.5" height="14" rx="1" fill="var(--kind-action)" />
                    <circle
                      cx="188"
                      cy="18"
                      r="8"
                      fill="var(--node-bg)"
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
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(proj.id)}
                      className="btn-ghost btn-danger btn-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
