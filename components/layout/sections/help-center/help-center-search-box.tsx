"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import type { HelpCenterArticle } from "@/lib/api";
import { localizedHref } from "@/lib/route-mapping";
import {
  helpCenterArticleSlug,
  helpCenterResults,
  helpCenterSearchUrl,
  helpCenterTotal,
  moveActiveIndex,
} from "@/lib/help-center-search";
import { getCategoryLabel, getParentLabel } from "./category-config";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.esim.vn";

const DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 8;

interface HelpCenterSearchBoxProps {
  lang: string;
  /**
   * `hero` — the big box on the help-center landing page, with its own submit
   * button. `compact` — the slim bar reused on the inner pages.
   */
  variant?: "hero" | "compact";
  /** Pre-fill, used on the results page so the box shows the current query. */
  initialQuery?: string;
  className?: string;
  /** Put the cursor in the box on mount (the header's drop-down search). */
  autoFocus?: boolean;
}

/**
 * Help-center search with a live results popup (#074).
 *
 * Customers were typing a question and getting nothing back until they pressed
 * Enter — the answer usually exists, it was just one navigation away. The popup
 * now opens while typing, so the top matches show up under the cursor.
 *
 * One component for every help-center search box: the landing hero, the inner
 * pages and the results page each had their own copy of the debounce + fetch,
 * all three pointing at a URL that no longer exists.
 */
