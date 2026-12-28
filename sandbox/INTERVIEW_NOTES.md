# CodeSpace sandbox | Interview guide and code review

Based on the working tree at c7996ea, including local frontend edits. This is a source review. The test scenarios below are proposed checks, not reported cluster results.

## 1. The answer to rehearse

**What does the sandbox do?**

“CodeSpace lets someone open a React project in a browser, edit files, run shell commands and see a live preview. I separate the project from the running session. MongoDB holds the project owner and title. Each start creates a fresh Kubernetes Pod and a private Service. Inside the Pod, Vite, a file and terminal agent, and an S3 sync process share one directory. A router uses the browser hostname to reach the right session. Redis tracks recent HTTP activity so the server can reclaim temporary resources. The important trade-off is that editing feels immediate, but saving locally and persisting to S3 are two separate events.”

**If you have another minute**, draw the following and walk through one edit.

```text
Browser → NGINX /api/sandbox → sandbox-service → Express manager
                                                  ├─ MongoDB ownership
                                                  ├─ Kubernetes Pod + Service
                                                  └─ Redis lease + expiry subscriber

Browser → NGINX wildcard host → router-service → router → sandbox-service-<sid>
                                                         ├─ 80 → 5173 Vite
AI tools ────────────────────────────────────────────────└─ 3000 → agent

One Pod      init copies template → shared emptyDir mounted at /workspace
                                         ↑       ↑          ↑
                                       Vite    agent     sync-agent ↔ S3/<pid>/
```

Here **pid** means the MongoDB project ID. **sid** means the UUID v7 generated for one start. If you reopen project P tomorrow, the new session B reads the same P/ prefix as session A. A and B have separate disks and shells. They can still overwrite the same S3 object.

## 2. Trace a cold start

1. The [auth route](../auth/src/routes/auth.routes.js) signs a JWT containing the user ID. The [middleware](server/src/middlewares/auth.middleware.js) prefers the token cookie, then takes the second space-separated Authorization field. [Verification](server/src/utils.js) uses JWT_SECRET. Missing or invalid tokens return 401.
2. The [manager routes](server/src/routes/sandbox.routes.js) save a [project](server/src/models/project.model.js) with a required user ObjectId and a title defaulting to “Untitled Project”. Creating metadata alone allocates no compute.
3. Start looks up both _id and user in one query. An absent project and another user's project get the same 404. A malformed ObjectId can cause a cast error because there is no explicit validation.
4. The manager generates sid and starts three promises together. It creates sandbox-pod-<sid>, sandbox-service-<sid> and the Redis key sandbox:<sid>. These operations share an ID and can run independently. Parallelism reduces sequential waiting. Promise.all rejects on the first failure and leaves the other operations running.
5. A 201 means the create calls succeeded. Kubernetes may still be scheduling, pulling images or starting processes. The API returns sandboxId and http://<sid>.preview.localhost. The [workspace](../frontend/src/pages/Workspace.jsx) uses that URL for an iframe and constructs the agent URL separately.
6. The [frontend hook](../frontend/src/hooks/useSandbox.js) immediately probes list-files. Success sets ready and schedules another check in 30 seconds. Failures retry after five seconds. Four consecutive failures set expired, roughly 15 seconds from the first failure if responses are immediate. This is a UI inference. Slow startup can produce the same result as deletion.

**Three different readiness signals** — manager health says Express can answer, list-files says the agent can enumerate the directory, and usable preview requires restored files and a responding Vite server. No current check proves all three together. The [manager entry point](server/server.js) also starts listening without awaiting MongoDB connection.

## 3. Kubernetes decisions to explain at a whiteboard

