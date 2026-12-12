import type { PlanValidityStart } from "./plan-validity-start";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { withChosenDays } from "./plan-display-name";
import { trackJourney } from "@/lib/journey-tracking";
import { useCallback, useMemo } from "react";
import type {
  Destination,
  Faq,
  WhyChooseUs,
  Blog,
  Plan,
  Region,
  PaginatedResponse,
  PlansByDestinationResponse,
  LocalCarrier,
} from "./api";
import { normalizePlansByDestination, toLocalCarriers } from "./api";
import { i18n, type Locale } from "./i18n-config";
import { useAuth, authFetch } from "./auth";
import {
  getCart as getLocalCart,
  addToCart as addToLocalCart,
  updateQuantity as updateLocalQuantity,
  removeFromCart as removeFromLocalCart,
  clearCart as clearLocalCart,
  type CartItem,
  type Cart,
} from "./cart";
import { roundVndToThousands } from "./utils";
import type { VoucherCandidate } from "./voucher-preview";
import { pickContextFaqs } from "./faq-context";
// Only what sells now is listed (vande-1411 #031).
import { sellable } from "./sellable";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.esim.vn";

// ===== Generic fetcher for client-side with AbortController =====

async function clientFetch<T>(
  endpoint: string,
  params?: Record<string, string>,
  headers?: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  const searchParams = new URLSearchParams(params);
  const url = `${API_BASE_URL}${endpoint}${searchParams.toString() ? `?${searchParams.toString()}` : ""
    }`;

  const res = await fetch(url, { headers, signal });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// ===== Query Keys =====

/**
 * Cache-key fragment for a request localized through the `x-custom-lang`
 * header.
 *
 * Destination, region and plan endpoints answer in whatever language that
 * header asks for, but the slug in the URL is the SAME across locales
 * (`/thailand` and `/en/thailand`). Leaving the language out of the key made
 * those queries collide, so after visiting the English page the cached English
 * payload was served on the Vietnamese one — the site appeared to "switch
 * itself to English" mid-session.
 */
function langKey(lang?: string): string {
  return lang || "default";
}

export const queryKeys = {
  destinations: {
    all: ["destinations"] as const,
    list: (filters?: string) => ["destinations", "list", filters] as const,
    search: (query: string) => ["destinations", "search", query] as const,
    top: (limit: number) => ["destinations", "top", limit] as const,
    detail: (id: string) => ["destinations", "detail", id] as const,
  },
  regions: {
    all: ["regions"] as const,
    list: (filters?: string) => ["regions", "list", filters] as const,
  },
  plans: {
    all: ["plans"] as const,
    byDestination: (destinationId: number, lang?: string) =>
      ["plans", "destination", destinationId, lang ?? "default"] as const,
  },
  exchangeRate: {
    usdToVnd: ["exchangeRate", "USD", "VND"] as const,
  },
  faqs: {
    all: ["faqs"] as const,
    list: (lang: string) => ["faqs", "list", lang] as const,
  },
  whyChooseUs: {
    all: ["whyChooseUs"] as const,
    list: (lang: string) => ["whyChooseUs", "list", lang] as const,
  },
  blogs: {
    all: ["blogs"] as const,
    list: (lang: string) => ["blogs", "list", lang] as const,
    detail: (id: string) => ["blogs", "detail", id] as const,
  },
  coupons: {
    all: ["coupons"] as const,
    public: ["coupons", "public"] as const,
  },
};

// ===== Destination Hooks =====

export function useTopDestinations(limit = 10) {
  return useQuery({
    // The limit is part of the key: callers ask for different sizes (the navbar
    // dropdown wants 10, the search modal 12) and they must not share one cache
    // entry, otherwise whoever fetches first caps the other.
    queryKey: queryKeys.destinations.top(limit),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Destination>>(
        "/api/v1/destinations",
        {
          limit: String(limit),
          filters: JSON.stringify({ isPopular: true }),
          orderBy: "name",
          order: "ASC",
        },
        undefined,
        signal
      ),
    select: (data) => data.data.filter(sellable).slice(0, limit),
  });
}

/**
 * What a search box sends (vande-0612 #032): NFC — some keyboards type
 * Vietnamese as letters plus combining marks, which the API's stored names
 * never matched — with no spaces at the ends, which phone keyboards add.
 */
function searchQuery(query: string): string {
  return query.normalize("NFC").replace(/\s+/g, " ").trim();
}

export function useSearchDestinations(query: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.destinations.search(query),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Destination>>(
        "/api/v1/destinations",
        {
          limit: "20",
          // Filter inactive records server-side: they used to be dropped after
          // the fact, so a page of results could arrive mostly empty and hide
          // real suggestions behind the 20-row window.
          filters: JSON.stringify({ search: searchQuery(query), isActive: true, hasPlans: true }),
        },
        undefined,
        signal
      ),
    select: (data) => data.data.filter(sellable),
    enabled: enabled && query.trim().length > 0,
  });
}

export function useDestinations(
  filters?: string,
  orderBy?: string,
  order?: string,
  limit?: number
) {
  return useQuery({
    queryKey: queryKeys.destinations.list(filters),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Destination>>(
        "/api/v1/destinations",
        {
          limit: String(limit || 100),
          ...(filters && { filters }),
          ...(orderBy && { orderBy }),
          ...(order && { order }),
        },
        undefined,
        signal
      ),
    select: (data) => data.data.filter(sellable),
  });
}

// ===== Infinite Destinations Hook (for all-destinations page) =====

const DESTINATIONS_PAGE_SIZE = 250;

export function useInfiniteDestinations(
  tab: "all" | "country" | "region" | "ultra",
  search?: string
) {
  const isRegion = tab === "region";
  const endpoint = isRegion ? "/api/v1/regions" : "/api/v1/destinations";

  return useInfiniteQuery({
    queryKey: [
      "destinations",
      "infinite",
      tab,
      search,
    ],
    queryFn: async ({ pageParam = 1, signal }) => {
      const params: Record<string, string> = {
        page: String(pageParam),
        limit: String(DESTINATIONS_PAGE_SIZE),
        orderBy: "name",
        order: "ASC",
      };
      if (search && search.trim()) {
        params.filters = JSON.stringify({ search: search.trim() });
      }
      return clientFetch<PaginatedResponse<Destination>>(
        endpoint,
        params,
        undefined,
        signal
      );
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.hasNextPage ? lastPageParam + 1 : undefined,
    select: (data) => ({
      pages: data.pages.map((page) => ({
        ...page,
        data: page.data.filter(sellable),
      })),
      pageParams: data.pageParams,
    }),
  });
}

// ===== Region Hooks =====

export function useRegions(
  filters?: string,
  orderBy?: string,
  order?: string,
  limit?: number
) {
  return useQuery({
    queryKey: queryKeys.regions.list(filters),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Region>>(
        "/api/v1/regions",
        {
          limit: String(limit || 100),
          ...(filters && { filters }),
          ...(orderBy && { orderBy }),
          ...(order && { order }),
        },
        undefined,
        signal
      ),
    select: (data) => data.data.filter(sellable),
  });
}

export function useRegionBySlug(slug: string, lang?: string) {
  return useQuery({
    // `lang` MUST be part of the key: the response is localized through the
    // `x-custom-lang` header while the slug is identical in both locales
    // (`/thailand` and `/en/thailand`), so a shared key would hand the other
    // language's cached payload back and the page would flip to English.
    queryKey: [...queryKeys.regions.all, "detail", slug, langKey(lang)],
    queryFn: ({ signal }) =>
      clientFetch<Region>(
        `/api/v1/regions/slug/${encodeURIComponent(slug)}`,
        undefined,
        lang ? { "x-custom-lang": lang } : undefined,
        signal
      ),
    enabled: slug.length > 0,
  });
}

export function useDestinationBySlug(slug: string, lang?: string) {
  return useQuery({
    queryKey: [...queryKeys.destinations.all, "detail", slug, langKey(lang)],
    queryFn: ({ signal }) =>
      clientFetch<Destination>(
        `/api/v1/destinations/slug/${encodeURIComponent(slug)}`,
        undefined,
        lang ? { "x-custom-lang": lang } : undefined,
        signal
      ),
    enabled: slug.length > 0,
  });
}

export function useSearchRegions(query: string, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.regions.all, "search", query],
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Region>>(
        "/api/v1/regions",
        {
          limit: "20",
          // Same reason as useSearchDestinations: keep inactive regions out of
          // the 20-row window so every matching suggestion actually shows.
          filters: JSON.stringify({ search: searchQuery(query), isActive: true, hasPlans: true }),
          orderBy: "name",
          order: "ASC"
        },
        undefined,
        signal
      ),
    select: (data) => data.data.filter(sellable),
    enabled: enabled && query.trim().length > 0,
  });
}

