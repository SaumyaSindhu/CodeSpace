# CodeSpace

CodeSpace is a browser-based IDE for building React apps with an AI assistant. Create a project, ask Gemini to edit it, inspect the changes in CodeMirror, run commands in a terminal and see the result in a live Vite preview.

[Watch the demo](https://github.com/user-attachments/assets/aed2d7b1-4320-40a7-b810-1b77b77332d7) · [Local setup](#local-setup) · [Architecture](#architecture) · [API reference](#api-reference) · [Troubleshooting](#troubleshooting)

> [!WARNING]
> **Development prototype.** Run CodeSpace in a private, trusted environment. The project API checks ownership, but the file agent, terminal and AI invocation endpoint lack equivalent access checks. Anyone who can reach a workspace may be able to read files or run commands.

## What you can do

- Sign in with Google, create projects and reopen them from the dashboard.
- Ask the AI assistant to inspect and update project files. Tool activity and responses stream to the browser.
- Edit files directly or use an interactive shell. Both operate on the same directory that Vite watches for changes.
- Resume work in a fresh Kubernetes Pod using files previously synced to Amazon S3.

## Local setup

The following PowerShell commands assume Docker Desktop with Kubernetes enabled, a local cluster in the `default` namespace and a separate Vite frontend. Run commands from the repository root unless indicated otherwise.

### 1. Prepare the environment

Install Git, Node.js 22 with npm, Docker, kubectl and Skaffold with support for the [v4beta12 configuration](skaffold.yml). The cluster needs an ingress controller that handles the `nginx` class on local port 80. The backend runs in containers.

```powershell
git clone https://github.com/SaumyaSindhu/CodeSpace.git
Set-Location CodeSpace
kubectl config current-context
kubectl get nodes
kubectl get ingressclass
```

Confirm the context points to your development cluster. The [ingress rules](k8s/ingress.yml) expect `localhost`, `<id>.agent.localhost` and `<id>.preview.localhost` to reach the same controller. Each active workspace requests 750m CPU and 1500Mi memory in addition to the platform services.

### 2. Configure external services

The deployment expects databases, messaging and third-party accounts to be available separately. Use connection strings reachable **from inside the cluster**. Inside a Pod, localhost refers to that Pod.

| Dependency | Configuration |
| --- | --- |
| MongoDB | Supply connection strings for user records and project metadata. |
| Redis | Use database 0. The manager runs `CONFIG SET notify-keyspace-events Ex` on startup. Use a dedicated development instance that permits this operation. |
| RabbitMQ | Provide a broker URL. The OAuth callback publishes a login event before issuing the session cookie. |
| Google OAuth | Register `http://localhost:5173/api/auth/google/callback` as the exact redirect URI. The notification worker also needs a Gmail sender and refresh token. |
| Gemini | Supply a Google API key with access to the model configured in [code_agent.py](ai-orchestration/src/agents/code_agent.py). |
| Amazon S3 | Create a development bucket. Set **`bucketName` in [sync.js](sandbox/sync-agent/sync.js)** to your bucket before building. The sync worker needs to list the bucket and read and write project objects in the configured region. |

Copy the [secret template](k8s/secrets.yml.example) once. If a local file already exists, keep it and check its keys against the template.

```powershell
if (!(Test-Path k8s/secrets.yml)) {
    Copy-Item k8s/secrets.yml.example k8s/secrets.yml
}
```

Fill in the following `stringData` values in `k8s/secrets.yml`. Keep credentials out of Git and frontend variables.

| Kubernetes Secret | Keys used by the application |
| --- | --- |
| `database` | `AUTH` and `SANDBOX` for MongoDB, `REDIS_URL`, `RABBITMQ_URL` |
| `google` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `EMAIL_USER` |
| `jwt` | `JWT_SECRET` shared by auth and the sandbox manager |
| `auth-session-secret` | `SESSION_SECRET` |
| `ai-secret` | `GOOGLE_API_KEY` |
| `aws` | `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` |

The template also contains `database.AI`. The current AI deployment does not consume it.

### 3. Deploy the backend

```powershell
kubectl apply -n default -f k8s/secrets.yml
skaffold dev --namespace default
```

Keep this terminal running. [Skaffold](skaffold.yml) builds eight images and applies the platform manifests. The manager creates workspace Pods later, when users start projects. Its [Pod definition](sandbox/server/src/kubernetes/pod.js) uses the local image names `template`, `agent` and `sync-agent`. Ensure the cluster can resolve these exact names.

In another terminal, check the deployment and the manager's HTTP endpoint.

```powershell
kubectl -n default get deployments,pods,svc,ingress
Invoke-RestMethod http://localhost/api/sandbox/health
```

Expect a message saying “Server is healthy”. This checks the manager HTTP route. The workspace smoke test below exercises the remaining services.

### 4. Start the frontend

```powershell
Set-Location frontend
if (!(Test-Path .env)) {
    Copy-Item .env.example .env
}
npm ci
```

Set these values in `frontend/.env` before starting Vite.

```dotenv
VITE_API_TARGET=http://localhost
VITE_AGENT_DOMAIN=localhost
VITE_AGENT_PROTOCOL=http
VITE_LOCAL_SANDBOX=false
```

**Use `false` even for local development with this backend.** The example's `true` setting skips project creation and supplies a temporary ID. The server requires a real project owned by the signed-in user.

```powershell
npm run dev -- --port 5173 --strictPort
```

Open [http://localhost:5173](http://localhost:5173). The [Vite proxy](frontend/vite.config.js) forwards `/api` requests to ingress. Agent and preview requests use their own subdomains.

### 5. Verify a complete workflow

1. Sign in with Google and create a project. Wait for the starter app to appear.
2. Edit the heading in `src/App.jsx`, save and check the preview. Run `pwd` in the terminal and expect `/workspace`.
3. Ask the assistant to change the heading again. Check the streamed activity, source file and preview.
4. Confirm the updated file reached S3 under `<projectId>/src/App.jsx`. Reopen the project and verify the edit appears in the new workspace.

To check the frontend production build, run `npm run build` from `frontend/`. Stop the Vite and Skaffold processes with Ctrl+C when finished. Check for remaining dynamic Pods and Services before leaving the cluster. Their cleanup depends on the running manager.

## Architecture

```mermaid
flowchart TD
    Browser[React browser IDE] --> Ingress[NGINX Ingress]
    Ingress -->|/api/auth| Auth[Auth]
    Ingress -->|/api/sandbox| Manager[Sandbox manager]
    Ingress -->|/api/ai| AI[AI orchestration]
    Ingress -->|Wildcard hosts| Router[Router]
    Auth --> Mongo[(MongoDB)]
    Auth --> MQ[RabbitMQ] --> Notify[Notification worker] --> Gmail[Gmail]
    Manager --> Mongo
    Manager <--> Redis[(Redis)]
    Router --> Redis
    Manager --> K8s[Kubernetes API]
    K8s -->|Creates| Service[Per-session ClusterIP Service]
    Router --> Service
    AI <--> Gemini[Gemini]
    AI -->|File tools| Service
    Service -->|80 to 5173| Vite
    Service -->|3000| Agent
    subgraph Workspace [One Pod per session]
        Init[Init container] -->|Seeds| Volume[(Shared emptyDir)]
        Vite[Vite preview] --- Volume
        Agent[File and terminal agent] --- Volume
        Sync[Sync agent] --- Volume
    end
    Sync <--> S3[(Amazon S3)]
```

### Repository map

| Directory | Responsibility |
| --- | --- |
| [frontend](frontend/) | React dashboard and IDE with CodeMirror, xterm.js and a preview iframe |
| [auth](auth/) | Google OAuth, MongoDB users, one-hour HTTP-only JWT cookie and login events |
| [notification](notification/) | RabbitMQ consumer and Nodemailer email delivery |
| [ai-orchestration](ai-orchestration/) | FastAPI, LangChain and Gemini with [file tools](ai-orchestration/src/agents/tools.py) and Server-Sent Events |
| [sandbox/server](sandbox/server/) | Express project API, ownership checks, Kubernetes provisioning and expiry handling |
| [sandbox/router](sandbox/router/) | Host-based HTTP routing and WebSocket upgrades for terminal and hot reload |
| [sandbox/template](sandbox/template/) | React starter files, installed dependencies and Vite server |
| [sandbox/agent](sandbox/agent/) | File operations and a shared node-pty shell over Socket.IO |
| [sandbox/sync-agent](sandbox/sync-agent/) | S3 restore and Chokidar file uploads |
| [k8s](k8s/) | Deployments, Services, ingress, RBAC and secret template |

### What survives a restart?

A **project ID** identifies a MongoDB record and its S3 prefix. A **sandbox ID** identifies a temporary running session. Starting the same project twice creates two workspaces that share a storage prefix.

1. **Provision.** The [start route](sandbox/server/src/routes/sandbox.routes.js) verifies ownership, generates a UUID v7 and creates a Pod, a ClusterIP Service and a Redis key concurrently. HTTP 201 means the create calls succeeded. The frontend probes the agent while the workspace starts.
2. **Restore.** An init container copies the starter template into an `emptyDir` volume. Vite, the agent and the sync worker mount it at `/workspace`. The worker downloads existing objects or uploads eligible starter files for a new project.
3. **Edit.** Vite watches the directory for hot reload. The sync worker independently uploads added and changed files. A successful local save can precede the S3 upload.
4. **Reclaim.** The [router](sandbox/router/src/config/redis.js) refreshes a **20-minute Redis TTL** on proxied HTTP requests. When the key expires, the [subscriber](sandbox/server/src/config/redis.js) asks Kubernetes to delete the Pod and Service. The shell and local volume disappear. MongoDB metadata and uploaded S3 objects remain.

The [frontend](frontend/src/hooks/useSandbox.js) polls every 30 seconds while healthy, so an open tab can keep an idle workspace alive. WebSocket frames alone do not renew the timer. Missed expiry events can leave resources behind.

## API reference

The browser uses the `token` cookie for project requests. The sandbox manager also accepts a bearer token. Paths below are relative to the frontend origin.

| Method | Path | Request or result |
| --- | --- | --- |
| GET | `/api/auth/google` | Starts Google sign-in |
| GET | `/api/auth/google/callback` | Handles OAuth, sets the cookie and redirects to the dashboard |
| GET | `/api/sandbox/health` | Public manager health check |
| POST | `/api/sandbox/project` | `{"title":"Portfolio"}` returns a project with an `_id` |
| GET | `/api/sandbox/projects` | Lists the signed-in user's projects |
| POST | `/api/sandbox/start` | `{"projectId":"<MongoDB project ID>"}` returns `sandboxId` and `previewUrl` |
| POST | `/api/ai/invoke` | `{"message":"Change the heading","projectId":"<sandbox ID>"}` streams AI events |

**The two `projectId` fields have different meanings.** Start takes the persistent project ID. AI invocation takes the active sandbox ID because its tools contact `sandbox-service-<sandboxId>:3000` directly.

### Workspace API

Use `http://<sandboxId>.agent.localhost` for files and Socket.IO. The preview is served separately at `http://<sandboxId>.preview.localhost`.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/list-files` | Lists relative paths, excluding node_modules, dist and .git directories |
| GET | `/read-files?files=src/App.jsx,src/main.jsx` | Returns UTF-8 file contents |
| PATCH | `/update-files` | `{"updates":[{"file":"src/App.jsx","content":"..."}]}` replaces full file contents |
| POST | `/create-files` | `{"files":[{"file":"src/ui/Card.jsx","content":"..."}]}` creates parent directories and can overwrite files |

Inspect individual batch results for errors even on HTTP success. Terminal clients send `terminal-input` and receive `terminal-output`. All clients connected to one agent share its shell.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Dashboard returns 401 or start returns 404 | Sign in again, check `VITE_LOCAL_SANDBOX=false` and pass a project ID owned by that user. |
| OAuth redirect fails | Confirm port 5173, the exact callback URI, Google credentials, MongoDB and RabbitMQ connectivity. |
| Pod stays Pending or shows ImagePullBackOff | Inspect scheduling events, available resources and the three runtime image names on the node. |
| Preview returns 502 or 503 | Check wildcard resolution, the Service selector, endpoints and Vite logs. Slow startup can trigger the UI's expired state. |
| Files are missing after reopening | Check the bucket name, region, credentials, sync logs and S3 prefix. Wait for restore before editing. |
| AI fails to edit files | Check the Gemini key, configured model and active sandbox ID sent to the AI endpoint. |
| Pod remains after 20 minutes | Close polling tabs, then check Redis database 0, expiry notifications, manager logs and [RBAC](k8s/rbac.yml). |

```powershell
kubectl -n default get pods,svc,endpoints
kubectl -n default logs deployment/sandbox-deployment
kubectl -n default logs deployment/ai-deployment
$sid = '<replace with sandbox ID>'
kubectl -n default describe pod "sandbox-pod-$sid"
kubectl -n default logs "sandbox-pod-$sid" -c sync-agent-container
```

## Known limitations

- **Access and isolation.** Add authorization to runtime and AI requests, enforce filesystem boundaries and restrict workload privileges and network access before accepting untrusted users.
- **Persistence.** Sync skips dotfiles, node_modules and .env matches. Deletions do not propagate to S3. Restore reads one listing page and may overlap live edits. Concurrent sessions can overwrite each other's uploads.
- **Lifecycle.** Provisioning lacks automatic rollback. The manager has no periodic reconciliation for missed expiry events. Agent availability does not guarantee that Vite and restore have finished.
- **Deployment.** [The EKS configuration](skaffold-eks.yaml) references a specific registry. A hosted environment also requires matching runtime image references, domains, OAuth redirects, TLS and WebSocket settings.

## Contributing

For bug reports, include reproduction steps, the expected and actual behavior, and sanitized logs. For pull requests, describe the affected services and how you verified the change. Include screenshots for visible IDE changes. Never include tokens, credentials or private workspace contents.

**Author** · [Saumya Sindhu](https://github.com/SaumyaSindhu)
