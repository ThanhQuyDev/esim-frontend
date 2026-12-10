"use client";



import { tr } from "../../local-esim/design/design-i18n-core";
import { useDesignLang, useT } from "../../local-esim/design/design-i18n";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Destination, Plan } from "@/lib/api";
import { formatActivationDate } from "@/lib/plan-activation";
import { carrierNetworkLine } from "@/lib/plan-network";
import { dailyResetText } from "@/lib/plan-daily-reset";
import { validityStartText } from "@/lib/plan-validity-start";
import { refundRule } from "@/lib/plan-refund";
import { dataPeriodSuffix } from "@/lib/plan-display-name";
import { planVoiceInfo } from "@/lib/plan-voice";
import { localizedSlug } from "@/lib/slug";
import { Ic } from "../../local-esim/design/nd-icons";
import { AccItem, Overlay, Tip, radioKeys } from "../../local-esim/design/nd-parts";
import { useVnd } from "../../local-esim/design/nd-state";
import { SPRITE_FLAGS } from "./rg-icons";
import {
  badgeFor,
  gbLabel,
  joinVi,
  planForDays,
  priceOf,
  type Badge,
  type Opt,
  type Tier,
  appFilterCount,
  canBuyMoreData,
} from "./rg-model";
import { countOf, ownOrParent, type RegionPurchase } from "./rg-state";

/* ───────────── small pieces ───────────── */

/**
 * A country flag: the one set for the destination in the CMS, else the
 * design's own drawing (vande #029 — the drawing used to win, so a flag
 * changed in the CMS never showed).
 */
export function Flag({ code, url, w, h, cls = "flag" }: { code: string; url?: string; w: number; h: number; cls?: string }) {
  const c = code.toLowerCase();
  if (!url && SPRITE_FLAGS.has(c)) return <Ic name={`fl-${c}`} w={w} h={h} cls={cls} />;
  if (!url) return <span className={cls} style={{ display: "inline-block", width: w, height: h }} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element
  // Sized inline: the mobile hero stretches every <img> inside it to cover.
  return <img className={`${cls} rg-flag-img`} src={url} alt="" width={w} height={h} loading="lazy" decoding="async" style={{ position: "static", width: w, height: h }} />;
}

