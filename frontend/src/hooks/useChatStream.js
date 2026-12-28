import { useState, useRef, useEffect } from "react";
import { api, consumeStream, activityLine } from "../lib/api";
export function useChatStream(id, onDone) {
  const [messages, setMessages] = useState([]),
    [working, setWorking] = useState(false),
    [error, setError] = useState("");
  const controller = useRef(),
    last = useRef("");
  useEffect(() => () => controller.current?.abort(), [id]);
  async function send(message) {
    message = message.trim();
    if (!message || controller.current) return;
    last.current = message;
    const c = new AbortController();
    controller.current = c;
    setWorking(true);
    setError("");
    setMessages((m) => [
      ...m,
      { role: "user", text: message },
      { role: "assistant", text: "", activity: [] },
    ]);
    try {
      const response = await api.chat(id, message, c.signal);
      await consumeStream(response, (line) => {
        if (c.signal.aborted) return;
        setMessages((m) => {
          const a = m.at(-1);
          return [
            ...m.slice(0, -1),
            activityLine(line)
              ? { ...a, activity: [...a.activity, line] }
              : { ...a, text: a.text + (a.text ? "\n" : "") + line },
          ];
        });
      });
    } catch (e) {
      if (!c.signal.aborted) setError(e.message);
    } finally {
      if (controller.current === c) {
        controller.current = null;
        setWorking(false);
        if (!c.signal.aborted) await onDone?.();
      }
    }
  }
  return {
    messages,
    working,
    error,
    send,
    stop: () => controller.current?.abort(),
    retry: () => send(last.current),
    clear: () => {
      if (!controller.current) {
        setMessages([]);
        setError("");
      }
    },
  };
}
