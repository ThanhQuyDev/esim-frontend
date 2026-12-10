/**
 * Help Center category & parent (section) configuration.
 *
 * The API may return either the canonical English key (e.g. `getting_started`)
 * or a localized key (e.g. `bat_dau` for Vietnamese). To make UI rendering and
 * URL building locale-stable, we keep a single source-of-truth table here and
 * expose helpers that:
 *  - resolve any incoming variant (canonical / en / vi) to a canonical id
 *  - return the localized human label
 *  - go from a label back to the canonical key
 */

import { routing } from "@/i18n/routing";

type LocaleEntry = { key: string; label: string };

interface CategoryEntry {
  /** Canonical id used everywhere internally (matches the EN key). */
  id: string;
  en: LocaleEntry;
  vi: LocaleEntry;
  /**
   * Keys and labels the entry had before it was renamed (vande #077): old
   * links and articles saved under them still resolve, and the page sends
   * an old address on to the new one.
   */
  aliases?: string[];
}

// ---------- Categories (top-level) ----------

const CATEGORIES: CategoryEntry[] = [
  {
    id: "getting_started",
    en: { key: "getting_started", label: "Getting Started" },
    vi: { key: "bat_dau", label: "Bắt đầu" },
  },
  {
    id: "plans_and_payments",
    en: { key: "plans_and_payments", label: "Plans & Payments" },
    vi: { key: "goi_cuoc_thanh_toan", label: "Gói cước & Thanh toán" },
  },
  {
    id: "troubleshooting",
    en: { key: "troubleshooting", label: "Troubleshooting" },
    vi: { key: "khac_phuc_su_co", label: "Khắc phục sự cố" },
  },
  {
    id: "faq",
    en: { key: "faq", label: "FAQ" },
    vi: { key: "cau_hoi_thuong_gap", label: "Câu hỏi thường gặp" },
  },
];

// ---------- Parents (sections inside a category) ----------

const PARENTS: CategoryEntry[] = [
  {
    id: "setting_up",
    en: { key: "setting_up", label: "Setting up" },
    vi: { key: "cai_dat", label: "Cài đặt" },
  },
  {
    // Renamed (vande #077): "Using esim.vn eSIM / Sử dụng eSIM esim.vn".
    id: "using_esim",
    en: { key: "using_your_esim", label: "Using your eSIM" },
    vi: { key: "su_dung_esim", label: "Sử dụng eSIM" },
    aliases: ["using_esim", "Using esim.vn eSIM", "Sử dụng esim.vn", "Sử dụng eSIM esim.vn"],
  },
  {
    id: "device_compatibility",
    en: { key: "device_compatibility", label: "Device compatibility" },
    vi: { key: "tuong_thich_thiet_bi", label: "Tương thích thiết bị" },
  },
  {
    id: "payments",
    en: { key: "payments", label: "Payments" },
    vi: { key: "thanh_toan", label: "Thanh toán" },
  },
  {
    id: "plans",
    en: { key: "plans", label: "Plans" },
    vi: { key: "goi_cuoc", label: "Gói cước" },
  },
  {
    id: "find_an_answer",
    en: { key: "find_an_answer", label: "Find an answer" },
    vi: { key: "tim_cau_tra_loi", label: "Tìm câu trả lời" },
  },
  {
    // Renamed (vande #077): "eSIM functions / Chức năng eSIM".
    id: "esim_functions",
    en: { key: "esim_features", label: "eSIM features" },
    vi: { key: "tinh_nang_esim", label: "Tính năng eSIM" },
    aliases: ["esim_functions", "chuc_nang_esim", "eSIM functions", "Chức năng eSIM"],
  },
  {
    // Renamed (vande #077): "Cơ bản về eSIM".
    id: "esim_basics",
    en: { key: "esim_basics", label: "eSIM basics" },
    vi: { key: "kien_thuc_co_ban_ve_esim", label: "Kiến thức cơ bản về eSIM" },
    aliases: ["co_ban_ve_esim", "Cơ bản về eSIM"],
  },
  {
    id: "about_esimvn",
    en: { key: "about_esimvn", label: "About esim.vn" },
    vi: { key: "ve_esim_vn", label: "Về esim.vn" },
  },
];

// ---------- Index lookups (built once at module load) ----------

function buildIndexes(entries: CategoryEntry[]) {
  const byAnyKey = new Map<string, CategoryEntry>();
  const byLabel = new Map<string, CategoryEntry>();

  for (const entry of entries) {
    byAnyKey.set(entry.id, entry);
    byAnyKey.set(entry.en.key, entry);
    byAnyKey.set(entry.vi.key, entry);

    byLabel.set(entry.en.label.toLowerCase(), entry);
    byLabel.set(entry.vi.label.toLowerCase(), entry);
    for (const alias of entry.aliases ?? []) {
      byAnyKey.set(alias, entry);
      byLabel.set(alias.toLowerCase(), entry);
    }
  }

  return { byAnyKey, byLabel };
}

const CATEGORY_INDEX = buildIndexes(CATEGORIES);
const PARENT_INDEX = buildIndexes(PARENTS);