/** A flag or a map icon filling a round frame, whatever its own shape. */
export function RoundImage({ code, url }: { code: string; url?: string | null }) {
  const c = code.toLowerCase();
  if (!url && SPRITE_FLAGS.has(c)) return <Ic name={`fl-${c}`} w={40} h={30} cls="flag" />;
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      className="flag rg-flag-img"
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      style={{ position: "static", width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

/**
 * The round mark before the page's name and in the bottom bar (vande-0411 #068):
 * the country's flag, or the icon uploaded for the region. The design's globe only
 * when there is none.
 */
export function PageMark({ p, frame = "pic-flag" }: { p: RegionPurchase; frame?: "pic-flag" | "dsb-flag" }) {
  const url = p.country
    ? p.country.flagUrl
    : ownOrParent(p, "iconUrl");
  const code = p.country?.countryCode ?? "";
  if (url || (code && SPRITE_FLAGS.has(code.toLowerCase()))) {
    return (
      <span className={frame} aria-hidden="true" data-testid="page-mark">
        <RoundImage code={code} url={url} />
      </span>
    );
  }
  return null;
}

/** Whether {@link PageMark} has something to show; if not, the design's globe. */
export function hasMark(p: RegionPurchase): boolean {
  if (p.country) {
    return !!p.country.flagUrl || SPRITE_FLAGS.has((p.country.countryCode ?? "").toLowerCase());
  }
  return !!ownOrParent(p, "iconUrl");
}

export function Pbi({ b }: { b: Badge | null }) {
  const tx = useT();
  return b ? <span className={`pbi ${b.cls}`}>{tx(b.label)}</span> : null;
}

const count = (p: RegionPurchase, i: number) => countOf(p.members[i]);

/** "18 nước · 1 GB – 7 ngày" and friends (design's `y`). */
export function planText(p: RegionPurchase, lang: string): string {
  if (!p.plan) return "";
  if (p.need && p.tier) return tr(lang, "{0} – chưa chọn số ngày", p.tier.gb);
  return `${optLabel(p, lang)}${p.perDayKind ? tr(lang, " · {0} ngày", p.days) : ""}`;
}

/**
 * "5 GB/ngày" for a daily option; a Viettel one goes by its plan, so the
 * 360-day 500 GB plan reads "500 GB/tháng", not "500 GB/ngày" (vande-0612 #046 C27).
 */
export function dailyLabel(o: Pick<Opt, "gb" | "plans" | "viettel">, lang: string): string {
  if (o.viettel) {
    const unit = dataPeriodSuffix(o.plans[0], lang);
    if (!unit) return o.gb;
    if (!/ngày|day/.test(unit)) return o.gb + unit;
  }
  return tr(lang, "{0}/ngày", o.gb);
}

/** The chip's own label (design's `data-label`). */
export function optLabel(p: RegionPurchase, lang: string): string {
  if (p.tier && p.plan) return tr(lang, "{0} – {1} ngày", p.tier.gb, p.plan.durationDays);
  const o = p.opt;
  if (!o || !p.plan) return "";
  if (o.kind === "combo") return comboLabel(p.plan, lang);
  if (o.kind === "daily") return dailyLabel(o, lang);
  if (o.gb) return tr(lang, "{0}/ngày · sau đó {1}", o.gb, o.throttle);
  return o.throttle ? tr(lang, "Không giới hạn · {0}", o.throttle) : tr(lang, "Không giới hạn · tốc độ cao nhất");
}

function comboLabel(plan: Plan, lang: string): string {
  const parts = [gbLabel(Number(plan.dataMb))];
  if (plan.call) parts.push(tr(lang, "{0} phút", plan.call));
  if (plan.sms) parts.push(`${plan.sms} SMS`);
  return tr(lang, "{0} – {1} ngày", parts.filter(Boolean).join(" + "), plan.durationDays);
}

/* ───────────── step 1: coverage variants ───────────── */

/**
 * The scopes on the row (vande-0411 #074, spec 6.2). With countries picked: the
 * cheapest that cover them all. Otherwise a featured pack first, then the rest,
 * widest first. The chosen scope always stays on the row, and the row keeps the
 * list's order so a card does not jump when another is chosen.
 */
export function scopesOnRow(p: RegionPurchase, cap: number): number[] {
  const all = p.members.map((_, i) => i);
  const ranked = p.picked.length
    ? all
        .filter((i) => {
          const codes = (p.members[i].destinations ?? []).map((d) => (d.countryCode || "").toUpperCase());
          return p.picked.every((code) => codes.includes(code));
        })
        .sort(
          (a, b) =>
            Number(p.members[a].fromPrice) - Number(p.members[b].fromPrice) || count(p, a) - count(p, b),
        )
    : [
        ...all.filter((i) => p.members[i].isPopular && p.members[i].parentId),
        ...all.filter((i) => !(p.members[i].isPopular && p.members[i].parentId)),
      ];
  let row = ranked.slice(0, cap);
  if (!row.includes(p.active)) row = [...row.slice(0, Math.max(cap - 1, 0)), p.active];
  return row.sort((a, b) => a - b);
}

const SCOPES_DEFAULT = 5;
const SCOPE_CARD_PX = 88;
const SCOPE_GAP_PX = 6;

export function Variants({ p, mobile, onAll }: { p: RegionPurchase; mobile?: boolean; onAll: () => void }) {
  const vnd = useVnd();
  const tx = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const fit = p.fit;
  // Desktop never scrolls sideways: as many cards as fit, one place kept for
  // "Xem tất cả". A phone swipes, as in the mobile design.
  const [fits, setFits] = useState(SCOPES_DEFAULT);
  useEffect(() => {
    const n = ref.current;
    if (mobile || !n || typeof ResizeObserver === "undefined") return;
    const measure = () =>
      setFits(Math.max(2, Math.floor((n.clientWidth + SCOPE_GAP_PX) / (SCOPE_CARD_PX + SCOPE_GAP_PX)) - 1));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, [mobile]);
  const cap = mobile ? (p.picked.length ? 8 : SCOPES_DEFAULT) : Math.min(fits, SCOPES_DEFAULT);
  const row = scopesOnRow(p, cap);
  const hiddenCount = p.members.length - row.length;

  // Keep the chosen variant in view and show the edge fades (design's G/F).
  useEffect(() => {
    const n = ref.current;
    if (!n) return;
    const upd = () => {
      const max = n.scrollWidth - n.clientWidth;
      setEdge({ l: n.scrollLeft > 2, r: n.scrollLeft < max - 2 });
    };
    const el = n.querySelector<HTMLElement>('[aria-checked="true"]');
    if (el && n.scrollWidth > n.clientWidth) {
      const pad = parseFloat(getComputedStyle(n).scrollPaddingLeft) || 0;
      const left = el.offsetLeft - pad;
      const right = el.offsetLeft + el.offsetWidth + pad;
      if (left < n.scrollLeft) n.scrollTo({ left, behavior: "smooth" });
      else if (right > n.scrollLeft + n.clientWidth) n.scrollTo({ left: right - n.clientWidth, behavior: "smooth" });
    }
    upd();
    n.addEventListener("scroll", upd, { passive: true });
    addEventListener("resize", upd);
    return () => {
      n.removeEventListener("scroll", upd);
      removeEventListener("resize", upd);
    };
  }, [p.active, row.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={`rng${edge.l ? " is-l" : ""}${edge.r ? " is-r" : ""}`}
      id="variants"
      role="radiogroup"
      aria-labelledby="stepV"
      ref={ref}
      onKeyDown={(e) => radioKeys(e, (el) => p.setActive(Number(el.dataset.i)))}
      onWheel={(e) => {
        const n = ref.current;
        if (!n) return;
        const max = n.scrollWidth - n.clientWidth;
        if (!max || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if ((e.deltaY > 0 && n.scrollLeft < max - 1) || (e.deltaY < 0 && n.scrollLeft > 0)) n.scrollLeft += e.deltaY;
      }}
    >
      {row.map((i) => {
        const m = p.members[i];
        const codes = (m.destinations ?? []).map((d) => (d.countryCode || "").toUpperCase());
        const miss = p.picked.some((c) => !codes.includes(c));
        const price = Number(m.fromPrice);
        return (
          <div
            key={m.id}
            className="rng-o"
            id={`v${m.id}`}
            data-i={i}
            role="radio"
            aria-checked={i === p.active}
            tabIndex={i === p.active ? 0 : -1}
            data-miss={miss || undefined}
            data-cover={p.picked.length > 0 && !miss ? "" : undefined}
            data-fit={fit === i ? "" : undefined}
            onClick={() => p.setActive(i)}
          >
            <span className="rng-n">{count(p, i)}{" "}{tx("nước")}</span>
            {price > 0 && <span className="rng-p">{tx("từ")}{" "}{vnd(price)}</span>}
          </div>
        );
      })}
      {hiddenCount > 0 && (
        <button className="rng-all" type="button" id="covAll" aria-haspopup="dialog" onClick={onAll}>
          <span className="rng-n">{tx("Xem tất cả")}</span>
          <span className="rng-p">
            {p.picked.length ? tx("+{0} phạm vi", hiddenCount) : tx("{0} phạm vi", p.members.length)}
            <Ic name="ic-chev-right" w={12} />
          </span>
        </button>
      )}
    </div>
  );
}

/** "Tất cả phạm vi phủ sóng" (#covOv, spec 6.4): only to see and choose a scope. */
export function ScopesModal({
  p,
  open,
  onClose,
  flags,
  onEditCountries,
}: {
  p: RegionPurchase;
  open: boolean;
  onClose: () => void;
  /** Flags on a row: 4 on desktop, 2 on a phone. */
  flags: number;
  onEditCountries: () => void;
}) {
  const vnd = useVnd();
  const tx = useT();
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) list.current?.querySelector(".is-cur")?.scrollIntoView({ block: "center" });
  }, [open]);

  const rows = p.members.map((m, i) => {
    const dests = m.destinations ?? [];
    const codes = dests.map((d) => (d.countryCode || "").toUpperCase());
    const missing = p.picked.filter((code) => !codes.includes(code));
    return { m, i, dests, codes, missing };
  });
  // Those covering every picked country first, by price; the rest after them.
  const ordered = p.picked.length
    ? [...rows].sort(
        (a, b) =>
          Number(a.missing.length > 0) - Number(b.missing.length > 0) ||
          Number(a.m.fromPrice) - Number(b.m.fromPrice),
      )
    : rows;

  return (
    <Overlay id="covOv" open={open} onClose={onClose}>
      <div className="modal modal--md" role="dialog" aria-labelledby="covTitle" aria-modal="true">
        <div className="modal-hd">
          <div className="modal-top">
            <div>
              <div className="modal-title modal-title--sm" id="covTitle">{tx("Tất cả phạm vi phủ sóng")}</div>
              <p className="modal-desc">{tx("{0} phạm vi · chọn phạm vi phù hợp với các nước bạn đi", p.members.length)}</p>
            </div>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>
          <div className="cv-tags" id="cvTags">
            {p.picked.length > 0 && <span className="cv-pl">{tx("Nước bạn chọn")}</span>}
            {p.picked.map((code) => (
              <button
                key={code}
                type="button"
                className="dp-tag"
                aria-label={tx("Bỏ {0}{1}", p.nameOf(code), "")}
                onClick={() => p.togglePick(code, false)}
              >
                <Flag code={code} url={p.countries.find((x) => x.code === code)?.flagUrl} w={18} h={13.5} />
                {p.nameOf(code)}
                <Ic name="ic-close" w={10} />
              </button>
            ))}
            {p.picked.length > 2 && (
              <button
                type="button"
                className="cv-lnk"
                id="cvClr"
                // One update: toggling each country off read the same stale list,
                // so only one went (vande-0612 #046 C29).
                onClick={p.clearPicked}
              >
                {tx("Xóa hết")}
              </button>
            )}
            <button
              type="button"
              className="cv-lnk cv-edit"
              id="cvEdit"
              onClick={() => {
                onClose();
                onEditCountries();
              }}
            >
              {p.picked.length ? tx("Đổi nước") : tx("Lọc theo nước")}
            </button>
          </div>
        </div>
        <div className="modal-body" tabIndex={0}>
          <ul className="cv-list" id="covList" ref={list}>
            {ordered.map(({ m, i, dests, missing }) => {
              const covers = p.picked.length > 0 && missing.length === 0;
              const isFit = p.fit === i;
              const price = Number(m.fromPrice);
              // The countries the visitor picked come first among the flags.
              const flagged = [
                ...dests.filter((d) => p.picked.includes((d.countryCode || "").toUpperCase())),
                ...dests.filter((d) => !p.picked.includes((d.countryCode || "").toUpperCase())),
              ];
              const slots = dests.length > flags + 1 ? flags : dests.length;
              const names = missing.map((code) => p.nameOf(code));
              const note = !p.picked.length
                ? ""
                : covers
                  ? tx("Phủ đủ nước bạn chọn")
                  : names.length > 2
                    ? tx("Thiếu {0} và {1} nước khác", names.slice(0, 2).join(", "), names.length - 2)
                    : tx("Thiếu {0}", names.join(", "));
              return (
                <li className="cv-item" key={m.id} data-v={`v${m.id}`}>
                  <button
                    type="button"
                    className={`cv-row${i === p.active ? " is-cur" : ""}`}
                    aria-pressed={i === p.active}
                    data-fit={isFit ? "" : undefined}
                    data-miss={missing.length > 0 ? "" : undefined}
                    data-cover={covers ? "" : undefined}
                    onClick={() => {
                      p.setActive(i);
                      onClose();
                    }}
                  >
                    {/* One width for every row (flags + "+NN"), so the separators
                        line up (vande-0612 #046 C29). */}
                    <span
                      className="cv-fl"
                      style={{ width: `calc(${flags} * 1.375rem + ${flags - 1} * 0.125rem + 2rem)` }}
                    >
                      {flagged.slice(0, slots).map((d) => (
                        <span className="cv-f" key={d.id}>
                          <Flag code={d.countryCode || ""} url={d.flagUrl} w={28} h={21} />
                        </span>
                      ))}
                      {dests.length > slots && <span className="cv-more">+{dests.length - slots}</span>}
                    </span>
                    {/* Flags | countries and name (vande-2011 #019). */}
                    <span
                      aria-hidden="true"
                      data-testid="cv-sep"
                      style={{ alignSelf: "stretch", width: 1, margin: "0.25rem 0.75rem 0.25rem 0", background: "#e5e7eb", flexShrink: 0 }}
                    />
                    <span className="cv-t">
                      <span className="cv-h">
                        <b>{count(p, i)}{" "}{tx("nước")}</b>
                        <span className="cv-fit">{tx("Rẻ nhất")}</span>
                      </span>
                      <span className="cv-s">
                        {(p.lang === "vi" ? m.titleVi || m.title : m.title || m.titleVi) || m.name}
                        {/* Billion's add-on pack has the plain pack's name ("Asia
                            19"); say which one it is (vande-2011 #019). */}
                        {m.packKind === "addon" && " - addon"}
                      </span>
                      <span className="cv-m">{note}</span>
                    </span>
                    {price > 0 && <span className="cv-p">{tx("từ")}{" "}{vnd(price)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="modal-ft">
          <p
            className={`dp-sum${p.picked.length ? (p.fit !== null ? " is-ok" : " is-warn") : ""}`}
            id="cvSum"
            aria-live="polite"
          >
            {!p.picked.length ? (
              tx("Muốn lọc theo nước? Chọn ở ô \"Bạn sẽ đến nước nào?\" ngoài trang.")
            ) : p.fit !== null ? (
              <span>
                {tx("Phạm vi rẻ nhất phủ đủ {0} nước bạn chọn:", p.picked.length)}{" "}
                <b>{count(p, p.fit)}{" "}{tx("nước")}</b>
              </span>
            ) : (
              <span>{tx("Chưa có phạm vi phủ đủ các nước này")}</span>
            )}
          </p>
          <button className="btn btn-block btn-dark" type="button" data-close="">{tx("Đóng")}</button>
        </div>
      </div>
    </Overlay>
  );
}

/* ───────────── step 1: coverage, country picker, result line ───────────── */

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();

/** "Có trong gói" / "Có ở gói 28 nước" for one country (design's `.dp-s`). */
function pickNote(p: RegionPurchase, code: string, lang: string): string {
  if (p.codes.includes(code)) return tr(lang, "Có trong gói");
  const c = p.countries.find((x) => x.code === code);
  if (!c?.in.length) return "";
  const cheapest = c.in.reduce((a, b) => (Number(p.members[b].fromPrice) < Number(p.members[a].fromPrice) ? b : a));
  return tr(lang, "Có ở gói {0} nước", count(p, cheapest));
}

export function CountryOptions({
  p,
  query,
  activeIdx,
  sheet,
  onPicked,
}: {
  p: RegionPurchase;
  query: string;
  activeIdx: number;
  sheet?: boolean;
  onPicked?: () => void;
}) {
  const tx = useT();
  const q = fold(query.trim());
  const list = p.countries.filter((c) => !q || fold(c.name).includes(q) || c.code.toLowerCase() === q);
  return (
    <ul
      className={`dp-list${sheet ? " dp-list--sheet" : ""}`}
      id="dpList"
      aria-label={tx("Chọn nước bạn sẽ đến")}
      aria-multiselectable="true"
      role="listbox"
      onMouseDown={(e) => e.preventDefault()}
    >
      {list.map((c, i) => (
        <li
          key={c.code}
          className={`dp-o${p.codes.includes(c.code) ? " is-in" : ""}${i === activeIdx ? " is-act" : ""}`}
          id={`dpo-${c.code.toLowerCase()}`}
          role="option"
          aria-selected={p.picked.includes(c.code)}
          data-code={c.code}
          onClick={() => {
            p.togglePick(c.code);
            onPicked?.();
          }}
        >
          <span className="dp-ck" />
          <Flag code={c.code} url={c.flagUrl} w={24} h={18} />
          <span className="dp-n">{c.name}</span>
          <span className="dp-s">{pickNote(p, c.code, p.lang)}</span>
        </li>
      ))}
      <li className="dp-empty" hidden={list.length > 0} role="presentation">{tx("Không tìm thấy nước phù hợp")}</li>
    </ul>
  );
}

function Tags({ p }: { p: RegionPurchase }) {
  const tx = useT();
  return (
    <span className="dp-tags" id="dpTags">
      {p.picked.map((code) => {
        const miss = !p.codes.includes(code);
        const name = p.nameOf(code);
        const c = p.countries.find((x) => x.code === code);
        return (
          <button
            key={code}
            type="button"
            className={`dp-tag${miss ? " is-miss" : ""}`}
            data-code={code}
            aria-label={tx("Bỏ {0}{1}", name, miss ? " (gói đang chọn không có)" : "")}
            onClick={(e) => {
              e.stopPropagation();
              p.togglePick(code, false);
            }}
          >
            <Flag code={code} url={c?.flagUrl} w={18} h={13.5} />
            {name}
            <Ic name="ic-close" w={10} />
          </button>
        );
      })}
    </span>
  );
}

/** Desktop picker: tags + combobox input + dropdown list (design's `#destPick`). */
export function DestPicker({ p }: { p: RegionPurchase }) {
  const tx = useT();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [multi, setMulti] = useState(false);

  const q = fold(query.trim());
  const visible = p.countries.filter((c) => !q || fold(c.name).includes(q));

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.isConnected && !t.closest("#destPick")) setOpen(false);
    };
    document.addEventListener("click", off);
    return () => document.removeEventListener("click", off);
  }, [open]);

  useEffect(() => {
    const b = box.current;
    if (!b || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setMulti(b.offsetHeight > parseFloat(getComputedStyle(b).minHeight) + 6));
    ro.observe(b);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    document.getElementById(`dpo-${visible[act]?.code.toLowerCase()}`)?.scrollIntoView({ block: "nearest" });
  }, [act]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="dp" id="destPick">
      {" "}
      <div
        className={`dp-box${multi ? " is-multi" : ""}`}
        ref={box}
        onMouseDown={(e) => {
          const t = e.target as HTMLElement;
          if (t === input.current || t.closest(".dp-tag")) return;
          e.preventDefault();
          input.current?.focus();
        }}
      >
        <Ic name="ic-search" w={16} />
        <Tags p={p} />
        <input
          ref={input}
          aria-label={tx("Nước bạn sẽ đến")}
          autoComplete="off"
          placeholder={p.picked.length ? tx("Thêm nước khác…") : tx("Bạn sẽ đến nước nào? Nhập tên nước để kiểm tra")}
          id="dpInput"
          aria-autocomplete="list"
          aria-controls="dpList"
          aria-expanded={open}
          aria-activedescendant={act >= 0 && visible[act] ? `dpo-${visible[act].code.toLowerCase()}` : undefined}
          className="dp-in"
          role="combobox"
          spellCheck={false}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setAct(e.target.value ? 0 : -1);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setAct((a) => Math.min(a + 1, visible.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAct((a) => Math.max(a - 1, -1));
            } else if (e.key === "Enter") {
              const c = visible[act];
              if (c && open) {
                e.preventDefault();
                p.togglePick(c.code);
                if (query) setQuery("");
              }
            } else if (e.key === "Escape") {
              if (open) {
                e.stopPropagation();
                setOpen(false);
              }
            } else if (e.key === "Backspace" && !query && p.picked.length) {
              p.togglePick(p.picked[p.picked.length - 1], false);
            } else if (e.key === "Tab") setOpen(false);
          }}
        />
        <button
          className="search-clr dp-x"
          type="button"
          aria-label={tx("Xoá chữ đang nhập")}
          id="dpX"
          hidden={!query}
          onClick={() => {
            setQuery("");
            input.current?.focus();
          }}
        >
          <Ic name="ic-close" w={14} />
        </button>
        <button
          className="dp-clr"
          type="button"
          aria-label={tx("Xóa hết nước đã chọn")}
          id="dpClear"
          hidden={!p.picked.length || !!query}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            p.clearPicked();
          }}
        >{tx("Xóa hết")}</button>
      </div>{" "}
      {open && (
        <CountryOptions
          p={p}
          query={query}
          activeIdx={act}
          onPicked={() => {
            if (query) setQuery("");
          }}
        />
      )}{" "}
    </div>
  );
}

/** Mobile picker: tags + a button that opens the picker sheet (`#dpOv`). */
export function DestTrigger({ p, onOpen }: { p: RegionPurchase; onOpen: () => void }) {
  const tx = useT();
  // Square corners once the tags wrap to a second line, as on desktop and in
  // the design (.dp-box.is-multi) (vande-0612 #046 C29).
  const box = useRef<HTMLDivElement>(null);
  const [multi, setMulti] = useState(false);
  useEffect(() => {
    const b = box.current;
    if (!b || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setMulti(b.offsetHeight > parseFloat(getComputedStyle(b).minHeight) + 6));
    ro.observe(b);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="dp" id="destPick">
      {" "}
      <div
        className={`dp-box${multi ? " is-multi" : ""}`}
        ref={box}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest(".dp-tag,.dp-trig,.dp-clr")) onOpen();
        }}
      >
        <Ic name="ic-search" w={16} />
        <Tags p={p} />
        <button className="dp-trig" type="button" id="dpTrig" aria-haspopup="dialog" onClick={onOpen}>
          {p.picked.length ? tx("Thêm nước") : tx("Bạn sẽ đến nước nào?")}
        </button>
        <button className="dp-clr" type="button" id="dpClear" aria-label={tx("Xóa hết nước đã chọn")} hidden={!p.picked.length} onClick={p.clearPicked}>{tx("Xóa hết")}</button>
      </div>{" "}
    </div>
  );
}

