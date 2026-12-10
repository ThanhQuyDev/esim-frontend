import { carrierNetworkLine } from "@/lib/plan-network";
import { tr } from "./design-i18n-core";
import type { DomesticOffer, Plan } from "@/lib/api";
import { isPlanSoldOut } from "@/lib/plan-stock";
import type { CarrierMeta } from "../carrier-meta";

/**
 * Data behind the domestic-eSIM carrier page, ported from the design file
 * "esim-noi-dia-desktop-v60 / mobile-v45" (#066, test round 4).
 *
 * The design shows one card per offer and a "Chu kỳ sử dụng" (30/90/180/360 ngày)
 * picker. Our data has one plan per import row, each with its own number of
 * monthly cycles, so plans that offer the SAME thing for a different number of
 * months are grouped into one card and the picker switches between them.
 */

export type BadgeClass = "hot" | "nw" | "pop" | "bv";

export interface CardLine {
  icon: "ic-phone" | "ic-social";
  text: string;
  /** Explanation behind the ⓘ, when the wording needs one. */
  tip?: string;
}

export interface CardNote {
  icon: "ic-gift" | "ic-calendar" | "ic-bolt";
  text: string;
  /** The "Miễn phí gói N ngày đầu" note follows the chosen cycle. */
  isCycle?: boolean;
}

/** One card: an offer and its variants by cycle length. */
export interface OfferGroup {
  key: string;
  /** Variants sorted by number of months, shortest first. */
  variants: Plan[];
  unlimited: boolean;
}

const DAY_LABEL = (d: number, lang: string) => tr(lang, "{0} ngày", d);

export function offerOf(plan: Plan): DomesticOffer | null {
  return plan.domesticOffer ?? null;
}

export function isUnlimitedPlan(plan: Plan): boolean {
  const t = (offerOf(plan)?.bundleType ?? plan.type ?? "").toLowerCase();
  return t === "unlimited" || t === "unlimited-reduce";
}

/** Days a cycle runs (vande-0411 #045); plans imported before say months. */
export function cycleDaysOf(plan: Plan): number {
  const offer = offerOf(plan);
  if (offer?.cycleDays) return offer.cycleDays;
  if (offer?.cycleMonths) return offer.cycleMonths * 30;
  return plan.durationDays || 30;
}

function period(plan: Plan): "daily" | "month" {
  const offer = offerOf(plan);
  if (offer) return offer.dataPeriod;
  return (plan.type ?? "").toLowerCase() === "month" ? "month" : "daily";
}

