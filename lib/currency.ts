"use client";

import { useSyncExternalStore } from "react";

/**
 * The currency prices are shown in, picked beside the language in the main
 * menu (vande-0612 #034). Until the shopper picks one it follows the
 * language as before — đồng on the Vietnamese site, dollars on the English one
 * (doitac-1410 #073) — so the two choices combine as:
 *
 *   language  currency  prices
 *   vi        (none)    đồng
 *   en        (none)    dollars
 *   vi / en   VND       đồng, whatever the language
 *   vi / en   USD       dollars, whatever the language
 *
 * The choice is a cookie, kept for a year and shared by both languages, so
 * switching language never changes it. Orders are still charged in đồng; with
 * dollars chosen, checkout offers only the card gateway (OnePay).
 *
 * Pages are rendered once for everyone, so the server always renders the
 * language's currency; a different choice is applied as the page wakes up.
 */
export type Currency = "VND" | "USD";

export const CURRENCY_COOKIE = "esim_currency";
const CHANGED = "esim-currency-changed";

export function defaultCurrency(lang: string): Currency {
  return lang === "vi" ? "VND" : "USD";
}

function readChosen(): Currency | null {
  if (typeof document === "undefined") return null;
  const m = /(?:^|;\s*)esim_currency=(VND|USD)(?:;|$)/.exec(document.cookie);
  return m ? (m[1] as Currency) : null;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export function setCurrency(currency: Currency): void {
  document.cookie = `${CURRENCY_COOKIE}=${currency}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  window.dispatchEvent(new Event(CHANGED));
}

/** The currency chosen in the menu, else the language's. */
export function useCurrency(lang: string): Currency {
  const chosen = useSyncExternalStore(subscribe, readChosen, () => null);
  return chosen ?? defaultCurrency(lang);
}