| Interview question | Answer grounded in this code |
|---|---|
| Why a Pod per start? | The processes share a filesystem, network and lifetime. Each session gets its own process environment and workspace. The cost is cold starts and per-session resources. |
| Why an init container? | Mounting an empty volume at /workspace hides the files baked into the image. The init container mounts the volume at /seed and runs `cp -r /workspace/. /seed/`. This copies dotfiles and installed dependencies before regular containers start. |
| Why emptyDir? | Fast local edits are visible to all three containers. Data survives a container restart within the same Pod. Deleting that Pod discards the volume. |
| Why a Service if there is only one Pod? | The router uses a predictable DNS name. The Service selector matches the Pod's sandboxId label. It can exist before a ready endpoint exists. |
| What replaces a deleted runtime Pod? | No Deployment owns the dynamically created Pod. A container can restart inside it, but the manager has no replacement loop. Restarting through the UI provisions a new session. |
| Who can provision workloads? | The manager loads default Kubernetes configuration and uses CoreV1Api in the default namespace. Its resource-manager ServiceAccount has get, list, watch, create and delete on Pods and Services. The runtime manifest does not assign that manager account. |
| What does port 4000 do? | The sync container declares it. The sync script starts no HTTP listener and the Service exposes only 80 and 3000. |

**Capacity calculation.** Each regular container requests 250m CPU and 500Mi memory, with limits of 500m and 1Gi. One workspace requests 0.75 CPU and 1500Mi, with summed limits of 1.5 CPU and 3Gi. Ten request 7.5 CPUs and 15000Mi. For an illustrative 8 allocatable CPUs and 16Gi free, min(floor(8/0.75), floor(16384/1500)) = 10 by requests alone. Real capacity also depends on placement, other workloads, disk and Pod quotas. The seed copy has no explicit storage budget.

Read the [Pod builder](server/src/kubernetes/pod.js), [Service builder](server/src/kubernetes/service.js), [client setup](server/src/kubernetes/config.js), [RBAC](../k8s/rbac.yml) and [manager Deployment](../k8s/sandbox-deployment.yml).

## 4. API reference

The first four paths are mounted by the [manager app](server/src/app.js). The remaining paths belong to the [agent](agent/src/app.js) on the session's agent host.

| Method and path | Input | Success and edge cases |
|---|---|---|
| GET /api/sandbox/health | Public | 200 static message |
| POST /api/sandbox/project | Auth, `{"title":"Portfolio"}` | 201 with project |
| GET /api/sandbox/projects | Auth | 200 with current user's projects, no pagination |
| POST /api/sandbox/start | Auth, `{"projectId":"<pid>"}` | 201 with sandboxId and previewUrl. Each call creates a new runtime. |
| GET / | None | Agent greeting |
| GET /list-files | None | Recursive relative paths, skips node_modules, dist and .git directories. Listing errors return 500. |
| GET /read-files?files=src/App.jsx,src/main.jsx | Comma-separated paths | 200 with an array of single-key objects such as `{"/src/App.jsx":"..."}`. Reads UTF-8. Missing query returns 400. |
| PATCH /update-files | `{"updates":[{"file":"src/App.jsx","content":"..."}]}` | 200 with results. Replaces full content and can create files when parents exist. |
| POST /create-files | `{"files":[{"file":"src/ui/Card.jsx","content":"..."}]}` | 201 with results. Makes parents recursively and can overwrite existing files. |

**Batch semantics.** Missing or non-array write collections return 400. Individual entries have limited validation. Concurrent operations use Promise.all. Per-file I/O errors are usually returned as strings inside a successful response. Write results use absolute paths. The [browser client](../frontend/src/lib/api.js) checks these strings. A better contract would return structured per-file status, error code and revision. Duplicate writes to the same file need ordering. There is no dedicated delete-file or stop-session route here.

## 5. Walk through editing, terminal and AI

**Save src/App.jsx.** The editor sends a PATCH to the agent host. The [router](router/src/app.js) takes the first hostname label as sid and the second as the destination. For agent it proxies to port 3000. The agent writes to /workspace/src/App.jsx. Two watchers react independently.

