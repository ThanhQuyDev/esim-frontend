import { roundVndToThousands } from "@/lib/utils";

/** What the struck-out price is read from. */
export interface ListPriced {
  vndPrice: number | string;
  price?: number | string | null;
  /** The figure the page prints, in đồng; absent when there is none. */
  listPriceVnd?: number | null;
  /** Older API and signed-in admin answers: the supplier's own list price. */
  retailPrice?: number | string | null;
  isLocalInventory?: boolean;
}

/**
 * The struck-out price of one plan, in đồng, or 0 when it has none.
 *
 * The API works it out and sends only this figure (13/12/2026): the supplier's
 * list price it comes from stayed readable in the page source.
 */
export function planListVnd(plan: ListPriced): number {
  const vnd = Number(plan.vndPrice) || 0;
  let list = Number(plan.listPriceVnd ?? 0);
  if (!(list > 0)) {
    const retail = Number(plan.retailPrice);
    const price = Number(plan.price);
    if (!(retail > 0)) return 0;
    // Stock imported by file states it in đồng (vande-0612 #019).
    if (plan.isLocalInventory) list = Math.round(retail);
    else list = price > 0 ? roundVndToThousands((vnd * retail) / price) : 0;
  }
  return list > vnd ? list : 0;
}
