import Link from "next/link";
import type { Locale } from "@/lib/i18n-config";
import { LEGAL_POLICIES, getPolicyHref } from "./policies";

export function LegalSidebar({
  activeSlug,
  locale,
}: {
  activeSlug: string;
  locale: Locale;
}) {
  const active = LEGAL_POLICIES.find((p) => p.slug === activeSlug);
  return (
    <>
      {/* Phones and tablets: one folded row with the current page, the list
          drops down under it, as on Saily (vande-0612 #046 C35). */}
      <details className="lg:hidden border-y border-border-primary [&[open]_summary_svg]:rotate-180" data-testid="legal-nav-mobile">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
          <span className="text-[0.8125rem] font-medium uppercase tracking-wide text-text-primary">
            {active?.navLabel[locale] ?? (locale === "en" ? "Legal" : "Pháp lý")}
          </span>
          <svg
            className="h-5 w-5 shrink-0 text-text-primary transition-transform duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <nav aria-label={locale === "en" ? "Legal policies" : "Chính sách pháp lý"} className="border-t border-border-primary py-2">
          <ul className="flex flex-col">
            {LEGAL_POLICIES.map((policy) => {
              const isActive = policy.slug === activeSlug;
              return (
                <li key={policy.slug}>
                  <Link
                    href={getPolicyHref(policy, locale)}
                    aria-current={isActive ? "page" : undefined}
                    className={`block border-l-2 py-2 pl-4 text-[0.8125rem] uppercase tracking-wide transition-colors ${
                      isActive
                        ? "border-text-primary font-medium text-text-primary"
                        : "border-transparent text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {policy.navLabel[locale]}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </details>
    <nav
      className="hidden lg:block"
      aria-label={locale === "en" ? "Legal policies" : "Chính sách pháp lý"}
    >
      <p className="body-sm-medium text-text-tertiary uppercase tracking-wide mb-3">
        {locale === "en" ? "Legal" : "Pháp lý"}
      </p>
      <ul className="flex flex-col gap-1">
        {LEGAL_POLICIES.map((policy) => {
          const isActive = policy.slug === activeSlug;
          return (
            <li key={policy.slug}>
              <Link
                href={getPolicyHref(policy, locale)}
                aria-current={isActive ? "page" : undefined}
                className={`block rounded-lg px-3 py-2 body-md transition-colors ${
                  isActive
                    ? "bg-bg-secondary text-text-primary font-medium"
                    : "text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
                }`}
              >
                {policy.navLabel[locale]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </>
  );
}