- [Vite](template/vite.config.js) listens on 0.0.0.0:5173 and polls every 300 ms. Its HMR client uses ws on port 80. The preview host routes through Service port 80 to 5173. A code change can update the iframe without rebuilding an image.
- [Chokidar](sync-agent/sync.js) polls every 1000 ms and uploads eligible additions and changes. These intervals are polling settings, not latency guarantees. Seeing the preview update proves nothing about S3 completion.

**Terminal.** [The client](../frontend/src/hooks/useTerminal.js) displays output with xterm and emits terminal-input through Socket.IO. The agent starts one node-pty shell at module load, using SHELL or bash, 80 columns by 30 rows, in /workspace. A pseudo-terminal gives interactive programs terminal behavior. All sockets write to that same shell. io.emit broadcasts terminal-output to every connected client. Disconnecting a tab leaves the shell alive. Exit is logged without an automatic respawn. A multi-user design needs explicit sharing rules, authorized rooms, resize handling and lifecycle cleanup.

**Why does WebSocket traffic work with ws set to false?** The router explicitly listens for the HTTP server's upgrade event and calls the selected proxy's upgrade method for both hostname types. This handles terminal and HMR connections separately from normal Express middleware. Unknown upgrades destroy the socket. Unknown ordinary hosts lack a final response branch. The two proxy caches have no eviction.

**AI edits.** Workspace passes sid to Chat. The browser sends that value under the field projectId to POST /api/ai/invoke. The [Python route](../ai-orchestration/src/routes/agent_routes.py) passes it into the agent context. [Python tools](../ai-orchestration/src/agents/tools.py) call list, read and update directly at http://sandbox-service-<sid>:3000. That explains the misleading parameter name. Using MongoDB's actual project ID there would select the wrong DNS name. Rename the field across both ends and authorize the session before tool execution. Direct calls bypass the browser router and its TTL refresh.

## 6. Persistence and cleanup

| Moment | Current behavior | Consequence |
|---|---|---|
| First launch | ListObjectsV2 finds an empty project prefix. ignoreInitial is false. | Initial eligible template files upload as add events. |
| Reopen | List existing keys, skip directory markers, stream objects sequentially into the seeded tree, then watch with ignoreInitial true. | Restore overlays the template. Startup can show stale content because Vite and the agent start alongside sync. |
| Edit | Read the whole file synchronously and issue PutObject for pid/relativePath. Dotfiles, node_modules and .env matches are ignored by the watcher. | Large files can block the sync process. Concurrent uploads can finish out of order. |
| Delete or rename | The watcher handles add and change only. | Old keys remain. A deleted file can reappear. Template files can also return through seeding. |
| Large project | Only the first listing response is read. | Truncated listings yield incomplete restores. Follow continuation tokens until complete. |
| Pod removal | No explicit upload drain or final checkpoint. | Recent edits and unsynced dependency installs may disappear. Restored package metadata does not reinstall packages. |

**How would you make saves durable?** First define what “saved” means. Show local and synced states separately. Gate startup on successful restore, use a versioned manifest that records deletions, serialize uploads per path, retry failed writes and confirm the latest revision before normal shutdown. If every acknowledged save must survive sudden Pod loss, acknowledge only after durable storage or a durable write queue accepts the revision. A shutdown hook alone cannot cover sudden loss.

**How does the 20-minute timeout work?**

1. [Manager Redis code](server/src/config/redis.js) writes an active JSON value with EX 1200. A separate subscriber connection requests expiry notifications with CONFIG SET notify-keyspace-events Ex and subscribes to __keyevent@0__:expired. This assumes database 0 and permission to configure notifications.
2. [Router Redis code](router/src/config/redis.js) issues EXPIRE for another 1200 seconds on proxied HTTP requests. It does not recreate missing keys. The router awaits Redis before forwarding, making Redis latency part of request latency.
3. The subscriber filters the sandbox prefix and attempts Pod and Service deletion with Promise.allSettled. This lets it inspect both outcomes even if one fails. It handles a 404 as already deleted and logs other failures. There is no scheduled retry or reconciliation.

