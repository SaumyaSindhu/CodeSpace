import { Trash2, RefreshCw, X, TerminalSquare } from "lucide-react";
import { IconButton } from "./Common";
import { useTerminal } from "../hooks/useTerminal";
export default function TerminalPanel({ id, theme, collapse }) {
  const t = useTerminal(id, theme);
  return (
    <section className="terminal pane">
      <div className="pane-heading">
        <strong>
          <TerminalSquare size={14} />
          Terminal
        </strong>
        <div>
          <span className="muted" role="status">
            {t.status}
          </span>
          <IconButton icon={Trash2} label="Clear terminal" onClick={t.clear} />
          <IconButton
            icon={RefreshCw}
            label="Reconnect terminal"
            onClick={t.reconnect}
          />
          <IconButton icon={X} label="Collapse terminal" onClick={collapse} />
        </div>
      </div>
      <div className="terminal-host" ref={t.host} />
    </section>
  );
}
