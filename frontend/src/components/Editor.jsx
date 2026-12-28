import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { json } from "@codemirror/lang-json";
import { X, Copy, Save, FileCode } from "lucide-react";
import { IconButton } from "./Common";
import { useState } from "react";
export default function Editor({ model, theme }) {
  const [notice, setNotice] = useState("");
  const tab = model.tabs.find((t) => t.file === model.active);
  const ext = tab?.file.split(".").pop();
  const extensions = ["js", "jsx", "ts", "tsx"].includes(ext)
    ? [javascript({ jsx: true, typescript: ext.startsWith("ts") })]
    : ext === "css"
      ? [css()]
      : ext === "html"
        ? [html()]
        : ext === "json"
          ? [json()]
          : [];
  return (
    <div className="editor pane">
      <div className="editor-tabs" role="tablist">
        {model.tabs.map((t) => (
          <div
            className={`editor-tab ${t.file === model.active ? "active" : ""}`}
            key={t.file}
          >
            <button
              role="tab"
              aria-selected={t.file === model.active}
              onClick={() => model.setActive(t.file)}
            >
              {t.file.split("/").pop()}
              {t.value !== t.saved && " •"}
            </button>
            <IconButton
              icon={X}
              label={`Close ${t.file}`}
              onClick={() => model.close(t.file)}
            />
          </div>
        ))}
      </div>
      {tab ? (
        <>
          <div className="editor-toolbar">
            <span>{tab.file}</span>
            <span>{notice}</span>
            <IconButton
              icon={Copy}
              label="Copy code"
              disabled={!!tab.notice || tab.loading}
              onClick={() =>
                navigator.clipboard
                  .writeText(tab.value)
                  .then(() => setNotice("Copied"))
                  .catch((e) => setNotice(e.message))
              }
            />
            <IconButton
              icon={Save}
              label="Save file"
              disabled={tab.saving || !!tab.notice || tab.loading}
              onClick={model.save}
            />
          </div>
          {tab.loading ? (
            <div className="skeleton editor-loading" />
          ) : tab.notice ? (
            <div className="center">{tab.notice}</div>
          ) : (
            <div className="code-body">
              <CodeMirror
                key={tab.file}
                value={tab.value}
                height="100%"
                theme={theme}
                extensions={extensions}
                onChange={model.edit}
              />
            </div>
          )}
        </>
      ) : (
        <div className="center muted">
          <FileCode size={32} />
          <p>Select a file to start editing.</p>
        </div>
      )}
    </div>
  );
}
