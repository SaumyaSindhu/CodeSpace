# CodeSpace frontend

The studio layout is adapted from the supplied LUMORA reference with CodeSpace branding, a near-black / midnight-blue / deep-teal gradient and neutral workspace panels. The existing React application, OAuth URL, REST/SSE calls, CodeMirror editor, xterm terminal and sandbox preview integration are retained. Dark is the default; the optional light studio theme remains available.

## Update your existing project

This is a frontend-only replacement. Keep all other directories and Kubernetes manifests exactly as they are.

1. Back up the current `frontend` directory and your existing `frontend/.env`.
2. Extract the included `frontend` directory into your CodeSpace project.
3. Restore your existing `frontend/.env`. The example file is unchanged; do not overwrite the working domain, protocol, API target or local/authenticated mode.
4. From `frontend`:

```powershell
npm ci
npm run dev
```

For a production bundle, run `npm run build` using your real deployment environment variables. Vite embeds `VITE_*` values at build time. Serve the generated `dist` with SPA history fallback and preserve the existing API routing.

## Layout controls

Toggle panels from the top bar. Drag separators to resize, double-click a separator to restore its default, or use Reset layout. At narrower widths, select the active panel from the top bar. Your selected studio theme and panel dimensions are saved locally.

No backend, agent, authentication service, S3, or EKS files have been altered. The existing frontend `src/lib/api.js`, sandbox/file/terminal/chat hooks, Vite proxy and example environment remain unchanged.