// ===== FAQ Hooks =====

interface UseFaqsOptions {
  /** Current page URL/pathname so the backend scopes FAQs to this page. */
  url?: string;
  /** Multiple slugs ordered by priority (specific first, generic second). */
  urls?: string[];
  /** Blog id — pass when on a blog detail page. */
  blogId?: string;
}

/**
 * Fetch FAQs scoped to the current page.
 *
 * The `/api/v1/faqs/by-context` endpoint filters by:
 *   - `url`    : the current page URL/pathname
 *   - `blogId` : the blog id (only on blog detail pages)
 *
 * Callers should pass `{ url }` (derived from the current route) so the
 * backend returns only the FAQs relevant to the current screen.
 */
export function useFaqs(
  lang: Locale = i18n.defaultLocale,
  initialData?: Faq[],
  options?: UseFaqsOptions
) {
  const urls = options?.urls && options.urls.length > 0 ? options.urls : options?.url ? [options.url] : [];
  const blogId = options?.blogId || "";
  const cacheKey = blogId || urls.join(",") || "all";

  return useQuery({
    queryKey: [...queryKeys.faqs.list(lang), "by-context", cacheKey],
    queryFn: async ({ signal }) => {
      if (urls.length > 0 && !blogId) {
        const results = await Promise.all(
          urls.map((u) => {
            const params: Record<string, string> = { language: lang, url: u };
            return clientFetch<PaginatedResponse<Faq> | Faq[]>(
              "/api/v1/faqs/by-context",
              params,
              { "x-custom-lang": lang },
              signal
            ).catch(() => [] as Faq[]);
          })
        );
        // Priority, not union: a page with its own FAQs must not also show the
        // blanket ones from `/destination` (#053). Still fetched in parallel —
        // the requests are cheap and one round trip beats two.
        return {
          data: pickContextFaqs(results),
          hasNextPage: false,
        } as PaginatedResponse<Faq>;
      }

      const params: Record<string, string> = {
        language: lang,
      };
      if (urls.length > 0) params.url = urls[0];
      if (blogId) params.blogId = blogId;

      try {
        const res = await clientFetch<PaginatedResponse<Faq> | Faq[]>(
          "/api/v1/faqs/by-context",
          params,
          { "x-custom-lang": lang },
          signal
        );
        if (Array.isArray(res)) {
          return { data: res, hasNextPage: false } as PaginatedResponse<Faq>;
        }
        return res;
      } catch {
        return { data: [], hasNextPage: false } as PaginatedResponse<Faq>;
      }
    },
    initialData: initialData
      ? { data: initialData, hasNextPage: false }
      : undefined,
    select: (data) =>
      data.data
        .filter((f) => f.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
  });
}

// ===== Plans Hooks =====

export function usePlansByDestination(destinationId: number, lang?: string) {
  return useQuery({
    queryKey: queryKeys.plans.byDestination(destinationId, langKey(lang)),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Plan>>(
        "/api/v1/plans",
        {
          limit: "50",
          filters: JSON.stringify({ destinationId, isActive: true }),
        },
        lang ? { "x-custom-lang": lang } : undefined,
        signal
      ),
    select: (data) => data.data.filter((p) => p.isActive),
    enabled: destinationId > 0,
  });
}

export function usePlansBySlug(slug: string, lang?: string, initialData?: PlansByDestinationResponse) {
  return useQuery({
    queryKey: [...queryKeys.plans.all, "byDestination", slug || "initial", langKey(lang)],
    queryFn: ({ signal }) =>
      clientFetch<PlansByDestinationResponse>(
        `/api/v1/plans/by-destination/${encodeURIComponent(slug)}`,
        undefined,
        lang ? { "x-custom-lang": lang } : undefined,
        signal
      ),
    // Normalize so any casing variant of the SMS/Call key (e.g. `SmsCallEsim`)
    // is mapped to `smsCallEsim`, keeping the category tab in sync with the data.
    select: normalizePlansByDestination,
    enabled: slug.length > 0,
    ...(initialData ? { initialData: normalizePlansByDestination(initialData), staleTime: 5 * 60 * 1000 } : {}),
  });
}

export function usePlansByRegionSlug(slug: string, lang?: string, initialData?: PlansByDestinationResponse) {
  return useQuery({
    queryKey: [...queryKeys.plans.all, "byRegion", slug || "initial", langKey(lang)],
    queryFn: ({ signal }) =>
      clientFetch<PlansByDestinationResponse>(
        `/api/v1/plans/by-region/${encodeURIComponent(slug)}`,
        undefined,
        lang ? { "x-custom-lang": lang } : undefined,
        signal
      ),
    // Normalize so any casing variant of the SMS/Call key (e.g. `SmsCallEsim`)
    // is mapped to `smsCallEsim`, keeping the category tab in sync with the data.
    select: normalizePlansByDestination,
    enabled: slug.length > 0,
    ...(initialData ? { initialData: normalizePlansByDestination(initialData), staleTime: 5 * 60 * 1000 } : {}),
  });
}

// ===== Domestic (local-inventory) eSIM Hooks =====

/**
 * List domestic eSIM carriers, grouped from active isLocalInventory plans.
 * Powers the "eSIM nội địa" tab card grid on the homepage / all-destinations.
 */
/**
 * Margin tiers for multi-day pass prices (vande #014). Loaded once and handed
 * to `lib/multiday-price`; the component that calls this re-renders when they
 * arrive, so the prices under it switch to the checkout figure.
 */
export function useMultidayTiers(): null {
  // The tiers are admin-only now (vande-2011 #041): each day pass carries its
  // own prices (`multidayK`), so there is nothing to load.
  return null;
}

export function useLocalCarriers() {
  return useQuery({
    queryKey: ["local-carriers"],
    queryFn: async ({ signal }) =>
      toLocalCarriers(
        await clientFetch<LocalCarrier[]>(
          "/api/v1/plans/local-carriers",
          undefined,
          undefined,
          signal
        )
      ),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Fetch the grouped domestic plans for one carrier (provider slug).
 * Mirrors usePlansBySlug: same normalized shape + optional SSR initialData.
 */
export function useLocalPlansByCarrier(
  carrier: string,
  lang?: string,
  initialData?: PlansByDestinationResponse
) {
  return useQuery({
    queryKey: [...queryKeys.plans.all, "byCarrier", carrier || "initial", langKey(lang)],
    queryFn: ({ signal }) =>
      clientFetch<PlansByDestinationResponse>(
        `/api/v1/plans/local/${encodeURIComponent(carrier)}`,
        undefined,
        lang ? { "x-custom-lang": lang } : undefined,
        signal
      ),
    select: normalizePlansByDestination,
    enabled: carrier.length > 0,
    ...(initialData ? { initialData: normalizePlansByDestination(initialData), staleTime: 5 * 60 * 1000 } : {}),
  });
}

// ===== Exchange Rate Hook =====

interface ExchangeRateResponse {
  result: string;
  conversion_rates: Record<string, number>;
}

const FALLBACK_USD_VND_RATE = 25_500;

/**
 * Fetches live USD → VND exchange rate from ExchangeRate-API (free, no key).
 * Falls back to a hardcoded rate if the API is unreachable.
 * Cached for 1 hour via staleTime.
 */
export function useExchangeRate() {
  return useQuery({
    queryKey: queryKeys.exchangeRate.usdToVnd,
    queryFn: async ({ signal }) => {
      try {
        const res = await fetch(
          "https://open.er-api.com/v6/latest/USD",
          { signal }
        );
        if (!res.ok) return FALLBACK_USD_VND_RATE;
        const data: ExchangeRateResponse = await res.json();
        return data.conversion_rates?.VND ?? FALLBACK_USD_VND_RATE;
      } catch {
        return FALLBACK_USD_VND_RATE;
      }
    },
    staleTime: 60 * 60 * 1000, // 1 hour
    gcTime: 2 * 60 * 60 * 1000, // 2 hours
    retry: 2,
  });
}

/**
 * Convert a USD amount to VND using the live rate, rounded to nearest 1000₫.
 */
export function convertUsdToVnd(usdAmount: number, rate: number): number {
  return roundVndToThousands(usdAmount * rate);
}

// ===== Coupon Hooks =====

/**
 * Active public coupons, used to show the "price after voucher" on plan pages
 * (#042). `GET /coupons` is unauthenticated, so this works for guests too.
 *
 * Failures resolve to an empty list rather than an error state: a missing
 * voucher line is invisible, while a broken price block is not.
 */
/**
 * `initial` — the public list the server read for this page (vande-0612 #029):
 * shown at once, so the price after voucher is in the first paint; still
 * fetched again on mount, since a signed-in visitor may have vouchers of
 * their own.
 */
export function usePublicCoupons(initial?: VoucherCandidate[] | null) {
  return useQuery({
    queryKey: queryKeys.coupons.public,
    ...(initial ? { initialData: { data: initial } as PaginatedResponse<VoucherCandidate>, initialDataUpdatedAt: 0 } : {}),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<VoucherCandidate>>(
        "/api/v1/coupons",
        { limit: "50", filters: JSON.stringify({ isActive: true }) },
        undefined,
        signal
      ),
    select: (res) => res?.data ?? [],
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

/**
 * Format a VND amount: "125.000₫"
 */
export function formatVnd(amount: number): string {
  return amount.toLocaleString("vi-VN") + "₫";
}
/**
 * eXU is a reward-points balance, never money (#052): it is shown as points
 * ("10.000 điểm eXU" / "10,000 eXU points"), not as đồng in an e-wallet, so it
 * cannot be read as virtual currency.
 */
export function formatExu(amount: number, lang: string = "vi"): string {
  const value = Math.round(Number(amount) || 0);
  return lang === "en"
    ? `${value.toLocaleString("en-US")} eXU points`
    : `${value.toLocaleString("vi-VN")} điểm eXU`;
}

// ===== Why Choose Us Hooks =====

export function useWhyChooseUs(lang: Locale = i18n.defaultLocale, url?: string) {
  return useQuery({
    queryKey: queryKeys.whyChooseUs.list(lang),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<WhyChooseUs>>(
        "/api/v1/why-choose-us",
        { limit: "6", page: "1", ...(url ? { filters: JSON.stringify({ url }) } : {}) },
        { "x-custom-lang": lang },
        signal
      ),
    select: (data) =>
      data.data
        .filter((item) => item.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
  });
}

// ===== Blog Hooks =====

export function useBlogs(lang: Locale = i18n.defaultLocale, limit = 6) {
  return useQuery({
    queryKey: queryKeys.blogs.list(lang),
    queryFn: ({ signal }) =>
      clientFetch<PaginatedResponse<Blog>>(
        "/api/v1/blogs",
        { limit: String(limit), page: "1" },
        { "x-custom-lang": lang },
        signal
      ),
    select: (data) => data.data.filter((b) => b.isPublished),
  });
}

// ===== Mutation Examples =====
// These are ready-to-use patterns for admin/CMS operations

export function useCreateFaq() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (newFaq: {
      language: string;
      question: string;
      answer: string;
      sortOrder: number;
    }) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/faqs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newFaq),
      });
      if (!res.ok) throw new Error("Failed to create FAQ");
      return res.json() as Promise<Faq>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faqs.all });
    },
  });
}

