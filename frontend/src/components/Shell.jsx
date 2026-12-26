import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SquarePen, Search, RefreshCw, PanelLeft, MessageSquare, Code2, Eye, TerminalSquare, PanelLeftClose, RotateCcw } from "lucide-react";
import { api, localMode } from "../lib/api";
import { Brand, ThemeButton, IconButton } from "./Common";

export function useProjects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(!localMode);
  const [checking, setChecking] = useState(!localMode);
  const [login, setLogin] = useState(false);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");
  const [retry, setRetry] = useState(0);
  const request = useRef(null);
  const fail = (e) => ([401, 403].includes(e.status) ? setLogin(true) : setError(e.message));

  useEffect(() => {
    if (localMode) return;
    const c = new AbortController();
    setLoading(true);
    setError("");
    api.projects(c.signal)
      .then((x) => { setProjects(x.projects || []); setLogin(false); })
      .catch((e) => !c.signal.aborted && fail(e))
      .finally(() => { if (!c.signal.aborted) { setLoading(false); setChecking(false); } });
    return () => c.abort();
  }, [retry]);
  useEffect(() => () => request.current?.abort(), []);

  async function open(project, title = "") {
    if (request.current || (!project && !title.trim())) return;
    const c = (request.current = new AbortController());
    setError("");
    try {
      if (!project) {
        setStage("Creating project");
        project = localMode
          ? { _id: "local", title: title.trim() }
          : (await api.create(title.trim(), c.signal)).project;
        if (!localMode) setProjects((p) => [...p, project]);
      }
      setStage("Starting sandbox");
      const sandbox = await api.start(project._id, c.signal);
      navigate(`/workspace/${project._id}`, { state: { project, sandbox } });
    } catch (e) {
      if (!c.signal.aborted) fail(e);
    } finally {
      request.current = null;
      setStage("");
    }
  }
  return {
    projects, loading, checking, login, error, stage, open,
    cancel: () => request.current?.abort(),
    reload: () => setRetry((x) => x + 1),
  };
}

export function Sidebar({ data, activeId, onNew, onOpen, onHide }) {
  const [query, setQuery] = useState("");
  const shown = data.projects.filter((p) => p.title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <nav className="sidebar" aria-label="Projects">
      <div className="sidebar-brand"><Brand />{onHide && <IconButton icon={PanelLeftClose} label="Hide sidebar" onClick={onHide} />}</div>
      <button className="new-project" onClick={onNew}><SquarePen size={15} /> New project</button>
      <label className="search">
        <Search size={15} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search projects" />
      </label>
      <div className="side-label">Projects <IconButton icon={RefreshCw} label="Reload projects" onClick={data.reload} /></div>
      <div className="project-list">
        {data.loading ? <div className="skeleton list-skeleton" /> : shown.map((p) => (
          <button key={p._id} disabled={!!data.stage} aria-current={p._id === activeId || undefined} onClick={() => onOpen(p)} title={p.title}>
            <b>{p.title.charAt(0).toUpperCase()}</b><span>{p.title}</span>
          </button>
        ))}
        {!data.loading && !shown.length && <p>{query ? "No match." : "Your projects will appear here."}</p>}
      </div>
    </nav>
  );
}

const PANELS = [["projects", "Projects", PanelLeft], ["chat", "Chat", MessageSquare], ["code", "Code", Code2], ["preview", "Preview", Eye], ["terminal", "Terminal", TerminalSquare]];

export function TopBar({ title, status, open, tab, onPick, locked = [], theme, toggle, children, onResetLayout }) {
  const [compact, setCompact] = useState(() => matchMedia("(max-width: 1023px)").matches);
  useEffect(() => {
    const query = matchMedia("(max-width: 1023px)");
    const sync = () => setCompact(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return (
    <header className="topbar">
      {(compact || !open.projects) && <div className="topbar-brand"><Brand /></div>}
      <div className="topbar-title">
        {status && <span className={`status-dot ${status}`} />}
        <span>{title}</span>
        {status && <small role="status">{{ready:"Live",starting:"Starting",idle:"Idle",expired:"Offline",error:"Failed"}[status] || status}</small>}
      </div>
      <div className="panel-toggle" role="group" aria-label="Panels">
        {PANELS.map(([id, label, Icon]) => (
          <button key={id} aria-label={label} title={locked.includes(id) ? `${label} opens when you create a sandbox` : label} disabled={locked.includes(id)} aria-pressed={!locked.includes(id) && (compact ? tab === id : open[id])} onClick={() => onPick(id, compact)}>
            <Icon size={14} /><span>{label}</span>
          </button>
        ))}
      </div>
      {onResetLayout && !compact && <button className="reset-layout" onClick={onResetLayout} title="Restore default panel sizes"><RotateCcw size={14} />Reset layout</button>}
      {children}
      <ThemeButton theme={theme} toggle={toggle} />
    </header>
  );
}
