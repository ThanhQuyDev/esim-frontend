import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Posts per page on a blog category, author and search results page (vande-0612 #046 C15). */
export const BLOG_PAGE_SIZE = 12;

/** The page asked for in `?page=`, 1 when missing or not a positive whole number. */
export function pageFromQuery(value: string | string[] | undefined | null): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n > 1 ? n : 1;
}

/** 1 … 4 5 6 … 12: the first, the last and the pages around the current one. */
function pageItems(page: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | "gap")[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(total - 1, page + 1);
  if (from > 2) items.push("gap");
  for (let i = from; i <= to; i++) items.push(i);
  if (to < total - 1) items.push("gap");
  items.push(total);
  return items;
}

/**
 * Numbered pages with the current one in a black circle and an arrow to the
 * next, as on saily.com/blog (vande-0612 #046 C15). Plain links, so every
 * page can be crawled; page 1 has no `?page=`.
 */
export function BlogPagination({
  page,
  totalPages,
  basePath,
  query,
  lang,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  /** Other query parameters to keep, e.g. the search keyword. */
  query?: Record<string, string>;
  lang: string;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => {
    const params = new URLSearchParams(query);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const vi = lang === "vi";
  const circle =
    "flex items-center justify-center min-w-10 h-10 px-1 rounded-full body-sm-medium transition-colors focus-visible:outline-hidden focus-visible:shadow-focus";
  return (
    <nav
      aria-label={vi ? "Phân trang" : "Pagination"}
      data-testid="blog-pagination"
      className="mt-16 flex items-center justify-center gap-1"
    >
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" aria-label={vi ? "Trang trước" : "Previous page"} className={`${circle} hover:bg-[#F2F4F7]`}>
          <ChevronLeft size={16} />
        </Link>
      )}
      {pageItems(page, totalPages).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} className={`${circle} text-text-tertiary`} aria-hidden="true">
            …
          </span>
        ) : item === page ? (
          <span key={item} aria-current="page" className={`${circle} bg-bg-dark text-white`}>
            {item}
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-label={vi ? `Trang ${item}` : `Page ${item}`}
            className={`${circle} text-text-primary hover:bg-[#F2F4F7]`}
          >
            {item}
          </Link>
        )
      )}
      {page < totalPages && (
        <Link href={href(page + 1)} rel="next" aria-label={vi ? "Trang sau" : "Next page"} className={`${circle} hover:bg-[#F2F4F7]`}>
          <ChevronRight size={16} />
        </Link>
      )}
    </nav>
  );
}
