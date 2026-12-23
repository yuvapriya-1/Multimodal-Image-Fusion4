import { useEffect, useRef, useState } from "react";
import { Bot, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { Alert, Button, PageHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { api } from "@/lib/api";
import { initialsOf } from "@/lib/format";
import { useDocumentTitle, useErrorText } from "@/lib/hooks";

export default function Assistant() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const errorText = useErrorText();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);
  useDocumentTitle(t("nav.assistant"));

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function send(text = input) {
    const message = text.trim();
    if (!message || sending) return;
    const history = messages.map((m) => ({ role: m.from === "me" ? "user" : "assistant", content: m.text }));
    setMessages((ms) => [...ms, { from: "me", text: message }]);
    setInput("");
    setError(null);
    setSending(true);
    try {
      const res = await api.chat(message, language, history);
      setMessages((ms) => [...ms, { from: "bot", text: res.reply }]);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  }

  const clear = () => {
    setMessages([]);
    setError(null);
  };

  return (
    <div className="chat-page">
      <PageHeader
        title={t("bot.title")}
        text={t("bot.sub")}
        actions={<><Button icon={Trash2} onClick={clear}>{t("bot.clear")}</Button><Button variant="primary" icon={Plus} onClick={clear}>{t("bot.new")}</Button></>}
      />
      <section className="card chat">
        <div className="chat__log" role="log" aria-live="polite">
          {messages.length === 0 && !sending ? (
            <div className="chat__empty">
              <span className="chip-icon"><Sparkles /></span>
              <h3>{t("bot.emptyTitle")}</h3>
              <p>{t("bot.emptyText")}</p>
              <div className="chat__suggest">
                {["bot.s1", "bot.s2", "bot.s3"].map((k) => (
                  <button key={k} className="btn btn--sm" onClick={() => send(t(k))}>{t(k)}</button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`msg msg--${m.from}`}>
                <span className={m.from === "me" ? "avatar avatar--sm" : "chip-icon chip-icon--sm chip-icon--aqua"} aria-hidden="true">
                  {m.from === "me" ? initialsOf(user) : <Bot />}
                </span>
                <div className="msg__bubble">
                  <small>{m.from === "me" ? t("bot.you") : t("bot.name")}</small>
                  <p>{m.text}</p>
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="msg msg--bot">
              <span className="chip-icon chip-icon--sm chip-icon--aqua"><Bot /></span>
              <div className="msg__bubble typing" aria-label={t("bot.thinking")}><i /><i /><i /></div>
            </div>
          )}
          {error && <Alert tone="err" onRetry={() => setError(null)}>{error}</Alert>}
          <div ref={endRef} />
        </div>
        <form className="chat__form" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="input">
            <textarea
              rows={1}
              value={input}
              placeholder={t("bot.placeholder")}
              aria-label={t("bot.placeholder")}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
          </div>
          <button className="btn btn--primary chat__send" type="submit" disabled={!input.trim() || sending} aria-label={t("bot.send")}>
            <Send />
          </button>
        </form>
        <small className="chat__note">{t("bot.disclaimer")}</small>
      </section>
    </div>
  );
}
