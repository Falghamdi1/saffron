import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import type { Api } from "../api";
import { preferenceText } from "../format";
import { useLanguage } from "../i18n";
import type { Conversation, Memory, MemoryAction, Message } from "../types";
import { ErrorBanner, Loading } from "./Feedback";
import Icon from "./Icons";
import MessageView from "./MessageView";
import type { DishActions } from "./Workspace";

const SUGGESTIONS = {
  en: [
    "I'm vegetarian and I love mushrooms",
    "What should I have for dinner under SAR 60?",
    "I'm allergic to nuts. Which desserts can I have?",
    "Compare Butter Chicken and Chicken Vindaloo",
  ],
  ar: [
    "أنا نباتي وأحب الفطر",
    "وش تنصحني للعشا أقل من 60 ريال؟",
    "عندي حساسية من المكسرات. أي حلى أقدر آكل؟",
    "قارن بين دجاج بالزبدة و دجاج فيندالو",
  ],
};

// The open conversation survives a reload of the tab, not a new tab.
const OPEN_CONVERSATION = "saffron.conversation";
const remembered = () => {
  try {
    return sessionStorage.getItem(OPEN_CONVERSATION);
  } catch {
    return null;
  }
};
const rememberOpen = (id: string | null) => {
  try {
    if (id) sessionStorage.setItem(OPEN_CONVERSATION, id);
    else sessionStorage.removeItem(OPEN_CONVERSATION);
  } catch {
    // Storage blocked: a reload then starts a new chat, as before.
  }
};

interface Props {
  api: Api;
  memory: Memory | null;
  dishActions: DishActions;
  onMemoryChanged: () => Promise<void>;
  onChangeMemory: (id: string, action: MemoryAction) => Promise<void>;
  /** Where to put the phone header actions; null on wide screens or other sections. */
  headerSlot: HTMLElement | null;
}