export function PickerSheet({ p, open, onClose }: { p: RegionPurchase; open: boolean; onClose: () => void }) {
  const tx = useT();
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  const fit = p.fit;
  return (
    <Overlay id="dpOv" open={open} onClose={onClose}>
      <div className="modal" role="dialog" aria-labelledby="dpTitle" aria-modal="true">
        <div className="modal-hd">
          <div className="modal-top">
            <div>
              <div className="modal-title modal-title--sm" id="dpTitle">{tx("Bạn sẽ đến nước nào?")}</div>
              <p className="modal-desc">{tx("Chọn một hoặc nhiều nước — gói rẻ nhất phủ đủ được chọn sẵn.")}</p>
            </div>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>
          <div className="search dp-search">
            <Ic name="ic-search" w={16} />
            <input
              aria-label={tx("Tìm nước")}
              autoComplete="off"
              placeholder={tx("Tìm tên nước…")}
              type="search"
              id="dpInput"
              aria-autocomplete="list"
              aria-controls="dpList"
              aria-expanded="true"
              className="dp-in"
              role="combobox"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="search-clr" type="button" id="dpX" aria-label={tx("Xoá chữ đang tìm")} hidden={!query} onClick={() => setQuery("")}>
              <Ic name="ic-close" w={14} />
            </button>
          </div>
        </div>
        <div className="modal-body" tabIndex={0}>
          <CountryOptions p={p} query={query} activeIdx={-1} sheet />
        </div>
        <div className="modal-ft">
          <p className={`dp-sum${p.picked.length ? (fit !== null ? " is-ok" : " is-warn") : ""}`} id="dpSum" aria-live="polite">
            {p.picked.length ? (
              fit !== null ? (
                <>
                  <Ic name="ic-check-circle" w={14} />
                  <span>{tx("Gói")}{" "}<b>{count(p, fit)}{" "}{tx("nước")}</b>{" "}{tx("phủ đủ")}{" "}{p.picked.length}{" "}{tx("nước bạn chọn")}</span>
                </>
              ) : (
                <>
                  <Ic name="ic-warning" w={14} />
                  <span>{tx("Chưa có gói phủ đủ các nước này")}</span>
                </>
              )
            ) : (
              tx("Chọn nước để được gợi ý gói rẻ nhất.")
            )}
          </p>
          <button className="btn btn-block btn-dark" type="button" data-close="">{tx("Xong")}</button>
        </div>
      </div>
    </Overlay>
  );
}

/** The verdict under the picker (design's `j()` → `#destRes`). */
export function DestRes({ p }: { p: RegionPurchase }) {
  const tx = useT();
  const n = p.picked;
  if (!n.length) return <p className="dest-res" id="destRes" aria-live="polite" hidden role="status" />;
  const cur = p.active;
  const fit = p.fit;
  const missing = n.filter((c) => !p.codes.includes(c));
  const names = (list: string[]) => joinVi(list.map(p.nameOf), p.lang);
  const go = (i: number, text: string) => (
    <button type="button" className="res-go" onClick={() => p.setActive(i)}>
      {text}
      <Ic name="ic-chev-right" w={12} />
    </button>
  );
  const line = (icon: string, body: ReactNode) => (
    <span className="res-t">
      <Ic name={`ic-${icon}`} w={14} />
      <span>{body}</span>
    </span>
  );
  const priceRatio = (a: number, b: number) => {
    const pa = Number(p.members[a].fromPrice);
    const pb = Number(p.members[b].fromPrice);
    return pa > 0 && pb > 0 ? Math.round(100 * (1 - pa / pb)) : 0;
  };
  let body: ReactNode;
  if (missing.length) {
    body = (
      <>
        {line(
          "warning",
          missing.length < 3
            ? tx("Gói {0} nước chưa có {1}", count(p, cur), names(missing))
            : tx("Gói {0} nước thiếu {1}/{2} nước bạn chọn", count(p, cur), missing.length, n.length),
        )}
        {fit !== null && go(fit, tx("Đổi sang gói {0} nước", count(p, fit)))}
      </>
    );
  } else {
    const ok = line(
      "check-circle",
      <>{tx("Gói")}{" "}<strong>{count(p, cur)}{" "}{tx("nước")}</strong>{" "}{tx("phủ đủ")}{" "}{n.length < 3 ? names(n) : tx("cả {0} nước bạn chọn", n.length)}
      </>,
    );
    if (fit !== null && fit !== cur) {
      const save = priceRatio(fit, cur);
      body = (
        <>
          {ok}
          {go(fit, tx("Đổi sang gói {0} nước", count(p, fit)) + (save > 0 ? tx(", rẻ hơn {0}%", save) : ""))}
        </>
      );
    } else {
      const save = cur !== 0 ? priceRatio(cur, 0) : 0;
      body = (
        <>
          {ok}
          {save > 0 && <span className="res-save">{tx("Rẻ hơn")}{" "}{save}{tx("% so với gói")}{" "}{count(p, 0)}{" "}{tx("nước")}</span>}
        </>
      );
    }
  }
  return (
    <p className={`dest-res ${missing.length ? "is-warn" : "is-ok"}`} id="destRes" aria-live="polite" role="status">
      {body}
    </p>
  );
}

/** Flags of the chosen variant (`#covFlags`), at most `max` then "+N". */
export function CovFlags({ p, max }: { p: RegionPurchase; max: number }) {
  const list = p.member?.destinations ?? [];
  const shown = list.length > max + 1 ? max : list.length;
  return (
    <span className="cov-flags" id="covFlags" aria-hidden="true" data-max={max}>
      {list.slice(0, shown).map((d) => (
        <span className="cov-f" key={d.id}>
          <Flag code={d.countryCode || ""} url={d.flagUrl} w={29} h={22} />
        </span>
      ))}
      {list.length > shown && <span className="cov-more">+{list.length - shown}</span>}
    </span>
  );
}

/* ───────────── step 2: tabs, app filter, plans ───────────── */

export function SegTabs({ p }: { p: RegionPurchase }) {
  const tx = useT();
  // What the chosen trip length shows (vande #089); fixed counts by size.
  const nData = p.tiers.length + p.daily.length + p.unl.length;
  const nCombo = p.combo.length;
  if (!p.hasCombo) return null;
  const tab = (key: "data" | "combo", icon: string, label: string, n: number) => (
    <button
      className="seg-btn"
      type="button"
      id={`tab-${key}`}
      aria-controls={key === "data" ? "paneData" : "paneCombo"}
      aria-selected={p.tab === key}
      tabIndex={p.tab === key ? 0 : -1}
      role="tab"
      onClick={() => p.switchTab(key)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          const next = key === "data" ? "combo" : "data";
          p.switchTab(next);
          document.getElementById(`tab-${next}`)?.focus();
        }
      }}
    >
      <Ic name={icon} w={15} />
      {label}
      <span className="seg-n">
        <span id={key === "data" ? "nData" : "nCombo"}>{n}</span>
        <span className="sr-only">{" "}{tx("gói")}</span>
      </span>
    </button>
  );
  return (
    <div className="seg trip-seg" id="segType" role="tablist" aria-label={tx("Loại gói")}>
      {tab("data", "ic-wifi", tx("Chỉ Data"), nData)} {tab("combo", "ic-phone", tx("Data + Gọi + SMS"), nCombo)}
    </div>
  );
}

export function AppFilter({ p, mobile }: { p: RegionPurchase; mobile?: boolean }) {
  const tx = useT();
  const [ping, setPing] = useState(false);
  const hint = !p.appFilter && p.picked.includes("CN");
  const was = useRef(false);
  useEffect(() => {
    if (hint && !was.current) setPing(true);
    was.current = hint;
  }, [hint]);
  if (!p.showFilter) return null;
  const count = appFilterCount(p.all, p.tripDays, p.tab);
  const of = <b data-testid="app-filter-count">{tx("{0}/{1} gói", count.ok, count.of)}</b>;
  return (
    <button
      className={`af${hint ? " is-hint" : ""}${ping ? " is-ping" : ""}`}
      type="button"
      id="appFilter"
      role="switch"
      aria-checked={p.appFilter}
      aria-describedby="afSub"
      aria-labelledby="afH"
      onClick={() => p.toggleAppFilter(!p.appFilter)}
      onAnimationEnd={() => setPing(false)}
    >
      {/* v46/v40: no icon, the three apps in the title (spec B7.6). */}
      <span className="af-t">
        <span className="af-h" id="afH">{tx("Chỉ hiện gói dùng được TikTok, ChatGPT, Claude")}</span>
        <span className="af-s" id="afSub">
          <span className="af-s1">{of}{" "}{tx("vẫn dùng được ở Trung Quốc.")}</span>
          <span className="af-s2">{tx("Đang hiện")}{" "}{of}{tx(". Tắt để xem tất cả.")}</span>
          {!p.country && <span className="af-s3">{tx("Đến Trung Quốc: bật để xem")}{" "}{of}{" "}{tx("vẫn dùng được.")}</span>}
        </span>
      </span>
      <span className="af-sw" aria-hidden="true" />
    </button>
  );
}

