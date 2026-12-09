import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, ArrowRight, Plus, Code2, Terminal, PanelsTopLeft, Folder, Search, Command } from "lucide-react";
import { api, localMode } from "../lib/api";
import { Brand, ThemeButton, ErrorNotice } from "../components/Common";


export function Landing({ theme, toggle }) {
  return (
    <div className="landing">
      <header className="site-header">
        <Brand />
        <ThemeButton {...{ theme, toggle }} />
      </header>
      <main className="hero">
        <div className="hero-copy">
          <span className="eyebrow">THE CLOUD WORKSPACE FOR FRONTEND</span>
          <h1>
            Make things.
            <br />
            Skip the setup.
          </h1>
          <p>
            Write, run and refine React applications in an isolated cloud
            workspace. Your editor, terminal and AI assistant, together.
          </p>
          <a className="primary" href="/api/auth/google">
            Continue with Google <ArrowRight size={17} />
          </a>
          <small>React + Vite · No local environment required</small>
        </div>
        <div className="hero-demo" aria-label="Illustration of the workspace">
          <div className="demo-top">
            <Brand />
            <span>workspace / app.jsx</span>
          </div>
          <div className="demo-body">
            <aside>
              <Folder size={16} /> src
              <br />
              <span>App.jsx</span>
              <br />
              <span>index.css</span>
            </aside>
            <div className="demo-code">
              <span>01</span> <b>export default</b> function App() {"{"}
              <br />
              <span>02</span> &nbsp; return (<br />
              <span>03</span> &nbsp;&nbsp; &lt;main&gt;
              <br />
              <span>04</span> &nbsp;&nbsp;&nbsp; Build something.
              <br />
              <span>05</span> &nbsp;&nbsp; &lt;/main&gt;
              <br />
              <span>06</span> &nbsp; );
              <br />
              <span>07</span> {"}"}
            </div>
          </div>
          <div className="demo-bottom">
            <Terminal size={16} /> <span>Vite development server</span>
            <i className="dot" /> Ready
          </div>
        </div>
      </main>
      <section className="features">
        {[
          [Code2, "A real code editor", "Edit the files, not just prompts."],
          [PanelsTopLeft, "Instant feedback", "See your app as it changes."],
          [
            Command,
            "AI in your workflow",
            "Describe changes and review the result.",
          ],
        ].map(([Icon, title, desc]) => (
          <article key={title}>
            <Icon size={22} />
            <h3>{title}</h3>
            <p>{desc}</p>
          </article>
        ))}
      </section>
      <footer>
        FrontendForge <span>Built for the way developers work.</span>
      </footer>
    </div>
  );
}
export default function Dashboard({ theme, toggle }) {
  const navigate = useNavigate(),
    [projects, setProjects] = useState([]),
    [loading, setLoading] = useState(!localMode),
    [login, setLogin] = useState(false),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [title, setTitle] = useState(""),
    [stage, setStage] = useState(""),
    [retry, setRetry] = useState(0);
  const dialog = useRef(),
    request = useRef();
  useEffect(() => {
    if (localMode) return;
    const c = new AbortController();
    setLoading(true);
    setError("");
    api
      .projects(c.signal)
      .then((x) => setProjects(x.projects || []))
      .catch((e) => {
        if (c.signal.aborted) return;
        if ([401, 403].includes(e.status)) setLogin(true);
        else setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [retry]);
  useEffect(() => () => request.current?.abort(), []);
  async function open(project) {
    if (request.current || (!project && !title.trim())) return;
    const c = new AbortController();
    request.current = c;
    setError("");
    try {
      if (!project) {
        if (!title.trim()) return;
        setStage("Creating project");
        project = localMode
          ? { _id: "local", title: title.trim() }
          : (await api.create(title.trim(), c.signal)).project;
        if (!localMode) setProjects((p) => [...p, project]);
      }
      dialog.current?.close();
      setStage("Starting sandbox");
      const sandbox = await api.start(project._id, c.signal);
      setStage("Almost ready");
      navigate(`/workspace/${project._id}`, { state: { project, sandbox } });
    } catch (e) {
      if (!c.signal.aborted) {
        if ([401, 403].includes(e.status)) setLogin(true);
        else setError(e.message);
      }
    } finally {
      request.current = null;
      setStage("");
    }
  }
  if (login) return <Landing {...{ theme, toggle }} />;
  return (
    <div className="dashboard">
      <header className="site-header">
        <Brand />
        <div className="header-actions">
          <span className="muted">Personal workspace</span>
          <a href="/login" className="primary">
            Sign in
          </a>
          <ThemeButton {...{ theme, toggle }} />
        </div>
      </header>
      <main className="dashboard-main">
        <div className="eyebrow">WORKSPACE / PROJECTS</div>
        <div className="page-heading">
          <div>
            <h1>Your projects</h1>
            <p>Pick up where you left off, or start something new.</p>
          </div>
          <button
            className="primary"
            disabled={!!stage}
            onClick={() => {
              setTitle("");
              dialog.current.showModal();
            }}
          >
            <Plus size={18} /> New project
          </button>
        </div>
        {localMode && (
          <div className="notice">
            Local development · Sandboxes are temporary. Authentication and
            saved projects are not enabled.
          </div>
        )}
        {error && (
          <ErrorNotice message={error} retry={() => setRetry((x) => x + 1)} />
        )}
        <div className="project-toolbar">
          <span>
            All projects <b>{projects.length}</b>
          </span>
          <label className="search">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects"
              aria-label="Search projects"
            />
          </label>
        </div>
        <div className="project-grid">
          {loading
            ? Array.from({ length: 3 }, (_, i) => (
                <div className="skeleton project-card" key={i} />
              ))
            : projects
                .filter((p) =>
                  p.title.toLowerCase().includes(query.toLowerCase()),
                )
                .map((p) => (
                  <button
                    className="project-card"
                    key={p._id}
                    disabled={!!stage}
                    onClick={() => open(p)}
                  >
                    <span className="project-icon">
                      <Code2 />
                    </span>
                    <strong>{p.title}</strong>
                    <span className="muted">React · Vite</span>
                    <ArrowUpRight className="project-arrow" size={18} />
                  </button>
                ))}
          {!loading && !projects.length && (
            <div className="empty-project">
              <Folder size={30} />
              <h3>A clean slate.</h3>
              <p>Create your first workspace to start building.</p>
              <button onClick={() => dialog.current.showModal()}>
                <Plus size={16} /> Create project
              </button>
            </div>
          )}
        </div>
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (stage) e.preventDefault();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            open();
          }}
        >
          <h2>New project</h2>
          <p>Give your workspace a name.</p>
          <label>
            Project name
            <input
              autoFocus
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="my-react-app"
            />
          </label>
          <div className="dialog-actions">
            <button type="button" onClick={() => dialog.current.close()}>
              Cancel
            </button>
            <button className="primary" disabled={!title.trim() || !!stage}>
              Create project
            </button>
          </div>
        </form>
      </dialog>
      {stage && (
        <div className="overlay">
          <div className="progress-card" role="status">
            <div className="skeleton progress-line" />
            <h2>{stage}</h2>
            <p>Preparing your cloud environment.</p>
            <button onClick={() => request.current?.abort()}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
