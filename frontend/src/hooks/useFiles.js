import { useState, useRef, useEffect, useCallback } from "react";
import { api } from "../lib/api";
export function useFiles(id) {
  const [files, setFiles] = useState([]),
    [tabs, setTabs] = useState([]),
    [active, setActive] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const ref = useRef([]),
    controller = useRef();
  function update(fn) {
    ref.current = fn(ref.current);
    setTabs(ref.current);
  }
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    ref.current = [];
    setTabs([]);
    setActive("");
    setFiles([]);
    return () => c.abort();
  }, [id]);
  const refresh = useCallback(async () => {
    if (!id) return;
    const signal = controller.current.signal;
    setLoading(true);
    try {
      const data = await api.list(id, signal);
      if (!signal.aborted) {
        setFiles(data.files || []);
        setError("");
      }
    } catch (e) {
      if (!signal.aborted) setError(e.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [id]);
  async function open(file) {
    setActive(file);
    if (ref.current.some((t) => t.file === file)) return;
    const signal = controller.current.signal;
    update((t) => [...t, { file, loading: true }]);
    try {
      const binary =
        /\.(png|jpg|jpeg|gif|webp|ico|woff2?|ttf|pdf|zip|mp4|wasm)$/i.test(
          file,
        );
      const value = binary ? "" : await api.read(id, file, signal);
      if (!signal.aborted)
        update((t) =>
          t.map((x) =>
            x.file === file
              ? {
                  file,
                  value,
                  saved: value,
                  notice:
                    binary || value.length > 500000 || value.includes("\0")
                      ? "Binary or large file — editing disabled."
                      : "",
                }
              : x,
          ),
        );
    } catch (e) {
      if (!signal.aborted)
        update((t) =>
          t.map((x) => (x.file === file ? { file, notice: e.message } : x)),
        );
    }
  }
  function edit(value) {
    update((t) => t.map((x) => (x.file === active ? { ...x, value } : x)));
  }
  async function save() {
    const tab = ref.current.find((t) => t.file === active);
    if (!tab || tab.notice || tab.loading || tab.saving) return;
    const signal = controller.current.signal;
    update((t) =>
      t.map((x) => (x.file === tab.file ? { ...x, saving: true } : x)),
    );
    try {
      await api.save(id, tab.file, tab.value, signal);
      if (!signal.aborted) {
        update((t) =>
          t.map((x) =>
            x.file === tab.file ? { ...x, saved: tab.value, saving: false } : x,
          ),
        );
        setError("");
      }
    } catch (e) {
      if (!signal.aborted) {
        setError(e.message);
        update((t) =>
          t.map((x) => (x.file === tab.file ? { ...x, saving: false } : x)),
        );
      }
    }
  }
  function close(file) {
    const tab = ref.current.find((t) => t.file === file);
    if (tab.value !== tab.saved && !confirm("Discard unsaved changes?")) return;
    update((t) => t.filter((x) => x.file !== file));
    if (active === file) setActive(ref.current.at(-1)?.file || "");
  }
  async function afterAI() {
    await refresh();
    const signal = controller.current.signal;
    for (const tab of ref.current) {
      if (tab.notice || tab.loading) continue;
      try {
        const value = await api.read(id, tab.file, signal);
        if (signal.aborted) return;
        const current = ref.current.find((x) => x.file === tab.file);
        if (!current || value === current.saved) continue;
        if (
          current.value !== current.saved &&
          !confirm(
            `${tab.file} changed on the server. Replace your unsaved edits?`,
          )
        )
          continue;
        update((t) =>
          t.map((x) =>
            x.file === tab.file ? { ...x, value, saved: value } : x,
          ),
        );
      } catch (e) {
        if (!signal.aborted) setError(e.message);
      }
    }
  }
  return {
    files,
    tabs,
    active,
    setActive,
    error,
    loading,
    refresh,
    open,
    edit,
    save,
    close,
    afterAI,
  };
}