function KycIcon({ show }: { show: boolean }) {
  const tx = useT();
  return show ? (
    <span className="chip-kyc" role="img" aria-label={tx("Cần xác thực danh tính")}>
      <Ic name="ic-passport" w={14} />
    </span>
  ) : null;
}

function PgHead({
  id,
  icon,
  title,
  tip,
  n,
  of,
}: {
  id: string;
  icon: string;
  title: string;
  tip: string;
  n: number;
  of: number | null;
}) {
  const tx = useT();
  return (
    <div className="pg-hd">
      <Ic name={icon} w={14} />
      <h3 className="pg-title" id={id}>
        {title}
      </h3>
      <Tip text={`${title}: ${tip}`} w={14} extra="tip--pg" />
      <span className="pg-line" aria-hidden="true" />
      <span className="pg-count">{of !== null ? tx("{0}/{1} gói", n, of) : tx("{0} gói", n)}</span>
    </div>
  );
}

const TIPS = {
  daily:
    "Mỗi ngày có sẵn một lượng data tốc độ cao; sang ngày mới được cấp lại. Dùng hết trong ngày, tuỳ gói mà mạng ngừng truy cập hoặc hạ tốc độ đến hết ngày.",
  unl: "Không giới hạn dung lượng, mạng không bị cắt. Thẻ “X GB/ngày ∞ Y Mbps”: mỗi ngày có X GB tốc độ cao, dùng hết thì giảm còn Y Mbps. Thẻ “∞ Y Mbps”: luôn dùng ở tốc độ Y.",
  combo: "Gồm data tốc độ cao, phút gọi và tin nhắn SMS, kèm số điện thoại riêng — dùng trong số ngày ghi trên thẻ.",
};


/**
 * What the chosen plan gives (vande #089, design `#planSum` + `#planNote`):
 * "Gói đang chọn | Tổng 1 GB tốc độ cao, dùng 7 ngày. Hết data: có thể nạp thêm.",
 * then whether TikTok and ChatGPT work.
 */
export function PlanNote({ p, mobile }: { p: RegionPurchase; mobile?: boolean }) {
  const tx = useT();
  const lang = useDesignLang();
  if (!p.plan) return null;
  const b = (t: string) => <b>{t}</b>;
  const o = p.opt;
  let text: ReactNode;
  if (o?.kind === "unl") {
    text = o.gb ? (
      <>{b(tx("{0}/ngày", o.gb))}{" "}{tx("tốc độ cao.")}{" "}{tx("Sau đó")}{" "}{b(o.throttle)}{" "}{tx("không giới hạn.")}</>
    ) : o.throttle ? (
      <>{b(tx("Không giới hạn"))}{" "}{tx("dung lượng.")}{" "}{tx("Luôn dùng tốc độ")}{" "}{b(o.throttle)}{speedUse(o.throttle, tx)}.</>
    ) : (
      <>{b(tx("Không giới hạn"))}{" "}{tx("dung lượng.")}{" "}{tx("Luôn ở tốc độ cao nhất 4G/5G.")}</>
    );
  } else if (o?.kind === "daily") {
    text = (
      <>
        {b(dailyLabel(o, lang))}{" "}{tx("tốc độ cao.")}{" "}{tx("Hết data:")}{" "}
        {o.throttle ? <>{tx("hạ xuống")}{" "}{b(o.throttle)}</> : tx("ngừng đến hết ngày")}.
      </>
    );
  } else if (o?.kind === "combo") {
    text = (
      <>
        {tx("Tổng")}{" "}{b(gbLabel(Number(p.plan.dataMb)))}
        {p.plan.call ? <> · {b(tx("{0} phút", p.plan.call))}{" "}{tx("gọi")}</> : null}
        {p.plan.sms ? <> · {b(`${p.plan.sms} SMS`)}</> : null}. {tx("Dùng")}{" "}{b(tx("{0} ngày", p.plan.durationDays))}.
      </>
    );
  } else {
    text = (
      <>{tx("Tổng")}{" "}{b(p.tier?.gb ?? gbLabel(Number(p.plan.dataMb)))}{" "}{tx("tốc độ cao, dùng")}{" "}{b(tx("{0} ngày", p.plan.durationDays))}. {canBuyMoreData(p.plan) ? tx("Hết data: nạp thêm.") : tx("Hết data: không thể nạp thêm.")}</>
    );
  }
  const apps = p.apps;
  return (
    <>
      <div className="plan-sum" id="planSum" aria-live="polite" aria-label={tx("Gói đang chọn")}>
        {mobile ? <Ic name="ic-signal" w={16} /> : <span className="ps-l">{tx("Gói đang chọn")}</span>}
        <span id="planSumT">{text}</span>
      </div>
      {/* The apps line inside the same grey box, icon hung left (spec B7.7, v41+). */}
      {apps !== "unknown" && (
        <div className="plan-note" id="planNote" aria-live="polite">
          <p className="pn-r">
            <span data-a={apps}>
              <Ic name={apps === "all" ? "ic-check-circle" : "ic-info"} w={16} />
              {apps === "notiktok"
                ? tx("Không dùng được TikTok.")
                : apps === "none"
                  ? tx("Không dùng được TikTok, ChatGPT, Claude.")
                  : p.china
                    ? tx("Dùng được Facebook, Google Maps, TikTok, ChatGPT, Claude mà không cần VPN.")
                    : tx("Dùng được TikTok, ChatGPT, Claude.")}
            </span>
            {p.showFilter && apps !== "all" && (
              <button className="pn-go" type="button" id="pnGo" onClick={() => p.toggleAppFilter(true)}>
                {tx("Lọc gói dùng được")}
                <Ic name="ic-chev-right" w={12} />
              </button>
            )}
          </p>
        </div>
      )}
    </>
  );
}

const SPEED_USE: Record<number, string> = {
  1: "đủ nhắn tin, xem bản đồ, lướt web nhẹ",
  2: "lướt web, xem video chất lượng thấp",
  3: "lướt web mượt, xem video chất lượng chuẩn",
  5: "xem video HD, gọi video ổn định",
  10: "xem video Full HD, tải file nhanh",
};
function speedUse(throttle: string, tx: (key: string) => string): string {
  const n = parseFloat(throttle) || 0;
  return /mbps/i.test(throttle) && SPEED_USE[n] ? ` (${tx(SPEED_USE[n])})` : "";
}

export function EkycNote({ p, onOpen, oneLine }: { p: RegionPurchase; onOpen: () => void; oneLine?: boolean }) {
  const tx = useT();
  if (!p.needsKyc || p.need) return null;
  return (
    <button className={`ekyc-note${oneLine ? " ekyc-note--1l" : ""}`} type="button" id="ekycNote" aria-haspopup="dialog" onClick={onOpen}>
      <Ic name="ic-passport" w={18} />
      <span className="ekyc-note-c">
        <span className="ekyc-note-t">{tx("eSIM này cần xác thực danh tính")}{p.kycWhere.length ? tx(" tại ") : ""}
          {p.kycWhere.length > 0 && <span className="ekyc-where">{joinVi(p.kycWhere, p.lang)}</span>}
        </span>
        <span className="ekyc-note-l">{tx("Xem hướng dẫn")}<Ic name="ic-chev-right" w={12} />
        </span>
      </span>
    </button>
  );
}

/** Step 2 body: the data pane (fixed / daily / unlimited) and the combo pane. */
export function PlanPanes({
  p,
  onEkyc,
  mobile,
  plansRef,
}: {
  p: RegionPurchase;
  onEkyc: () => void;
  mobile?: boolean;
  plansRef?: React.Ref<HTMLDivElement>;
}) {
  const tx = useT();
  const lang = useDesignLang();
  const filtered = p.appFilter && p.showFilter;
  const allCount = (list: Plan[]) => (filtered ? list.length : null);
  const kycHere = p.kycWhere.length > 0;
  const days = p.days;
  const noteIn = (where: "fixed" | "daily" | "unl" | "combo") =>
    (p.sel?.kind === where || (where === "fixed" && p.sel?.kind === "fixed")) ? (
      <>
        <PlanNote p={p} mobile={mobile} />
        <EkycNote p={p} onOpen={onEkyc} oneLine={mobile} />
      </>
    ) : null;

  const chip = (o: Opt, label: ReactNode) => {
    const plan = planForDays(o, days);
    const selected = p.opt?.key === o.key;
    return (
      <span
        key={o.key}
        className="chip"
        id={o.key}
        role="radio"
        aria-checked={selected}
        tabIndex={selected ? 0 : -1}
        onClick={() => p.selectOpt(o)}
      >
        {label}{" "}
        {o.viettel ? <span className="vt-badge">Viettel</span> : <Pbi b={badgeFor(plan) ?? badgeFor(o.plans.find((x) => badgeFor(x)))} />}
        <KycIcon show={kycHere && o.plans.some((x) => x.isKyc)} />
      </span>
    );
  };

  const pickFromKeys = (el: HTMLElement) => {
    const t = p.tiers.find((x) => x.key === el.id);
    if (t) return p.selectTier(t);
    const o = [...p.daily, ...p.unl, ...p.combo].find((x) => x.key === el.id);
    if (o) p.selectOpt(o);
  };

  return (
    <div id="plans" role="radiogroup" aria-labelledby="step1" ref={plansRef} onKeyDown={(e) => radioKeys(e, pickFromKeys)}>
      {" "}
      <div id="paneData" role="tabpanel" aria-labelledby="tab-data" hidden={p.tab !== "data"}>
        {p.tiers.length > 0 && (
          <div className="pg pg--scroll" role="group" aria-labelledby="pgd1">
            <PgHead
              id="pgd1"
              icon="ic-calendar"
              title={tx("Gói cố định")}
              tip={tx("Số GB là tổng dung lượng dùng cho cả gói, không chia theo ngày. Hiển thị gói đúng {0} ngày; nếu chưa có, hiển thị gói gần nhất có hạn dài hơn.", p.tripDays)}
              n={p.tiers.length}
              of={null}
            />{" "}
            {/* One chip per size, for exactly the trip (vande #089, vande-0411 #063). */}
            <div className="chip-grid" role="radiogroup" aria-label={tx("Gói cố định")}>
              {p.tiers.map((t) => {
                const on = p.tier?.key === t.key;
                const plan = t.plans[0];
                return (
                  <span
                    key={t.key}
                    className="chip"
                    id={t.key}
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => p.selectTier(t)}
                  >
                    {t.gb}{" "}<span className="chip-sub">{tx("– {0} ngày", plan.durationDays)}</span>{" "}
                    <Pbi b={badgeFor(plan) ?? t.badge} />
                    <KycIcon show={kycHere && !!plan.isKyc} />
                  </span>
                );
              })}
            </div>
            {noteIn("fixed")}
          </div>
        )}
        {p.daily.length > 0 && (
          <div className="pg pg--scroll" role="group" aria-labelledby="pgd2">
            <PgHead id="pgd2" icon="ic-clock" title={tx("Gói theo ngày")} tip={tx(TIPS.daily)} n={p.daily.length} of={null} />{" "}
            <div className="chip-grid">{p.daily.map((o) => chip(o, dailyLabel(o, lang)))}</div>
            {noteIn("daily")}
          </div>
        )}
        {p.unl.length > 0 && (
          <div className="pg pg--scroll" role="group" aria-labelledby="pgd3">
            <PgHead id="pgd3" icon="ic-infinity" title={tx("Gói không giới hạn")} tip={tx(TIPS.unl)} n={p.unl.length} of={null} />{" "}
            <div className="chip-grid">
              {p.unl.map((o) =>
                chip(
                  o,
                  o.gb ? (
                    <>
                      {o.gb}{tx("/ngày")}{" "}
                      <span className="chip-sub">
                        <Ic name="ic-infinity" w={14} />
                        {o.throttle}
                      </span>
                    </>
                  ) : (
                    <>
                      <Ic name="ic-infinity" w={14} />
                      {o.throttle || tx("Tốc độ cao")}
                    </>
                  ),
                ),
              )}
            </div>
            {noteIn("unl")}
          </div>
        )}
        {p.tiers.length + p.daily.length + p.unl.length === 0 && !p.isLoading && (
          <p className="pk-empty">{tx("Chưa có gói nào phù hợp với {0} ngày — thử số ngày khác hoặc tắt bộ lọc.", p.tripDays)}</p>
        )}
      </div>{" "}
      <div id="paneCombo" role="tabpanel" aria-labelledby="tab-combo" hidden={p.tab !== "combo"}>
        {p.combo.length > 0 && (
          <div className="pg pg--scroll" role="group" aria-labelledby="pgc1">
            <PgHead id="pgc1" icon="ic-phone" title={tx("Gói Data + Gọi + SMS")} tip={tx(TIPS.combo)} n={p.combo.length} of={null} />{" "}
            <div className="chip-grid">{p.combo.map((o) => chip(o, comboLabel(o.plans[0], p.lang)))}</div>
            {noteIn("combo")}
          </div>
        )}
        {p.combo.length === 0 && !p.isLoading && (
          <p className="pk-empty">{tx("Chưa có gói nào phù hợp với {0} ngày — thử số ngày khác hoặc tắt bộ lọc.", p.tripDays)}</p>
        )}
      </div>
    </div>
  );
}

