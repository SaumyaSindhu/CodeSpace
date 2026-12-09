# FrontendForge

Graphite / warm paper, lime accent. Inter and JetBrains Mono. CodeMirror 6 for modular language support. React 19, Vite, Tailwind 4, JavaScript.

## Run against your current CodeSpace project
Replace only the `frontend` directory (back up the old one). In PowerShell:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Start your existing Kubernetes cluster, ingress, sandbox/router/AI services first. The example env uses your current HTTP localhost ingress. Ensure wildcard agent and preview hostnames resolve in your browser. The local mode calls the real sandbox start endpoint, does not simulate authentication, and does not save projects. The backend currently ignores projectId. Do not expose this mode publicly.

## Final capstone backend
Set `VITE_LOCAL_SANDBOX=false`, configure `VITE_API_TARGET`, `VITE_AGENT_DOMAIN`, and `VITE_AGENT_PROTOCOL=https` for your deployment. Implement or port the reference auth service, project routes, database, Redis lifecycle and ingress auth route before using this mode. OAuth callback must return to the frontend origin with a usable cookie. Agent calls omit credentials because the existing agent uses wildcard CORS. Production requires agent authorization and restricted origins on the backend. Deploy with SPA history fallback and an API reverse proxy.

## Verification / limitations
- Source includes landing, projects, workspace, 404, error boundary, editor, terminal, chat, responsive panels and theme toggle.
- Stream parser accepts plain lines and Python `data:` frames, including error events. Activity classification is heuristic because backend messages are not typed.
- Sandbox probes keep an active workspace alive and mark it unreachable after repeated failures; backend does not currently expose a distinct expiry signal. Restart creates a new sandbox; persistence depends on backend.
- Cross-origin iframe load cannot reliably detect HTTP error pages; timeout and reload are provided.
- Cancel stops client stream consumption; server-side agent cancellation is not guaranteed. PTY resize is local only because backend has no resize event.
- Build and live integration not verified in this environment: npm registry access did not complete. No lockfile generated. Run `npm install` and `npm run build` locally. Accessibility contrast and browser behavior need manual testing.
- No backend files modified. No mock API.
