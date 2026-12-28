import { useMemo, useState } from "react";
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { ErrorNotice } from "./Common";
function tree(paths) {
  const root = { children: Object.create(null) };
  for (const path of paths) {
    let node = root;
    for (const [i, name] of path.split("/").entries()) {
      node.children[name] ??= {
        name,
        path: path
          .split("/")
          .slice(0, i + 1)
          .join("/"),
        children: Object.create(null),
        folder: i < path.split("/").length - 1,
      };
      node = node.children[name];
    }
  }
  return root;
}
export default function Explorer({ model }) {
  const root = useMemo(() => tree(model.files), [model.files]),
    [expanded, setExpanded] = useState({ src: true });
  function rows(node, depth = 0) {
    return Object.values(node.children)
      .sort(
        (a, b) =>
          Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name),
      )
      .map((n) => (
        <div key={n.path}>
          <button
            role="treeitem"
            aria-expanded={n.folder ? !!expanded[n.path] : undefined}
            aria-selected={!n.folder ? model.active === n.path : undefined}
            className={`tree-row ${model.active === n.path ? "selected" : ""}`}
            style={{ paddingInlineStart: 12 + depth * 14 }}
            onClick={() =>
              n.folder
                ? setExpanded((x) => ({ ...x, [n.path]: !x[n.path] }))
                : model.open(n.path)
            }
          >
            {n.folder ? (
              expanded[n.path] ? (
                <ChevronDown size={13} />
              ) : (
                <ChevronRight size={13} />
              )
            ) : (
              <span className="tree-spacer" />
            )}
            {n.folder ? (
              expanded[n.path] ? (
                <FolderOpen size={15} />
              ) : (
                <Folder size={15} />
              )
            ) : /\.(jsx?|css|html|json)$/.test(n.name) ? (
              <FileCode size={15} />
            ) : (
              <FileText size={15} />
            )}
            <span>{n.name}</span>
          </button>
          {n.folder && expanded[n.path] && rows(n, depth + 1)}
        </div>
      ));
  }
  return (
    <aside className="explorer pane">
      <div
        className="tree"
        role="tree"
        aria-label="Project files"
        onKeyDown={(e) => {
          const items = [
              ...e.currentTarget.querySelectorAll("[role=treeitem]"),
            ],
            i = items.indexOf(document.activeElement);
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            items[
              Math.max(
                0,
                Math.min(
                  items.length - 1,
                  i + (e.key === "ArrowDown" ? 1 : -1),
                ),
              )
            ]?.focus();
          } else if (
            (e.key === "ArrowRight" &&
              document.activeElement.getAttribute("aria-expanded") ===
                "false") ||
            (e.key === "ArrowLeft" &&
              document.activeElement.getAttribute("aria-expanded") === "true")
          ) {
            e.preventDefault();
            document.activeElement.click();
          }
        }}
      >
        {model.loading && !model.files.length ? (
          <div className="skeleton tree-skeleton" />
        ) : (
          rows(root)
        )}
        {!model.loading && !model.files.length && (
          <p className="muted inset">No files available.</p>
        )}
        {model.error && <ErrorNotice message={model.error} />}
      </div>
      <div className="pane-footer">{model.files.length} files</div>
    </aside>
  );
}
