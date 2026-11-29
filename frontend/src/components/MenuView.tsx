import { useCallback, useEffect, useRef, useState } from "react";
import type { Api } from "../api";
import { useLanguage } from "../i18n";
import type { Memory, MenuEntry } from "../types";
import DishEntry from "./DishEntry";
import { ErrorBanner, Loading } from "./Feedback";
import type { DishActions } from "./Workspace";

const SECTIONS = [
  ["starter", { en: "Starters", ar: "المقبلات" }],
  ["main", { en: "Mains", ar: "الرئيسية" }],
  ["dessert", { en: "Desserts", ar: "الحلويات" }],
  ["drink", { en: "Drinks", ar: "المشروبات" }],
] as const;

interface Props {
  api: Api;
  memory: Memory | null;
  dishActions: DishActions;
}

export default function MenuView({ api, memory, dishActions }: Props) {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<MenuEntry[] | null>(null);
  const [error, setError] = useState("");
  const [suitableOnly, setSuitableOnly] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setItems(await api.menu(lang));
    } catch (caught) {
      setError((caught as Error).message);
    }
  }, [api, lang]);

  // Reload when memory or language changes: the suitability notes depend on both.
  useEffect(() => {
    void load();
  }, [load, memory]);

  // Move only the menu, never the page, so the header and tab bar stay put.
  const jump = (category: string) => {
    const area = scroller.current;
    const target = document.getElementById(`course-${category}`);
    if (!area || !target) return;
    const offset = target.getBoundingClientRect().top - area.getBoundingClientRect().top;
    area.scrollTop += offset - 48;
  };

  const visible = items?.filter((item) => !suitableOnly || item.violations.length === 0) ?? [];
  const sections = SECTIONS.map(([category, title]) => ({
    category,
    title: title[lang],
    dishes: visible.filter((item) => item.category === category),
  })).filter((section) => section.dishes.length > 0);

  return (
    <div ref={scroller} className="h-full overflow-y-auto overscroll-contain">
      <div className="mx-auto max-w-4xl px-4 pt-4 pb-6 sm:px-6 sm:pt-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">{t.theMenu}</h1>
          <label className="btn-text cursor-pointer">
            <input
              type="checkbox"
              className="size-4"
              checked={suitableOnly}
              onChange={(event) => setSuitableOnly(event.target.checked)}
            />
            {t.onlySuitable}
          </label>
        </div>
        {sections.length > 1 && (
          <nav
            aria-label={t.courses}
            className="bg-paper border-line sticky top-0 z-10 -mx-4 mt-1 flex gap-x-4 overflow-x-auto border-b px-4 whitespace-nowrap [scrollbar-width:none] sm:-mx-6 sm:gap-x-5 sm:px-6"
          >
            {sections.map((section) => (
              <button
                key={section.category}
                className="btn-text"
                onClick={() => jump(section.category)}
              >
                {section.title}
              </button>
            ))}
          </nav>
        )}
        {error && <ErrorBanner message={error} onRetry={() => void load()} />}
        {!items && !error && <Loading label={t.fetching} />}
        {items && visible.length === 0 && (
          <p className="text-muted mt-6">{t.nothingSuits}</p>
        )}
        {sections.map((section) => (
          <section
            key={section.category}
            id={`course-${section.category}`}
            className="pt-6"
          >
            <h2 className="section-title">{section.title}</h2>
            <ul className="grid gap-x-12 md:grid-cols-2">
              {section.dishes.map((item) => (
                <li key={item.id} className="border-line flex border-b py-4">
                  <div className="flex w-full flex-col">
                    <DishEntry item={item} violations={item.violations} actions={dishActions} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
