import { useId, useState } from "react";
import { dishText, label, list, price, spiceName } from "../format";
import { useLanguage } from "../i18n";
import type { MenuItem } from "../types";
import Icon from "./Icons";
import type { DishActions } from "./Workspace";

interface Props {
  item: MenuItem;
  actions: DishActions;
  reasons?: string[];
  cautions?: string[];
  violations?: string[];
}

const DIET_LABELS = ["vegan", "vegetarian", "gluten_free", "dairy_free"];

function Spice({ level }: { level: number }) {
  const { lang } = useLanguage();
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {[1, 2, 3].map((step) => (
          <span key={step} className={`h-3 w-1 ${step <= level ? "bg-ember" : "bg-line"}`} />
        ))}
      </span>
      {spiceName(level, lang)}
    </span>
  );
}

/**
 * A dish as it would be set on a printed menu: name, leader, price, then the facts.
 * Allergens, warnings and the main reason are always shown; ingredients and further
 * reasons open on request, which keeps three suggestions within about a screen.
 */
export default function DishEntry({ item, actions, reasons = [], cautions = [], violations = [] }: Props) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const panel = useId();
  const text = dishText(item, lang);
  const compared = actions.compared.some((c) => c.id === item.id);
  const ordered = actions.ordered.get(item.id) ?? 0;
  const favourite = actions.favourites.has(item.id);
  const diets = item.diets.filter((diet) => DIET_LABELS.includes(diet));
  const allergens = item.allergen_info_complete
    ? list(item.allergens, lang) || t.noneRecorded
    : t.incompleteAsk;
  const [mainReason, ...moreReasons] = reasons;

  return (
    <article className="flex min-w-0 flex-1 flex-col gap-1">
      <header className="flex items-baseline gap-2">
        <h3 className="font-display min-w-0 text-lg leading-snug font-semibold">{text.name}</h3>
        <span aria-hidden="true" className="border-line-strong min-w-4 flex-1 border-b border-dotted" />
        <p className="shrink-0 font-semibold tabular-nums">{price(item.price, lang)}</p>
      </header>
      <p className="text-sm">{text.description}</p>
      <p className="text-muted flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px]">
        <Spice level={item.spice_level} />
        {diets.map((diet) => (
          <span key={diet} className="text-herb font-medium capitalize">
            {label(diet, lang)}
          </span>
        ))}
      </p>
      {/* Allergens are safety information, so they are never folded away. */}
      <p className="text-sm">
        <span className="font-semibold">{t.allergens}:</span> {allergens}
        {item.may_contain.length > 0 && `; ${t.mayContain} ${list(item.may_contain, lang)}`}
      </p>

      {mainReason && (
        <p dir="auto" className="text-herb flex gap-1.5 text-[13px]">
          <Icon name="check" className="mt-0.5 size-3.5" />
          {mainReason}
        </p>
      )}
      {[...cautions, ...(violations.length ? [`${t.notForYou} ${violations.join("; ")}`] : [])].map(
        (warning) => (
          <p key={warning} dir="auto" className="text-alert flex gap-1.5 text-sm font-medium">
            <Icon name="warning" className="mt-0.5" />
            {warning}
          </p>
        ),
      )}

      {open && (
        <div id={panel} className="mt-1 space-y-1">
          <p className="text-muted text-[13px] leading-relaxed">
            <span className="text-ink font-semibold">{t.ingredients}:</span>{" "}
            {text.ingredients.join(lang === "ar" ? "، " : ", ")}
          </p>
          <button
            className="btn-text"
            disabled={favourite}
            onClick={() => actions.addFavourite(item)}
          >
            <Icon name="star" filled={favourite} />
            {favourite ? t.favourite : t.saveFavourite}
            <span className="sr-only">: {text.name}</span>
          </button>
          {moreReasons.length > 0 && (
            <ul dir="auto" className="text-herb space-y-0.5 text-[13px]" aria-label={t.why}>
              {moreReasons.map((reason) => (
                <li key={reason} className="flex gap-1.5">
                  <Icon name="check" className="mt-0.5 size-3.5" />
                  {reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <footer className="mt-auto flex flex-wrap items-center gap-x-4">
        <button
          className="btn btn-primary min-h-11 px-3 md:min-h-9"
          disabled={!item.available}
          onClick={() => actions.addToOrder(item)}
        >
          <Icon name={ordered ? "check" : "plus"} />
          {!item.available ? t.unavailable : ordered ? `${t.addedToOrder} · ${ordered}` : t.addToOrder}
          <span className="sr-only">: {text.name}</span>
        </button>
        <label className="btn-text cursor-pointer">
          <input
            type="checkbox"
            className="size-4"
            checked={compared}
            onChange={() => actions.toggleCompare(item)}
          />
          {t.compare}
          <span className="sr-only"> {text.name}</span>
        </label>
        <button
          className="btn-text ms-auto"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(!open)}
        >
          {open ? t.lessDetail : t.moreDetail}
          <Icon name="chevron" className={open ? "rotate-180" : ""} />
          <span className="sr-only">: {text.name}</span>
        </button>
      </footer>
    </article>
  );
}