export function useUpdateFaq() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<{ question: string; answer: string; sortOrder: number; isActive: boolean }>;
    }) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/faqs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update FAQ");
      return res.json() as Promise<Faq>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faqs.all });
    },
  });
}

export function useDeleteFaq() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/faqs/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete FAQ");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.faqs.all });
    },
  });
}

export function useCreateBlog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (newBlog: {
      language: string;
      title: string;
      slug: string;
      content: string;
      excerpt?: string;
      coverImage?: string;
      author?: string;
      tags?: string;
    }) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/blogs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newBlog),
      });
      if (!res.ok) throw new Error("Failed to create blog");
      return res.json() as Promise<Blog>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.blogs.all });
    },
  });
}

export function useCreateWhyChooseUs() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      language: string;
      title: string;
      description: string;
      icon?: string;
      sortOrder: number;
    }) => {
      const res = await fetch(`${API_BASE_URL}/api/v1/why-choose-us`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create item");
      return res.json() as Promise<WhyChooseUs>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.whyChooseUs.all });
    },
  });
}

// ===== Order & Payment Hooks =====

export interface Order {
  id: number;
  userId: number;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  paymentMethod?: string;
  paymentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderInput {
  userId: number;
  orderNumber: string;
  totalAmount: number;
  currency: string;
  status?: string;
  paymentMethod?: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  planId: number;
  planPriceId: number;
  price: number;
  currency: string;
  quantity: number;
}

export interface CreateOrderItemInput {
  orderId: number;
  planId: number;
  planPriceId: number;
  price: number;
  currency: string;
  quantity?: number;
}

export const orderQueryKeys = {
  all: ["orders"] as const,
  detail: (id: string) => ["orders", id] as const,
  items: (orderId: string) => ["orders", orderId, "items"] as const,
};

export function useCreateOrder() {
  const queryClient = useQueryClient();
  const { token } = useAuth();

  return useMutation({
    mutationFn: async (input: CreateOrderInput) => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/orders`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error("Failed to create order");
      return res.json() as Promise<Order>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all });
    },
  });
}

export function useCreateOrderItem() {
  const { token } = useAuth();

  return useMutation({
    mutationFn: async (input: CreateOrderItemInput) => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/order-items`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error("Failed to create order item");
      return res.json() as Promise<OrderItem>;
    },
  });
}

// ===== Payment Types =====

export interface InvoicePayload {
  companyName: string;
  taxCode: string;
  address: string;
  invoiceEmail: string;
  invoicePhone: string;
}

export interface CheckoutPayload {
  token?: string;
  paymentMethod: string;
  paymentId: string;
  currency: string;
  items: { planId: number; quantity: number; periodNum?: number; sourceDestinationId?: number }[];
  couponCode: string;
  referralCode?: string;
  /**
   * KOL marketing-link attribution code, read from the `esim_partner_link`
   * cookie set by `/go/[code]`. Independent of `referralCode`/`couponCode` —
   * a buyer can have a discount code AND arrive via a KOL link at the same
   * time (one benefits the buyer, the other credits the KOL's commission).
   */
  partnerLinkCode?: string;
  /**
   * ISO timestamp of that link visit, from the `esim_partner_link_at` cookie.
   * The API only pays the commission on an order placed within 30 days of it;
   * omitted for cookies set before this field existed, where the API falls
   * back to its own click log.
   */
  partnerLinkClickedAt?: string;
  /**
   * The click id the server minted at `/go/<code>` and put in the redirect URL
   * (#039). Outranks `partnerLinkCode`: it never depended on a cookie living
   * long enough, which is what Safari and iOS break.
   */
  partnerClickId?: string;
  /**
   * This browser's own id, from the `esim_visitor_id` cookie. Used only so the
   * API can flag several affiliate orders coming from one device (#036).
   */
  visitorId?: string;
  useWalletAmountVnd?: number;
  phoneNumber?: string;
  email?: string;
  /**
   * Optional invoice info. When present, backend creates an Invoice (PENDING)
   * tied to the new order. Omit entirely (do not send `null` or `{}`) when the
   * user does not want an invoice.
   */
  invoice?: InvoicePayload;
  /**
   * UI locale at checkout ("vi" | "en"). Controls the OnePay gateway language
   * and which localized result page the buyer is redirected back to.
   */
  locale?: string;
  /**
   * Absolute URL OnePay redirects to after payment. Built locale-aware on the
   * client so the buyer lands on the result page in their current language.
   * Backend validates it against the configured frontend domain.
   */
  returnUrl?: string;
}

