"use client";

import "./design/ig-desktop.css";
import "./design/ig-mobile.css";
import "./design/ig-switch.css";
import { useEffect, useMemo, useRef } from "react";
import { localizedHref } from "@/lib/route-mapping";
import type { Locale } from "@/lib/i18n-config";

/**
 * "Hướng dẫn cài đặt eSIM" (`/huong-dan-cai-dat-esim`, #065).
 *
 * Ported verbatim from the design files "huong-dan-cai-dat-esim.html" and
 * "-mobile.html": the markup and CSS are the design's own (scoped under
 * `.igd` / `.igm`) and its script drives the device tabs, steps, progress,
 * accordions and modals. Only ONE layout is in the HTML (vande-0612 #043:
 * both used to be, hidden by CSS, so the page had two <main> and two <h1>):
 * the page picks it from the User-Agent — phones the mobile design, other
 * devices the desktop one — as product pages do (#001). Each design is
 * responsive on its own. The design's header, footer and chat bubble are left
 * out — the site has its own.
 *
 * English (vande #036) is a generated twin of the design (`*.en.ts`, see
 * `design/gen-en.mjs`). The page hands over the markup for its language, and
 * only that language's script is loaded.
 */
export function InstallGuide({
  lang,
  device,
  html,
}: {
  lang: Locale;
  /** Which of the design's two layouts the server chose for this device. */
  device: "desktop" | "mobile";
  html: string;
}) {
  const host = useRef<HTMLDivElement>(null);

  const filled = useMemo(() => {
    const links: Record<string, string> = {
      home: lang === "vi" ? "/" : `/${lang}`,
      help: localizedHref(lang, "help-center"),
      destinations: localizedHref(lang, "destinations"),
      calc: localizedHref(lang, "data-calculator"),
      devices: localizedHref(lang, "esim-supported-devices"),
    };
    return html.replace(/\{\{(\w+)\}\}/g, (_, k: string) => links[k] ?? "#");
  }, [lang, html]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    const load =
      device === "mobile"
        ? lang === "en"
          ? import("./design/ig-mobile-script.en").then((m) => m.runMobile)
          : import("./design/ig-mobile-script").then((m) => m.runMobile)
        : lang === "en"
          ? import("./design/ig-desktop-script.en").then((m) => m.runDesktop)
          : import("./design/ig-desktop-script").then((m) => m.runDesktop);
    void load.then((run) => {
      if (cancelled) return;
      // Fresh nodes on every run, so a re-run (React strict mode, a locale
      // change) never stacks the design's click handlers twice.
      el.innerHTML = filled;
      stop = run(el);
      // Marks the guide interactive (the tests wait for it).
      el.parentElement?.setAttribute("data-ready", "1");
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [lang, device, filled]);

  // "Chat với chuyên viên" opens the site's own chat, not Zalo (vande #036).
  // Caught on the way down: the design's script handles `href="#"` links
  // itself. The phone layout has the button in its contents drawer, which
  // would sit over the chat, so the drawer is closed first.
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement | null)?.closest("[data-open-chat]");
      if (!link) return;
      e.preventDefault();
      e.stopPropagation();
      (link.closest(".igm")?.querySelector(".drawer.open [data-drawer-close]") as HTMLElement | null)?.click();
      // The chat widget loads lazily, so wait a moment for it on an early click.
      let tries = 0;
      const open = () => {
        const toggle = document.getElementById("chat-bubble-toggle");
        if (toggle) {
          // A click would only show the chat/Zalo choices (vande-2011 #022).
          toggle.dispatchEvent(new Event("esim:open-web-chat"));
        } else if (tries++ < 20) timer = window.setTimeout(open, 150);
      };
      open();
    };
    let timer = 0;
    el.addEventListener("click", onClick, true);
    return () => {
      el.removeEventListener("click", onClick, true);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div ref={page} className="ig-page" data-testid="install-guide">
      <div
        ref={host}
        className={device === "mobile" ? "igm" : "igd"}
        dangerouslySetInnerHTML={{ __html: filled }}
      />
    </div>
  );
}
