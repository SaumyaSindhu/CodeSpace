import { useEffect, useRef, useState, memo } from "react";
import { ArrowUp, Square, X, Trash2, MessageSquare, Copy } from "lucide-react";
import Markdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import { useChatStream } from "../hooks/useChatStream";
import { IconButton, ErrorNotice } from "./Common";
const Message = memo(function Message({ message }) {
  const [copy, setCopy] = useState("");
  return (
    <article className={`message ${message.role}`}>
      <div className="message-label">
        {message.role === "user" ? "You" : "AI Assistant"}
      </div>
      {!!message.activity?.length && (
        <details open>
          <summary>Activity · {message.activity.length} steps</summary>
          {message.activity.map((a, i) => (
            <div className="activity" key={i}>
              {a}
            </div>
          ))}
        </details>
      )}
      <Markdown
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre: ({ children, node, ...props }) => (
            <div className="code-block">
              <IconButton
                icon={Copy}
                label="Copy code block"
                onClick={(e) =>
                  navigator.clipboard
                    .writeText(
                      e.currentTarget.parentElement.querySelector("pre")
                        .innerText,
                    )
                    .then(() => setCopy("Copied"))
                    .catch((err) => setCopy(err.message))
                }
              />
              <span>{copy}</span>
              <pre {...props}>{children}</pre>
            </div>
          ),
        }}
      >
        {message.text}
      </Markdown>
    </article>
  );
});
export default function Chat({ id, onDone, collapse }) {
  const chat = useChatStream(id, onDone),
    [draft, setDraft] = useState(""),
    log = useRef(),
    input = useRef(),
    near = useRef(true);
  useEffect(() => {
    if (near.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [chat.messages]);
  useEffect(() => {
    if (input.current) {
      input.current.style.height = "auto";
      input.current.style.height =
        Math.min(input.current.scrollHeight, 140) + "px";
    }
  }, [draft]);
  function send() {
    if (!draft.trim() || chat.working) return;
    chat.send(draft);
    setDraft("");
    near.current = true;
  }
  return (
    <aside className="chat pane">
      <div className="pane-heading">
        <strong>
          <MessageSquare size={14} />
          Chat
        </strong>
        <div>
          <IconButton
            icon={Trash2}
            label="Clear chat"
            disabled={chat.working}
            onClick={chat.clear}
          />
          <IconButton icon={X} label="Hide chat" onClick={collapse} />
        </div>
      </div>
      <div
        className="chat-log"
        ref={log}
        role="log"
        aria-live="polite"
        onScroll={() => {
          const el = log.current;
          near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {!chat.messages.length && (
          <div className="chat-empty">
            <p>Your sandbox is ready. Start with an idea:</p>
            {[
              "Build a modern landing page for a coffee shop",
              "Create a todo app with a dark theme",
              "Make a portfolio page with a hero and projects grid",
              "Design an analytics dashboard with stat cards and a table",
            ].map((s) => (
              <button
                key={s}
                onClick={() => {
                  setDraft(s);
                  input.current.focus();
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {chat.messages.map((m, i) => (
          <Message key={i} message={m} />
        ))}
        {chat.working && <p className="working">Working…</p>}
        {chat.error && <ErrorNotice message={chat.error} retry={chat.retry} />}
      </div>
      <div className="composer">
        <textarea
          id="chat-input"
          ref={input}
          rows={2}
          placeholder="Ask for a change…"
          aria-label="Message to AI assistant"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div>
          <span className="muted">
            Enter to send · Shift+Enter for a new line
          </span>
          {chat.working ? (
            <IconButton
              icon={Square}
              label="Stop generation"
              onClick={chat.stop}
            />
          ) : (
            <button
              className="send"
              aria-label="Send message"
              disabled={!draft.trim() || !id}
              onClick={send}
            >
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="chat-foot">
        Review AI-generated changes before using them.
      </div>
    </aside>
  );
}
