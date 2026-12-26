import { useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { localMode } from "../lib/api";
import { Mark, ThemeButton, ErrorNotice } from "../components/Common";
import { useProjects, Sidebar, TopBar } from "../components/Shell";

const STEPS = ["Creating project", "Starting sandbox"];

export function Landing({ theme, toggle }) {
  return (
    <main className="signin aurora">
      <div className="signin-theme"><ThemeButton theme={theme} toggle={toggle} /></div>
      <div className="signin-card">
        <Mark />
        <h1>FrontendForge</h1>
        <p>Sign in to create your project and start building.</p>
        <a className="google" href="/api/auth/google">
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
          Sign in with Google
        </a>
      </div>
    </main>
  );
}

export default function Dashboard({ theme, toggle }) {
  const data = useProjects();
  const [title, setTitle] = useState("");
  const [tab, setTab] = useState("chat");
  const [side, setSide] = useState(true);
  if (data.login) return <Landing theme={theme} toggle={toggle} />;
  const current = STEPS.indexOf(data.stage);
  return (
    <div className="studio" data-tab={tab}>
      <TopBar theme={theme} toggle={toggle} tab={tab} open={{ projects: side, chat: true }} locked={["code", "preview", "terminal"]}
        onPick={(id, compact) => (compact ? setTab(id) : id === "projects" && setSide((x) => !x))} />
      <main className="stage">
        <div className={`slot slot-projects ${side ? "" : "off"}`}>
          <Sidebar data={data} onNew={() => { setTitle(""); setTab("chat"); document.getElementById("title")?.focus(); }} onOpen={data.open} />
        </div>
        <section className="slot slot-chat home aurora">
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
                  <button className="primary" disabled={!title.trim()}>Create project <ArrowRight size={15} /></button>
                </form>
              </>
            )}
            {localMode && <p className="note">Local development: sandboxes are temporary and projects are not saved.</p>}
            {data.error && <ErrorNotice message={data.error} retry={data.reload} />}
          </div>
        </section>
      </main>
    </div>
  );
}
