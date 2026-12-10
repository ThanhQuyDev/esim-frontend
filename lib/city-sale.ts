/**
 * A city under a country ("Hà Nội" under Vietnam) sells the country's plans
 * (vande-0612 #022). Its "Lượt bán" in the CMS counts what was bought on its
 * own page, so the page it was put in the cart on is remembered here, per
 * plan, and sent with the order.
 *
 * Kept beside the cart rather than in it: a signed-in visitor's cart lives on
 * the server, which has no field for it.
 */
const KEY = "esim_city_sale";

type Remembered = Record<string, number>;

function read(): Remembered {
  try {
    const raw = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Remembered) : {};
  } catch {
    return {};
  }
}

/** The plan was put in the cart on this city's page; another page clears it. */
export function rememberCitySale(planId: number, cityId: number | null | undefined): void {
  try {
    const all = read();
    if (cityId && cityId > 0) all[String(planId)] = cityId;
    else delete all[String(planId)];
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode: the sale simply counts for the country only */
  }
}

/** The city page the plan was put in the cart on, if any. */
export function citySaleOf(planId: number): number | undefined {
  const id = read()[String(planId)];
  return typeof id === "number" && id > 0 ? id : undefined;
}

/** After the order is placed. */
export function forgetCitySales(planIds: number[]): void {
  try {
    const all = read();
    for (const id of planIds) delete all[String(id)];
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* nothing to forget */
  }
}
