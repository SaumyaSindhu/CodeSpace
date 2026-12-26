import { CodeXml, Sun, Moon, AlertCircle } from "lucide-react";

export function Mark({ className = "" }) {
  return <span className={`mark ${className}`} aria-hidden="true"><CodeXml strokeWidth={2.1} /></span>;
}

export function Wordmark() {
  return <span className="wordmark">CodeSpace</span>;
}

export function Brand() {
  return <span className="brand"><Mark /><Wordmark /></span>;
}

export function IconButton({ icon: Icon, label, ...props }) {
  return <button type="button" className="icon-button" title={label} aria-label={label} {...props}><Icon size={15} /></button>;
}

export function ThemeButton({ theme, toggle }) {
  return <IconButton icon={theme === "dark" ? Sun : Moon} label="Toggle theme" onClick={toggle} />;
}

export function ErrorNotice({ message, retry }) {
  return <div className="error" role="alert"><AlertCircle size={16} /><span>{message}</span>{retry && <button onClick={retry}>Retry</button>}</div>;
}