/* ───────────── trip length (vande #089) ───────────── */

const TRIP_CHIPS_DESKTOP = [1, 3, 5, 7, 10, 15, 20, 30];
const TRIP_CHIPS_MOBILE = [1, 2, 3, 5, 7, 10, 15, 20, 30];

/**
 * "Bạn đi … mấy ngày?" (design `.trip-row`): − / + jump between the days the
 * destination sells, the number can be typed, quick chips and the calendar.
 * A number it does not sell snaps to one it does, with a note (`.trip-warn`).
 */
export function TripDays({ p, mobile, onCal }: { p: RegionPurchase; mobile?: boolean; onCal: () => void }) {
  const tx = useT();
  const [draft, setDraft] = useState(String(p.tripDays));
  useEffect(() => setDraft(String(p.tripDays)), [p.tripDays]);
  const valid = p.validDays;
  const prev = [...valid].reverse().find((d) => d < p.tripDays);
  const next = valid.find((d) => d > p.tripDays);
  const chips = (mobile ? TRIP_CHIPS_MOBILE : TRIP_CHIPS_DESKTOP).filter((d) => !valid.length || valid.includes(d));
  const onChip = chips.includes(p.tripDays);
  const commit = () => {
    const n = parseInt(draft, 10);
    if (Number.isFinite(n) && n > 0) p.setDays(n);
    else setDraft(String(p.tripDays));
  };
  const w = p.warning;
  return (
    <>
      <div className="trip-row">
        {mobile && (
          <span className="trip-lbl" id="tripLbl">{tx("Chọn số ngày dùng")}</span>
        )}
        <div className="trip-sel" role="group" {...(mobile ? { "aria-labelledby": "tripLbl" } : { "aria-label": tx("Số ngày") })}>
          <button className="qty-btn" type="button" id="tripMinus" aria-label={tx("Giảm 1 ngày")} disabled={prev == null} onClick={() => prev != null && p.setDays(prev)}>
            −
          </button>
          <label className="trip-val">
            <input
              aria-label={tx("Số ngày dùng eSIM")}
              id="tripIn"
              className="trip-in"
              inputMode="numeric"
              maxLength={3}
              // As wide as its digits: Safari has no field-sizing, and its 1ch
              // fallback let "25" run into "ngày" (vande-0612 #046 C29).
              style={{ width: `calc(${Math.max(1, String(draft).length)}ch + 1px)` }}
              value={draft}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commit();
                  e.currentTarget.blur();
                }
              }}
            />
            <span>{tx("ngày")}</span>
          </label>
          <button className="qty-btn" type="button" id="tripPlus" aria-label={tx("Tăng 1 ngày")} disabled={next == null} onClick={() => next != null && p.setDays(next)}>
            +
          </button>
        </div>
        <div className="day-chips" id="dayChips" role="group" aria-label={tx("Chọn nhanh số ngày")}>
          {chips.map((d) => (
            <button key={d} className="day-chip" type="button" aria-label={tx("{0} ngày", d)} aria-pressed={p.tripDays === d} data-days={d} onClick={() => p.setDays(d)}>
              {d}
            </button>
          ))}
          <button className="day-chip day-chip--cal" type="button" aria-pressed={!onChip} aria-haspopup="dialog" data-cal="" onClick={onCal}>
            <Ic name="ic-calendar" w={14} />
            <span className="day-chip-t">{onChip ? tx("Lịch") : mobile ? String(p.tripDays) : tx("{0} ngày", p.tripDays)}</span>
          </button>
        </div>
      </div>
      {w && (
        <div className="alert alert--warning alert--sm trip-warn" id="tripWarn" role="status">
          <Ic name="ic-info" w={15} />
          <span>
            {w.kind === "over" ? (
              tx("Chuyến {0} ngày dài hơn gói tối đa ({1} ngày) tại điểm đến này. Đã chọn {1} ngày — nếu cần dùng lâu hơn, bạn có thể mua thêm eSIM (tăng số lượng ở bước cuối).", w.requested, w.max)
            ) : (
              <>
                {tx("Điểm đến này chưa có gói đúng {0} ngày — đã chọn số ngày gần nhất có gói:", w.requested)}{" "}
                <b>{tx("{0} ngày", w.chosen)}</b>.
              </>
            )}
          </span>
        </div>
      )}
    </>
  );
}


/* ───────────── calendar (#calOv) — the design's rangeCalendar ───────────── */

const MONTHS = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"];
const dmy = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

export function CalendarModal({ p, open, onClose }: { p: RegionPurchase; open: boolean; onClose: () => void }) {
  const vnd = useVnd();
  const tx = useT();
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  useEffect(() => {
    if (!open) return;
    setStart(null);
    setEnd(null);
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  }, [open, today]);
  const same = (a: Date | null, b: Date | null) => !!a && !!b && a.getTime() === b.getTime();
  const days = start && end ? Math.round((end.getTime() - start.getTime()) / 864e5) + 1 : start ? 1 : 0;
  const click = (d: Date) => {
    if (!start || end) {
      setStart(d);
      setEnd(null);
    } else if (d < start) {
      setEnd(start);
      setStart(d);
    } else setEnd(d);
  };
  const opt = p.opt;
  const plan = opt ? planForDays(opt, days || 1) : null;
  const tot = plan && days ? priceOf(plan, days).price * p.quantity : 0;
  const perDayPrice = plan ? priceOf(plan, 1).price : 0;
  const range = start && end && !same(start, end);

  const monthGrid = (n: number) => {
    const first = new Date(month.getFullYear(), month.getMonth() + n, 1);
    const y = first.getFullYear();
    const m = first.getMonth();
    const len = new Date(y, m + 1, 0).getDate();
    const cells: ReactNode[] = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(<span key={`e${i}`} />);
    for (let d = 1; d <= len; d++) {
      const t = new Date(y, m, d);
      const past = t < today;
      let cls = "cday";
      if (!past) {
        if (same(t, today)) cls += " today";
        if (same(t, start)) cls += " sel-s" + (range ? " has-e" : "");
        if (same(t, end)) cls += " sel-e" + (range ? " has-s" : "");
        if (range && t > start! && t < end!) cls += " in-range";
      }
      const pressed = same(t, start) || same(t, end);
      cells.push(
        <button
          key={d}
          type="button"
          className={cls}
          disabled={past}
          aria-label={`${d} ${tx(MONTHS[m])} ${y}`}
          aria-pressed={pressed || undefined}
          onClick={() => click(t)}
        >
          <span>{d}</span>
        </button>,
      );
    }
    return (
      <div className="cal-month" data-idx={n} key={n}>
        <div className="cal-hd">
          <span className="cal-title">
            {tx(MONTHS[m])}{tx("năm") ? ` ${tx("năm")} ` : " "}{y}
          </span>
        </div>
        <div className="cal-dh">
          {["CN", "T2", "T3", "T4", "T5", "T6", "T7"].map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <div className="cal-grid">{cells}</div>
      </div>
    );
  };
  const net = (() => {
    if (!tot || !p.voucher) return null;
    const pct = p.voucher.discountPercent;
    const off = Math.min(Math.round((tot * pct) / 100), p.voucherMax ?? Infinity);
    return tot - off;
  })();

  return (
    <Overlay id="calOv" open={open} onClose={onClose}>
      <div className="modal modal--xl" role="dialog" aria-labelledby="calTitle" aria-modal="true">
        <div className="modal-hd">
          <div className="modal-top">
            <div className="modal-title modal-title--sm" id="calTitle">{tx("Chọn ngày đi và ngày về")}</div>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>
          <div className="cal-tip">
            <Ic name="ic-info" w={15} />
            <span>{tx("Số ngày được tính cả ngày đi và ngày về. Gói chỉ bắt đầu tính khi eSIM kết nối mạng tại điểm đến.")}</span>
          </div>
        </div>
        <div className="cal-body" id="cal">
          <button
            className="cal-nav cal-nav--prev"
            type="button"
            aria-label={tx("Tháng trước")}
            disabled={month <= new Date(today.getFullYear(), today.getMonth(), 1)}
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          >
            <Ic name="ic-chev-left" w={18} />
          </button>
          <button
            className="cal-nav cal-nav--next"
            type="button"
            aria-label={tx("Tháng sau")}
            onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          >
            <Ic name="ic-chev-right" w={18} />
          </button>
          {monthGrid(0)}
          <div className="cal-divider" />
          {monthGrid(1)}
        </div>
        <div className="modal-ft modal-ft--row">
          <div className="cal-info">
            <div className="cal-info-plan" id="calPlan">
              {end && start ? (
                <>{tx("Chuyến đi")}{" "}{days}{" "}{tx("ngày")}<span className="cal-dot"> &ensp;·&ensp; </span>
                  <span className="cal-rng">{tx("Từ")}{" "}{dmy(start)} – {dmy(end)}
                  </span>
                </>
              ) : start ? (
                tx("Chọn ngày về")
              ) : (
                tx("Chọn ngày đi")
              )}
            </div>
            <div className="cal-info-price" id="calPrice">
              {end && tot ? (
                <>{tx("Tổng:")}{" "}<b>{vnd(tot)}</b> ({days}{" "}{tx("ngày ×")}{" "}{vnd(perDayPrice)}{tx("/ngày ×")}{" "}{p.quantity} eSIM)
                </>
              ) : null}
            </div>
            <div className="cal-info-net" id="calNet" hidden={!end || net === null || net === tot}>
              <Ic name="ic-ticket" w={13} />{tx("Giá sau voucher:")}{" "}<b>{net !== null ? vnd(net) : ""}</b>
            </div>
          </div>
          <button
            className="btn btn-primary btn-md"
            type="button"
            id="calOk"
            disabled={!end}
            onClick={() => {
              if (end && days) p.setDays(days);
              onClose();
            }}
          >{tx("Xác nhận")}</button>
        </div>
      </div>
    </Overlay>
  );
}

/* ───────────── left column rows ───────────── */

const yes = (t: ReactNode) => (
  <span className="v-yes">
    <Ic name="ic-yes" w={16} />
    {t}
  </span>
);
const no = (t: ReactNode) => (
  <span className="v-no">
    <Ic name="ic-no" w={16} />
    {t}
  </span>
);

/** Networks of the plan, as many as fit on one line, then "+N nhà mạng". */
function Nets({ plan, onMore }: { plan: Plan | null; onMore: () => void }) {
  const tx = useT();
  const lang = useDesignLang();
  // A Vietnamese carrier's own stock: one line, as its import file writes it,
  // "Viettel 5G – Hạ tầng Viettel" (vande-0612 #019). A supplier's plan lists
  // the carriers it roams on.
  const own = plan?.isLocalInventory ? carrierNetworkLine(plan, lang) : null;
  const nets = own
    ? [own]
    : (plan?.operatorName ?? "")
        .split(/[,;/]/)
        .map((s) => s.trim())
        .filter(Boolean);
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(2);
  const [long, setLong] = useState(true);
  useEffect(() => {
    // The design tries 2 names with "+N nhà mạng", then 1, then 1 with "+N".
    setShown(2);
    setLong(true);
  }, [plan?.id]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !el.offsetParent) return;
    const kids = Array.from(el.children) as HTMLElement[];
    const row = el.closest(".sr")?.querySelector<HTMLElement>(".sl");
    const lh = row ? parseFloat(getComputedStyle(row).lineHeight) || 20 : 20;
    const fits =
      kids.every((k) => k.offsetTop === kids[0].offsetTop) && (!row || row.offsetHeight < lh * 1.5) && el.scrollWidth <= el.clientWidth + 1;
    if (fits) return;
    if (shown === 2) setShown(1);
    else if (long) setLong(false);
  }, [shown, long, plan?.id]);
  if (!nets.length) return null;
  const rest = nets.length - shown;
  return (
    <div className="sr sr--nets">
      <span className="sl">{tx("Nhà mạng hỗ trợ")}</span>
      <div className="nets" id="specNets" ref={ref}>
        {nets.slice(0, shown).map((n) => (
          <span className="net" key={n}>
            {n}
          </span>
        ))}
        {rest > 0 && (
          <button type="button" className="net net--more" onClick={onMore} aria-label={long ? undefined : tx("Xem thêm {0} nhà mạng", rest)}>
            +{rest}
            {long ? tx(" nhà mạng") : ""}
          </button>
        )}
      </div>
    </div>
  );
}

