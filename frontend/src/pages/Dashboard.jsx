import { useState } from "react";
import { ArrowRight, Check, Loader2, PanelLeftClose, Code2, Terminal, PanelsTopLeft, Folder, Command } from "lucide-react";
import { localMode } from "../lib/api";
import { Brand, ThemeButton, ErrorNotice } from "../components/Common";
import { useProjects, Sidebar, TopBar } from "../components/Shell";
import { useResizablePanels } from "../hooks/useResizablePanels";
import "./Landing.css";

const STEPS = ["Creating project", "Starting sandbox"];

export function Landing({ theme, toggle, checking = false }) {
  if (checking) {
    return (
      <main className="signin aurora">
        <Loader2 size={24} className="spin signin-spinner" aria-label="Checking session" />
      </main>
    );
  }

  return (
    <div className="landing-shell aurora">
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
          <a className="primary google-cta" href="/api/auth/google">
            <svg className="google-icon" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            <span>Continue with Google</span>
            <ArrowRight className="google-arrow" size={18} aria-hidden="true" />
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
        CodeSpace <span>Built for the way developers work.</span>
      </footer>
      </div>
    </div>
  );
}
export default function Dashboard({ theme, toggle }) {
  const data = useProjects();
  const { sizes, handle, reset } = useResizablePanels();
  const [title, setTitle] = useState("");
  const [tab, setTab] = useState("chat");
  const [side, setSide] = useState(true);
  const [home, setHome] = useState(true);
  if (data.login || (data.checking && !localMode)) return <Landing theme={theme} toggle={toggle} checking={!data.login} />;
  const current = STEPS.indexOf(data.stage);
  return (
    <div className="studio dashboard" data-tab={tab} style={{ "--sidebar": `${sizes.sidebar}px` }}>
      <TopBar theme={theme} toggle={toggle} tab={tab} open={{ projects: side, chat: home }} locked={["code", "preview", "terminal"]}
        onPick={(id, compact) => compact ? setTab(id) : id === "projects" ? setSide((x) => !x) : setHome((x) => !x)}
        onResetLayout={() => { reset(); setSide(true); setHome(true); setTab("chat"); }} />
      <main className="stage">
        <div className={`slot slot-projects ${side ? "" : "off"}`}>
          <Sidebar data={data} onNew={() => { setTitle(""); setHome(true); setTab("chat"); requestAnimationFrame(() => document.getElementById("title")?.focus()); }} onOpen={(p) => { setHome(true); setTab("chat"); data.open(p); }} onHide={() => setSide(false)} />
        </div>
        {side && home && <div className="resize vertical" {...handle("sidebar")} />}
        <section className={`slot slot-chat home aurora ${home ? "" : "off"}`}>
          <button className="icon-button home-hide" title="Hide prompt panel" aria-label="Hide prompt panel" onClick={() => setHome(false)}><PanelLeftClose size={16}/></button>
          <div className="home-inner">
            {data.stage ? (
              <div className="boot" role="status">
                <h2>Setting up your sandbox</h2>
                <ol>
                  {STEPS.map((s, i) => (
                    <li key={s} className={i > current ? "later" : ""}>
                      {i < current ? <Check size={16} /> : i === current ? <Loader2 size={16} className="spin" /> : <i />}{s}
                    </li>
                  ))}
                </ol>
                <button onClick={data.cancel}>Cancel</button>
              </div>
            ) : (
              <>
                <h1>What will you build today?</h1>
                <p>Name your project to create its sandbox. Then describe what to build.</p>
                <form className="prompt" onSubmit={(e) => { e.preventDefault(); data.open(null, title); }}>
                  <input id="title" autoFocus required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)}
                    aria-label="Project title" placeholder="Project title, e.g. Neighbourhood bakery" />
                  <button className="primary" disabled={!title.trim()}><ArrowRight size={16} /> Create project</button>
                </form>
              </>
            )}
            {localMode && <p className="note">Local development: sandboxes are temporary and projects are not saved.</p>}
            {data.error && <ErrorNotice message={data.error} retry={data.reload} />}
          </div>
        </section>
        {!home && <p className="all-hidden">All panels are hidden. Turn one back on from the bar above.</p>}
      </main>
    </div>
  );
}