export interface CheckoutResponse {
  paymentUrl: string;
  orderNumber: string;
}

// ===== eXU Wallet Types =====

export type WalletTransactionType =
  | "order_cashback"
  | "order_cashback_reversal"
  | "referral_reward"
  | "referral_reward_reversal"
  | "refund_to_wallet"
  | "manual_credit"
  | "manual_debit"
  | "manual_cancel"
  | "redemption_capture"
  | "redemption_release"
  | "expiry_debit";

/** traveler, silver, gold, platinum — or a tier an admin added (vande #066). */
export type MembershipTier = string;
export type TierSource = "automatic" | "override";

export interface TierBenefits {
  minimumSpendVnd: number;
  cashbackPercent: number;
  referralRewardVnd: number;
  refereeDiscountVnd: number;
}

export interface WalletMeResponse {
  balanceVnd: number;
  availableBalanceVnd: number;
  status: "active" | "locked";
  expiresAt: string | null;
  daysLeft: number | null;
  lifetimeSpendVnd: number;
  automaticTier: MembershipTier;
  membershipTier: MembershipTier;
  tierSource: TierSource;
  cashbackPercent: number;
  referralRewardVnd: number;
  /** Off the first order of a friend this customer refers (vande-0411 #056). */
  refereeDiscountVnd: number;
  tierBenefits: TierBenefits;
  nextTier: MembershipTier | null;
  nextTierThresholdVnd: number | null;
  progressPercent: number;
}

export interface WalletTransaction {
  id: number;
  userId: number;
  type: WalletTransactionType;
  amountVnd: number;
  balanceAfterVnd: number;
  orderId: number | null;
  reason: string | null;
  createdAt: string;
}

export interface ReferralProfileResponse {
  userId: number;
  code: string;
  isActive: boolean;
}

export interface EsimInfo {
  id: number;
  orderItemId: number;
  userId: number;
  iccid: string;
  smdpAddress: string;
  activationCode: string;
  lpa: string;
  matchId: string;
  qrcode: string;
  directAppleInstallationUrl: string;
  apnValue: string;
  isRoaming: boolean;
  status: string;
  dataUsed: string;
  dataTotal: string;
  expiresAt: Record<string, unknown> | string | null;
  activatedAt: Record<string, unknown> | string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface OrderItemPlan {
  /** The name under the one naming rule (vande-0411 #043). */
  standardName?: string | null;
  displayName?: string | null;
  id: number;
  name: string;
  slug: string;
  durationDays: number;
  dataMb: number;
  price: string;
  vndPrice: number;
  currency: string;
  speed?: string;
  operatorName?: string;
  countryCode?: string;
  /** "fixed" or a per-day type — "2GB/ngày" vs "2GB" (#033). */
  type?: string | null;
  call?: number | null;
  sms?: number | null;
}

export interface OrderItem {
  id: number;
  planId: number;
  plan?: OrderItemPlan;
  orderRequestId: string;
  status: string;
  vndPrice: number;
  quantity: number;
  esims: EsimInfo[];
}

export interface OrderResponse {
  id: number;
  orderNumber: string;
  status: string;
  vndPrice: number;
  cashbackAmountVnd: number;
  membershipTierSnapshot: MembershipTier;
  tierSourceSnapshot: TierSource;
  cashbackPercentSnapshot: number;
  eligibleSpendVnd: number;
  paymentMethod: string;
  couponCode: string;
  items: OrderItem[];
  createdAt: string;
}

// ===== Payment Checkout Mutation =====

export function useCheckout() {
  return useMutation({
    mutationFn: async (payload: CheckoutPayload): Promise<CheckoutResponse> => {
      const { token, ...body } = payload;

      const res = await authFetch(`${API_BASE_URL}/api/v1/payment/plan/checkout`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Checkout failed: ${res.status}`);
      }

      return res.json();
    },
  });
}

// ===== Bank transfer (SePay) =====

/** Payment instructions returned by both bank-transfer checkout endpoints. */
export interface BankTransferCheckoutResponse {
  orderNumber?: string;
  /** Topup endpoint returns the order number as `orderId`. */
  orderId?: string;
  /** Reference code the buyer must put in the transfer memo. */
  bankTransferCode: string;
  /** VietQR image URL with account + amount + memo pre-filled. */
  qrUrl: string;
  amount: number;
  accountNumber: string;
  accountName: string;
  bankCode: string;
  /** Only set when the eXU wallet already covered the whole order. */
  paymentUrl?: string;
  /** Time left to transfer before the order is written off (vande-0411 #053). */
  expiresInSeconds?: number;
}

/**
 * Create a BUY_NEW order paid by bank transfer. The order stays `pending`
 * until SePay's webhook confirms the money arrived — poll with
 * {@link useOrderByNumber}.
 */
/**
 * Cancel one of the buyer's own orders while it still waits for payment
 * (vande #061): gives back the eXu and the coupon it was holding at once,
 * instead of after the 30-minute timeout.
 */
export function useCancelOrder() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: async (orderId: number | string) => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/orders/${orderId}/cancel`,
        token,
        { method: "POST" }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Cancel failed: ${res.status}`);
      }
      return res.json();
    },
  });
}

export function useBankTransferCheckout() {
  return useMutation({
    mutationFn: async (
      payload: CheckoutPayload
    ): Promise<BankTransferCheckoutResponse> => {
      const { token, ...body } = payload;
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/payment/plan/bank-transfer`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Bank transfer checkout failed: ${res.status}`);
      }
      return res.json();
    },
  });
}

/** Same as {@link useBankTransferCheckout} but for a topup order. */
export function useTopupBankTransfer() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: async (
      payload: TopupCheckoutPayload
    ): Promise<BankTransferCheckoutResponse> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/topup/bank-transfer`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Topup bank transfer failed: ${res.status}`);
      }
      return res.json();
    },
  });
}

// ===== Order by Number Query =====

export function useOrderByNumber(orderNumber: string, enabled: boolean) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["order-by-number", orderNumber],
    queryFn: async ({ signal }): Promise<OrderResponse> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/orders/my/by-number/${orderNumber}`,
        token,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to fetch order: ${res.status}`);
      return res.json();
    },
    enabled: enabled && !!orderNumber && !!token,
    refetchInterval: (query) => {
      // Stop polling once we have eSIM data in any item, or order reached a terminal status
      const data = query.state.data;
      if (data?.items?.some((item) => item.esims && item.esims.length > 0)) {
        return false;
      }
      const status = data?.status;
      if (
        status === "completed" ||
        status === "failed" ||
        status === "cancelled" ||
        status === "MANUAL_INTERVENTION"
      ) {
        return false;
      }
      return 5000; // Poll every 5s
    },
    refetchIntervalInBackground: false,
    retry: 3,
    retryDelay: 2000,
  });
}

// ===== Cart API Types =====

interface ApiCartItemPlan {
  id: number;
  name: string;
  /** The name under the one naming rule (vande #020). */
  standardName?: string | null;
  displayName?: string | null;
  slug: string;
  dataMb: number;
  durationDays: number;
  vndPrice: number;
  currency: string;
  discount?: number;
  isAbleMultidate?: boolean;
  type?: string;
  call?: number | null;
  sms?: number | null;
  domesticOffer?: { dataPeriod?: string | null } | null;
  destination?: {
    id: number;
    name: string;
    slug: string;
    countryCode: string;
    flagUrl?: string;
  };
}

interface ApiCartItem {
  id: number;
  userId: number;
  planId: number;
  plan: ApiCartItemPlan;
  quantity: number;
  periodNum?: number;
  /** What checkout charges for one of this line, in đồng. */
  unitVndPrice?: number;
  /** The same before the plan discount. */
  unitOriginalVndPrice?: number;
  createdAt: string;
  updatedAt: string;
}

// ===== Cart API Functions =====

async function fetchApiCart(token: string): Promise<ApiCartItem[]> {
  const res = await authFetch(`${API_BASE_URL}/api/v1/carts`, token);
  if (!res.ok) throw new Error(`Failed to fetch cart: ${res.status}`);
  return res.json();
}

async function addApiCartItem(
  token: string,
  planId: number,
  quantity: number,
  periodNum?: number
): Promise<ApiCartItem> {
  const res = await authFetch(`${API_BASE_URL}/api/v1/carts`, token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ planId, quantity, ...(periodNum ? { periodNum } : {}) }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Failed to add to cart: ${res.status}`);
  }
  return res.json();
}

async function updateApiCartItem(
  token: string,
  cartItemId: number,
  quantity: number
): Promise<ApiCartItem> {
  const res = await authFetch(`${API_BASE_URL}/api/v1/carts/${cartItemId}`, token, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quantity }),
  });
  if (!res.ok) throw new Error(`Failed to update cart item: ${res.status}`);
  return res.json();
}