export function FeatureRows({ p, onEkyc, onCountries }: { p: RegionPurchase; onEkyc: () => void; onCountries: () => void }) {
  const tx = useT();
  const lang = useDesignLang();
  const [open, setOpen] = useState(false);
  const plan = p.plan;
  const voice = planVoiceInfo(plan);
  const o = p.opt;
  const hotspot = !plan
    ? ""
    : !plan.hotSpot && !plan.hotSpotAllow
      ? null
      : p.tier
        ? tx("Tổng {0}", p.tier.gb) + (p.need ? "" : tx(" – {0} ngày", plan.durationDays))
        : o?.kind === "combo"
          ? tx("Có")
          : o && !o.gb
            ? tx("Không giới hạn")
            : o?.kind === "daily"
              ? dailyLabel(o, lang)
              : tx("{0}/ngày", o?.gb);
  return (
    <>
      <Nets plan={plan} onMore={onCountries} />{" "}
      <div className="sr">
        <span className="sl">{tx("Chia sẻ kết nối / Hotspot")}</span>
        {hotspot ? (
          <span className="pill pill--info">
            <Ic name="ic-wifi" w={13} />
            <span id="specHotspot">{hotspot}</span>
          </span>
        ) : (
          <span id="specHotspot">{no(tx("Không"))}</span>
        )}
      </div>{" "}
      <div className="sr">
        <span className="sl">{tx("Gọi & Nhắn tin")}</span>
        <span id="specCalls">
          {voice.hasVoice && plan ? yes([plan.call ? tx("{0} phút gọi", plan.call) : null, plan.sms ? `${plan.sms} SMS` : null].filter(Boolean).join(" · ") || tx("Có")) : no(tx("Không"))}
        </span>
      </div>{" "}
      <div className="sr">
        <span className="sl">{tx("Số điện thoại")}</span>
        <span id="specNumber">{voice.hasVoice ? yes(tx("Có")) : no(tx("Không"))}</span>
      </div>{" "}
      <div className="sr">
        <span className="sl">{tx("Nạp thêm dữ liệu (Topup)")}</span>
        {plan && !canBuyMoreData(plan) ? no(tx("Không")) : yes(tx("Có"))}
      </div>{" "}
      <div className="sr">
        <span className="sl">{tx("Xác thực danh tính")}</span>
        <span id="specEkyc">
          {p.needsKyc ? (
            <button type="button" className="pill pill--danger pill--sm" aria-haspopup="dialog" onClick={onEkyc}>
              {p.kycWhere.length ? tx("Bắt buộc tại {0} điểm đến", p.kycWhere.length) : tx("Bắt buộc")}
            </button>
          ) : (
            yes(tx("Không cần"))
          )}
        </span>
      </div>
      {p.needsKyc && !p.need && (
        <div className="ekyc-banner" id="ekycBanner">
          {" "}
          <button className="ekyc-banner-hd" type="button" aria-expanded={open} aria-controls="ekycBannerBody" onClick={() => setOpen(!open)}>
            {" "}
            <span className="ekyc-banner-icon">
              <Ic name="ic-passport" w={16} />
            </span>{" "}
            <span className="ekyc-banner-title">{tx("Gói này cần xác thực danh tính")}{p.kycWhere.length ? tx(" tại ") : ""}
              <span className="ekyc-where">{joinVi(p.kycWhere, p.lang)}</span>
            </span>{" "}
            <span className="ekyc-banner-toggle">
              <Ic name="ic-chev-down" w={14} />
            </span>{" "}
          </button>{" "}
          <div className="ekyc-banner-body" id="ekycBannerBody" hidden={!open}>
            <ol className="ekyc-steps">
              <li className="ekyc-step">
                <span className="ekyc-step-num">1</span>
                <span>{tx("Mua eSIM & nhận mã QR qua email.")}</span>
              </li>
              <li className="ekyc-step">
                <span className="ekyc-step-num">2</span>
                <span>{tx("Quét mã QR để cài đặt vào thiết bị.")}</span>
              </li>
              <li className="ekyc-step">
                <span className="ekyc-step-num">3</span>
                <span>
                  <strong>{tx("Hoàn tất xác thực danh tính")}</strong>{" "}{tx("(Hộ chiếu) → Bắt đầu sử dụng.")}</span>
              </li>
            </ol>
            <button className="btn btn-block btn-danger btn-sm" type="button" onClick={onEkyc}>
              <Ic name="ic-file" w={15} />{tx("Xem hướng dẫn đăng ký chi tiết")}<Ic name="ic-chev-right" w={13} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function DeliveryRows({ plan }: { plan: Plan | null }) {
  const tx = useT();
  const deadline = plan?.activationDeadline ? formatActivationDate(plan.activationDeadline) : null;
  const lang = useDesignLang();
  const reset = dailyResetText(plan, lang);
  const start = validityStartText(plan, lang);
  const refundable = refundRule(plan) === "fast-if-unactivated";
  return (
    <>
      <div className="sr">
        <span className="sl">{tx("Thời gian nhận eSIM")}</span>
        <span className="pill pill--sm dlv-pill pill--success">
          <Ic name="ic-bolt" w={12} />{tx("Nhận ngay lập tức qua email")}</span>
      </div>{" "}
      <div className="sr">
        <span className="sl">{tx("Thời hạn kích hoạt")}</span>
        {deadline ? (
          // What happens after that day, in grey under it (vande-0612 #029).
          <span className="sv-2">
            <span className="sv-text">{tx("Trước ngày")}{" "}<strong id="activateBy">{deadline}</strong>
            </span>
            <small data-testid="activate-after">
              {plan?.isDomesticEsim ? tx("Sau đó eSIM sẽ KHÔNG thể kích hoạt.") : tx("Sau đó eSIM sẽ tự động được kích hoạt.")}
            </small>
          </span>
        ) : (
          <span className="sv-text">{tx("Theo quy định của nhà cung cấp (ghi trong email nhận eSIM)")}</span>
        )}
      </div>{" "}
      {start && (
        <div className="sr" data-testid="plan-validity-start">
          <span className="sl">{start.title}</span>
          {/* Wraps beside its label instead of squeezing it (vande-0612 #046 C27). */}
          <span className="sv-2 sv-wrap">
            <b>{start.value}</b>
            <small>{start.note}</small>
          </span>
        </div>
      )}{" "}
      {reset && (
        <div className="sr">
          <span className="sl">{tx("Giờ làm mới mỗi ngày")}</span>
          {/* The exact sentence the ticket asks for (vande #033), not a short
              form: when the data comes back is what customers ask about. */}
          <span className="sv-text sv-wrap" id="cycleTxt">
            {reset}
          </span>
        </div>
      )}{" "}
      <div className="sr">
        <span className="sl">{tx("Hướng dẫn hoàn tiền")}</span>
        <span className="sv-2">
          {refundable ? (
            <>
              <b>{tx("Hoàn tiền nhanh")}</b>
              <small>{tx("nếu eSIM chưa kích hoạt")}</small>
            </>
          ) : (
            <>
              <b>{tx("Không hỗ trợ hoàn tiền")}</b>
              <small>{tx("theo chính sách nhà cung cấp")}</small>
            </>
          )}
        </span>
      </div>
    </>
  );
}

/* ───────────── modals ───────────── */

/** "Quốc gia & nhà mạng" (#ctrOv): the chosen variant's countries. */
export function CountriesModal({ p, open, onClose }: { p: RegionPurchase; open: boolean; onClose: () => void }) {
  const tx = useT();
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open) setQ("");
  }, [open]);
  const list: Destination[] = p.member?.destinations ?? [];
  const nets = (p.plan?.operatorName ?? "").trim();
  const shown = list.filter((d) => !q.trim() || fold(nameOf(d, p.lang)).includes(fold(q.trim())));
  // Above "Chi tiết gói", which opens it from "+N nhà mạng" (vande-0612 #046 C29).
  return (
    <Overlay id="ctrOv" open={open} onClose={onClose} top>
      <div className="modal modal--md" role="dialog" aria-labelledby="ctrTitle" aria-modal="true">
        <div className="modal-hd">
          <div className="modal-top">
            <div>
              <div className="modal-title modal-title--sm" id="ctrTitle">{tx("Quốc gia & nhà mạng")}</div>
              <p className="modal-desc">
                <span id="ctrDesc">{list.length}</span>{" "}{tx("điểm đến tại")}{" "}{p.regionName}{" "}{tx("được hỗ trợ")}</p>
            </div>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>
          <div className="search">
            <Ic name="ic-search" w={16} />
            <input aria-label={tx("Tìm quốc gia")} autoComplete="off" placeholder={tx("Tìm quốc gia…")} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="search-clr" type="button" aria-label={tx("Xoá tìm kiếm")} hidden={!q} onClick={() => setQ("")}>
              <Ic name="ic-close" w={14} />
            </button>
          </div>
        </div>
        <div className="modal-body" tabIndex={0}>
          <ul className="ctr-list" id="ctrList">
            {shown.map((d) => (
              <li className="ctr-item" key={d.id} data-code={d.countryCode?.toLowerCase()}>
                <Flag code={d.countryCode || ""} url={d.flagUrl} w={32} h={24} />
                <div>
                  <div className="ctr-name">{nameOf(d, p.lang)}</div>
                </div>
              </li>
            ))}
          </ul>
          <div className="ctr-empty" id="ctrEmpty" hidden={shown.length > 0}>
            <Ic name="ic-search" w={28} />
            <p>{tx("Không tìm thấy kết quả phù hợp.")}</p>
          </div>
        </div>
        <div className="modal-ft">
          <p className="modal-note">{nets ? tx("Nhà mạng của gói đang chọn: {0}.", nets) : tx("* Gói có icon hộ chiếu đỏ cần xác thực danh tính (ảnh hộ chiếu) khi dùng tại điểm đến tương ứng.")}</p>
        </div>
      </div>
    </Overlay>
  );
}

/** A destination's name in the page language (vande #029). */
function nameOf(d: Destination, lang: string): string {
  return lang === "vi" ? d.titleVi || d.title || d.name : d.title || d.name;
}

const KYC_LINKS: Record<string, { name: string; region: string }> = {
  TW: { name: "Đài Loan", region: "tw" },
  HK: { name: "Hồng Kông", region: "hk" },
  MO: { name: "Macau", region: "hkmo" },
};

/** "Xác thực danh tính để dùng eSIM" (#ekycOv). */
export function EkycModal({ p, open, onClose, lang }: { p: RegionPurchase; open: boolean; onClose: () => void; lang: string }) {
  const tx = useT();
  const guide = (region: string) => `${lang === "vi" ? "" : `/${lang}`}/kyc-guide?region=${region}`;
  return (
    <Overlay id="ekycOv" open={open} onClose={onClose} top>
      <div className="modal modal--kyc" role="dialog" aria-labelledby="ekycTitle" aria-modal="true">
        {/* v46/v40 (spec B9.4): title and close only; neutral colours. */}
        <div className="modal-hd modal-hd--kyc">
          <div className="modal-top">
            <div className="modal-title modal-title--sm" id="ekycTitle">{tx("Xác thực danh tính (eKYC)")}</div>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>
        </div>
        <div className="modal-body kyc-body">
          <div className="section-lbl">{tx("Cách xác thực")}</div>
          <p className="kyc-lead">{tx("Một số điểm đến yêu cầu xác minh danh tính để kích hoạt eSIM. Thủ tục gồm 3 bước:")}</p>
          <ol className="kyc-steps">
            <li>
              <span>{tx("Mua eSIM và nhận mã QR qua email.")}</span>
            </li>
            <li>
              <span>{tx("Quét mã QR để cài eSIM vào điện thoại")}{" "}<b>{tx("trước")}</b>.</span>
            </li>
            <li>
              <span>{tx("Xác thực danh tính bằng hộ chiếu trên trang web của nhà mạng,")}{" "}<b>{tx("bất cứ lúc nào")}</b>{" "}{tx("sau khi nhận eSIM, không cần chờ tới điểm đến.")}</span>
            </li>
          </ol>
          <p className="kyc-lead">{tx("eSIM chỉ dùng được sau khi xác thực xong.")}</p>
          <ul className="kyc-facts" aria-label={tx("Thông tin nhanh")}>
            {[
              ["ic-clock", "3–5 phút", "để hoàn tất"],
              ["ic-check-circle", "Miễn phí", "không thu thêm"],
              ["ic-headset", "Hỗ trợ 24/7", "qua chat, email"],
            ].map(([ic, b, t]) => (
              <li key={ic}>
                <Ic name={ic} w={16} />
                <b>{tx(b)}</b>
                <span>{tx(t)}</span>
              </li>
            ))}
          </ul>
          <div className="section-lbl">{tx("Điểm đến bắt buộc xác thực")}</div>
          <p className="kyc-skip">{tx("Không dùng eSIM tại các điểm đến này thì không cần xác thực.")}</p>
          <div className="opt-grid">
            {Object.entries(KYC_LINKS).map(([code, k]) => (
              <a
                key={code}
                href={guide(k.region)}
                className="opt-card opt-card--link"
                rel="noopener"
                target="_blank"
                data-code={code.toLowerCase()}
                data-out={!p.codes.includes(code) || undefined}
              >
                <span className="opt-ico">
                  <Flag code={code} w={44} h={33} />
                </span>
                <span className="opt-name">{tx(k.name)}</span>
                <span className="opt-link">{tx("Xem hướng dẫn")}{" "}<Ic name="ic-chev-right" w={12} />
                </span>
                <span className="sr-only">{" "}{tx("(mở trang hướng dẫn trong tab mới)")}</span>
              </a>
            ))}
          </div>
          <div className="acc acc--line">
            <div className="acc-title">{tx("Câu hỏi thường gặp")}</div>
            {[
              [
                tx("Thông tin của tôi có được bảo mật không?"),
                tx("Hoàn toàn. Dữ liệu được mã hoá đầu cuối và chỉ dùng để đáp ứng yêu cầu pháp lý. esim.vn không lưu trữ hay chia sẻ thông tin với bên thứ ba."),
              ],
              [tx("Tôi có thể dùng hộ chiếu nước ngoài không?"), tx("Có. Hệ thống chấp nhận hộ chiếu quốc tế còn hiệu lực. Chỉ cần chụp trang thông tin cá nhân rõ nét, đủ ánh sáng.")],
              [
                tx("Nếu xác thực thất bại, tôi phải làm gì?"),
                tx("Bạn có thể thử lại tối đa 3 lần. Nếu vẫn thất bại, liên hệ hỗ trợ 24/7 qua chat trong ứng dụng hoặc email hotro@esim.com.vn."),
              ],
              [
                tx("Xác thực mất bao lâu để được duyệt?"),
                tx("Thông thường hệ thống xử lý trong vài phút. Sau khi được duyệt, bạn sẽ nhận thông báo qua email hoặc SMS và sử dụng eSIM ngay."),
              ],
            ].map(([q, a]) => (
              <AccItem
                key={q}
                q={
                  <>
                    {q}
                    <Ic name="ic-chev-down" w={16} />
                  </>
                }
              >
                {a}
              </AccItem>
            ))}
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn btn-block btn-danger btn-lg" type="button" data-close="">
            <Ic name="ic-check-badge" w={16} />{tx("Đã hiểu, tiếp tục mua eSIM")}</button>
        </div>
      </div>
    </Overlay>
  );
}


/**
 * The toast after the app filter hid the plan being viewed (spec B7.6, v45):
 * "Đang hiện gói [new] (gói [old] không dùng được TikTok)". The new plan is
 * picked a render later, so the old one is held until it changes. Shows for
 * 2.6 s, as the design's `ESIM.toast`.
 */
export function FilterToast({ p }: { p: RegionPurchase }) {
  const tx = useT();
  const line = planText(p, p.lang);
  const pending = useRef<{ line: string; apps: string } | null>(null);
  const was = useRef({ on: p.appFilter, line, apps: p.apps as string });
  const [msg, setMsg] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    const prev = was.current;
    if (p.appFilter && !prev.on && p.filterByUser && (prev.apps === "notiktok" || prev.apps === "none")) {
      pending.current = { line: prev.line, apps: prev.apps };
    }
    if (!p.appFilter) pending.current = null;
    // Settled at the first plan shown after the filter: only a plan the
    // filter itself swapped is announced. If the same plan is still there,
    // nothing is said, and a later click of the visitor's own is never
    // taken for the swap (vande-0612 #027). While the swap is under way no
    // plan is shown yet, so an empty line waits.
    const hold = pending.current;
    if (hold && line) {
      if (line !== hold.line) {
        setMsg({
          text: tx("Đang hiện gói {0} (gói {1} không dùng được {2})", line, hold.line, hold.apps === "notiktok" ? "TikTok" : "TikTok, ChatGPT, Claude"),
          n: Date.now(),
        });
      }
      pending.current = null;
    }
    was.current = { on: p.appFilter, line, apps: p.apps as string };
  }, [p.appFilter, p.filterByUser, line, p.apps, tx]);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!msg) return;
    setShow(true);
    const t = window.setTimeout(() => setShow(false), 2600);
    return () => window.clearTimeout(t);
  }, [msg]);
  return (
    <div className={`toast${show ? " show" : ""}`} role="status" aria-live="polite">
      {msg?.text}
    </div>
  );
}

