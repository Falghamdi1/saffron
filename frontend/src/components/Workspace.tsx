import { useCallback, useEffect, useState } from "react";
import type { Api } from "../api";
import { dishText, price } from "../format";
import { useLanguage } from "../i18n";
import { useOrder } from "../order";
import type { Memory, MemoryAction, MenuItem } from "../types";
import ChatView from "./ChatView";
import CompareDialog from "./CompareDialog";
import { ErrorBanner, Loading } from "./Feedback";
import Icon, { type IconName } from "./Icons";
import MemoryView from "./MemoryView";
import MenuView from "./MenuView";
import OrderDialog from "./OrderDialog";

// Each section has its own address, so the back button and bookmarks work.
const SECTIONS = [
  { hash: "#order", label: "order", icon: "chat" },
  { hash: "#menu", label: "menu", icon: "menu" },
  { hash: "#preferences", label: "preferences", icon: "person" },
] as const satisfies readonly { hash: string; label: string; icon: IconName }[];
type Section = (typeof SECTIONS)[number]["hash"];
const MAX_COMPARE = 3;

function currentSection(): Section {
  return SECTIONS.find((s) => s.hash === window.location.hash)?.hash ?? "#order";
}

/**
 * Keeps the app exactly as tall as the visible area. When a phone keyboard opens, iOS
 * shrinks only the visual viewport, so without this the composer would sit under it.
 */
function useVisibleHeight() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      if (Math.abs(viewport.scale - 1) > 0.01) return; // leave pinch-zoom alone
      document.documentElement.style.setProperty("--app-height", `${viewport.height}px`);
      if (window.scrollY) window.scrollTo(0, 0);
    };
    fit();
    viewport.addEventListener("resize", fit);
    return () => viewport.removeEventListener("resize", fit);
  }, []);
}

export interface DishActions {
  compared: MenuItem[];
  favourites: Set<string>;
  ordered: Map<string, number>;
  toggleCompare: (item: MenuItem) => void;
  addFavourite: (item: MenuItem) => void;
  addToOrder: (item: MenuItem) => void;
}