/** "7 GB", "1.5 GB", "500 MB". */
export function sizeLabel(mb: number): string {
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : parseFloat(gb.toFixed(1))} GB`;
  }
  return `${Math.round(mb)} MB`;
}

export function perLabel(plan: Plan, lang: string): string {
  // The unit after a slash, "7 GB/ngày" → "7 GB/day" (vande #029).
  if (lang !== "vi") return period(plan) === "daily" ? "day" : "month";
  return period(plan) === "daily" ? "ngày" : "tháng";
}

function firstDataMb(plan: Plan): number | null {
  const offer = offerOf(plan);
  if (offer) return offer.firstCycleDataMb;
  return plan.dataMb ? Number(plan.dataMb) : null;
}

/** The card's headline: "7 GB/ngày", "10 GB/tháng" or "Data không giới hạn". */
export function dataTitle(plan: Plan, lang: string): string {
  if (isUnlimitedPlan(plan)) return tr(lang, "Data không giới hạn");
  const mb = firstDataMb(plan);
  return mb ? `${sizeLabel(mb)}/${perLabel(plan, lang)}` : tr(lang, "Data không giới hạn");
}

/** Calls, SMS and social-data lines under the headline. */
export function cardLines(plan: Plan, lang: string): CardLine[] {
  const o = offerOf(plan);
  if (!o) return [];
  const lines: CardLine[] = [];
  if (o.offNetMinutes > 0) lines.push({ icon: "ic-phone", text: tr(lang, "{0} phút ngoại mạng", o.offNetMinutes) });
  if (o.onNetMinutes > 0) lines.push({ icon: "ic-phone", text: tr(lang, "{0} phút nội mạng", o.onNetMinutes) });
  if (o.domesticMinutes > 0)
    lines.push({
      icon: "ic-phone",
      text: tr(lang, "{0} phút trong nước", o.domesticMinutes),
      tip: tr(lang, "{0} phút gọi áp dụng cho tất cả cuộc gọi nội mạng và ngoại mạng.", o.domesticMinutes),
    });
  if (o.offNetSms > 0) lines.push({ icon: "ic-phone", text: tr(lang, "{0} SMS ngoại mạng", o.offNetSms) });
  if (o.onNetSms > 0) lines.push({ icon: "ic-phone", text: tr(lang, "{0} SMS nội mạng", o.onNetSms) });
  if (o.zeroRatedSocial)
    lines.push({
      icon: "ic-social",
      text: tr(lang, "Miễn phí data mạng xã hội"),
      tip: tr(lang, "Miễn phí truy cập YouTube, Facebook, TikTok."),
    });
  return lines;
}

/**
 * The plan's real call and SMS allowances, one per line ("10 phút trong
 * nước", "50 phút ngoại mạng"…), for the "Gọi & Nhắn tin" row (vande-0612 #046 C30).
 */
export function callLines(plan: Plan | null, lang: string): string[] {
  return plan ? cardLines(plan, lang).filter((l) => l.icon === "ic-phone").map((l) => l.text) : [];
}

/** Perks beyond data and calls ("Miễn phí data mạng xã hội"), for "Ưu đãi khác". */
export function perkLines(plan: Plan | null, lang: string): string[] {
  return plan ? cardLines(plan, lang).filter((l) => l.icon !== "ic-phone").map((l) => l.text) : [];
}

/**
 * Whether the allowance renews every day: a monthly bundle (iTel MAY35S,
 * Viettel 12T5G125) or a fixed plan has no daily reset (vande-0612 #046 C30).
 */
export function resetsDaily(plan: Plan | null): boolean {
  if (!plan) return false;
  const period = offerOf(plan)?.dataPeriod;
  if (period) return period === "daily";
  return plan.type === "daily" || !!plan.isAbleMultidate;
}

/**
 * The footnote: data from the second cycle when it changes, the high-speed
 * allowance of an "unlimited-reduce" plan, otherwise that the first cycle's
 * fee is included in the eSIM price.
 */
export function cardNote(plan: Plan, lang: string): CardNote {
  const o = offerOf(plan);
  const days = cycleDaysOf(plan);
  if (o && o.recurringDataMb !== o.firstCycleDataMb && o.recurringDataMb) {
    return {
      icon: "ic-calendar",
      text: tr(lang, "Từ chu kỳ thứ {0}: {1}/{2}", 2, sizeLabel(o.recurringDataMb), perLabel(plan, lang)),
    };
  }
  const bundle = (o?.bundleType ?? plan.type ?? "").toLowerCase();
  const first = firstDataMb(plan);
  if (bundle === "unlimited-reduce" && first) {
    return {
      icon: "ic-bolt",
      text: tr(lang, "Tốc độ cao {0}/{1}, hết data chuyển tốc độ thường", sizeLabel(first), perLabel(plan, lang)),
    };
  }
  return { icon: "ic-gift", text: tr(lang, "Miễn phí gói {0} đầu", DAY_LABEL(days, lang)), isCycle: true };
}

export function totalMinutes(plan: Plan): number {
  const o = offerOf(plan);
  return o ? o.offNetMinutes + o.onNetMinutes + o.domesticMinutes : 0;
}

/** "7 GB/ngày + 330 phút gọi" — the summary line by the buy buttons. */
export function summary(plan: Plan, lang: string): string {
  const minutes = totalMinutes(plan);
  return minutes > 0 ? tr(lang, "{0} + {1} phút gọi", dataTitle(plan, lang), minutes) : dataTitle(plan, lang);
}

/** "WIN119P — 7 GB/ngày" */
export function planLabel(plan: Plan, lang: string): string {
  return `${plan.providerPlanId} — ${dataTitle(plan, lang)}`;
}

/** Hotspot allowance: "7 GB/ngày"; "Không giới hạn" for an unlimited one. */
export function hotspotLabel(plan: Plan, lang: string): string | null {
  if (!plan.hotSpot && !plan.hotSpotAllow) return null;
  const raw = (plan.hotSpotAllow ?? "").trim();
  if (!raw) return tr(lang, "Có");
  if (/unlimited|không giới hạn/i.test(raw)) return tr(lang, "Không giới hạn");
  const m = raw.match(/([\d.,]+)\s*(gb|mb)?/i);
  if (!m) return raw;
  const unit = (m[2] ?? "GB").toUpperCase();
  return `${m[1]} ${unit}/${perLabel(plan, lang)}`;
}

/**
 * "Wintel 4G/5G – Hạ tầng VinaPhone" / "VNSKY 5G – Hạ tầng MobiFone": from
 * the plan's own Carrier, Network and Infrastructure as the import file writes
 * them (vande-0612 #019); the built-in carrier table only for a plan without.
 */
export function networkLabel(meta: CarrierMeta, plan: Plan | null, lang: string): string {
  const own = carrierNetworkLine(plan, lang);
  if (own) return own;
  const tech = plan && techOf(plan) === "5G" && !(plan.speed ?? "").includes("4G") ? "5G" : "4G/5G";
  return meta.network ? tr(lang, "{0} {1} – Hạ tầng {2}", meta.label, tech, meta.network) : `${meta.label} ${tech}`;
}

export function techOf(plan: Plan): "4G" | "5G" {
  return (plan.speed ?? "").toUpperCase().includes("5G") ? "5G" : "4G";
}

/** "Đầu số 055" — from the plan, else the carrier's known prefix. */
export function phonePrefixLabel(meta: CarrierMeta, plan: Plan | null, lang: string): string | null {
  const fromPlan = plan ? offerOf(plan)?.supportPhone : null;
  // The import's "Đầu số 095" reads in the page language too (vande #029).
  const prefix = fromPlan?.match(/^\s*đầu số\s*(.+)$/i);
  if (prefix) return tr(lang, "Đầu số {0}", prefix[1].trim());
  if (fromPlan) return fromPlan;
  return meta.phonePrefix ? tr(lang, "Đầu số {0}", meta.phonePrefix) : null;
}

/** Marketing tag → the design's badge class and label. */
export function badgeOf(plan: Plan): { cls: BadgeClass; label: string } | null {
  for (const raw of (plan.tags as string[] | undefined) ?? []) {
    const s = String(raw).toLowerCase().trim().replace(/[\s_]+/g, "-");
    if (s === "hot-deal" || s === "hot" || s === "hotdeal") return { cls: "hot", label: "Giá sốc" };
    if (s === "new") return { cls: "nw", label: "Mới" };
    if (s === "popular") return { cls: "pop", label: "Phổ biến" };
    if (s === "best-seller" || s === "bestseller" || s === "best") return { cls: "bv", label: "Bán chạy" };
  }
  return null;
}

/** Sale price (VND) of one eSIM of this plan. */
export function priceVnd(plan: Plan): number {
  return Number(plan.vndPrice) || 0;
}

/**
 * The list price shown struck through ("Giá gốc"), from the plan's retail
 * price, rounded to thousands — the same figure the old page showed.
 */
export function listVnd(plan: Plan): number {
  const price = Number(plan.price);
  const retail = Number(plan.retailPrice);
  const vnd = priceVnd(plan);
  // Stock imported by file: "Sell Price" is the carrier's retail price in VND,
  // struck through as it is (vande-0612 #019). Scaling it by cost/price, as
  // for a supplier's USD prices, gave a figure nobody wrote.
  if (plan.isLocalInventory) {
    const list = Math.round(retail);
    return retail > 0 && list > vnd ? list : 0;
  }
  if (!(price > 0) || !(retail > 0)) return 0;
  const list = Math.round((vnd * retail) / price / 1000) * 1000;
  return list > vnd ? list : 0;
}

/** Renewal fee per cycle: "119.000₫/30 ngày". */
export function renewalLabel(plan: Plan, fmt: (n: number) => string, lang: string): string | null {
  const o = offerOf(plan);
  if (!o?.cycleFeeVnd) return null;
  return `${fmt(o.cycleFeeVnd)}/${DAY_LABEL(cycleDaysOf(plan), lang)}`;
}

/** "Cước 119k / 30 ngày" (mobile card). */
export function renewalShort(plan: Plan, lang: string, fmt?: (n: number) => string): string | null {
  const o = offerOf(plan);
  if (!o?.cycleFeeVnd) return null;
  // English: the fee in dollars, as every other price (vande-1411 #020).
  if (lang !== "vi" && fmt) {
    return tr(lang, "Cước {0} / {1}", fmt(o.cycleFeeVnd), DAY_LABEL(cycleDaysOf(plan), lang));
  }
  const k = o.cycleFeeVnd / 1000;
  return tr(lang, "Cước {0}k / {1}", Number.isInteger(k) ? k : k.toFixed(1), DAY_LABEL(cycleDaysOf(plan), lang));
}

export function dayLabel(d: number, lang: string): string {
  return DAY_LABEL(d, lang);
}

/** What makes two plans the same offer, apart from how many months they run. */
function offerKey(plan: Plan): string {
  const o = offerOf(plan);
  // A plan imported before the domestic template has no perks to compare by:
  // it is its own card.
  if (!o) return `plan:${plan.id}`;
  return [
    isUnlimitedPlan(plan) ? "u" : "d",
    (o?.bundleType ?? plan.type ?? "").toLowerCase(),
    o?.firstCycleDataMb ?? plan.dataMb,
    o?.recurringDataMb ?? "",
    o?.dataPeriod ?? "",
    o?.offNetMinutes ?? "",
    o?.onNetMinutes ?? "",
    o?.domesticMinutes ?? "",
    o?.offNetSms ?? "",
    o?.onNetSms ?? "",
    o?.zeroRatedSocial ? 1 : 0,
    techOf(plan),
    // a renewal fee per cycle that differs is a different offer
    o?.cycleFeeVnd ? Math.round(o.cycleFeeVnd / cycleDaysOf(plan)) : "",
  ].join("|");
}

/** Cards for the page, in the order the plans arrive (cheapest first). */
export function groupOffers(plans: Plan[]): OfferGroup[] {
  const groups = new Map<string, OfferGroup>();
  for (const plan of plans) {
    const key = offerKey(plan);
    const g = groups.get(key) ?? { key, variants: [], unlimited: isUnlimitedPlan(plan) };
    g.variants.push(plan);
    groups.set(key, g);
  }
  return Array.from(groups.values()).map((g) => ({
    ...g,
    variants: g.variants.sort((a, b) => cycleDaysOf(a) - cycleDaysOf(b) || priceVnd(a) - priceVnd(b)),
  }));
}

/** The variant of a card for the chosen number of months, else its shortest. */
export function variantFor(group: OfferGroup, days: number): Plan {
  return group.variants.find((p) => cycleDaysOf(p) === days) ?? group.variants[0];
}

/** Whether every variant of a card is out of stock. */
export function groupSoldOut(group: OfferGroup): boolean {
  return group.variants.every((p) => isPlanSoldOut(p));
}

/** Stock left for a plan, or Infinity when the plan does not track stock. */
export function stockOf(plan: Plan): number {
  const s = plan.availableStock;
  return s === null || s === undefined ? Infinity : Math.max(0, Number(s));
}