/** The Viettel logo, shield and 5G bars of the Vietnam design (v51), as symbols. */
const VT_SPRITE = "<symbol id=vtLogo viewBox=\"1 8 798 153\"><g transform=\"translate(57.1133,706.904)\"><path d=\"M128.5-665.4h-13.3c-5.3,0-9.6,4.3-9.6,9.6v98.3c0,5.3,4.3,9.6,9.6,9.6h13.3c5.3,0,9.6-4.3,9.6-9.6v-98.3C138-661.2,133.8-665.4,128.5-665.4\"/></g><g transform=\"translate(51.0322,706.904)\"><path d=\"M86.9-665.4c-8.4,0-15.4,5-18.8,12.2l-35.2,74.9c-0.8,1.8-2.5,4.6-3.9,4.6c-1.4,0-3.1-2.9-3.9-4.6l-35.5-74.9c-3.4-7.2-10.4-12.2-18.8-12.2h-20.5L6.2-557.2c5.5,10.7,16.9,10.4,22.7,10.4c8,0,17.4-0.4,22.4-10.4l55.9-108.3H86.9z\"/></g><g transform=\"translate(129.813,709.2)\"><path d=\"M626.1-685.7c0-5.3-4.3-9.6-9.6-9.6h-13.3c-5.3,0-9.6,4.3-9.6,9.6v97.1c0,14.8,5.3,23.5,14.7,29.7c9.1,6,19.7,8.6,39.3,8.6h10.7c5.3,0,9.5-4.3,9.5-9.6v-10.4h-8c-5.8,0-18-0.2-25.2-5.1c-9.4-6.2-8.6-17.3-8.6-25.3V-685.7z\"/></g><g transform=\"translate(103.37,694.481)\"><path d=\"M445.1-555.6c-5.8,0-18-0.2-25.2-5.1c-9.4-6.2-8.6-17.3-8.6-25.3v-47.2h31.4c5.3,0,9.6-4.3,9.6-9.6V-653h-41v-18c0-5.3-4.3-9.6-9.6-9.6h-13.3c-5.3,0-9.6,4.3-9.6,9.6v18h-67.6v-18c0-5.3-4.3-9.6-9.6-9.6h-13.3c-5.3,0-9.6,4.3-9.6,9.6v18h-20.2v10.4c0,5.3,4.3,9.6,9.6,9.6h10.6v59.1c0,14.8,5.3,23.5,14.7,29.7c9.1,6,19.7,8.6,39.3,8.6h10.7c5.3,0,9.5-4.3,9.5-9.6v-10.4h-8c-5.8,0-18-0.2-25.2-5.1c-9.4-6.2-8.6-17.3-8.6-25.3v-47.2h67.6v59.1c0,14.8,5.3,23.5,14.7,29.7c9.1,6,19.6,8.6,39.3,8.6h10.6c5.3,0,9.6-4.3,9.6-9.6v-10.4H445.1z\"/></g><g transform=\"translate(74.4307,701.739)\"><path d=\"M247-619.8c0,3.1-0.8,6.9-7.2,6.9h-46.1c-11.7,0-21.2,5.3-21.2,12v-12c0.3-7.8,0-14.2,6.7-20.2c8.8-8,22.1-7.8,30.7-7.8c9.1,0,19.6,0.4,27.7,5.3C242.3-632.6,247-627.1,247-619.8 M275.8-552.4v-10.4h-71.7c-11.9,0-25.5-1.3-29.6-13.9c-1.1-3.6-1.9-11.1-1.9-16.2h85.3c5.8,0,11.4-0.9,15.8-4.4c6.1-4.8,6.9-11.7,6.9-17.7c0-14.8-3.6-29.4-20.8-38.1c-13.5-6.9-31.3-7.5-48.4-7.5c-13.8,0-38.8,0-54.8,11.1c-16.1,11.1-17.5,27.3-17.5,49.2c0,15.5,0.8,31.7,10.5,42.7c12.2,13.7,29.9,14.9,44.8,14.9h71.9C271.5-542.9,275.8-547.2,275.8-552.4\"/></g><g transform=\"translate(119.077,701.739)\"><path d=\"M552.6-619.8c0,3.1-0.8,6.9-7.2,6.9h-46.1c-11.7,0-21.2,5.3-21.2,12v-12c0.3-7.8,0-14.2,6.6-20.2c8.8-8,22.2-7.8,30.7-7.8c9.2,0,19.7,0.4,27.7,5.3C547.9-632.6,552.6-627.1,552.6-619.8 M581.4-552.4v-10.4h-71.7c-11.9,0-25.5-1.3-29.6-13.9c-1.1-3.6-1.9-11.1-1.9-16.2h85.3c5.8,0,11.4-0.9,15.8-4.4c6.1-4.8,6.9-11.7,6.9-17.7c0-14.8-3.6-29.4-20.8-38.1c-13.6-6.9-31.3-7.5-48.5-7.5c-13.8,0-38.8,0-54.8,11.1c-16,11.1-17.4,27.3-17.4,49.2c0,15.5,0.8,31.7,10.5,42.7c12.2,13.7,29.9,14.9,44.9,14.9h71.9C577.1-542.9,581.4-547.2,581.4-552.4\"/></g><g transform=\"translate(57.1133,711.092)\"><path d=\"M128.5-702.5h-13.3c-5.3,0-9.6,4.3-9.6,9.5v2.6v20.7h0.1c0.9-5.4,7.1-11.1,16.1-11.1h6.6c5.3,0,9.6-4.3,9.6-9.6v-2.6C138-698.2,133.8-702.5,128.5-702.5\"/></g></symbol><symbol id=vtOk viewBox=\"0 0 24 24\" fill=none stroke=currentColor stroke-width=2.5 stroke-linecap=round stroke-linejoin=round><path d=\"M12 3l7.5 3v5.5c0 4.7-3.1 8-7.5 9.5-4.4-1.5-7.5-4.8-7.5-9.5V6z\"/><path d=\"m8.8 12.2 2.2 2.2 4.2-4.4\"/></symbol><symbol id=vtSig viewBox=\"0 0 12 12\" fill=currentColor><rect height=5 rx=1 width=2.6 y=7 /><rect height=8 rx=1 width=2.6 x=4.7 y=4 /><rect height=12 rx=1 width=2.6 x=9.4 /></symbol>";