export function HelpCenterSearchBox({
  lang,
  variant = "compact",
  initialQuery = "",
  className,
  autoFocus = false,
}: HelpCenterSearchBoxProps) {
  const router = useRouter();
  const listboxId = useId();

  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<HelpCenterArticle[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isVi = lang === "vi";
  const trimmed = query.trim();
  const searchPageHref = `${localizedHref(lang, "help-center/search")}?q=${encodeURIComponent(trimmed)}`;

  // Keep the box in step with the URL when the results page re-renders with a
  // new `q` (browser back/forward, or a second search).
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Debounced fetch. The in-flight request is aborted on every keystroke so a
  // slow response for "ju" can never land after the one for "japan".
  useEffect(() => {
    if (!trimmed) {
      setResults([]);
      setIsSearching(false);
      setHasSearched(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(helpCenterSearchUrl(API_BASE_URL, trimmed, {
          limit: MAX_SUGGESTIONS,
          lang,
        }), {
          headers: { "x-custom-lang": lang },
          signal: controller.signal,
        });
        const payload = res.ok ? await res.json() : null;
        setResults(helpCenterResults(payload));
        setTotal(helpCenterTotal(payload));
      } catch {
        if (controller.signal.aborted) return;
        setResults([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
          setHasSearched(true);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, lang]);

  // Clicking anywhere else closes the popup without losing what was typed.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  const goToArticle = useCallback(
    (article: HelpCenterArticle) => {
      setOpen(false);
      router.push(
        `${localizedHref(lang, "help-center")}/${helpCenterArticleSlug(article)}`,
      );
    },
    [lang, router],
  );

  const submitQuery = useCallback(() => {
    if (!trimmed) return;
    setOpen(false);
    router.push(searchPageHref);
  }, [router, searchPageHref, trimmed]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!open || results.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) =>
        moveActiveIndex(current, event.key === "ArrowDown" ? 1 : -1, results.length),
      );
      return;
    }
    if (event.key === "Enter") {
      // Enter on a highlighted row opens that article; otherwise it runs the
      // full search, which is what the box did before the popup existed.
      const active = activeIndex >= 0 ? results[activeIndex] : undefined;
      if (active) {
        event.preventDefault();
        goToArticle(active);
      }
    }
  };

  const clear = () => {
    setQuery("");
    setResults([]);
    setActiveIndex(-1);
    setOpen(false);
    setHasSearched(false);
    inputRef.current?.focus();
  };

  const showPopup = open && trimmed.length > 0;
  const isHero = variant === "hero";

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <form
        role="search"
        className={isHero ? "flex items-center gap-2" : "relative"}
        onSubmit={(e) => {
          e.preventDefault();
          submitQuery();
        }}
      >
        <div className={isHero ? "relative flex-1" : "relative"}>
          <Search
            className={`absolute top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none ${
              isHero ? "left-4 w-5 h-5" : "left-3 w-4 h-4"
            }`}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            autoFocus={autoFocus}
            type="text"
            role="combobox"
            aria-expanded={showPopup}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              showPopup && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
            }
            data-testid="help-center-search-input"
            placeholder={
              isVi ? "Nhập chủ đề, câu hỏi hoặc vấn đề" : "Type a topic, question or issue here"
            }
            aria-label={isVi ? "Tìm kiếm bài viết trợ giúp" : "Search help articles"}
            className={
              isHero
                ? "w-full h-14 pl-12 pr-12 rounded-full text-base sm:text-[1.125rem] bg-white text-[#1a1a1a] placeholder:text-[#4D5761] border border-[#E5E7EB] shadow-sm hover:border-[#1a1a1a] focus:border-[#1a1a1a] focus:shadow-[inset_0_0_0_1px_#1a1a1a] focus:outline-none transition-colors"
                : "w-full h-12 pl-10 pr-10 rounded-full text-base bg-white text-[#1a1a1a] placeholder:text-[#4D5761] border border-[#E5E7EB] shadow-sm hover:border-[#1a1a1a] focus:border-[#1a1a1a] focus:shadow-[inset_0_0_0_1px_#1a1a1a] focus:outline-none transition-colors"
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(-1);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
          />
          {query && (
            <button
              type="button"
              onClick={clear}
              data-testid="help-center-search-clear"
              className={`absolute top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full ${isHero ? "right-3 w-8 h-8" : "right-3 w-6 h-6"} bg-gray-200 hover:bg-gray-300 text-gray-500 hover:text-gray-700 transition-colors cursor-pointer`}
              aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
            >
              <X className={isHero ? "w-4 h-4" : "w-3.5 h-3.5"} />
            </button>
          )}
        </div>

        {isHero && (
          <button
            type="submit"
            disabled={!trimmed}
            className="inline-flex items-center justify-center gap-2 h-14 w-14 sm:w-[8.5rem] rounded-full bg-black text-white text-base font-medium shadow-sm hover:bg-gray-600 transition-colors disabled:bg-gray-700 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            aria-label={isVi ? "Tìm kiếm" : "Search"}
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{isVi ? "Tìm kiếm" : "Search"}</span>
          </button>
        )}
      </form>

      {/* Same box as the device-check search: 1rem corners, a count on top,
          rules between rows and the scrollbar kept inside (vande-0612 #046 C21). */}
      {showPopup && (
        <div
          data-testid="help-center-search-popup"
          className={`absolute top-full left-0 mt-2 flex flex-col bg-white rounded-2xl shadow-[0_0.5rem_1.5rem_rgba(0,0,0,0.12)] border border-[#E5E7EB] max-h-96 overflow-hidden z-50 text-left ${
            isHero ? "right-0 sm:right-[9rem]" : "right-0"
          }`}
        >
          {isSearching && results.length === 0 ? (
            <p
              data-testid="help-center-search-loading"
              className="p-3 m-0 text-center text-gray-500 text-base sm:text-sm"
            >
              {isVi ? "Đang tìm kiếm..." : "Searching..."}
            </p>
          ) : results.length > 0 ? (
            <>
              <p
                data-testid="help-center-search-count"
                className="flex-none m-0 px-4 py-2 bg-[#F3F4F6] border-b border-[#E5E7EB] text-xs font-semibold uppercase tracking-[0.04em] text-[#4D5761]"
              >
                {isVi ? "Bài viết" : "Articles"}{" "}
                <span className="font-normal normal-case tracking-normal text-[#5F6672]">
                  {total ?? results.length}
                </span>
              </p>
              <ul
                id={listboxId}
                role="listbox"
                className="help-search-list flex-1 min-h-0 overflow-y-auto overscroll-contain list-none p-0 m-0"
              >
                {results.map((article, index) => (
                  <li key={article.id} role="presentation">
                    <Link
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      data-testid={`help-center-search-result-${index}`}
                      href={`${localizedHref(lang, "help-center")}/${helpCenterArticleSlug(article)}`}
                      onClick={() => setOpen(false)}
                      onMouseEnter={() => setActiveIndex(index)}
                      className={`block px-4 py-2.5 text-[#1a1a1a] no-underline transition-colors border-b border-[#E5E7EB] ${
                        index === activeIndex ? "bg-[#F3F4F6]" : "hover:bg-[#F3F4F6]"
                      }`}
                    >
                      <span className="block text-base leading-[1.5] font-medium">
                        {article.title}
                      </span>
                      <span className="block text-sm text-gray-500 mt-0.5">
                        {getCategoryLabel(article.category, lang)} ›{" "}
                        {getParentLabel(article.parent, lang)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={searchPageHref}
                onClick={() => setOpen(false)}
                data-testid="help-center-search-see-all"
                className="flex-none block px-4 py-2.5 text-center text-sm font-medium text-gray-700 no-underline bg-gray-50 hover:bg-gray-100 hover:text-gray-900 transition-colors"
              >
                {isVi ? "Xem tất cả kết quả" : "See all results"}
              </Link>
            </>
          ) : hasSearched ? (
            <div className="p-3 text-center text-base sm:text-sm">
              <p className="m-0 text-gray-500" data-testid="help-center-search-empty">
                {isVi ? "Không tìm thấy kết quả" : "No results found"}
              </p>
              {/* A dead end helps nobody: offer the support form instead. */}
              <Link
                href={localizedHref(lang, "help-center/support")}
                onClick={() => setOpen(false)}
                className="mt-1 inline-block text-gray-700 hover:text-gray-900 underline"
              >
                {isVi ? "Liên hệ hỗ trợ" : "Contact support"}
              </Link>
            </div>
          ) : (
            <p
              data-testid="help-center-search-loading"
              className="p-3 m-0 text-center text-gray-500 text-base sm:text-sm"
            >
              {isVi ? "Đang tìm kiếm..." : "Searching..."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