**The surprising interview question.** Will a session expire after 20 minutes without typing? An open healthy tab polls list-files every 30 seconds, renewing the lease. A WebSocket-only session can have the opposite problem because frames bypass HTTP middleware. A missed expiry notification can leave resources indefinitely. Define user activity explicitly, separate probes from heartbeats, enforce a maximum lifespan and periodically compare labeled resources with authoritative session records.

## 7. Prioritized review findings

These are source-level observations. Verify deployed controls separately before making production claims.

| Priority | Evidence and impact | Recommended change and acceptance check |
|---|---|---|
| Critical | Ownership is checked at start. Router and agent show no session authorization for files or terminal. Browser agent fetches omit credentials. A hostname alone identifies the target. | Persist sid, pid and owner together. Verify short-lived session credentials on HTTP, Socket.IO and upgrade paths. Enforce equivalent checks for AI calls. Test that a second user cannot access the first user's workspace. |
| Critical | The shell runs user commands. The runtime Pod lacks explicit non-root, service account token, privilege and network restrictions. File operations join caller paths without containment or symlink checks. | Restrict runtime identities, disable unnecessary token mounts, enforce network policy, isolate untrusted execution and validate filesystem boundaries. Test access denials in an isolated test environment. Path checks alone cannot constrain a shell. |
| High | Restore overlaps live edits. Local saves can outlive neither a failed upload nor Pod deletion. Two starts can write the same prefix. | Add a restore barrier, revision checks and a single-writer lease or conflict policy. Test simultaneous starts and interruption during save. |
| High | A rejected start can leave resources behind. Browser cancellation does not cancel already accepted server work. | Persist provisioning state, accept idempotency keys, settle outstanding creates before compensating and reconcile leftovers. Inject a failure into each create operation. |
| High | Polling distorts idle time. Expiry events and failed cleanup are not replayed by this code. | Record expiry deadlines, retry idempotent cleanup and monitor orphan age. Test subscriber downtime and duplicate events. |
| Medium | The frontend can report expired during startup. Static health endpoints do not check dependencies. | Expose starting, restoring, ready, failed and expired states. Keep liveness lightweight and check real dependencies for readiness. |
| Medium | Unbounded proxy maps, recursive probes, synchronous file reads and unlimited session creation increase cost. | Bound caches, add cheap status checks, per-user quotas, file limits, upload backpressure and disk budgets. Load-test long-running routers. |

## 8. Deployment and debugging cheat sheet

- **Static resources** — [Ingress](../k8s/ingress.yml) routes /api/sandbox to sandbox-service and both wildcard hosts to router-service. The [router Deployment](../k8s/router-deployment.yml) has health and readiness paths under /api/status. The manager and router each specify one replica. More manager replicas can receive the same expiry event, so deletion must be idempotent.
- **Configuration** — manager needs MONGO_URI, JWT_SECRET and REDIS_URL. Router needs REDIS_URL. Sync receives PROJECT_ID and AWS credentials and region from the Pod definition. The bucket name is hard-coded. Prefer configurable storage and narrowly scoped temporary credentials. Keep credentials out of interview screenshots.
- **Images** — [local Skaffold](../skaffold.yml) and [EKS Skaffold](../skaffold-eks.yaml) describe builds. The runtime builder uses short image names template, agent and sync-agent with IfNotPresent. Verify actual registry references and immutable tags on remote nodes. YAML substitution alone does not rewrite those JavaScript strings. Manager and router Dockerfiles run nodemon through dev scripts. Use production entry points for release images.
- **Domains** — the [frontend dev proxy](../frontend/vite.config.js) forwards /api. Agent calls separately require VITE_AGENT_DOMAIN and default to HTTPS. The manager returns a localhost HTTP preview and Vite specifies ws:80. Align wildcard DNS, TLS, HMR, allowed hosts and frontend settings for each environment.