async function deleteApiCartItem(
  token: string,
  cartItemId: number
): Promise<void> {
  const res = await authFetch(`${API_BASE_URL}/api/v1/carts/${cartItemId}`, token, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(`Failed to remove cart item: ${res.status}`);
}

// ===== useCart Hook =====
// When logged in → uses API; when guest → uses localStorage

export function useCart() {
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const isLoggedIn = !!user && !!token;

  // Fetch cart from API (only when logged in)
  const apiCartQuery = useQuery({
    queryKey: ["cart", "api"],
    queryFn: () => fetchApiCart(token!),
    enabled: isLoggedIn,
  });

  // Convert API cart items to the CartItem shape used by the UI (memoized to prevent re-renders)
  const apiCartItems: CartItem[] = useMemo(
    () =>
      (apiCartQuery.data || []).map((item) => {
        const mb = Number(item.plan?.dataMb || 0);
        const dataLabel = mb >= 1024
          ? `${parseFloat((mb / 1024).toFixed(1))} GB`
          : `${mb} MB`;
        const planDiscount = item.plan?.discount;
        const hasDiscount = planDiscount != null && planDiscount > 0;
        // The server prices the line as checkout will (vande-0411 #001): the
        // 1-day price × days is wrong for every day pass. That figure only
        // remains for a backend without these fields, never 0 đ on the screen.
        const days = item.plan?.isAbleMultidate ? item.periodNum || 1 : 1;
        const perDayTotal = (item.plan?.vndPrice || 0) * days;
        const totalRawVndPrice = item.unitOriginalVndPrice ?? perDayTotal;
        const discountedVndPrice =
          item.unitVndPrice ??
          (hasDiscount
            ? roundVndToThousands(perDayTotal * (1 - planDiscount! / 100))
            : perDayTotal);
        return {
          id: String(item.id),
          planId: item.planId,
          name:
            withChosenDays(
              item.plan?.displayName || item.plan?.standardName || item.plan?.name,
              item.periodNum,
            ) ||
            `Plan #${item.planId}`,
          description: `${(item.plan?.type === 'unlimited' || item.plan?.type === 'unlimited-reduce') ? 'Unlimited' : item.plan?.dataMb ? dataLabel : "?"} / ${(item.periodNum ?? item.plan?.durationDays) || "?"} days`,
          price: 0,
          quantity: item.quantity,
          destination: item.plan?.destination?.name,
          dataMb: mb,
          durationDays: item.plan?.isAbleMultidate ? (item.periodNum ?? item.plan?.durationDays) : undefined,
          planType: item.plan?.type,
          dataPeriod: item.plan?.domesticOffer?.dataPeriod ?? null,
          multidate: !!item.plan?.isAbleMultidate,
          validityDays: Number(item.plan?.isAbleMultidate ? item.periodNum ?? item.plan?.durationDays : item.plan?.durationDays) || undefined,
          callMinutes: Number(item.plan?.call) || undefined,
          smsCount: Number(item.plan?.sms) || undefined,
          flagUrl: item.plan?.destination?.flagUrl,
          vndPrice: discountedVndPrice,
          ...(hasDiscount ? { originalVndPrice: totalRawVndPrice, discount: planDiscount } : {}),
          _apiId: item.id,
        };
      }),
    [apiCartQuery.data]
  );

  const invalidateApiCart = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["cart", "api"] });
  }, [queryClient]);

  const addItem = useCallback(
    async (item: Omit<CartItem, "quantity">, quantity = 1) => {
      // One step of the buying journey (#040); never awaited, never blocking.
      trackJourney("add_to_cart", String(item.planId ?? item.id));
      if (isLoggedIn) {
        await addApiCartItem(
          token!,
          item.planId ?? Number(item.id),
          quantity,
          item.durationDays
        );
        invalidateApiCart();
      } else {
        addToLocalCart(item, quantity);
      }
    },
    [isLoggedIn, token, invalidateApiCart]
  );

  const updateItem = useCallback(
    async (itemId: string, quantity: number) => {
      if (isLoggedIn) {
        // API-backed cart line ids are unique even when the same plan has
        // multiple selected durations.
        const apiItem = (apiCartQuery.data || []).find(
          (i) => String(i.id) === itemId
        );
        if (apiItem) {
          await updateApiCartItem(token!, apiItem.id, quantity);
          invalidateApiCart();
        }
      } else {
        updateLocalQuantity(itemId, quantity);
      }
    },
    [isLoggedIn, token, apiCartQuery.data, invalidateApiCart]
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      if (isLoggedIn) {
        const apiItem = (apiCartQuery.data || []).find(
          (i) => String(i.id) === itemId
        );
        if (apiItem) {
          await deleteApiCartItem(token!, apiItem.id);
          invalidateApiCart();
        }
      } else {
        removeFromLocalCart(itemId);
      }
    },
    [isLoggedIn, token, apiCartQuery.data, invalidateApiCart]
  );

  const clear = useCallback(async () => {
    if (isLoggedIn) {
      // Delete all items — use allSettled so that invalidateApiCart() always
      // runs even if some deletes fail (e.g. backend already removed items
      // after a successful payment).
      const items = apiCartQuery.data || [];
      await Promise.allSettled(items.map((i) => deleteApiCartItem(token!, i.id)));
      invalidateApiCart();
    } else {
      clearLocalCart();
    }
  }, [isLoggedIn, token, apiCartQuery.data, invalidateApiCart]);

  // For guest: get cart from localStorage
  const getLocalCartData = useCallback((): Cart => {
    return getLocalCart();
  }, []);

  return {
    /** Whether cart data is from API */
    isApiCart: isLoggedIn,
    /** API cart items (raw) */
    apiCartItems,
    /** API cart loading state */
    isLoading: isLoggedIn ? apiCartQuery.isLoading : false,
    /** Get localStorage cart (for guest) */
    getLocalCartData,
    /** Add item to cart */
    addItem,
    /** Update item quantity */
    updateItem,
    /** Remove item from cart */
    removeItem,
    /** Clear all cart items */
    clear,
    /** Refresh API cart */
    refetch: invalidateApiCart,
  };
}

// ===== My Orders =====

export interface MyOrder {
  id: number;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  vndPrice: number;
  paymentMethod: string | null;
  couponCode: string | null;
  discountAmount: number;
  createdAt: string;
  /** Order lines. */
  itemCount?: number;
  /** Total eSIMs in the order — quantities summed, not lines counted (#064). */
  productQuantity?: number;
}


/**
 * Every page of one of the customer's own lists. These endpoints page at 10 by
 * default, so a customer with more orders or eSIMs only ever saw the first 10 —
 * e.g. two Viettel eSIMs bought in a 5-item order were missing from the profile
 * (v3 #002).
 */
async function fetchAllMyPages<T>(
  path: string,
  token: string | null,
  signal: AbortSignal,
  label: string,
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await authFetch(
      `${API_BASE_URL}${path}?page=${page}&limit=100`,
      token,
      { signal },
    );
    if (!res.ok) throw new Error(`Failed to fetch ${label}: ${res.status}`);
    const json: { data: T[]; hasNextPage: boolean } = await res.json();
    all.push(...json.data);
    if (!json.hasNextPage) break;
  }
  return all;
}

