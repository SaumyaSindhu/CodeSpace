import { useState, useEffect, lazy, Suspense } from "react";
import { useLocation, useParams, useNavigate, Navigate } from "react-router-dom";
import { RotateCw, Code2, Files, RefreshCw, X } from "lucide-react";
import { IconButton, ErrorNotice } from "../components/Common";
import { useProjects, Sidebar, TopBar } from "../components/Shell";
import Explorer from "../components/Explorer";
import Preview from "../components/Preview";
import Chat from "../components/Chat";
import { useSandbox } from "../hooks/useSandbox";
import { useFiles } from "../hooks/useFiles";
import { useResizablePanels } from "../hooks/useResizablePanels";

const Editor = lazy(() => import("../components/Editor"));
const TerminalPanel = lazy(() => import("../components/TerminalPanel"));

export default function Workspace({ theme, toggle }) {
  const { projectId } = useParams(), { state } = useLocation(), navigate = useNavigate();
  const session = useSandbox(projectId, state?.sandbox), id = session.sandbox?.sandboxId;
  const model = useFiles(id), data = useProjects(), { sizes, handle, reset } = useResizablePanels();
  const [open, setOpen] = useState({ projects: true, chat: true, code: true, preview: true, terminal: true });
  const [tab, setTab] = useState("chat"), [tree, setTree] = useState(true);
  const dirty = () => model.tabs.some((t) => t.value !== t.saved);
  const hide = (key) => () => setOpen((o) => ({ ...o, [key]: false }));
  const show = (key) => { setOpen((o) => ({ ...o, [key]: true })); setTab(key); };

  useEffect(() => { if (session.status === "ready") model.refresh(); }, [session.status, model.refresh]);
  useEffect(() => { if (model.active) show("code"); }, [model.active]);
  useEffect(() => {
    function keys(e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === "s") { e.preventDefault(); model.save(); }
      if (e.key.toLowerCase() === "k") { e.preventDefault(); show("chat"); requestAnimationFrame(() => document.getElementById("chat-input")?.focus()); }
      if (e.key === "`") { e.preventDefault(); setOpen((o) => ({ ...o, terminal: !o.terminal })); setTab("terminal"); }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [model]);
  useEffect(() => {
    const warn = (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [model.tabs]);

  const leave = () => !dirty() || confirm("Leave with unsaved edits?");
  const restart = () => { if (!dirty() || confirm("Restart and discard unsaved edits?")) session.restart(); };
  if (data.login) return <Navigate to="/login" />;

  const slot = (key) => `slot slot-${key} ${open[key] ? "" : "off"}`;
  const top = open.code || open.preview;
  return (
    <div className="studio" data-tab={tab} style={{ "--sidebar": `${sizes.sidebar}px`, "--chat": `${sizes.left}px`, "--files": `${sizes.files}px`, "--preview": `${sizes.right}px`, "--term": `${sizes.bottom}px` }}>
      <TopBar theme={theme} toggle={toggle} tab={tab} open={open} title={state?.project?.title || "Workspace"} status={session.status}
        onPick={(key, compact) => (compact ? show(key) : setOpen((o) => ({ ...o, [key]: !o[key] })))}
        locked={!id ? ["code","preview","terminal"] : []}
        onResetLayout={() => { reset(); setOpen({ projects: true, chat: true, code: true, preview: true, terminal: true }); setTree(true); setTab("chat"); }}>
        <IconButton icon={RotateCw} label="Restart sandbox" disabled={session.status === "starting"} onClick={restart} />
      </TopBar>
      {session.error && <ErrorNotice message={session.error} retry={restart} />}
      {data.error && <ErrorNotice message={data.error} retry={data.reload} />}
      <main className="stage">
        <div className={slot("projects")}>
          <Sidebar data={data} activeId={projectId} onNew={() => leave() && navigate("/")}
            onOpen={(p) => p._id !== projectId && leave() && data.open(p)} onHide={hide("projects")} />
        </div>
        {open.projects && <div className="resize vertical" {...handle("sidebar")} />}
        {!id ? (
          <div className="slot center home aurora">
            <h2>{session.status === "starting" ? "Starting sandbox…" : "Start your workspace"}</h2>
            <p>A new isolated environment will be created.</p>
            <button className="primary" disabled={session.status === "starting"} onClick={restart}>Start sandbox</button>
          </div>
        ) : (
          <>
            <div className={`${slot("chat")} ${!top && !open.terminal ? "fill" : ""}`}><Chat key={id} id={id} onDone={model.afterAI} collapse={hide("chat")} /></div>
            {open.chat && (top || open.terminal) && <div className="resize vertical" {...handle("left")} />}
            <div className={`work ${top || open.terminal ? "" : "off"}`}>
              <div className={`work-top ${top ? "" : "off"}`}>
                <section className={slot("code")} aria-label="Code">
                  <div className="pane-heading code-heading">
                    <strong><Code2 size={14} />Code</strong>
                    <span className="preview-address" title={model.active}>{model.active}</span>
                    <div>
                      <IconButton icon={Files} label={tree ? "Hide files" : "Show files"} aria-pressed={tree} onClick={() => setTree(v => !v)} />
                      <IconButton icon={RefreshCw} label="Refresh files" onClick={model.refresh} />
                      <IconButton icon={X} label="Hide code" onClick={hide("code")} />
                    </div>
                  </div>
                  <div className="code-layout">
                  {tree && <Explorer model={model} />}
                  {tree && <div className="resize vertical file-resize" {...handle("files")} />}
                  <Suspense fallback={<div className="center">Loading editor…</div>}><Editor model={model} theme={theme} /></Suspense>
                  </div>
                </section>
                {open.code && open.preview && <div className="resize vertical" {...handle("right")} />}
                <div className={`${slot("preview")} ${open.code ? "" : "fill"}`}><Preview url={session.sandbox.previewUrl} collapse={hide("preview")} /></div>
              </div>
              {top && open.terminal && <div className="resize horizontal" {...handle("bottom")} />}
              <div className={`${slot("terminal")} ${top ? "" : "fill"}`}>
                <Suspense fallback={<div className="center">Loading terminal…</div>}>
                  <TerminalPanel id={id} theme={theme} collapse={hide("terminal")} />
                </Suspense>
              </div>
            </div>
          </>
        )}
      {id && !open.chat && !top && !open.terminal && <p className="all-hidden">All panels are hidden. Turn one back on from the bar above.</p>}
      </main>
    </div>
  );
}