// ---------- URL slug helpers ----------

/** Convert internal key (with `_`) to URL-friendly slug (with `-`). */
export function toUrlSlug(key: string): string {
  return key.replace(/_/g, "-");
}

/** Convert URL slug (with `-`) back to internal key (with `_`). */
export function fromUrlSlug(slug: string): string {
  return slug.replace(/-/g, "_");
}

/**
 * Get the localized URL slug for a category key.
 * For Vietnamese: `getting_started` → `bat-dau`
 * For English: `getting_started` → `getting-started`
 */
export function toLocalizedCategorySlug(key: string, lang: string = routing.defaultLocale): string {
  const entry = getEntry(CATEGORY_INDEX, key);
  if (entry) {
    const localeKey = lang === "vi" ? entry.vi.key : entry.en.key;
    return toUrlSlug(localeKey);
  }
  return toUrlSlug(key);
}

/**
 * Get the localized URL slug for a parent key.
 * For Vietnamese: `setting_up` → `cai-dat`
 * For English: `setting_up` → `setting-up`
 */
export function toLocalizedParentSlug(key: string, lang: string = routing.defaultLocale): string {
  const entry = getEntry(PARENT_INDEX, key);
  if (entry) {
    const localeKey = lang === "vi" ? entry.vi.key : entry.en.key;
    return toUrlSlug(localeKey);
  }
  return toUrlSlug(key);
}

// ---------- Generic helpers ----------

function fallbackLabel(key: string): string {
  return key.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getEntry(
  index: { byAnyKey: Map<string, CategoryEntry> },
  key: string | null | undefined
): CategoryEntry | null {
  if (!key) return null;
  // Try exact match first, then try converting `-` to `_` (URL slug → internal key)
  return index.byAnyKey.get(key) ?? index.byAnyKey.get(key.replace(/-/g, "_")) ?? null;
}

function getEntryFromLabel(
  index: { byLabel: Map<string, CategoryEntry> },
  label: string | null | undefined
): CategoryEntry | null {
  if (!label) return null;
  return index.byLabel.get(label.trim().toLowerCase()) ?? null;
}

// ---------- Public API ----------

/** Resolve any variant of a category key to its canonical id. */
export function resolveCategoryKey(key: string | null | undefined): string {
  return getEntry(CATEGORY_INDEX, key)?.id ?? (key ?? "");
}

/** Resolve any variant of a parent (section) key to its canonical id. */
export function resolveParentKey(key: string | null | undefined): string {
  return getEntry(PARENT_INDEX, key)?.id ?? (key ?? "");
}

/**
 * The address a section should be reached at, when `slug` is an old one
 * (vande #077) — null when it is already current or not a known section.
 */
export function currentParentSlug(slug: string, lang: string): string | null {
  const entry = getEntry(PARENT_INDEX, slug);
  if (!entry) return null;
  const current = toUrlSlug(lang === "vi" ? entry.vi.key : entry.en.key);
  return current === slug ? null : current;
}

/** Get the localized label for a category key (canonical / en / vi). */
export function getCategoryLabel(key: string, lang: string = routing.defaultLocale): string {
  const entry = getEntry(CATEGORY_INDEX, key);
  if (entry) {
    return (lang === "vi" ? entry.vi.label : entry.en.label) || entry.en.label;
  }
  return fallbackLabel(key);
}

/** Get the localized label for a parent (section) key. */
export function getParentLabel(key: string, lang: string = routing.defaultLocale): string {
  const entry = getEntry(PARENT_INDEX, key);
  if (entry) {
    return (lang === "vi" ? entry.vi.label : entry.en.label) || entry.en.label;
  }
  return fallbackLabel(key);
}

/** Reverse lookup: human label → canonical category key (or null). */
export function getCategoryKeyFromLabel(label: string): string | null {
  return getEntryFromLabel(CATEGORY_INDEX, label)?.id ?? null;
}

/** Reverse lookup: human label → canonical parent key (or null). */
export function getParentKeyFromLabel(label: string): string | null {
  return getEntryFromLabel(PARENT_INDEX, label)?.id ?? null;
}

/**
 * Legacy alias — kept for places that still call `formatParent(...)`.
 * New code should prefer `getParentLabel(...)`.
 */
export function formatParent(parent: string, lang: string = routing.defaultLocale): string {
  return getParentLabel(parent, lang);
}

/** Expose the raw tables for advanced consumers (e.g. building filters). */
export const helpCenterCategories = CATEGORIES.map(({ id, en, vi }) => ({
  id,
  en,
  vi,
}));
export const helpCenterParents = PARENTS.map(({ id, en, vi }) => ({
  id,
  en,
  vi,
}));

/** A category the help centre has a page for (vande-0612 #041: sitemap). */
export function isKnownCategory(key: string | null | undefined): boolean {
  return getEntry(CATEGORY_INDEX, key) !== null;
}

/** A section the help centre has a page for (vande-0612 #041: sitemap). */
export function isKnownParent(key: string | null | undefined): boolean {
  return getEntry(PARENT_INDEX, key) !== null;
}