export function useMyOrders() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-orders", token],
    enabled: !!token,
    queryFn: ({ signal }): Promise<MyOrder[]> =>
      fetchAllMyPages<MyOrder>("/api/v1/orders/my/list", token, signal, "orders"),
  });
}

// ===== My eSIMs =====

export interface MyEsimPlan {
  id?: number;
  name?: string;
  slug?: string;
  durationDays?: number;
  dataMb?: number;
  topUp?: boolean;
  /** Call minutes / SMS included with the plan; absent or 0 means data-only (#023). */
  call?: number | null;
  sms?: number | null;
  /** Plan type: "fixed" | "daily" | "unlimited normal speed" | "unlimited highspeed" */
  type?: string;
  /** Operator / carrier names (nhà mạng), comma-separated, e.g. "True,AIS" */
  operatorName?: string;
  /** Network speeds, slash-separated, e.g. "5G/4G" */
  speed?: string;
  /** Speed once the data runs out, as the supplier writes it (vande-0411 #081). */
  fupSpeed?: string | null;
  isKyc?: boolean | null;
  validityStart?: PlanValidityStart | null;
  dailyResetPolicy?: string | null;
  dailyResetUtcOffset?: number | null;
  destination?: {
    id?: number;
    name?: string;
    slug?: string;
    countryCode?: string;
    flagUrl?: string;
  } | null;
  region?: {
    id?: number;
    name?: string;
    slug?: string;
  } | null;
}

export interface MyEsim {
  id: number;
  orderItemId: number;
  userId: number;
  iccid: string;
  smdpAddress: string;
  activationCode: string;
  lpa: string;
  matchId: string;
  qrcode: string;
  directAppleInstallationUrl: string;
  apnValue: string;
  isRoaming: boolean;
  status: string;
  dataUsed: string;
  dataTotal: string;
  expiresAt: string | null;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  provider: string | null;
  /** Phone number assigned to this eSIM (null if not applicable). */
  phoneNumber?: string | null;
  /**
   * Decided by the API, which no longer names an international supplier here
   * (vande-2011 #042): show the top-up button, and whether to ask the recharge
   * list first (Billion).
   */
  canTopUp?: boolean;
  topupAsksPackages?: boolean;
  /** Plan info attached by the backend (`GET /esims/my/list` includes `plan`). */
  plan?: MyEsimPlan | null;
  /**
   * Topups applied to this eSIM, derived server-side from the paid topup orders
   * (#031). 0 / null means it has never been topped up.
   */
  topupCount?: number;
  /** Days picked for a day pass; null otherwise (vande-0411 #035). */
  chosenDays?: number | null;
  /** Added to the plan by finished top-ups (vande-0411 #019). */
  addedDays?: number;
  addedDataMb?: number;
  lastTopupAt?: string | null;
  /** Package names, newest first, comma-separated. */
  topupPackageNames?: string | null;
  /** The order it was bought in, shown above the ICCID (#025, test round 4). */
  orderNumber?: string | null;
  /** First package, then what was added (vande-0411 #020). */
  packages?: EsimPackage[];
  /** Each topup applied, newest first — "Thông tin nạp thêm" (#030). */
  topups?: Array<{
    orderNumber: string;
    packageName: string | null;
    packageId?: string | null;
    dataText: string | null;
    durationDays: number | null;
    isUnlimited: boolean;
    createdAt: string;
  }>;
}


// ===== eSIM Data Usage =====

export interface EsimDataUsage {
  remaining: number;   // MB remaining
  total: number;       // MB total
  dataUsed: number;    // MB used
  expiredAt: string | null;
  isUnlimited: boolean;
  status: string;
  lastUpdateTime: string | null;
  /** When the eSIM first connected; null until it has been activated (#062). */
  activatedAt?: string | null;
  /** Plan length in days, for the time bar. */
  durationDays?: number | null;
  /**
   * How the plan's days are counted (vande #075): 24 hours from the first
   * connection, or the supplier's calendar day in `dailyResetUtcOffset`.
   */
  dailyResetPolicy?: "rolling_24h" | "calendar_day" | null;
  dailyResetUtcOffset?: number | null;
  /** "fixed" / "daily"…: whether there is a daily allowance that resets. */
  planType?: string | null;
  /** Minutes / SMS the provider reports, where it does (#025, round 4). */
  voiceTotal?: number | null;
  voiceRemaining?: number | null;
  smsTotal?: number | null;
  smsRemaining?: number | null;
}

export function useEsimDataUsage(esimId: number | null) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["esim-data-usage", esimId],
    enabled: !!token && !!esimId,
    queryFn: async ({ signal }): Promise<EsimDataUsage> => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/esims/my/${esimId}/data-usage`, token, { signal });
      if (!res.ok) throw new Error(`Failed to fetch data usage: ${res.status}`);
      return res.json();
    },
    staleTime: 30_000, // cache for 30s
  });
}

// ===== Public eSIM lookup (#003) =====

/**
 * What `/tra-cuu-esim` may show. Narrower than {@link EsimDataUsage}: no
 * activation data and no provider name, because the link is public and gets
 * forwarded to family.
 */
export interface EsimPackage {
  kind: "initial" | "topup" | "addon";
  name: string | null;
  dataText: string | null;
  isUnlimited: boolean;
  perDay: boolean;
  durationDays: number | null;
  status: "active" | "waiting" | "expired" | "processing";
  createdAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  /** Hidden from the public lookup for what a partner bought wholesale. */
  vndPrice: number | null;
}

export interface EsimLookupResult {
  /** First package, then what was added, when anything was (vande-0411 #020). */
  packages?: EsimPackage[];
  topupCount?: number;
  /** In full, with the order and connection details below (vande #037). */
  iccid?: string;
  iccidMasked: string | null;
  planName: string | null;
  orderNumber?: string | null;
  destinationVi?: string | null;
  destinationEn?: string | null;
  operatorName?: string | null;
  networkSpeed?: string | null;
  apn?: string | null;
  /** Refunded from the order, so cancelled (vande #037). */
  refunded?: boolean;
  status: string;
  isUnlimited: boolean;
  totalMb: number;
  usedMb: number;
  remainingMb: number | null;
  durationDays: number | null;
  /**
   * How the plan's days are counted (vande #075): 24 hours from the first
   * connection, or the supplier's calendar day in `dailyResetUtcOffset`.
   */
  dailyResetPolicy?: "rolling_24h" | "calendar_day" | null;
  dailyResetUtcOffset?: number | null;
  /** "fixed" / "daily"…: whether there is a daily allowance that resets. */
  planType?: string | null;
  activatedAt: string | null;
  expiredAt: string | null;
  lastUpdateTime: string | null;
  usageAvailable: boolean;
  callMinutes: number | null;
  smsCount: number | null;
  /** Left, as the provider reports it (#015, round 4); null when it does not. */
  callMinutesRemaining?: number | null;
  smsRemaining?: number | null;
}

/**
 * Exchanges a typed ICCID for the signed token the page navigates to.
 *
 * Returns a result instead of throwing so the form can tell "we don't know this
 * ICCID" apart from "the request failed" — the two need different copy.
 */
export type EsimLookupTokenResult =
  | { ok: true; token: string }
  | { ok: false; reason: "notFound" | "invalid" | "error" };

export async function fetchEsimLookupToken(
  iccid: string,
  signal?: AbortSignal,
): Promise<EsimLookupTokenResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/v1/esims/lookup/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ iccid }),
      signal,
    });
  } catch {
    return { ok: false, reason: "error" };
  }
  if (res.status === 404) return { ok: false, reason: "notFound" };
  // The DTO rejects anything that is not 16–22 digits (422 from the global
  // validation pipe, 400 from some proxies).
  if (res.status === 422 || res.status === 400) {
    return { ok: false, reason: "invalid" };
  }
  if (!res.ok) return { ok: false, reason: "error" };
  try {
    const json: { token?: string } = await res.json();
    return json.token ? { ok: true, token: json.token } : { ok: false, reason: "error" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

/** Usage behind a lookup token. No auth — the signed token is the credential. */
export function useEsimLookup(token: string | null) {
  return useQuery({
    queryKey: ["esim-lookup", token],
    enabled: !!token,
    retry: false,
    queryFn: async ({ signal }): Promise<EsimLookupResult> => {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/esims/lookup?token=${encodeURIComponent(token!)}`,
        { signal },
      );
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      return res.json();
    },
    staleTime: 30_000,
  });
}

