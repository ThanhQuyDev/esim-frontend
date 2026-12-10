"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname as useIntlPathname } from "@/i18n/navigation";
import Link from "next/link";
import { Menu, X, Search, Globe, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/icons/brand-logo";
import { localizedHref } from "@/lib/route-mapping";
import type { Locale } from "@/lib/i18n-config";
import { HelpCenterSearchBox } from "@/components/layout/sections/help-center/help-center-search-box";

interface HelpCenterNavbarProps {
    lang: Locale;
}

/**
 * Dedicated Help Center navbar.
 *
 * Mirrors the design intent of the Alpine.js + Tailwind spec while using the
 * project's React conventions:
 *  - Brand logo + "Help Center" context label separated by a vertical rule
 *  - Mobile hamburger that toggles the menu (replaces Alpine `x-show` / `x-transition`)
 *  - Inline search bar (submits to the help-center page with a `q` param)
 *  - "Submit a Ticket" + "Go to Website" links replacing commercial nav items
 *  - Language switcher integrated into the menu
 */
export function HelpCenterNavbar({ lang }: HelpCenterNavbarProps) {
    const intlPathname = useIntlPathname();
    const [isOpen, setIsOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [hasScrolled, setHasScrolled] = useState(false);

    const isVi = lang === "vi";
    const helpCenterHome = localizedHref(lang, "help-center");
    const homeHref = localizedHref(lang, "/");

    // intlPathname (from @/i18n/navigation usePathname) returns the internal
    // route key, e.g. "/help-center" for both "/en/help-center" and "/ho-tro".
    // Sub-pages return "/help-center/[slug]", "/help-center/search", etc.
    // So we only hide the search bar when on the exact help-center root.
    const isHelpCenterHome = intlPathname === "/help-center";
    const showSearch = !isHelpCenterHome;
    // Article pages put their table of contents in the header on phones.
    const isArticlePage = intlPathname === "/help-center/[slug]";

    // Close mobile menu on Escape (parity with `@keydown.escape="toggle"` in spec)
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === "Escape") {
                setIsOpen(false);
                setSearchOpen(false);
            }
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    // Close mobile menu when route changes
    useEffect(() => {
        setIsOpen(false);
        setSearchOpen(false);
    }, [intlPathname]);

    // Track scroll for navbar background transition
    useEffect(() => {
        const handleScroll = () => setHasScrolled(window.scrollY > 8);
        handleScroll();
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const handleLangChange = useCallback(
        (newLocale: string) => {
            window.location.href = localizedHref(newLocale, "help-center");
        },
        []
    );

    const navLinks = [
        {
            label: isVi ? "Điểm đến" : "Destinations",
            href: localizedHref(lang, "destinations"),
        },
        {
            label: isVi ? "eSIM là gì?" : "What is an eSIM",
            href: localizedHref(lang, "what-is-esim"),
        },
        {
            label: isVi ? "Về chúng tôi" : "About Us",
            href: localizedHref(lang, "about-us"),
        },
    ];

    return (
        <header
            className={cn(
                "sticky top-0 z-40 w-full transition-all duration-300",
                // See-through over the blue hero at the top of the help home, as
                // it was at first; white once scrolled or with the menu open
                // (vande-0612 #046 C21).
                isHelpCenterHome && !hasScrolled && !isOpen ? "bg-transparent" : "bg-white shadow-sm",
            )}
            role="banner"
        >
            <nav
                className="container mx-auto flex items-center justify-between px-4 sm:px-0 h-16"
                aria-label="Help Center navigation"
            >
                {/* LEFT: Brand logo (goes to site home) + Help Center context label */}
                <div className="flex items-center min-w-0 gap-3">
                    <Link
                        href={homeHref}
                        className="flex items-center shrink-0"
                        aria-label={isVi ? "Về trang chủ esim.vn" : "Back to esim.vn home"}
                    >
                        <BrandLogo className="w-[100px] lg:w-[140px]" />
                    </Link>
                    <span
                        className={cn("hidden sm:inline-block h-6 w-px", "bg-black")}
                        aria-hidden="true"
                    />
                    <Link
                        href={helpCenterHome}
                        className={cn("hidden sm:inline-block text-sm font-medium transition-colors", "text-gray-900")}
                    >
                        {isVi ? "Trung tâm trợ giúp" : "Help Center"}
                    </Link>
                </div>

                {/* Phones: an article's table of contents is portalled in here
                    so it stays at hand while scrolling (vande-0612 #046 C23). */}
                {isArticlePage && (
                    <div id="help-header-toc-slot" className="lg:hidden flex-1 min-w-0 flex justify-center px-2" />
                )}

                {/* Search icon: opens the search box under the header, in place of
                    the boxes that sat in the header and under the breadcrumb
                    (vande-0612 #046 C23, like support.saily.com). */}
                {showSearch && (
                    <button
                        type="button"
                        onClick={() => {
                            setSearchOpen((v) => !v);
                            setIsOpen(false);
                        }}
                        data-testid="help-header-search-toggle"
                        className={cn(
                            "inline-flex items-center justify-center w-10 h-10 rounded-md transition-colors text-gray-900 hover:bg-gray-100 xl:order-last xl:ml-2",
                            !isArticlePage && "ml-auto",
                            searchOpen && "bg-gray-100",
                        )}
                        aria-expanded={searchOpen}
                        aria-controls="help-header-search"
                        aria-label={isVi ? "Tìm kiếm" : "Search"}
                    >
                        {searchOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
                    </button>
                )}

                {/* MOBILE: Hamburger toggle */}
                <button
                    type="button"
                    onClick={() => {
                        setIsOpen((v) => !v);
                        setSearchOpen(false);
                    }}
                    className="ml-2 inline-flex items-center justify-center w-10 h-10 rounded-md transition-colors xl:hidden text-gray-700 sm:hover:bg-gray-200"
                    aria-expanded={isOpen}
                    aria-controls="help-center-menu"
                >
                    {isOpen ? (
                        <X className="w-6 h-6" aria-hidden="true" />
                    ) : (
                        <Menu className="w-6 h-6" aria-hidden="true" />
                    )}
                    <span className="sr-only">
                        {isVi ? "Mở menu điều hướng" : "Toggle navigation menu"}
                    </span>
                </button>

                {/* MENU: Desktop inline / Mobile collapsible */}
                <div
                    id="help-center-menu"
                    className={cn(
                        // Desktop layout: compact, aligned right, inline (matches reference: nav menu menu-standard menu-links-right xl:flex xl:align-items-center xl:menu-expanded xl:justify-content-end)
                        "xl:flex xl:items-center xl:justify-end xl:gap-1",
                        // Mobile layout: drawer below header (always light background for readability)
                        "max-xl:absolute max-xl:left-0 max-xl:right-0 max-xl:top-full max-xl:bg-white max-xl:border-b max-xl:border-gray-200 max-xl:shadow-lg max-xl:flex-col max-xl:items-start max-xl:gap-0 max-xl:transition-opacity max-xl:duration-150",
                        isOpen ? "max-xl:flex max-xl:opacity-100" : "max-xl:hidden"
                    )}
                >
                    {/* LINKS */}
                    {navLinks.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="w-full text-left px-4 py-3 xl:w-auto xl:px-3 xl:py-2 text-[0.94rem] xl:text-base font-medium text-gray-900 hover:text-blue-600 hover:bg-gray-50 xl:hover:text-gray-700 xl:hover:bg-transparent border-b xl:border-b-0 border-gray-200 transition-colors"
                        >
                            {link.label}
                        </Link>
                    ))}

                    {/* LOCALIZATION */}
                    <div className="w-full px-4 py-3 xl:w-auto xl:px-0 xl:py-0 border-b xl:border-b-0 border-gray-200">
                        <div className="relative inline-flex items-center px-2 py-1 rounded-md border border-gray-300 bg-white hover:border-gray-400 transition-colors">
                            <Globe
                                className="w-4 h-4 mr-1 text-gray-600"
                                aria-hidden="true"
                            />
                            <span className="text-sm font-medium uppercase min-w-5 text-gray-700">
                                {lang}
                            </span>
                            <ChevronDown
                                className="w-3 h-3 ml-1 text-gray-500"
                                aria-hidden="true"
                            />
                            <select
                                name="lang"
                                id="helpCenterLang"
                                value={lang}
                                onChange={(e) => handleLangChange(e.target.value)}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                aria-label={isVi ? "Chọn ngôn ngữ" : "Select language"}
                            >
                                <option value="en">English</option>
                                <option value="vi">Tiếng Việt</option>
                            </select>
                        </div>
                    </div>
                </div>
            </nav>
            {showSearch && searchOpen && (
                <div
                    id="help-header-search"
                    data-testid="help-header-search"
                    className="absolute left-0 right-0 top-full bg-white border-t border-gray-200 shadow-[0_0.5rem_1rem_rgba(0,0,0,0.06)]"
                >
                    <div className="container mx-auto px-4 sm:px-0 py-3">
                        <HelpCenterSearchBox lang={lang} className="max-w-2xl mx-auto" autoFocus />
                    </div>
                </div>
            )}
        </header>
    );
}