/** "Đi 10 ngày? Gói Viettel 15 ngày chỉ …" — the sentence under the cards (spec A4). */
function viettelHint(p: RegionPurchase, tx: (k: string, ...a: unknown[]) => string, vnd: (n: number) => string) {
  const lens = p.viettel.map((v) => v.durationDays);
  const days = p.days;
  if (!lens.length || lens.includes(days)) return null;
  const info = tx("Gói Viettel có thời hạn {0} ngày.", lensText(lens, tx));
  if (days > lens[lens.length - 1]) return { text: <span className="vt-hint-t">{info}</span>, go: 0 };
  const longer = p.viettel.find((v) => v.durationDays >= days)!;
  const vtTotal = priceOf(longer, longer.durationDays).price * p.quantity;
  // Compared before voucher, and never with a plan that also calls (spec A4).
  const save = p.sel?.kind !== "combo" ? p.total - vtTotal : 0;
  const near = save > 0 ? longer : p.viettel.reduce((a, b) => (Math.abs(b.durationDays - days) < Math.abs(a.durationDays - days) ? b : a));
  return {
    text:
      save > 0 ? (
        <span>
          {tx("Đi {0} ngày?", days)} <b>{tx("Gói Viettel {0} ngày chỉ {1}", longer.durationDays, vnd(vtTotal))}</b>
          {tx(", rẻ hơn gói đang chọn {0}.", vnd(save))}
        </span>
      ) : (
        <span>{info}</span>
      ),
    go: near.durationDays,
  };
}

/** "7, 15 hoặc 30". */
function lensText(lens: number[], tx: (k: string) => string): string {
  return lens.length > 1 ? `${lens.slice(0, -1).join(", ")} ${tx("hoặc")} ${lens[lens.length - 1]}` : String(lens[0] ?? "");
}

/**
 * "eSIM du lịch chính hãng" (vande-2011 #032, spec A4): our own Viettel eSIMs
 * as a shortcut above step 1. A card sets the trip to its days and picks its
 * chip; on other days a line says when Viettel is cheaper, or which lengths
 * it comes in. The line keeps one height while the plans change.
 */
export function ViettelBlock({ p, mobile }: { p: RegionPurchase; mobile?: boolean }) {
  const tx = useT();
  const lang = useDesignLang();
  const vnd = useVnd();
  const probe = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLElement>(null);
  const [minH, setMinH] = useState(0);
  const hint = p.viettel.length ? viettelHint(p, tx, vnd) : null;
  const lens = p.viettel.map((v) => v.durationDays);
  // The taller of the two sentences, with the longest amounts, sets the height;
  // measured again when the width changes.
  useEffect(() => {
    const el = probe.current;
    const sec = box.current;
    if (!el || !sec) return;
    const fit = () => {
      let h = 0;
      el.querySelectorAll<HTMLElement>(".vt-hint").forEach((x) => (h = Math.max(h, x.offsetHeight)));
      setMinH(h);
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(sec);
    return () => ro?.disconnect();
  }, [p.viettel.length]);
  if (!p.viettel.length) return null;
  const onVt = p.sel?.key === "vt5";
  const tagged = [...p.viettel].reverse().find((v) => ((v.tags ?? []) as string[]).includes("best-seller"));
  const longest = p.viettel[p.viettel.length - 1];
  const big = vnd(9_999_000);
  return (
    <section className={`${mobile ? "m-step" : "block"} vt-sec`} id="vtSec" aria-labelledby="vtH" ref={box}>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: VT_SPRITE }} />
      <h2 className="sec-lbl vt-h" id="vtH">
        <span className="vt-hi" aria-hidden="true">
          <svg className="ic" width={20} height={20}>
            <use href="#vtOk" />
          </svg>
        </span>
        <span>{tx("eSIM du lịch chính hãng")}</span> <span className="vt-quick">{tx("Chọn nhanh")}</span>
      </h2>
      <div
        className="vt-grid"
        id="vtGrid"
        role="radiogroup"
        aria-labelledby="vtH"
        onKeyDown={(e) => {
          const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
          if (!step) return;
          e.preventDefault();
          const i = Math.max(0, lens.indexOf(p.days));
          const next = p.viettel[(i + step + lens.length) % lens.length];
          p.pickViettel(next.durationDays);
          requestAnimationFrame(() => document.querySelector<HTMLElement>(`.vt-pick[data-days="${next.durationDays}"]`)?.focus());
        }}
      >
        {p.viettel.map((v, i) => {
          const on = onVt && v.durationDays === p.days;
          return (
            <button
              key={v.id}
              type="button"
              className="vt-pick"
              role="radio"
              aria-checked={on}
              tabIndex={on || (!onVt && i === 0) ? 0 : -1}
              data-days={v.durationDays}
              onClick={() => p.pickViettel(v.durationDays)}
            >
              <span className="vt-r" aria-hidden="true" />
              {/* By the plan: a 360-day 500 GB plan is a monthly allowance, not
                  "500 GB/ngày" (vande-0612 #046 C27; vande-1411 #012). */}
              <span className="vt-t">
                {gbLabel(Number(v.dataMb))}
                {dataPeriodSuffix(v, lang)}
              </span>
              <span className="vt-d">{tx("{0} ngày", v.durationDays)}</span>
              <span className="vt-g">
                <svg className="ic" width={11} height={11} aria-hidden="true">
                  <use href="#vtSig" />
                </svg>
                {/5g/i.test(String(v.speed ?? "")) ? "5G" : "4G"}
              </span>
              <span className="vt-p">{vnd(priceOf(v, v.durationDays).price)}</span>
              <svg className="vt-lg" role="img" aria-label="Viettel">
                <use href="#vtLogo" />
              </svg>
              {tagged?.id === v.id && <span className="vt-tag">{tx("Bán chạy")}</span>}
            </button>
          );
        })}
      </div>
      <p className="vt-hint" id="vtHint" role="status" hidden={!hint} style={minH ? { minHeight: minH } : undefined}>
        {hint?.text}
        {hint?.go ? (
          <>
            {" "}
            <button type="button" className="vt-hint-go" onClick={() => p.pickViettel(hint.go)}>
              {tx("Chọn gói {0} ngày", hint.go)}
            </button>
          </>
        ) : null}
      </p>
      {/* Measures the two sentences at this width, as the design does. */}
      <div ref={probe} aria-hidden="true" style={{ position: "relative", height: 0, overflow: "hidden", visibility: "hidden", pointerEvents: "none" }}>
        <p className="vt-hint">
          <span>
            {tx("Đi {0} ngày?", 29)} <b>{tx("Gói Viettel {0} ngày chỉ {1}", longest.durationDays, big)}</b>
            {tx(", rẻ hơn gói đang chọn {0}.", big)}
          </span>{" "}
          <button type="button" className="vt-hint-go" tabIndex={-1}>
            {tx("Chọn gói {0} ngày", longest.durationDays)}
          </button>
        </p>
        <p className="vt-hint">
          <span>{tx("Gói Viettel có thời hạn {0} ngày.", lensText(lens, tx))}</span>{" "}
          <button type="button" className="vt-hint-go" tabIndex={-1}>
            {tx("Chọn gói {0} ngày", longest.durationDays)}
          </button>
        </p>
      </div>
    </section>
  );
}
