import React, { Suspense, lazy, Component } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, useParams } from "react-router-dom";
import { useTheme } from "./hooks/useTheme";
import Dashboard, { Landing } from "./pages/Dashboard";
import "@fontsource-variable/geist";
import "@fontsource/jetbrains-mono/400.css";
import "./index.css";

const Workspace = lazy(() => import("./pages/Workspace"));
class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <main className="center">
        <h1>Something went wrong.</h1>
        <p>{this.state.error.message}</p>
        <button onClick={() => location.reload()}>Reload workspace</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
function Keyed(props) {
  return <Workspace key={useParams().projectId} {...props} />;
}
function App() {
  const [theme, toggle] = useTheme();
  return (
    <BrowserRouter>
      <Boundary>
        <Suspense fallback={<div className="center">Loading workspace…</div>}>
          <Routes>
            <Route
              path="/"
              element={<Dashboard theme={theme} toggle={toggle} />}
            />
            <Route
              path="/workspace/:projectId"
              element={<Keyed theme={theme} toggle={toggle} />}
            />
            <Route
              path="*"
              element={
                <main className="center">
                  <h1>404</h1>
                  <p>This page does not exist.</p>
                  <Link to="/">Back to projects</Link>
                </main>
              }
            />
            <Route
              path="/login"
              element={<Landing theme={theme} toggle={toggle} />}
            />
          </Routes>
        </Suspense>
      </Boundary>
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
