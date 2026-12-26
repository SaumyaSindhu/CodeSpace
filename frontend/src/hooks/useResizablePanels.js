import { useState, useEffect, useRef } from "react";

const defaults = { sidebar: 232, left: 380, right: 380, bottom: 220, files: 156 };
const limits = { sidebar: [190, 400], left: [280, 760], right: [220, 900], bottom: [110, 640], files: [110, 380] };
const keyName = "codespace-panels-v1";
const clamp = (key, value) => Math.max(limits[key][0], Math.min(limits[key][1], value));
const direction = (key) => ["right", "bottom"].includes(key) ? -1 : 1;

export function useResizablePanels() {
  const [sizes, setSizes] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(keyName) || "{}");
      return Object.fromEntries(Object.entries(defaults).map(([key, value]) =>
        [key, Number.isFinite(stored[key]) ? clamp(key, stored[key]) : value]));
    } catch { return { ...defaults }; }
  });
  const drag = useRef(null);
  useEffect(() => { localStorage.setItem(keyName, JSON.stringify(sizes)); }, [sizes]);
  useEffect(() => {
    let frame;
    const move = (e) => {
      if (!drag.current) return;
      const { key, start, initial } = drag.current;
      const delta = (key === "bottom" ? e.clientY : e.clientX) - start;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSizes(s => ({ ...s, [key]: clamp(key, initial + delta * direction(key)) })));
    };
    const end = () => { drag.current = null; document.body.classList.remove("resizing"); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
    return () => {
      cancelAnimationFrame(frame); end();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
    };
  }, []);
  return {
    sizes,
    reset: () => setSizes({ ...defaults }),
    handle: key => ({
      role: "separator", tabIndex: 0,
      "aria-label": `Resize ${key} panel`,
      "aria-orientation": key === "bottom" ? "horizontal" : "vertical",
      title: "Drag to resize; double-click to reset",
      onDoubleClick: () => setSizes(s => ({ ...s, [key]: defaults[key] })),
      onPointerDown: e => {
        if (e.button !== 0) return;
        e.preventDefault();
        drag.current = { key, start: key === "bottom" ? e.clientY : e.clientX, initial: sizes[key] };
        document.body.classList.add("resizing");
      },
      onKeyDown: e => {
        const deltas = key === "bottom" ? { ArrowDown: 10, ArrowUp: -10 } : { ArrowRight: 10, ArrowLeft: -10 };
        if (!(e.key in deltas)) return;
        e.preventDefault();
        setSizes(s => ({ ...s, [key]: clamp(key, s[key] + deltas[e.key] * direction(key)) }));
      },
    }),
  };
}
