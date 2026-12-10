/**
 * Naming the phone in hand from what the browser gives (vande-0612 #025).
 *
 * - An iPhone never says which model it is, but its screen does: the size in
 *   points and the pixel ratio narrow it to a few models that share a screen
 *   ("iPhone 16 / 15 / 15 Pro / 14 Pro"), and the iOS version can rule out
 *   the older ones in a group.
 * - An Android phone gives a model code ("SM-G981B", "moto g(4)"); the table
 *   below turns the common ones into a name ("Samsung Galaxy S20 5G") and says
 *   whether that model has eSIM when it is known for certain.
 *
 * `esim` is `true` / `false` only when every phone sold under that name has
 * it or lacks it; `undefined` (regional, carrier-dependent) leaves the verdict
 * to the supported list. Nothing here identifies the visitor.
 */

export type ScreenInfo = { w: number; h: number; dpr: number };

type IphoneGroup = {
  /** Portrait size in CSS points, and the device pixel ratio. */
  w: number;
  h: number;
  dpr: number;
  /** Every model with this screen. */
  names: string[];
  esim: boolean;
  /**
   * On iOS 17 or later, the models left (the rest cannot run iOS 17), and
   * whether they all have eSIM.
   */
  ios17?: { names: string[]; esim: boolean };
};

const IPHONES: IphoneGroup[] = [
  { w: 320, h: 568, dpr: 2, names: ["iPhone SE (2016)", "5s"], esim: false },
  {
    w: 375,
    h: 667,
    dpr: 2,
    names: ["iPhone SE (2022)", "SE (2020)", "8", "7", "6s"],
    esim: false,
    ios17: { names: ["iPhone SE (2022)", "SE (2020)"], esim: true },
  },
  { w: 414, h: 736, dpr: 3, names: ["iPhone 8 Plus", "7 Plus", "6s Plus"], esim: false },
  {
    w: 375,
    h: 812,
    dpr: 3,
    names: ["iPhone 13 mini", "12 mini", "11 Pro", "XS", "X"],
    esim: false,
    ios17: { names: ["iPhone 13 mini", "12 mini", "11 Pro", "XS"], esim: true },
  },
  { w: 414, h: 896, dpr: 2, names: ["iPhone 11", "XR"], esim: true },
  { w: 414, h: 896, dpr: 3, names: ["iPhone 11 Pro Max", "XS Max"], esim: true },
  { w: 390, h: 844, dpr: 3, names: ["iPhone 16e", "14", "13", "13 Pro", "12", "12 Pro"], esim: true },
  { w: 428, h: 926, dpr: 3, names: ["iPhone 14 Plus", "13 Pro Max", "12 Pro Max"], esim: true },
  { w: 393, h: 852, dpr: 3, names: ["iPhone 16", "15", "15 Pro", "14 Pro"], esim: true },
  { w: 430, h: 932, dpr: 3, names: ["iPhone 16 Plus", "15 Plus", "15 Pro Max", "14 Pro Max"], esim: true },
  { w: 402, h: 874, dpr: 3, names: ["iPhone 17", "17 Pro", "16 Pro"], esim: true },
  { w: 440, h: 956, dpr: 3, names: ["iPhone 17 Pro Max", "16 Pro Max"], esim: true },
  { w: 420, h: 912, dpr: 3, names: ["iPhone Air"], esim: true },
];

export type ModelGuess = {
  /** "iPhone 16 / 15 / 15 Pro / 14 Pro", "Samsung Galaxy S20 5G". */
  name: string;
  /** true / false when certain for every phone of that name. */
  esim?: boolean;
};

/**
 * The iPhones with this screen, or null when it matches none (Display Zoom,
 * a model newer than this table).
 */
export function iphoneGroup(screen: ScreenInfo | undefined, iosMajor: number): ModelGuess | null {
  if (!screen) return null;
  const w = Math.round(Math.min(screen.w, screen.h));
  const h = Math.round(Math.max(screen.w, screen.h));
  const dpr = Math.round(screen.dpr);
  const g = IPHONES.find((x) => x.w === w && x.h === h && x.dpr === dpr);
  if (!g) return null;
  const pick = g.ios17 && iosMajor >= 17 ? g.ios17 : g;
  return { name: pick.names.join(" / "), esim: pick.esim };
}

type Row = [code: string, name: string, esim?: boolean];

/**
 * Samsung model codes, without the region suffix (SM-G981B, SM-G981U1 and
 * SM-G981N are all G981). Galaxy eSIM begins with the S20, Note20 and Z
 * series; the S8–S10 and Note8–Note10 have none. The A series has eSIM in
 * some markets only, so it is named but left to the list.
 */
