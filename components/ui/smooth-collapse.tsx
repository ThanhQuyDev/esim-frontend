"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Opens and closes its content with a height transition, as the FAQ of
 * "Thiết bị hỗ trợ eSIM" does (vande-0612 #046 C02). The content stays in the
 * page while closed (hidden from view and from screen readers), so answers
 * are in the HTML from the server too.
 */
export function SmoothCollapse({
  open,
  children,
  className,
  id,
  duration = 250,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  id?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // React sets only the starting state: if it re-applied `height: auto` on
  // every render, the browser would have nothing to animate from.
  const initiallyOpen = useRef(open).current;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current) {
      first.current = false;
      return;
    }
    const done = () => {
      if (open) el.style.height = "auto";
      else el.style.visibility = "hidden";
    };
    if (open) {
      el.style.visibility = "visible";
      el.style.height = `${el.scrollHeight}px`;
    } else {
      el.style.height = `${el.scrollHeight}px`;
      void el.offsetHeight; // start from the open height
      el.style.height = "0px";
    }
    const timer = window.setTimeout(done, duration);
    return () => window.clearTimeout(timer);
  }, [open, duration]);

  return (
    <div
      ref={ref}
      id={id}
      aria-hidden={!open}
      className={className}
      style={{
        height: initiallyOpen ? "auto" : 0,
        visibility: initiallyOpen ? "visible" : "hidden",
        overflow: "hidden",
        transition: `height ${duration}ms cubic-bezier(.4,0,.2,1)`,
      }}
    >
      {children}
    </div>
  );
}
