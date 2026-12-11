export const localMode = import.meta.env.VITE_LOCAL_SANDBOX === "true";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(
  url,
  { signal, method = "GET", body, agent = false, raw = false } = {},
) {
  const res = await fetch(url, {
    method,
    signal,
    credentials: agent ? "omit" : "include",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.message || msg;
    } catch {
      /* non-JSON error response */
    }
    throw new ApiError(msg, res.status);
  }
  return raw ? res : res.json();
}

export const agentBase = (id) => {
  const domain = import.meta.env.VITE_AGENT_DOMAIN;
  if (!domain) throw new Error("Set VITE_AGENT_DOMAIN in .env");
  return `${import.meta.env.VITE_AGENT_PROTOCOL || "https"}://${id}.agent.${domain}`;
};

export const api = {
  projects: (signal) => request("/api/sandbox/projects", { signal }),
  create: (title, signal) =>
    request("/api/sandbox/project", {
      method: "POST",
      body: { title },
      signal,
    }),
  start: (projectId, signal) =>
    request("/api/sandbox/start", {
      method: "POST",
      body: { projectId },
      signal,
    }),
  list: (id, signal) =>
    request(`${agentBase(id)}/list-files`, { agent: true, signal }),
  read: async (id, file, signal) => {
    const data = await request(
      `${agentBase(id)}/read-files?files=${encodeURIComponent(file)}`,
      { agent: true, signal },
    );
    const value = data.files?.[0]?.["/" + file];
    if (typeof value !== "string" || value.startsWith("Error reading file"))
      throw new Error(value || "File not returned");
    return value;
  },
  save: async (id, file, content, signal) => {
    const data = await request(`${agentBase(id)}/update-files`, {
      agent: true,
      method: "PATCH",
      body: { updates: [{ file, content }] },
      signal,
    });
    if (
      data.results?.some((x) =>
        Object.values(x).some((v) => String(v).startsWith("Error")),
      )
    )
      throw new Error("File update failed");
    return data;
  },
  chat: (id, message, signal) =>
    request("/api/ai/invoke", {
      method: "POST",
      body: { message, projectId: id },
      signal,
      raw: true,
    }),
};

export const activityLine = (s) =>
  /^(Listing files|Files listed|Reading files|File read request|Updating files|File update request|Creating files|Files created|Success)/i.test(
    s,
  );
export async function consumeStream(response, onLine) {
  if (!response.body) throw new Error("Empty stream");
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    error = false;
  function line(s) {
    if (s.startsWith("event:")) {
      error = s.includes("error");
      return;
    }
    if (s.startsWith(":")) return;
    const value = s.replace(/^data: ?/, "");
    if (error && value.trim()) throw new Error(value);
    if (value.trim() || s.startsWith("data:")) onLine(value);
  }
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      lines.forEach(line);
    }
    buffer += decoder.decode();
    if (buffer) line(buffer);
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
