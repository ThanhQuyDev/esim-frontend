"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlignLeft, ChevronDown } from "lucide-react";
import { ArticleToc } from "./article-toc";

interface TocItem {
  id: string;
  text: string;
  level: number;
}

/**
 * A help article's table of contents in the page header on phones and tablets,
 * as on support.saily.com: it stays at hand however far the reader scrolls,
 * and the open list marks the heading being read in yellow (vande-0612 #046 C23).
 *
 * Rendered into the `#help-header-toc-slot` the help-center navbar leaves on
 * article pages; nothing shows until that slot exists.
 */
export function HelpHeaderToc({ headings, lang }: { headings: TocItem[]; lang: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSlot(document.getElementById("help-header-toc-slot"));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!slot || headings.length === 0) return null;
  const title = lang === "vi" ? "Mục lục" : "Table of Contents";

  return createPortal(
    <div ref={rootRef} className="flex justify-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="help-header-toc"
        data-testid="help-header-toc-toggle"
        className="inline-flex items-center gap-1.5 h-10 px-2 rounded-md text-[0.9375rem] font-medium text-[#1a1a1a] hover:bg-gray-100 whitespace-nowrap"
      >
        <AlignLeft className="w-4 h-4" aria-hidden="true" />
        <span className={open ? "underline underline-offset-4" : ""}>{title}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {/* Hidden, not unmounted, so the active heading is tracked while closed. */}
      <div
        id="help-header-toc"
        data-testid="help-header-toc"
        hidden={!open}
        className="absolute left-2 right-2 top-full mt-1 max-h-[70vh] overflow-y-auto rounded-xl bg-white p-4 shadow-[0_0.5rem_1.5rem_rgba(0,0,0,0.12)] border border-[#E5E7EB]"
      >
        <ArticleToc headings={headings} lang={lang} hideTitle defaultExpanded onNavigate={() => setOpen(false)} />
      </div>
    </div>,
    slot,
  );
}