export function useMyEsims() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-esims", token],
    enabled: !!token,
    queryFn: ({ signal }): Promise<MyEsim[]> =>
      fetchAllMyPages<MyEsim>("/api/v1/esims/my/list", token, signal, "eSIMs"),
  });
}

// ===== Topup =====

export type TopupProvider =
  | "AIRALO"
  | "ESIM_ACCESS"
  | "GADGET_KOREA"
  | "BILLION"
  | "MICRO_ESIM";

export interface TopupPackage {
  /** Not sent to customers (vande-2011 #042). */
  provider?: TopupProvider | null;
  packageId: string;
  name: string;
  dataAmountBytes: number;
  dataAmountText: string;
  durationDays: number;
  isUnlimited: boolean;
  price: number;
  retailPrice: number;
  vndPrice?: number;
  /** "addon": data on top of the current plan (Billion, vande #081). */
  kind?: "topup" | "addon";
  addonKind?: "boost" | "upgrade" | "extra";
  /** The eSIM's date once bought (vande-0411 #021). */
  expiresAfter?: string | null;
  startsAfterCurrent?: boolean;
  /** Bought by the day: the customer picks how many (vande-0411 #022). */
  isDayPass?: boolean;
}

export interface TopupListResponse {
  success: true;
  iccid: string;
  /** Not sent to customers (vande-2011 #042). */
  provider?: TopupProvider | null;
  packages: TopupPackage[];
}

export interface TopupCheckoutPayload {
  iccid: string;
  packageId: string;
  /** Optional: the API works it out from the eSIM (vande-2011 #042). */
  provider?: TopupProvider | null;
  /** Days for a day pass (vande-0411 #022). */
  periodNum?: number;
  /** EXU_WALLET settles from the eXu balance with no gateway step (#028). */
  paymentMethod: "ONEPAY" | "EXU_WALLET";
  /** VAT invoice details, when the customer asked for one (#028). */
  invoice?: TopupInvoicePayload;
}

/** Same fields the normal eSIM checkout collects for a VAT invoice (#028). */
export interface TopupInvoicePayload {
  companyName: string;
  taxCode: string;
  address: string;
  invoicePhone: string;
  invoiceEmail: string;
}

export interface TopupCheckoutResponse {
  success: true;
  orderId: string;
  paymentUrl: string;
}

/**
 * List Topup packages available for a given ICCID.
 * Backend auto-detects the underlying provider; FE just passes ICCID.
 */
/** A day pass priced for N days by the server (vande-0411 #022). */
export function useTopupDayPrice(iccid: string, packageId: string | null, days: number) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["topup-day-price", iccid, packageId, days],
    enabled: !!token && !!packageId && days > 1,
    queryFn: async ({ signal }): Promise<{ days: number; vndPrice: number }> => {
      const query = new URLSearchParams({ iccid, packageId: packageId!, days: String(days) });
      const res = await authFetch(`${API_BASE_URL}/api/v1/topup/packages/price?${query}`, token, { signal });
      if (!res.ok) throw new Error(`Failed to price the top-up: ${res.status}`);
      return res.json();
    },
    staleTime: 60_000,
  });
}

export function useTopupPackages(iccid: string | null, enabled = true) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["topup-packages", iccid],
    enabled: !!token && !!iccid && enabled,
    queryFn: async ({ signal }): Promise<TopupListResponse> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/topup/packages?iccid=${encodeURIComponent(iccid!)}`,
        token,
        { signal }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Failed to fetch topup packages: ${res.status}`);
      }
      return res.json();
    },
    staleTime: 60_000,
  });
}

/**
 * Create a Topup order and obtain the OnePay redirect URL.
 */
export function useTopupCheckout() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: async (
      payload: TopupCheckoutPayload
    ): Promise<TopupCheckoutResponse> => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/topup/checkout`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Topup checkout failed: ${res.status}`);
      }
      return res.json();
    },
  });
}

/** Outcome of a topup paid from the eXu balance (#028) — settled server-side. */
export interface TopupWalletResponse {
  success: boolean;
  orderId: string;
  status: string;
  vndAmount: number;
  walletSpentVndAmount: number;
}

/**
 * Pay a topup out of the customer's eXu balance (#028).
 *
 * There is no redirect: the balance is held, the order is marked paid and the
 * recharge runs server-side, so the response already carries the final outcome.
 */
export function useTopupWalletCheckout() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: async (
      payload: TopupCheckoutPayload
    ): Promise<TopupWalletResponse> => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/topup/wallet`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Topup wallet checkout failed: ${res.status}`);
      }
      return res.json();
    },
  });
}

// ===== eXU Wallet Hooks =====

const WALLET_BASE = "/api/v1/wallets";

/** Vietnamese labels for wallet transaction types */
const TRANSACTION_LABELS_VI: Record<WalletTransactionType, string> = {
  order_cashback: "Nhận eXU từ đơn hàng",
  order_cashback_reversal: "Thu hồi eXU do hoàn đơn",
  referral_reward: "Thưởng giới thiệu bạn bè",
  referral_reward_reversal: "Thu hồi thưởng giới thiệu",
  refund_to_wallet: "Hoàn điểm eXU",
  manual_credit: "Admin cộng eXU",
  manual_debit: "Admin trừ eXU",
  manual_cancel: "Admin hủy số dư",
  redemption_capture: "Dùng eXU thanh toán",
  redemption_release: "Hoàn trả eXU (đơn hàng thất bại)",
  expiry_debit: "eXU hết hạn",
};

const TRANSACTION_LABELS_EN: Record<WalletTransactionType, string> = {
  order_cashback: "eXU cashback from order",
  order_cashback_reversal: "eXU reversed (refund)",
  referral_reward: "Referral reward",
  referral_reward_reversal: "Referral reward reversed",
  refund_to_wallet: "eXU points returned",
  manual_credit: "Admin credit",
  manual_debit: "Admin debit",
  manual_cancel: "Admin cancelled",
  redemption_capture: "eXU spent on order",
  redemption_release: "eXU released (order failed)",
  expiry_debit: "eXU expired",
};

export function getTransactionLabel(type: WalletTransactionType, lang: string): string {
  return lang === "vi" ? TRANSACTION_LABELS_VI[type] : TRANSACTION_LABELS_EN[type];
}

export function useWalletMe() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["wallet-me", token],
    enabled: !!token,
    queryFn: async ({ signal }): Promise<WalletMeResponse> => {
      const res = await authFetch(`${API_BASE_URL}${WALLET_BASE}/me`, token, { signal });
      if (!res.ok) throw new Error(`Failed to fetch wallet: ${res.status}`);
      return res.json();
    },
    staleTime: 30_000,
  });
}

export function useWalletTransactions(limit = 50) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["wallet-transactions", token, limit],
    enabled: !!token,
    queryFn: async ({ signal }): Promise<WalletTransaction[]> => {
      const res = await authFetch(
        `${API_BASE_URL}${WALLET_BASE}/me/transactions?limit=${limit}`,
        token,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to fetch transactions: ${res.status}`);
      return res.json();
    },
  });
}

export function useReferralProfile() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["referral-profile", token],
    enabled: !!token,
    queryFn: async ({ signal }): Promise<ReferralProfileResponse> => {
      const res = await authFetch(`${API_BASE_URL}${WALLET_BASE}/me/referral`, token, { signal });
      if (!res.ok) throw new Error(`Failed to fetch referral: ${res.status}`);
      return res.json();
    },
  });
}

export function useUpdateReferralCode() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string): Promise<ReferralProfileResponse> => {
      const res = await authFetch(`${API_BASE_URL}${WALLET_BASE}/me/referral`, token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Failed to update referral code: ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referral-profile"] });
    },
  });
}

export type ValidateReferralResult = {
  referralCode: string;
  referrerUserId: number;
  buyerDiscountVnd: number;
  rewardVnd: number;
  membershipTierSnapshot: MembershipTier;
  tierSourceSnapshot: TierSource;
};

export function useValidateReferral() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: async (params: {
      code: string;
      subtotalVnd: number;
      hasCoupon: boolean;
    }): Promise<ValidateReferralResult> => {
      const res = await authFetch(
        `${API_BASE_URL}${WALLET_BASE}/me/referral/validate`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Mã giới thiệu không hợp lệ");
      }
      return res.json();
    },
  });
}

// ===== Profile =====

export type UpdateProfilePayload = {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string | null;
};

export function useMyProfile() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-profile", token],
    enabled: !!token,
    queryFn: async ({ signal }) => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/auth/me`,
        token,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to fetch profile: ${res.status}`);
      return res.json();
    },
  });
}

export function useUpdateProfile() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/auth/me`, token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Failed to update profile: ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-profile"] });
    },
  });
}