const SAMSUNG: Row[] = [
  ["G950", "Galaxy S8", false],
  ["G955", "Galaxy S8+", false],
  ["G960", "Galaxy S9", false],
  ["G965", "Galaxy S9+", false],
  ["G970", "Galaxy S10e", false],
  ["G973", "Galaxy S10", false],
  ["G975", "Galaxy S10+", false],
  ["G977", "Galaxy S10 5G", false],
  ["N950", "Galaxy Note8", false],
  ["N960", "Galaxy Note9", false],
  ["N970", "Galaxy Note10", false],
  ["N971", "Galaxy Note10 5G", false],
  ["N975", "Galaxy Note10+", false],
  ["N976", "Galaxy Note10+ 5G", false],
  ["G980", "Galaxy S20", true],
  ["G981", "Galaxy S20 5G", true],
  ["G985", "Galaxy S20+", true],
  ["G986", "Galaxy S20+ 5G", true],
  ["G988", "Galaxy S20 Ultra 5G", true],
  ["G780", "Galaxy S20 FE"],
  ["G781", "Galaxy S20 FE 5G"],
  ["N980", "Galaxy Note20", true],
  ["N981", "Galaxy Note20 5G", true],
  ["N985", "Galaxy Note20 Ultra", true],
  ["N986", "Galaxy Note20 Ultra 5G", true],
  ["G990", "Galaxy S21 FE 5G", true],
  ["G991", "Galaxy S21 5G", true],
  ["G996", "Galaxy S21+ 5G", true],
  ["G998", "Galaxy S21 Ultra 5G", true],
  ["S901", "Galaxy S22", true],
  ["S906", "Galaxy S22+", true],
  ["S908", "Galaxy S22 Ultra", true],
  ["S711", "Galaxy S23 FE", true],
  ["S911", "Galaxy S23", true],
  ["S916", "Galaxy S23+", true],
  ["S918", "Galaxy S23 Ultra", true],
  ["S721", "Galaxy S24 FE", true],
  ["S921", "Galaxy S24", true],
  ["S926", "Galaxy S24+", true],
  ["S928", "Galaxy S24 Ultra", true],
  ["S731", "Galaxy S25 FE", true],
  ["S931", "Galaxy S25", true],
  ["S936", "Galaxy S25+", true],
  ["S937", "Galaxy S25 Edge", true],
  ["S938", "Galaxy S25 Ultra", true],
  ["F700", "Galaxy Z Flip", true],
  ["F707", "Galaxy Z Flip 5G", true],
  ["F711", "Galaxy Z Flip3 5G", true],
  ["F721", "Galaxy Z Flip4", true],
  ["F731", "Galaxy Z Flip5", true],
  ["F741", "Galaxy Z Flip6", true],
  ["F761", "Galaxy Z Flip7 FE", true],
  ["F766", "Galaxy Z Flip7", true],
  ["F916", "Galaxy Z Fold2 5G", true],
  ["F926", "Galaxy Z Fold3 5G", true],
  ["F936", "Galaxy Z Fold4", true],
  ["F946", "Galaxy Z Fold5", true],
  ["F956", "Galaxy Z Fold6", true],
  ["F966", "Galaxy Z Fold7", true],
  ["A515", "Galaxy A51"],
  ["A516", "Galaxy A51 5G"],
  ["A525", "Galaxy A52"],
  ["A526", "Galaxy A52 5G"],
  ["A528", "Galaxy A52s 5G"],
  ["A536", "Galaxy A53 5G"],
  ["A546", "Galaxy A54 5G"],
  ["A556", "Galaxy A55 5G"],
  ["A566", "Galaxy A56 5G"],
  ["A346", "Galaxy A34 5G"],
  ["A356", "Galaxy A35 5G"],
  ["A366", "Galaxy A36 5G"],
  ["A256", "Galaxy A25 5G"],
  ["A266", "Galaxy A26 5G"],
  ["A155", "Galaxy A15"],
  ["A156", "Galaxy A15 5G"],
  ["A165", "Galaxy A16"],
  ["A166", "Galaxy A16 5G"],
];

const SAMSUNG_BY_CODE = new Map(SAMSUNG.map(([code, name, esim]) => [code, { name: `Samsung ${name}`, esim }]));

/** "Pixel 8 Pro", "Pixel 3a XL": the Pixel 3 onward has eSIM; the first Pixel has none. */
function pixel(model: string): ModelGuess | null {
  const m = /^Pixel\s*(\d+)?\s*(.*)$/i.exec(model.trim());
  if (!m) return null;
  const n = m[1] ? Number(m[1]) : 1;
  const name = `Google ${model.trim().replace(/^pixel/i, "Pixel")}`;
  if (n >= 3) return { name, esim: true };
  if (n === 1) return { name, esim: false };
  return { name };
}

/**
 * "moto g(4)", "Moto G (5) Plus", "moto e(6) play": Moto G/E up to the 9th
 * generation have no eSIM. Newer ones ("moto g84 5G") are named only.
 */
function motorola(model: string): ModelGuess | null {
  const m = /^moto(?:rola)?\s*([gez])\s*\(\s*(\d+)\s*\)\s*(.*)$/i.exec(model.trim());
  if (m) {
    const gen = Number(m[2]);
    const rest = m[3].trim().replace(/\b\w/g, (c) => c.toUpperCase());
    const name = `Motorola Moto ${m[1].toUpperCase()}${gen}${rest ? ` ${rest}` : ""}`;
    return gen <= 9 ? { name, esim: false } : { name };
  }
  const n = /^(moto|motorola)\s+(.+)$/i.exec(model.trim());
  if (n) {
    const rest = n[2].trim().replace(/^\w/, (c) => c.toUpperCase());
    return { name: /^moto$/i.test(n[1]) ? `Motorola Moto ${rest}` : `Motorola ${rest}` };
  }
  return null;
}

/** The phone's name from an Android model code, or null when unknown. */
export function androidModelName(model: string): ModelGuess | null {
  const code = model.trim().toUpperCase();
  const s = /^SM-([A-Z]\d{3})/.exec(code);
  if (s) return SAMSUNG_BY_CODE.get(s[1]) ?? null;
  return pixel(model) ?? motorola(model);
}