| Symptom | First checks in order |
|---|---|
| 201 followed by 502 | Pod scheduling and image pulls, init copy, container logs, Service selector and EndpointSlices, then router target. |
| Editor works but preview fails | Vite logs, port 5173, Service port 80, preview hostname and browser HMR connection. |
| Terminal opens but stops responding | Socket.IO connection and upgrade, PTY exit logs, actual Pod existence and lease history. |
| Changes disappear on reopen | Compare pid across sessions, verify sync logs and latest object revision, then inspect restore order and ignored files. |
| Idle Pods accumulate | Check background HTTP traffic, Redis TTL, notification configuration, subscriber availability and delete permissions. |

**Read-only checks for an authorized development cluster** (PowerShell, replace the placeholder first)

```powershell
$sid = '<sandbox UUID>'
kubectl -n default get pods,services -l "sandboxId=$sid"
kubectl -n default describe pod "sandbox-pod-$sid"
kubectl -n default get endpointslices -l "kubernetes.io/service-name=sandbox-service-$sid"
kubectl -n default logs "sandbox-pod-$sid" -c init-container
kubectl -n default logs "sandbox-pod-$sid" -c sandbox-container
kubectl -n default logs "sandbox-pod-$sid" -c agent-container
kubectl -n default logs "sandbox-pod-$sid" -c sync-agent-container
```

## 9. Senior-level follow-ups

**Why Kubernetes instead of launching processes inside Express?** Kubernetes supplies scheduling, resource requests and limits, shared volumes and Service discovery. It adds provisioning latency, cluster permissions and cleanup responsibilities. For a small trusted prototype, a simpler worker pool could reduce operational cost.

**Why S3 instead of a persistent volume?** S3 decouples project files from a running Pod and supports object-based recovery. The application must implement restore, deletion, ordering and conflict handling. A persistent volume offers filesystem semantics but introduces provisioning, attachment, retention and cleanup decisions.

**Would adding more router replicas solve scaling?** It can distribute proxy traffic. It does not reduce per-Pod resource requests, filesystem polling or startup copying. Each router has its own cache. Existing connections also need draining during rollout.

**How would you reduce startup time?** Measure scheduling, pulling, copying dependencies, S3 restore and Vite startup separately. Optimize the slowest stage. Options include pre-pulled images, bounded parallel downloads and clean prewarmed workspaces. Never hand one user's residual state to another.

**What would you monitor?** Start-to-ready p50 and p95, failures by stage, active sessions, orphan count, lease expiry to deletion time, oldest pending upload, restore errors, proxy 5xx rates, terminal disconnects and resource usage. Correlate logs by session and project. Avoid logging terminal contents or credentials. No benchmark numbers were established by this review.

**What would you build first?** Secure every route into a runtime, then make restore and save guarantees measurable. Next add lifecycle reconciliation. Optimize cold starts after collecting timings.

## 10. Test plan and final revision

The four Node service packages have placeholder test scripts. Start with these behavioral tests.

1. **Unit** — verify missing and expired JWTs, ownership filters, invalid project IDs, Pod labels matching Service selectors, and hostname parsing.
2. **Integration** — mock Kubernetes and Redis failures independently. Assert retries do not create extra sessions and eventual cleanup removes both resources.
3. **Storage** — exercise first start, nested file creation, edits, deletes, large paginated listings, failed uploads and restore into a fresh Pod. Compare file contents after reopening.
4. **End to end** — create a project, start, edit App.jsx, observe HMR, confirm terminal access and an AI edit, wait for durable sync, reopen and verify the same revision.
5. **Isolation and lifecycle** — use two test users, concurrent tabs, idle polling, terminal-only activity and a disconnected expiry subscriber. Check both authorization and resource reclamation.

**Last-minute memory aid** — project ID owns storage, sandbox ID selects compute. One init container seeds three regular containers. Preview 80 → 5173, agent 3000 → 3000. Vite polls at 300 ms, sync at one second, UI at 30 seconds when healthy. Redis lease is 1200 seconds. Remember the three distinctions that matter most in a design interview: created versus ready, local save versus durable save, and authenticated start versus authorized runtime access.
