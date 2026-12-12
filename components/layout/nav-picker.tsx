"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

export type NavPickerOption = { value: string; label: string };

/**
 * The language / currency picker of the main menu: a white card listing the
 * choices with a tick on the current one, as in the HTML sitemap design,
 * instead of the browser's own select list (vande-0612 #046 C04).
 */
export function NavPicker({
  trigger,
  options,
  value,
  onChange,
  ariaLabel,
  testId,
}: {
  trigger: ReactNode;
  options: NavPickerOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1 px-3 lg:max-[1099px]:px-1.5 py-[7px] text-text-primary rounded-full cursor-pointer transition-colors hover:bg-[rgba(0,0,0,0.06)] ${
          open ? "bg-[rgba(0,0,0,0.06)]" : ""
        }`}
      >
        {trigger}
        <ChevronDown
          className={`w-3 h-3 ml-0.5 lg:max-[1099px]:hidden text-text-tertiary transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <ul
          id={menuId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-[60] min-w-[11rem] p-1 rounded-xl bg-white shadow-[0_0.75rem_2rem_rgba(150,158,166,0.35)]"
        >
          {options.map((o) => {
            const current = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={current}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (!current) onChange(o.value);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm font-medium leading-5 text-text-primary transition-colors hover:bg-[#f2f4f7] ${
                    current ? "bg-[#f2f4f7]" : ""
                  }`}
                >
                  {o.label}
                  {current && <Check className="w-4 h-4 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
