import { useState, useEffect } from "react";
import {
  Monitor,
  Tablet,
  Smartphone,
  RefreshCw,
  ExternalLink,
  Eye,
  X,
} from "lucide-react";
import { IconButton } from "./Common";

export default function Preview({ url, collapse }) {
  const [device, setDevice] = useState("desktop");
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setLoaded(false);
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [url, version]);

  return (
    <section className="preview pane" aria-label="Preview">
      <div className="pane-heading preview-heading">
        <strong>
          <Eye size={14} />
          Preview
        </strong>
        <span className="preview-address" title={url}>
          {url || "Waiting for sandbox"}
        </span>
        <div className="preview-actions">
          {[
            [Monitor, "desktop"],
            [Tablet, "tablet"],
            [Smartphone, "mobile"],
          ].map(([Icon, name]) => (
            <IconButton
              key={name}
              icon={Icon}
              label={`${name} preview`}
              aria-pressed={device === name}
              onClick={() => setDevice(name)}
            />
          ))}
          <span className="toolbar-divider" />
          <IconButton
            icon={RefreshCw}
            label="Reload preview"
            onClick={() => setVersion((x) => x + 1)}
          />
          <IconButton
            icon={ExternalLink}
            label="Open preview in new tab"
            disabled={!url}
            onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
          />
          <IconButton icon={X} label="Hide preview" onClick={collapse} />
        </div>
      </div>
      <div className="preview-stage">
        {url && (
          <iframe
            key={`${url}-${version}`}
            title="Live application preview"
            src={url}
            className={`device-${device}`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
            onLoad={() => setLoaded(true)}
          />
        )}
        {!loaded && (
          <div className="preview-loading">
            <div className="skeleton progress-line" />
            <p>
              {slow
                ? "Preview is taking longer than expected. Try reloading."
                : "Connecting to development server…"}
            </p>
            {slow && (
              <button onClick={() => setVersion((x) => x + 1)}>
                Reload preview
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
