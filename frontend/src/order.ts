import { useCallback, useEffect, useState } from "react";
import type { MenuItem } from "./types";

/**
 * A demonstration order held in the browser tab. Nothing is sent to a restaurant and no
 * payment is taken; prices and safety checks are refreshed from the server on review.
 */
export interface OrderLine {
  item: MenuItem;
  quantity: number;
}

const STORED = "saffron.order";
export const MAX_QUANTITY = 20;

function load(): OrderLine[] {
  try {
    const lines = JSON.parse(sessionStorage.getItem(STORED) ?? "[]");
    return Array.isArray(lines) ? lines : [];
  } catch {
    return [];
  }
}

export function useOrder() {
  const [lines, setLines] = useState<OrderLine[]>(load);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORED, JSON.stringify(lines));
    } catch {
      // Without storage the order lasts until the tab is reloaded.
    }
  }, [lines]);

  const add = useCallback((item: MenuItem) => {
    setLines((current) =>
      current.some((line) => line.item.id === item.id)
        ? current.map((line) =>
            line.item.id === item.id
              ? { ...line, quantity: Math.min(line.quantity + 1, MAX_QUANTITY) }
              : line,
          )
        : [...current, { item, quantity: 1 }],
    );
  }, []);

  const setQuantity = useCallback((id: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.item.id !== id)
        : current.map((line) =>
            line.item.id === id
              ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY) }
              : line,
          ),
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + line.quantity * line.item.price, 0);
  return { lines, add, setQuantity, clear, count, total };
}

export type Order = ReturnType<typeof useOrder>;