export default function Workspace({ api, onSignOut }: { api: Api; onSignOut: () => void }) {
  const { lang, t, toggle } = useLanguage();
  const [section, setSection] = useState<Section>(currentSection);
  const [memory, setMemory] = useState<Memory | null>(null);
  const [error, setError] = useState("");
  const [compared, setCompared] = useState<MenuItem[]>([]);
  const [comparing, setComparing] = useState(false);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const order = useOrder();
  const [reviewing, setReviewing] = useState(false);
  useVisibleHeight();

  useEffect(() => {
    const follow = () => setSection(currentSection());
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const run = useCallback(async (action: () => Promise<Memory>) => {
    setError("");
    try {
      setMemory(await action());
    } catch (caught) {
      setError((caught as Error).message);
    }
  }, []);

  const refreshMemory = useCallback(() => run(() => api.memory()), [api, run]);

  useEffect(() => {
    void refreshMemory();
  }, [refreshMemory]);

  const changeMemory = (id: string, action: MemoryAction) => run(() => api.changeMemory(id, action));

  const signOut = () => {
    window.history.replaceState(null, "", window.location.pathname);
    order.clear();
    onSignOut();
  };

  const dishActions: DishActions = {
    compared,
    ordered: new Map(order.lines.map((line) => [line.item.id, line.quantity])),
    addToOrder: order.add,
    favourites: new Set(
      memory?.preferences.filter((p) => p.category === "favorite_dish").map((p) => p.value),
    ),
    toggleCompare: (item) =>
      setCompared((current) =>
        current.some((c) => c.id === item.id)
          ? current.filter((c) => c.id !== item.id)
          : [...current, item].slice(-MAX_COMPARE),
      ),
    addFavourite: (item) =>
      void run(async () => {
        await api.addFavourite(item.id);
        return api.memory();
      }),
  };

  const sectionLink = (entry: (typeof SECTIONS)[number], className: string) => (
    <a
      key={entry.hash}
      href={entry.hash}
      aria-current={section === entry.hash ? "page" : undefined}
      className={className}
    >
      <Icon name={entry.icon} className="size-5 md:hidden" />
      {t[entry.label]}
    </a>
  );

  return (
    <div className="app-shell flex flex-col" style={{ height: "var(--app-height, 100dvh)" }}>
      <a
        href="#content"
        className="bg-card rounded-control sr-only z-10 font-semibold focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:px-4 focus:py-2.5"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        {t.skip}
      </a>
      <header className="on-pine bg-pine text-paper flex min-h-12 items-center gap-x-6 ps-4 pe-1 md:pe-6">
        <p className="font-display text-saffron text-2xl font-semibold" translate="no">
          Saffron
        </p>
        {/* Wide screens: sections live in the header. Phones use the bar at the bottom. */}
        <nav className="hidden gap-6 md:flex" aria-label={t.sections}>
          {SECTIONS.map((entry) =>
            sectionLink(
              entry,
              `flex min-h-11 items-center border-b-[3px] pt-[3px] text-sm font-semibold whitespace-nowrap ${
                section === entry.hash
                  ? "border-saffron text-paper"
                  : "text-paper/75 hover:text-paper border-transparent"
              }`,
            ),
          )}
        </nav>
        {/* The conversation puts its own actions here on phones. */}
        <div ref={setHeaderSlot} className="ms-auto flex items-center md:hidden" />
        <button
          className="text-paper/80 hover:text-paper min-h-11 min-w-11 px-2 text-sm font-semibold whitespace-nowrap md:ms-auto md:px-0"
          lang={lang === "ar" ? "en" : "ar"}
          aria-label={t.switchTo}
          onClick={toggle}
        >
          <span className="md:hidden">{t.switchShort}</span>
          <span className="hidden md:inline">{t.switchTo}</span>
        </button>
        <button
          className="text-paper/75 hover:text-paper hidden min-h-11 text-sm whitespace-nowrap md:block"
          onClick={signOut}
        >
          {t.signOut}
        </button>
      </header>

      {error && (
        <div className="px-4 pt-3">
          <ErrorBanner message={error} onRetry={() => void refreshMemory()} />
        </div>
      )}

      <main id="content" tabIndex={-1} className="min-h-0 flex-1">
        {section === "#order" && <h1 className="sr-only">{t.orderTitle}</h1>}
        {/* The chat stays mounted so switching sections does not lose the conversation. */}
        <div className={section === "#order" ? "h-full" : "hidden"}>
          <ChatView
            api={api}
            memory={memory}
            dishActions={dishActions}
            onMemoryChanged={refreshMemory}
            onChangeMemory={changeMemory}
            headerSlot={section === "#order" ? headerSlot : null}
          />
        </div>
        {section === "#menu" && <MenuView api={api} dishActions={dishActions} memory={memory} />}
        {section === "#preferences" &&
          (memory ? (
            <MemoryView
              memory={memory}
              onChange={changeMemory}
              onAddAllergy={(allergen) => run(() => api.addAllergy(allergen))}
              onSignOut={signOut}
            />
          ) : (
            !error && <Loading label={t.reading} />
          ))}
      </main>

      {compared.length > 0 && (
        <div className="border-ink bg-card flex items-center justify-between gap-3 border-t px-4 py-2 text-sm">
          <p className="min-w-0 truncate" aria-live="polite">
            <span className="font-semibold">
              {compared.length} {t.toCompare}
            </span>{" "}
            {compared.map((c) => dishText(c, lang).name).join(lang === "ar" ? "، " : ", ")}
          </p>
          <span className="flex shrink-0 gap-2">
            <button className="btn btn-quiet" onClick={() => setCompared([])}>
              {t.clear}
            </button>
            <button
              className="btn btn-primary"
              disabled={compared.length < 2}
              onClick={() => setComparing(true)}
            >
              {t.compare}
            </button>
          </span>
        </div>
      )}

      {order.count > 0 && (
        <div className="border-ink bg-pine text-paper on-pine flex items-center justify-between gap-3 border-t px-4 py-2 text-sm">
          <p className="min-w-0 truncate" aria-live="polite">
            <span className="font-semibold">{t.yourOrder}</span> · {order.count}{" "}
            {order.count === 1 ? t.itemsOne : t.itemsMany} ·{" "}
            <span className="tabular-nums">{price(order.total, lang)}</span>
          </p>
          <button
            className="btn bg-saffron text-ink hover:bg-saffron/90 shrink-0"
            onClick={() => setReviewing(true)}
          >
            {t.reviewOrder}
          </button>
        </div>
      )}

      {/* Hidden while typing (data-typing, see index.css), so the keyboard has the room. */}
      <nav
        className="tab-bar border-line bg-card grid grid-cols-3 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label={t.sections}
      >
        {SECTIONS.map((entry) =>
          sectionLink(
            entry,
            `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              section === entry.hash ? "text-pine" : "text-muted"
            }`,
          ),
        )}
      </nav>
      {comparing && (
        <CompareDialog api={api} items={compared} onClose={() => setComparing(false)} />
      )}
      {reviewing && <OrderDialog api={api} order={order} onClose={() => setReviewing(false)} />}
    </div>
  );
}