// ===== Email change (#057) =====

/**
 * Extract the field error the API returns as
 * `{ errors: { email: 'emailAlreadyExists' } }`, so the caller can show a
 * translated message instead of a raw status code.
 */
async function readApiError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  const errors = body?.errors as Record<string, string> | undefined;
  const first = errors ? Object.values(errors)[0] : undefined;
  return first || body?.message || fallback;
}

/** Which address the pending code was mailed to (#023). */
export type EmailChangeStage = "current" | "new";

export interface PendingEmailChange {
  pendingEmail: string | null;
  stage: EmailChangeStage | null;
}

/** The new address a pending email change is waiting on, and its step. */
export function usePendingEmailChange() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["email-change", "pending", token],
    enabled: !!token,
    queryFn: async ({ signal }) => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/auth/me/email/change`,
        token,
        { signal }
      );
      if (!res.ok) return { pendingEmail: null, stage: null } as PendingEmailChange;
      return res.json() as Promise<PendingEmailChange>;
    },
  });
}

/** Step 1: mail a confirmation code to the new address. */
export function useRequestEmailChange() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (email: string) => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/auth/me/email/change`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        }
      );
      if (!res.ok) throw new Error(await readApiError(res, "requestFailed"));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email-change", "pending"] });
    },
  });
}

/**
 * Step 2 of 3 (#023): confirm the code mailed to the CURRENT address; the
 * server then mails a second code to the new address.
 */
export function useVerifyCurrentEmailChange() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/auth/me/email/change/verify-current`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        }
      );
      if (!res.ok) throw new Error(await readApiError(res, "verifyFailed"));
      return res.json() as Promise<PendingEmailChange>;
    },
    onSuccess: (pending) => {
      queryClient.setQueriesData({ queryKey: ["email-change", "pending"] }, pending);
      queryClient.invalidateQueries({ queryKey: ["email-change", "pending"] });
    },
  });
}

/** Last step: confirm the code from the new address; the account moves there. */
export function useConfirmEmailChange() {
  const { token, updateUser } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { email: string; code: string }) => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/auth/me/email/change/confirm`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) throw new Error(await readApiError(res, "confirmFailed"));
      return res.json() as Promise<{ email?: string }>;
    },
    onSuccess: (updated, payload) => {
      // The signed-in user is held in the auth context (and localStorage): update
      // it in place so the new email shows everywhere without logging in again
      // (#023). The session stays valid — the account is keyed by id.
      updateUser({ email: updated?.email ?? payload.email });
      queryClient.invalidateQueries({ queryKey: ["my-profile"] });
      queryClient.invalidateQueries({ queryKey: ["email-change", "pending"] });
    },
  });
}

// ===== Membership ladder (#061) =====

export interface MembershipTierRung {
  tier: MembershipTier;
  /** The name the admin gave it, e.g. "Kim cương" (vande #066). */
  name: string;
  nameEn: string | null;
  minimumSpendVnd: number;
  cashbackPercent: number;
  referralRewardVnd: number;
  refereeDiscountVnd: number;
}

/**
 * Every membership level and what it gives, lowest first.
 *
 * Fetched rather than hardcoded so the profile page can never advertise a
 * cashback rate the backend does not actually pay: it comes from the same
 * constants the payouts use. Public endpoint, no token needed.
 */
export function useMembershipTiers() {
  return useQuery({
    queryKey: ["membership-tiers"],
    queryFn: ({ signal }) =>
      clientFetch<MembershipTierRung[]>(
        "/api/v1/membership-tiers",
        undefined,
        undefined,
        signal
      ),
    staleTime: 60 * 60 * 1000,
  });
}

// ===== Affiliate partner self-service (#095) =====

export type PartnerOrderValidity = "valid" | "pending" | "invalid";

export type PartnerOrderInvalidReason =
  /** The partner bought through their own link (#095). */
  | "self_referral"
  | "order_cancelled"
  | "commission_reversed"
  | "no_commission";

export interface PartnerProfile {
  id: number;
  partnerType: string;
  status: string;
  tierCode?: string | null;
  contactName?: string | null;
}

export interface PartnerLink {
  id: number;
  code: string;
  label: string;
  targetPath?: string | null;
  status: string;
  clickCount: number;
  conversionCount: number;
  totalCommissionVnd: number | string;
  createdAt: string;
}

export interface PartnerOrderRow {
  orderNumber: string;
  status: string;
  vndPrice: number;
  createdAt: string;
  commissionVnd: number | null;
  commissionStatus: string | null;
  linkCode: string | null;
  esimCount: number;
  items: { planName: string; quantity: number }[];
  validity: PartnerOrderValidity;
  invalidReason: PartnerOrderInvalidReason | null;
}

/**
 * The signed-in user's partner record, or null when they are not a partner.
 *
 * `GET /partners/me` is role-guarded, so an ordinary customer gets a 403 here.
 * That is not an error worth showing or retrying — it just means the Affiliates
 * tab does not apply to them.
 */
export function usePartnerMe() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["partner-me", token],
    enabled: !!token,
    retry: false,
    queryFn: async ({ signal }): Promise<PartnerProfile | null> => {
      const res = await authFetch(`${API_BASE_URL}/api/v1/partners/me`, token, {
        signal,
      });
      if (res.status === 403 || res.status === 404) return null;
      if (!res.ok) throw new Error(`Failed to fetch partner: ${res.status}`);
      return res.json();
    },
  });
}

export function usePartnerLinks(enabled = true) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["partner-links", token],
    enabled: !!token && enabled,
    retry: false,
    queryFn: async ({ signal }): Promise<PartnerLink[]> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/partners/me/links`,
        token,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to fetch links: ${res.status}`);
      return res.json();
    },
  });
}

export function usePartnerOrders(enabled = true) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["partner-orders", token],
    enabled: !!token && enabled,
    retry: false,
    queryFn: async ({ signal }): Promise<PartnerOrderRow[]> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/partners/me/orders`,
        token,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to fetch orders: ${res.status}`);
      return res.json();
    },
  });
}

export function useCreatePartnerLink() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      label: string;
      code?: string;
      targetPath?: string;
    }): Promise<PartnerLink> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/partners/me/links`,
        token,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        // A taken code comes back as a field error; surfacing it verbatim is
        // the difference between "try another code" and a dead end.
        const fieldError =
          err?.errors && typeof err.errors === "object"
            ? Object.values(err.errors as Record<string, string>)[0]
            : null;
        throw new Error(
          fieldError || err?.message || `Failed to create link: ${res.status}`
        );
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["partner-links"] });
    },
  });
}

export interface PartnerWalletSummary {
  balanceVnd: number;
  availableBalanceVnd: number;
  /** Already claimed by a withdrawal request that has not been paid yet. */
  pendingPayoutVnd: number;
  /** Earned but still awaiting reconciliation (#095, ý 2). */
  pendingCommissionVnd: number;
  /** Lifetime total actually paid out. */
  withdrawnVnd: number;
  status: string;
}

export function usePartnerWallet(enabled = true) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["partner-wallet", token],
    enabled: !!token && enabled,
    retry: false,
    queryFn: async ({ signal }): Promise<PartnerWalletSummary> => {
      const res = await authFetch(
        `${API_BASE_URL}/api/v1/partners/me/wallet`,
        token,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to fetch wallet: ${res.status}`);
      return res.json();
    },
  });
}
