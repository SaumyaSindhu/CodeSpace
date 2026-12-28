import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "../lib/api";
export function useSandbox(projectId, initial) {
  const [sandbox, setSandbox] = useState(initial),
    [status, setStatus] = useState(initial ? "starting" : "idle"),
    [error, setError] = useState("");
  const controller = useRef(),
    failures = useRef(0);
  const restart = useCallback(async () => {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setStatus("starting");
    setError("");
    try {
      const s = await api.start(projectId, c.signal);
      if (!c.signal.aborted) {
        setSandbox(s);
        setStatus("starting");
      }
    } catch (e) {
      if (!c.signal.aborted) {
        setError(e.message);
        setStatus("error");
        if ([401, 403].includes(e.status)) location.assign("/");
      }
    }
  }, [projectId]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!sandbox) return;
    const c = new AbortController();
    let timer;
    failures.current = 0;
    async function probe() {
      try {
        await api.list(sandbox.sandboxId, c.signal);
        if (c.signal.aborted) return;
        failures.current = 0;
        setStatus("ready");
        setError("");
      } catch (e) {
        if (c.signal.aborted) return;
        if (++failures.current >= 4) {
          setStatus("expired");
          setError("Sandbox is unreachable. Restart to reconnect.");
          return;
        }
      }
      timer = setTimeout(probe, failures.current ? 5000 : 30000);
    }
    probe();
    return () => {
      c.abort();
      clearTimeout(timer);
    };
  }, [sandbox]);
  return { sandbox, status, error, restart };
}
