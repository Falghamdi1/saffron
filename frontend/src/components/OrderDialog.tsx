import { useEffect, useRef, useState } from "react";
import type { Api } from "../api";
import { dishText, price } from "../format";
import { useLanguage } from "../i18n";
import { MAX_QUANTITY, type Order } from "../order";
import type { MenuEntry } from "../types";
import { ErrorBanner, Loading } from "./Feedback";
import Icon from "./Icons";

interface Props {
  api: Api;
  order: Order;
  onClose: () => void;
}

/**
 * Review and confirm. Prices, availability and "not for you" warnings are read again from
 * the server, so the summary never relies on what the tab remembered.
 */
export default function OrderDialog({ api, order, onClose }: Props) {
  const { lang, t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [menu, setMenu] = useState<Map<string, MenuEntry> | null>(null);
  const [error, setError] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [confirmed, setConfirmed] = useState<{ reference: string; lines: Order["lines"]; total: number }>();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    api
      .menu(lang)
      .then((entries) => setMenu(new Map(entries.map((entry) => [entry.id, entry]))))
      .catch((caught) => setError((caught as Error).message));
  }, [api, lang]);

  const lines = order.lines.map((line) => {
    const current = menu?.get(line.item.id);
    return { ...line, item: current ?? line.item, problems: current?.violations ?? [] };
  });
  const missing = lines.filter((line) => menu && !menu.has(line.item.id));
  const unavailable = lines.filter((line) => !line.item.available || missing.includes(line));
  const warned = lines.filter((line) => line.problems.length > 0);
  const total = lines.reduce((sum, line) => sum + line.quantity * line.item.price, 0);
  const canConfirm =
    menu !== null && lines.length > 0 && unavailable.length === 0 && (warned.length === 0 || understood);

  function confirm() {
    if (!canConfirm) return;
    const reference = `S-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    setConfirmed({ reference, lines: order.lines, total });
    order.clear();
  }

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="order-title"
      onClick={(event) => event.target === event.currentTarget && close()}
      className="sheet bg-paper text-ink overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop:bg-black/50 md:rounded-panel md:m-auto md:max-h-[85dvh] md:w-[min(34rem,94vw)] md:p-5 max-md:rounded-t-panel"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="order-title" className="font-display text-xl font-semibold">
          {confirmed ? t.orderConfirmed : t.yourOrder}
        </h2>
        <button className="btn btn-quiet" onClick={close}>
          {t.close}
        </button>
      </div>

      {confirmed ? (
        <div role="status" className="space-y-3">
          <p className="text-herb flex gap-2 font-semibold">
            <Icon name="check" className="mt-1" />
            {t.reference} {confirmed.reference}
          </p>
          <ul className="divide-line border-line divide-y border-y text-sm">
            {confirmed.lines.map((line) => (
              <li key={line.item.id} className="flex justify-between gap-3 py-2">
                <span>
                  {line.quantity} × {dishText(line.item, lang).name}
                </span>
                <span className="tabular-nums">{price(line.quantity * line.item.price, lang)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between font-semibold">
            <span>{t.total}</span>
            <span className="tabular-nums">{price(confirmed.total, lang)}</span>
          </p>
          <p className="text-muted text-sm">{t.demoNote}</p>
          <button className="btn btn-primary w-full" onClick={close}>
            {t.done}
          </button>
        </div>
      ) : lines.length === 0 ? (
        <p className="text-muted py-4">{t.emptyOrder}</p>
      ) : (
        <>
          {error && <ErrorBanner message={error} />}
          {!menu && !error && <Loading label={t.checkingOrder} />}
          <ul className="divide-line border-line divide-y border-y">
            {lines.map((line) => {
              const name = dishText(line.item, lang).name;
              const gone = unavailable.includes(line);
              return (
                <li key={line.item.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-display font-semibold">{name}</p>
                    <p className="shrink-0 font-semibold tabular-nums">
                      {price(line.quantity * line.item.price, lang)}
                    </p>
                  </div>
                  {(gone || line.problems.length > 0) && (
                    <p dir="auto" className="text-alert mt-1 flex gap-1.5 text-sm font-medium">
                      <Icon name="warning" className="mt-0.5" />
                      {gone ? t.noLongerAvailable : `${t.notForYou} ${line.problems.join("; ")}`}
                    </p>
                  )}
                  <div className="mt-1 flex items-center gap-1">
                    <button
                      className="btn btn-quiet size-11 p-0"
                      aria-label={`${t.fewer}: ${name}`}
                      onClick={() => order.setQuantity(line.item.id, line.quantity - 1)}
                    >
                      −
                    </button>
                    <span className="w-8 text-center tabular-nums" aria-live="polite">
                      {line.quantity}
                    </span>
                    <button
                      className="btn btn-quiet size-11 p-0"
                      aria-label={`${t.more}: ${name}`}
                      disabled={gone || line.quantity >= MAX_QUANTITY}
                      onClick={() => order.setQuantity(line.item.id, line.quantity + 1)}
                    >
                      +
                    </button>
                    <span className="text-muted ms-2 text-sm tabular-nums">
                      × {price(line.item.price, lang)}
                    </span>
                    <button
                      className="btn-text ms-auto"
                      onClick={() => order.setQuantity(line.item.id, 0)}
                    >
                      {t.remove}
                      <span className="sr-only">: {name}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex justify-between text-lg font-semibold">
            <span>{t.total}</span>
            <span className="tabular-nums">{price(total, lang)}</span>
          </p>
          {warned.length > 0 && (
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0"
                checked={understood}
                onChange={(event) => setUnderstood(event.target.checked)}
              />
              {t.acknowledge}
            </label>
          )}
          <p className="text-muted mt-3 text-sm">{t.demoNote}</p>
          <button className="btn btn-primary mt-3 w-full" disabled={!canConfirm} onClick={confirm}>
            {t.confirmOrder}
          </button>
        </>
      )}
    </dialog>
  );
}