export default function ChatView(props: Props) {
  const { api, memory, dishActions, onMemoryChanged, onChangeMemory, headerSlot } = props;
  const { lang, t } = useLanguage();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState<"idle" | "sending" | "loading">("idle");
  const [error, setError] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);

  const refreshConversations = useCallback(async () => {
    try {
      setConversations(await api.conversations());
    } catch (caught) {
      setError((caught as Error).message);
    }
  }, [api]);

  const open = useCallback(
    async (id: string | null) => {
      sheet.current?.close();
      setConversationId(id);
      rememberOpen(id);
      setMessages([]);
      setError("");
      if (!id) return;
      setBusy("loading");
      try {
        setMessages(await api.messages(id));
      } catch (caught) {
        rememberOpen(null);
        setError((caught as Error).message);
      } finally {
        setBusy("idle");
      }
    },
    [api],
  );

  useEffect(() => {
    void refreshConversations();
    const previous = remembered();
    if (previous) void open(previous);
  }, [refreshConversations, open]);

  // Scroll only the conversation, never the page: a long answer starts at its question.
  useEffect(() => {
    const area = scroller.current;
    if (!area) return;
    const last = messages.at(-1)?.role;
    if (last === "assistant" && question.current) {
      const offset = question.current.getBoundingClientRect().top - area.getBoundingClientRect().top;
      area.scrollTop += offset - 12;
    } else if (messages.length > 0) {
      area.scrollTop = area.scrollHeight;
    }
  }, [messages, busy]);

  // When the keyboard opens the area shrinks; keep the latest message in view.
  useEffect(() => {
    const area = scroller.current;
    if (!area || typeof ResizeObserver === "undefined") return;
    let height = area.clientHeight;
    const observer = new ResizeObserver(() => {
      const shrunk = area.clientHeight < height;
      height = area.clientHeight;
      if (shrunk && document.activeElement === box.current) area.scrollTop = area.scrollHeight;
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  // The message box grows with its text, up to about five lines.
  useLayoutEffect(() => {
    const field = box.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 132)}px`;
    field.style.overflowY = field.scrollHeight > 132 ? "auto" : "hidden";
  }, [draft]);

  const lastQuestion = messages.map((m) => m.role).lastIndexOf("user");

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy !== "idle") return;
    setDraft("");
    setFailed("");
    setError("");
    setBusy("sending");
    setMessages((current) => [...current, { role: "user", content: message, payload: {} }]);
    try {
      const response = await api.chat(message, conversationId);
      setConversationId(response.conversation_id);
      rememberOpen(response.conversation_id);
      setMessages((current) => [...current, response.message]);
      await Promise.all([onMemoryChanged(), refreshConversations()]);
    } catch (caught) {
      // Nothing was saved, so offer the same text again.
      setMessages((current) => current.slice(0, -1));
      setDraft(message);
      setFailed(message);
      setError((caught as Error).message);
    } finally {
      setBusy("idle");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter starts a new line. Composing (IME) input is left alone.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(draft);
    }
  }

  const live = memory?.preferences ?? [];

  const history = (
    <>
      <button className="btn btn-quiet w-full" onClick={() => void open(null)}>
        <Icon name="plus" />
        {t.newConversation}
      </button>
      <h2 className="mt-5 mb-1 px-2 text-sm font-semibold">{t.earlier}</h2>
      {conversations.length === 0 && <p className="text-muted px-2 text-sm">{t.noChats}</p>}
      <ul>
        {conversations.map((conversation) => (
          <li key={conversation.id}>
            <button
              className={`rounded-control min-h-11 w-full truncate px-2 text-start text-sm ${
                conversation.id === conversationId
                  ? "bg-line/50 font-semibold"
                  : "text-muted hover:text-ink hover:bg-line/30"
              }`}
              aria-current={conversation.id === conversationId ? "true" : undefined}
              title={conversation.title}
              dir="auto"
              onClick={() => void open(conversation.id)}
            >
              {conversation.title}
            </button>
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <div className="grid h-full grid-cols-1 md:grid-cols-[14rem_1fr] xl:grid-cols-[15rem_1fr_17rem]">
      {headerSlot &&
        createPortal(
          <>
            <button
              className="text-paper/85 hover:text-paper flex size-11 items-center justify-center"
              aria-label={t.chats}
              onClick={() => sheet.current?.showModal()}
            >
              <Icon name="history" className="size-5" />
            </button>
            <button
              className="text-paper/85 hover:text-paper flex size-11 items-center justify-center"
              aria-label={t.newChat}
              onClick={() => void open(null)}
            >
              <Icon name="plus" className="size-5" />
            </button>
          </>,
          headerSlot,
        )}

      {/* Phones: past conversations open as a sheet from the bottom. */}
      <dialog
        ref={sheet}
        aria-label={t.past}
        className="sheet bg-paper text-ink rounded-t-panel overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop:bg-black/50"
        onClick={(event) => event.target === event.currentTarget && sheet.current?.close()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{t.chats}</h2>
          <button className="btn btn-quiet" onClick={() => sheet.current?.close()}>
            {t.close}
          </button>
        </div>
        {history}
      </dialog>

      <aside
        aria-label={t.past}
        className="border-line hidden overflow-y-auto overscroll-contain border-e p-3 md:block"
      >
        {history}
      </aside>

      <section className="flex min-h-0 min-w-0 flex-col" aria-label={t.conversation}>
        <div
          ref={scroller}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:py-5"
          aria-live="polite"
        >
          <div className="mx-auto flex max-w-2xl flex-col gap-5">
            {messages.length === 0 && busy === "idle" && (
              <div className="sm:pt-8">
                <h2 className="font-display text-2xl font-semibold sm:text-3xl">{t.mood}</h2>
                <p className="text-muted mt-2 max-w-prose">{t.moodNote}</p>
                <h3 className="mt-6 text-sm font-semibold">{t.tryThese}</h3>
                <ul className="border-line divide-line mt-2 divide-y border-y">
                  {SUGGESTIONS[lang].map((suggestion) => (
                    <li key={suggestion}>
                      <button
                        className="hover:text-pine hover:bg-card flex min-h-12 w-full items-center justify-between gap-3 px-1 py-2 text-start"
                        onClick={() => void send(suggestion)}
                      >
                        {suggestion}
                        <Icon name="arrow" className="text-ember" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {messages.map((message, index) => (
              <div key={index} ref={index === lastQuestion ? question : undefined}>
                <MessageView
                  message={message}
                  memory={memory}
                  dishActions={dishActions}
                  onChangeMemory={onChangeMemory}
                />
              </div>
            ))}
            {busy !== "idle" && (
              <Loading label={busy === "sending" ? t.checking : t.openingChat} />
            )}
            {error && (
              <ErrorBanner
                message={error}
                onRetry={failed ? () => void send(failed) : undefined}
              />
            )}
          </div>
        </div>

        <form onSubmit={submit} className="border-line bg-paper border-t px-3 py-2.5">
          <div className="mx-auto flex max-w-2xl items-end gap-2">
            <label className="sr-only" htmlFor="message">
              {t.message}
            </label>
            <textarea
              ref={box}
              id="message"
              name="message"
              rows={1}
              className="field resize-none py-2.5 leading-6"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={keys}
              onFocus={() => box.current?.closest(".app-shell")?.setAttribute("data-typing", "")}
              onBlur={() => box.current?.closest(".app-shell")?.removeAttribute("data-typing")}
              placeholder={t.placeholder}
              dir="auto"
              maxLength={1000}
              autoComplete="off"
              enterKeyHint="send"
            />
            <button
              className="btn btn-primary size-11 shrink-0 p-0 sm:w-auto sm:px-5"
              disabled={!draft.trim() || busy !== "idle"}
              aria-label={t.send}
            >
              <Icon name="send" className="size-5 sm:hidden" />
              <span className="hidden sm:inline">{t.send}</span>
            </button>
          </div>
        </form>
      </section>

      <aside className="border-line hidden overflow-y-auto border-s p-4 xl:block">
        <h2 className="font-display border-ink border-b pb-1.5 text-lg font-semibold">
          {t.remember}
        </h2>
        {live.length === 0 ? (
          <p className="text-muted mt-2 text-sm">{t.rememberEmpty}</p>
        ) : (
          <ul className="divide-line divide-y">
            {live.map((preference) => (
              <li
                key={preference.id}
                className={`flex gap-2 py-2 text-sm ${
                  preference.category === "allergy" ? "text-alert font-medium" : ""
                }`}
              >
                <Icon
                  name={preference.category === "allergy" ? "warning" : "note"}
                  className="mt-0.5"
                />
                <span>
                  {preferenceText(preference, lang)}
                  {(preference.status === "pending" || preference.removal_requested) && (
                    <span className="text-ember block text-xs font-semibold">{t.waiting}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <a className="btn-text mt-2" href="#preferences">
          {t.review}
          <Icon name="arrow" />
        </a>
      </aside>
    </div>
  );
}
