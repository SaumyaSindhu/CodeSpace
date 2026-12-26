# CodeSpace — AI-Powered Cloud Development Platform

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js&logoColor=white) ![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white) ![Kubernetes](https://img.shields.io/badge/Kubernetes-326CE5?logo=kubernetes&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white) ![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4) ![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white) ![Redis](https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=white) ![RabbitMQ](https://img.shields.io/badge/RabbitMQ-FF6600?logo=rabbitmq&logoColor=white)

CodeSpace is a browser-based development platform that combines AI-assisted React website generation with on-demand Kubernetes coding environments. Users can interact with an AI agent, inspect and edit source files, run terminal commands, and preview changes through a single browser interface.

**Status:** Local development prototype. Public cloud hosting and production security hardening are not included in the current implementation.

https://github.com/user-attachments/assets/aed2d7b1-4320-40a7-b810-1b77b77332d7

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Microservices](#microservices)
- [Sandbox lifecycle](#sandbox-lifecycle)
- [AI orchestration](#ai-orchestration)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Local setup](#local-setup)
- [API reference](#api-reference)
- [Data and messaging](#data-and-messaging)
- [Kubernetes configuration](#kubernetes-configuration)
- [Troubleshooting](#troubleshooting)
- [Limitations and roadmap](#limitations-and-roadmap)

## Features

- Dynamic provisioning of React + Vite environments through the Kubernetes API.
- Five core microservices with separate responsibilities.
- AI tool calling with Python, FastAPI, LangChain, LangGraph and Google Gemini.
- Live previews with Vite hot module replacement (HMR).
- Browser-based file explorer and CodeMirror editor.
- Interactive xterm.js terminal backed by Socket.IO and node-pty.
- Google OAuth 2.0 login and HTTP-only JWT cookies.
- Redis-based inactivity tracking and expiry-triggered resource deletion logic.
- RabbitMQ-based login notification workflow with Gmail OAuth2 and Nodemailer.
- Automated local image builds and Kubernetes deployment using Skaffold.

## Architecture

```mermaid
flowchart TB
    UI[React browser IDE] --> ING[NGINX Ingress]
    subgraph K8S[Kubernetes cluster]
        ING -->|/api/auth| AUTH[Auth service]
        ING -->|/api/sandbox| SB[Sandbox service]
        ING -->|/api/ai| AI[Python AI orchestration]
        ING -->|Wildcard hosts| ROUTER[Router service]
        NOTIFY[Notification service]
        SB -->|Create and delete| API[Kubernetes API]
        API --> SVC[Per-sandbox ClusterIP service]
        ROUTER --> SVC
        AI -->|Internal HTTP tools| SVC
        subgraph POD[Dynamic sandbox pod]
            VITE[React + Vite container]
            AGENT[File API + PTY agent]
            VOL[(Shared emptyDir workspace)]
            VITE --- VOL
            AGENT --- VOL
        end
        SVC --> VITE
        SVC --> AGENT
    end
    AUTH --> DB[(MongoDB)]
    AUTH --> MQ[(RabbitMQ)]
    MQ --> NOTIFY
    NOTIFY --> SMTP[Gmail SMTP]
    SB <--> REDIS[(Redis)]
    ROUTER --> REDIS
    AI --> GEMINI[Google Gemini API]
```

The frontend runs separately from the five platform services. Each dynamically provisioned sandbox contains two running containers and one initialization container. Skaffold builds seven images: five platform images plus the agent and template images.

## Microservices

| Service | Directory | Container port | Responsibility |
|---|---|---:|---|
| Authentication | `auth/` | 3000 | Google OAuth, MongoDB user records, JWT cookies and login events |
| Sandbox manager | `sandbox/server/` | 3000 | Provision pods/services and handle Redis expiry events |
| Sandbox router | `sandbox/router/` | 3000 | Subdomain-based HTTP and WebSocket proxying |
| AI orchestration | `ai-orchestration/` | 8000 | Gemini agent, file tools and SSE responses |
| Notification | `notification/` | 4000 | Consume login events and send email |

### Per-sandbox components

| Component | Directory | Port | Purpose |
|---|---|---:|---|
| Agent | `sandbox/agent/` | 3000 | File operations and interactive PTY terminal |
| Template | `sandbox/template/` | 5173 | React + Vite starter application and live preview |
| Frontend | `frontend/` | 5173 locally | Dashboard, editor, preview, terminal and AI chat |

## Sandbox lifecycle

```mermaid
sequenceDiagram
    participant UI as Browser
    participant SB as Sandbox manager
    participant K as Kubernetes API
    participant R as Redis
    UI->>SB: POST /api/sandbox/start
    SB->>SB: Generate UUID v7
    par Provision resources
        SB->>K: Create pod and ClusterIP service
        SB->>R: Set sandbox key with 120s TTL
    end
    SB-->>UI: 201 sandboxId and previewUrl
    Note over UI,K: Pod startup may still be in progress
    UI->>K: Access preview and agent via router
    Note over R: Proxied HTTP requests refresh TTL
    R-->>SB: Key expiry event
    SB->>K: Request pod and service deletion
```

The init container copies the starter project into a shared `emptyDir` volume. Both the Vite container and agent mount that volume at `/workspace`, so edits made by the agent become visible to the development server.

| Sandbox resource | Configuration |
|---|---|
| Pod | `sandbox-pod-{id}` |
| Service | `sandbox-service-{id}` |
| Selector | Unique `sandboxId` label |
| Preview | `http://{id}.preview.localhost` |
| Agent | `http://{id}.agent.localhost` |
| CPU per running container | 250m request / 500m limit |
| Memory per running container | 500Mi request / 1Gi limit |
| Workspace | Ephemeral `emptyDir` |

Redis stores `sandbox:{id}` with a 120-second TTL. The router refreshes it on proxied HTTP requests. The sandbox manager subscribes to Redis expiry notifications and attempts to delete the associated pod and service. Cleanup depends on Redis notification support and successful Kubernetes API calls; continuous WebSocket activity alone is not explicitly tracked by the current TTL implementation.

## AI orchestration

Unlike the Node.js platform services, the AI layer is implemented in Python using FastAPI and the LangChain agent API, backed by LangGraph.

| Setting | Implementation |
|---|---|
| Model | `gemini-3.5-flash-lite` |
| Provider | Google Gemini |
| Runtime | Python 3.13 |
| HTTP client | HTTPX |
| Agent recursion limit | 100 |
| Model timeout | 60 seconds |
| Model retries | 3 configured retries |
| Response transport | Server-Sent Events (SSE) |

The browser sends a prompt and the active sandbox identifier as `projectId` to `/api/ai/invoke`. The agent uses that identifier to communicate with `http://sandbox-service-{projectId}:3000` inside Kubernetes.

```mermaid
flowchart LR
    P[User prompt] --> A[Gemini agent]
    A --> L[list_files]
    L --> R[read_files]
    R --> U[update_files]
    U --> W[Shared workspace]
    W --> V[Vite HMR preview]
    A --> S[SSE activity and final response]
```

| Tool | Purpose |
|---|---|
| `list_files` | Discover the project structure |
| `read_files` | Inspect relevant source files |
| `update_files` | Write full file contents through the agent API |

The FastAPI endpoint streams custom tool progress and the final AI response using `StreamingResponse`. Each invocation starts with the current user message; persistent conversation history is not implemented in the AI backend. The separate agent file-creation endpoint supports creating parent directories, while the update endpoint itself does not create missing directories.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS 4, React Router, CodeMirror, xterm.js |
| Backend | Node.js, Express, REST APIs, Socket.IO, node-pty |
| AI | Python, FastAPI, LangChain, LangGraph, Gemini, HTTPX, Pydantic |
| Data | MongoDB, Mongoose, Redis |
| Messaging | RabbitMQ, Nodemailer |
| Authentication | Passport Google OAuth 2.0, JWT, HTTP-only cookies |
| Infrastructure | Docker, Kubernetes, NGINX Ingress, Skaffold |

## Repository structure

```text
CodeSpace/
├── ai-orchestration/
│   ├── src/agents/          # Python agent and tools
│   ├── src/routes/          # SSE invocation endpoint
│   ├── requirements.txt
│   └── server.py
├── auth/                   # OAuth and user persistence
├── frontend/
│   └── src/
│       ├── components/     # Chat, Editor, Explorer, Preview, TerminalPanel
│       ├── hooks/          # Sandbox, streaming, files and terminal state
│       ├── lib/api.js
│       └── pages/          # Dashboard and Workspace
├── notification/           # RabbitMQ consumer and email
├── sandbox/
│   ├── agent/              # File API and PTY
│   ├── router/             # Reverse proxy
│   ├── server/             # Kubernetes resource manager
│   └── template/           # React starter environment
├── k8s/                    # Deployments, services, ingress, RBAC
│   └── secrets.yml.example
└── skaffold.yml
```

## Local setup

### Prerequisites

Docker Desktop with Kubernetes enabled, `kubectl`, Skaffold v2, Node.js 20+ (use a currently supported Node release compatible with the dependencies), npm, and an NGINX Ingress controller compatible with the supplied manifests. Provide MongoDB, Redis with keyspace notifications, RabbitMQ, Google OAuth credentials, Gmail OAuth2 credentials and a Gemini API key.

The following commands assume PowerShell and a local Docker Desktop Kubernetes context. Run them from the repository root unless stated otherwise.

### 1. Verify Kubernetes and ingress

```powershell
kubectl config current-context
kubectl get nodes
kubectl get pods -n ingress-nginx
```

The local cluster must expose the ingress controller on port 80. The existing manifests target the `nginx` ingress class. Use the appropriate ingress installation for your development cluster; the legacy ingress-nginx setup should not be treated as a supported production gateway.

### 2. Configure secrets

```powershell
Copy-Item k8s/secrets.yml.example k8s/secrets.yml
```

**Important:** In the supplied example, correct `RABBITMQ_URL= ""` to `RABBITMQ_URL: ""` before applying the YAML. Fill the blank values locally.

| Kubernetes secret | Keys |
|---|---|
| `ai-secret` | `GOOGLE_API_KEY` |
| `database` | `AUTH`, `SANDBOX`, `AI`, `REDIS_URL`, `RABBITMQ_URL` |
| `google` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `EMAIL_USER` |
| `jwt` | `JWT_SECRET` |
| `auth-session-secret` | `SESSION_SECRET` |

`AUTH` is the MongoDB URI used by authentication. `SANDBOX` and `AI` are present in the template but are not evidence of implemented project or AI history persistence in this snapshot. Generate strong random JWT and session secrets. Register the exact Google OAuth redirect URI:

```text
http://localhost:5173/api/auth/google/callback
```

The auth deployment uses `COOKIE_SECURE=false` for local HTTP. Use HTTPS and secure cookies for any future hosted deployment.

```powershell
kubectl apply -f k8s/secrets.yml
kubectl get secrets
```

Never commit real credentials or `.env` files. The root `.gitignore` excludes `k8s/secrets.yml`; verify other local secret files are also ignored.

### 3. Build and deploy backend services

```powershell
skaffold dev
```

Skaffold builds seven Docker images, applies the listed deployments, services, ingress and RBAC, and watches source changes. Secrets are applied separately. Keep this terminal running.

```powershell
kubectl get deployments,pods,svc,ingress
```

### 4. Start the frontend

Open a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

For the sandbox-only workflow supported by this snapshot, use:

```dotenv
VITE_API_TARGET=http://localhost
VITE_AGENT_DOMAIN=localhost
VITE_AGENT_PROTOCOL=http
VITE_LOCAL_SANDBOX=true
```

Open `http://localhost:5173`. The authenticated project-dashboard mode (`VITE_LOCAL_SANDBOX=false`) expects project-list and project-create APIs that are absent from the supplied sandbox server. Complete those endpoints before relying on that mode. Google OAuth itself is implemented separately.

### 5. Smoke-test a sandbox

```powershell
curl.exe http://localhost/api/sandbox/health
curl.exe -X POST http://localhost/api/sandbox/start
kubectl get pods,svc
```

Wait for the newly created sandbox pod to reach `2/2 Running`. Open its returned `previewUrl`, then use its agent host to inspect files:

```powershell
curl.exe http://<sandboxId>.agent.localhost/list-files
```

Replace `<sandboxId>` with the actual identifier. Wildcard localhost names must resolve to the local ingress endpoint.

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/auth/google` | Start OAuth login |
| GET | `/api/auth/google/callback` | Complete OAuth and issue JWT cookie |
| GET | `/api/sandbox/health` | Sandbox manager health |
| POST | `/api/sandbox/start` | Create a sandbox and return ID/preview URL |
| GET | `/api/status/healthz` | AI service health (via direct service access) |
| POST | `/api/ai/invoke` | Stream AI tool activity and final response |

AI request body:

```json
{
  "message": "Build a responsive portfolio website",
  "projectId": "<sandboxId>"
}
```

### Sandbox agent API

Base URL: `http://{sandboxId}.agent.localhost`

| Method | Path | Request |
|---|---|---|
| GET | `/` | Health/smoke check |
| GET | `/list-files` | None |
| GET | `/read-files?files=src/App.jsx` | Comma-separated relative paths |
| PATCH | `/update-files` | `{ "updates": [{ "file": "src/App.jsx", "content": "..." }] }` |
| POST | `/create-files` | `{ "files": [{ "file": "src/New.jsx", "content": "..." }] }` |

Socket.IO events: `terminal-input` (client to server) and `terminal-output` (server to client).

## Data and messaging

MongoDB stores OAuth user records including Google ID, email, name and avatar. Redis stores ephemeral sandbox activity state. Workspace files live in the pod volume, not MongoDB.

The auth service publishes login events to `auth_notification_queue`. The notification consumer is designed to send an email using Gmail OAuth2. The event includes `userId`, `action`, `timestamp` and `email`. Notification delivery requires the publisher and consumer to agree on JSON serialization and valid SMTP configuration.

## Kubernetes configuration

| Deployment | Replicas | ClusterIP service port mapping |
|---|---:|---|
| `auth-deployment` | 1 | 80 → 3000 |
| `sandbox-deployment` | 1 | 80 → 3000 |
| `router-deployment` | 1 | 80 → 3000 |
| `ai-deployment` | 2 | 80 → 8000 |
| `notification-deployment` | 1 | 80 → 4000 |

The `resource-manager` service account grants the sandbox manager permissions to manage pods and services. The `codespace-ingress` routes `/api/auth`, `/api/sandbox`, `/api/ai` and the two wildcard sandbox hosts. Core deployment manifests configure health probes and CPU/memory resources.

## Troubleshooting

| Symptom | Check |
|---|---|
| Preview returns 503/504 | Wait for sandbox startup; inspect pod status and service endpoints |
| Pod remains Pending | Inspect scheduling events and available memory; each sandbox requests 1000Mi across its two running containers |
| OAuth redirect fails | Verify callback URL, MongoDB connectivity and Google credentials |
| AI invocation fails | Check Gemini API key, model access, quota and AI service logs |
| Terminal/HMR disconnects | Inspect router WebSocket upgrade handling and ingress configuration |
| Expired sandbox remains | Verify Redis keyspace events and Kubernetes deletion logs |
| Dashboard project requests return 404 | Current backend lacks project CRUD endpoints |

```powershell
kubectl get pods,svc,endpoints
kubectl logs deployment/ai-deployment
kubectl logs deployment/sandbox-deployment
kubectl logs deployment/router-deployment
kubectl describe pod <pod-name>
```

## Limitations and roadmap

This repository is a local prototype, not a hardened multi-tenant hosting service. The current source snapshot has the following gaps:

- Project dashboard APIs and ownership enforcement are not implemented in the sandbox server; sandbox and AI invocation routes do not enforce JWT authorization.
- Agent endpoints and terminal access require authentication, path containment checks and stricter CORS before public exposure.
- Add sandbox security contexts, network policies, quotas and stronger isolation for arbitrary code execution.
- Add readiness handling for dynamic pods and reliable cleanup/reconciliation for failed provisioning or missed Redis expiry events.
- Verify the router's manual WebSocket upgrade implementation against the installed proxy library version.
- Correct notification sender interpolation and verify JSON decoding, acknowledgements and failure handling end to end.
- Persist workspaces using PVCs or object storage; AWS S3 synchronization is not implemented.
- Add persistent AI conversation history, edit history and rollback.
- Add automated integration tests, load benchmarks, structured logging, metrics and CI/CD. Skaffold currently provides local build/deploy automation, not a hosted CI/CD pipeline.

No production deployment, benchmark figures or test coverage claims are made here. The documentation reflects static inspection of the supplied source snapshot; runtime validation is still required.

---

**Author:** Saumya Sindhu
