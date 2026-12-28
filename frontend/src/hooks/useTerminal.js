import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { io } from "socket.io-client";
import { agentBase } from "../lib/api";
import "@xterm/xterm/css/xterm.css";
export function useTerminal(id, theme) {
  const host = useRef(),
    terminal = useRef(),
    socket = useRef(),
    [status, setStatus] = useState("Connecting");
  useEffect(() => {
    if (!id || !host.current) return;
    const styles = getComputedStyle(document.documentElement),
      color = (n) => styles.getPropertyValue(n).trim();
    const term = new Terminal({
      fontFamily: "JetBrains Mono, monospace",
      fontSize: 12,
      cursorBlink: true,
      theme: {
        background: color("--surface"),
        foreground: color("--text"),
        cursor: color("--accent-text"),
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new WebLinksAddon());
    term.open(host.current);
    terminal.current = term;
    let frame;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (host.current?.clientWidth && host.current?.clientHeight) fit.fit();
      });
    });
    observer.observe(host.current);
    let s;
    try {
      s = io(agentBase(id), {
        transports: ["websocket", "polling"],
        reconnection: true,
      });
      socket.current = s;
      s.on("connect", () => setStatus("Connected"));
      s.on("disconnect", () => setStatus("Disconnected"));
      s.on("connect_error", () => setStatus("Reconnecting"));
      s.on("terminal-output", (data) => term.write(String(data)));
    } catch (e) {
      setStatus(e.message);
    }
    const input = term.onData((data) => {
      if (s?.connected) s.emit("terminal-input", data);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      input.dispose();
      s?.removeAllListeners();
      s?.disconnect();
      term.dispose();
      terminal.current = null;
      socket.current = null;
    };
  }, [id, theme]);
  return {
    host,
    status,
    clear: () => terminal.current?.clear(),
    reconnect: () => {
      socket.current?.disconnect();
      socket.current?.connect();
    },
  };
}
