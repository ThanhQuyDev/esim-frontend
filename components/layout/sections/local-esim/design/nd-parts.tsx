"use client";



import { esimName } from "@/lib/esim-name";
import { useDesignLang, useT } from "./design-i18n";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import type { Plan, SupportedDevicesResponse } from "@/lib/api";
import { formatActivationDate } from "@/lib/plan-activation";
import { localizedHref } from "@/lib/route-mapping";
import { Ic } from "./nd-icons";
import {
  offerOf,
  badgeOf,
  cardLines,
  callLines,
  perkLines,
  resetsDaily,
  cardNote,
  dataTitle,
  groupSoldOut,
  hotspotLabel,
  cycleDaysOf,
  dayLabel,
  networkLabel,
  phonePrefixLabel,
  listVnd,
  priceVnd,
  renewalLabel,
  renewalShort,
  techOf,
  variantFor,
  type OfferGroup,
} from "./nd-model";
import { useVnd, type DomesticPurchase, type PriceState } from "./nd-state";
import type { CarrierMeta } from "../carrier-meta";

/* ───────────── modal (.ov) — the design's openModal/closeModal ───────────── */

let openCount = 0;

/** `.ov` overlay: Esc, backdrop click and `[data-close]` close it; body scroll locked. */
/**
 * Lock the page under a popup. overflow:hidden alone does not stop a fast
 * swipe on phones from scrolling the page behind the dark layer, so the body
 * is pinned where it was and put back on close (vande-0612 #046 C27).
 */
let lockedY = 0;
function lockPage() {
  lockedY = window.scrollY;
  const b = document.body.style;
  b.overflow = "hidden";
  b.position = "fixed";
  b.top = `-${lockedY}px`;
  b.left = "0";
  b.right = "0";
  b.width = "100%";
}
function unlockPage() {
  const b = document.body.style;
  b.overflow = b.position = b.top = b.left = b.right = b.width = "";
  window.scrollTo({ top: lockedY, behavior: "instant" as ScrollBehavior });
}

export function Overlay({
  id,
  open,
  onClose,
  top,
  children,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  top?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    if (openCount++ === 0) lockPage();
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const dialog = ref.current?.querySelector<HTMLElement>("[role=dialog]");
    // A fresh open takes its natural height again (see onInput below).
    if (dialog?.classList.contains("modal")) dialog.style.height = "";
    if (dialog) {
      dialog.tabIndex = -1;
      setTimeout(() => dialog.focus({ preventScroll: true }), 40);
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      if (--openCount === 0) unlockPage();
      opener?.focus?.();
    };
  }, [open, onClose]);
  return (
    <div
      ref={ref}
      className={`ov${top ? " ov--top" : ""}${open ? " open" : ""}`}
      id={id}
      // Typing in a popup's search keeps the height it opened with, as the
      // design does: a short result list no longer collapses the sheet
      // (vande-0612 #046 C29, every popup).
      onInput={(e) => {
        const m = (e.target as HTMLElement).closest<HTMLElement>(".modal");
        if (m && !m.style.height) m.style.height = `${m.offsetHeight}px`;
      }}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (t === e.currentTarget || t.closest("[data-close]")) onClose();
      }}
    >
      {children}
    </div>
  );
}

/* ───────────── accordion item toggled by aria-expanded (.acc-q) ───────────── */

export function AccItem({
  q,
  children,
  defaultOpen = false,
  heading,
  openSignal = 0,
}: {
  q: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Mobile wraps the question in `<h2 class="acc-h">`. */
  heading?: boolean;
  /** Bump it to open the item from outside ("Kiểm tra ngay", vande #089). */
  openSignal?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (openSignal) setOpen(true);
  }, [openSignal]);
  const btn = (
    <button className="acc-q" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {q}
    </button>
  );
  return (
    <div className="acc-item">
      {heading ? <h2 className="acc-h">{btn}</h2> : btn}
      <div className="acc-a" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

/* ───────────── floating ⓘ bubble (.tip--h, .tip--c) ───────────── */

const FLOAT_TIPS = ".tip--h,.tip--c";

/**
 * The design's black bubble for the plan-card and heading ⓘ icons: one fixed
 * bubble, placed above the icon (below it when there is no room), shown on
 * hover, focus or tap. The page had the bubble's CSS but never its script, so
 * those icons showed nothing (vande-0612 #046 C30). Rendered once inside the
 * page root, where the scoped CSS applies.
 */
export function FloatTip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const x = ref.current;
    const root = x?.parentElement;
    if (!x || !root) return;
    const text = x.querySelector("span") as HTMLSpanElement;
    let cur: HTMLElement | null = null;
    let pinned = false;
    const show = (el: HTMLElement, pin = false) => {
      cur = el;
      pinned = pin;
      text.textContent = el.dataset.tip ?? "";
      x.style.width = "";
      x.classList.remove("on");
      const range = document.createRange();
      range.selectNodeContents(text);
      const widest = Math.max(0, ...Array.from(range.getClientRects(), (r) => r.width));
      const cs = getComputedStyle(x);
      x.style.width = Math.ceil(widest + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 1) + "px";
      const r = el.getBoundingClientRect();
      const w = x.offsetWidth;
      const h = x.offsetHeight;
      const bar = root.querySelector(".m-bar,.nav");
      const barBottom = bar && getComputedStyle(bar).position !== "static" ? bar.getBoundingClientRect().bottom : 0;
      const up = r.top - 8 - h >= Math.max(12, barBottom + 4) || r.bottom + 8 + h > innerHeight - 12;
      const mid = r.left + r.width / 2;
      const left = Math.max(12, Math.min(mid - w / 2, innerWidth - 12 - w));
      x.dataset.p = up ? "up" : "down";
      x.style.left = Math.round(left) + "px";
      x.style.top = Math.round(up ? r.top - 8 - h : r.bottom + 8) + "px";
      x.style.setProperty("--ax", Math.round(Math.max(14, Math.min(mid - left, w - 14))) + "px");
      x.classList.add("on");
    };
    const hide = () => {
      x.classList.remove("on");
      cur?.classList.remove("show");
      cur = null;
      pinned = false;
    };
    const at = (e: Event) => ((e.target as Element | null)?.closest?.(FLOAT_TIPS) as HTMLElement | null) ?? null;
    const onClick = (e: Event) => {
      const el = at(e);
      if (el) {
        if (cur === el && pinned) hide();
        else show(el, true);
      } else if (cur) hide();
    };
    const onOver = (e: Event) => {
      const el = at(e);
      if (el && !pinned && cur !== el) show(el);
    };
    const onOut = (e: globalThis.PointerEvent) => {
      const el = at(e);
      if (el && !pinned && cur === el && !el.contains(e.relatedTarget as Node | null)) hide();
    };
    const onFocusIn = (e: Event) => {
      const el = at(e);
      if (el) show(el);
    };
    const onFocusOut = (e: Event) => {
      const el = at(e);
      if (el && cur === el && !pinned) hide();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && cur) hide();
    };
    const onMove = () => cur && hide();
    const hover = matchMedia("(hover:hover)").matches;
    document.addEventListener("click", onClick, true);
    if (hover) {
      root.addEventListener("pointerover", onOver);
      root.addEventListener("pointerout", onOut);
    }
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    document.addEventListener("keydown", onKey);
    addEventListener("scroll", onMove, { passive: true });
    addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("click", onClick, true);
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerout", onOut);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("keydown", onKey);
      removeEventListener("scroll", onMove);
      removeEventListener("resize", onMove);
    };
  }, []);
  return (
    <div className="nd-tip" aria-hidden="true" ref={ref}>
      <span />
      <i />
    </div>
  );
}

/* ───────────── ⓘ tooltip (.tip) — tap toggles .show ───────────── */

export function Tip({ text, w = 14, extra = "" }: { text: string; w?: number; extra?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!show) return;
    const off = () => setShow(false);
    document.addEventListener("click", off);
    return () => document.removeEventListener("click", off);
  }, [show]);
  return (
    <span
      className={`tip${extra ? " " + extra : ""}${show ? " show" : ""}`}
      aria-label={text}
      data-tip={text}
      role="note"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        setShow((s) => !s);
      }}
    >
      <Ic name="ic-info-i" w={w} />
    </span>
  );
}

/* ───────────── copy-to-clipboard button state ───────────── */

export function useCopied(): [boolean, (text: string) => void] {
  const [ok, setOk] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>();
  const copy = useCallback((text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setOk(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setOk(false), 1800);
  }, []);
  return [ok, copy];
}

/* ───────────── plan radio group keyboard (design's radioGroup) ───────────── */

export function radioKeys(e: KeyboardEvent<HTMLElement>, onPick: (el: HTMLElement) => void) {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[role=radio]");
  if (!el) return;
  const group = el.closest("[role=radiogroup]");
  if (!group) return;
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    onPick(el);
    return;
  }
  const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
  if (!step) return;
  e.preventDefault();
  const radios = Array.from(group.querySelectorAll<HTMLElement>("[role=radio]")).filter(
    (r) => r.offsetParent !== null && r.getAttribute("aria-disabled") !== "true",
  );
  const next = radios[(radios.indexOf(el) + step + radios.length) % radios.length];
  next?.focus();
  if (next) onPick(next);
}

/* ───────────── one plan card ───────────── */

export function PlanCard({
  group,
  days,
  selected,
  onSelect,
  mobile,
  extra,
  hidden,
}: {
  group: OfferGroup;
  days: number;
  selected: boolean;
  onSelect: () => void;
  mobile?: boolean;
  /** Mobile: a 5G card folded behind "Xem thêm N gói 5G" (`.xtra`). */
  extra?: boolean;
  hidden?: boolean;
}) {
  const vnd = useVnd();
  const tx = useT();
  const lang = useDesignLang();
  const plan = variantFor(group, days);
  const soldOut = groupSoldOut(group);
  const badge = soldOut ? { cls: "sold" as const, label: tx("Tạm hết hàng") } : badgeOf(plan);
  const lines = cardLines(plan, lang);
  const note = cardNote(plan, lang);
  const tech = techOf(plan);
  const techTag = (
    <span className={`tech ${tech === "5G" ? "t5" : "t4"}`}>
      <Ic name="ic-signal" w={9} />
      <span>{tech}</span>
    </span>
  );
  const pbi = badge ? <span className={`pbi ${badge.cls}`}>{tx(badge.label)}</span> : null;
  const body = (
    <>
      <span className="plan-t1">{dataTitle(plan, lang)}</span>
      {lines.length > 0 && (
        <span className="plan-t2">
          {lines.map((l) => (
            <span className="tline" key={l.text}>
              <Ic name={l.icon} w={12} />
              <span>{l.text}</span>
              {l.tip && <Tip text={l.tip} />}
            </span>
          ))}
        </span>
      )}
      <span className="plan-t3">
        <span className="tnote">
          <Ic name={note.icon} w={11} />
          <span className={note.isCycle ? "cyc-note" : undefined}>{note.text}</span>
        </span>
      </span>
    </>
  );
  return (
    <div
      className={`plan-btn${mobile ? " plan-btn--m" : ""}${extra ? " xtra" : ""}`}
      id={`p${plan.providerPlanId}`}
      hidden={hidden}
      role="radio"
      aria-checked={selected}
      aria-disabled={soldOut || undefined}
      data-sold-out={soldOut ? "true" : undefined}
      data-testid={`local-plan-${plan.id}`}
      tabIndex={selected ? 0 : -1}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest(".tip")) return;
        onSelect();
      }}
      style={soldOut ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
    >
      {mobile ? (
        <>
          <span className="plan-l">
            <span className="plan-top">
              <span className="plan-left">
                <span className="plan-name">{plan.providerPlanId}</span>
                {techTag}
                {pbi}
              </span>
            </span>{" "}
            {body}
          </span>{" "}
          <span className="plan-r">
            <WasPrice list={listVnd(plan)} now={priceVnd(plan)} />
            <span className="plan-price">{vnd(priceVnd(plan))}</span>
            {renewalShort(plan, lang, vnd) && <span className="plan-per">{renewalShort(plan, lang, vnd)}</span>}
          </span>
        </>
      ) : (
        <>
          {pbi}
          <span className="plan-top">
            <span className="plan-left">
              <span className="plan-name">{plan.providerPlanId}</span>
              {techTag}
            </span>
            <WasPrice list={listVnd(plan)} now={priceVnd(plan)} />
            <span className="plan-price">{vnd(priceVnd(plan))}</span>
          </span>{" "}
          {body}
        </>
      )}
    </div>
  );
}

/* ───────────── "Chu kỳ sử dụng" menu (.dsel--cyc) ───────────── */

export function CycleMenu({ p, labelId }: { p: DomesticPurchase; labelId: string }) {
  const vnd = useVnd();
  const tx = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options = p.group?.variants ?? [];
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("click", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="dsel dsel--cyc" id="cycDd" ref={ref}>
      <button
        className="dsel-btn"
        type="button"
        aria-expanded={open}
        aria-controls="cycList"
        id="cycBtn"
        aria-haspopup="menu"
        aria-labelledby={`${labelId} cycV`}
        onClick={() => setOpen(!open)}
        disabled={options.length === 0}
      >
        <span className="dsel-v" id="cycV">
          {dayLabel(p.days, p.lang)}
        </span>
        <Ic name="ic-chev-down" w={16} />
      </button>{" "}
      <div className="dsel-list" id="cycList" role="menu" hidden={!open} aria-labelledby={labelId}>
        {options.map((v) => {
          const m = cycleDaysOf(v);
          return (
            <button
              key={v.id}
              className="dopt dopt--c"
              type="button"
              role="menuitemradio"
              aria-checked={m === p.days}
              data-m={m}
              onClick={() => {
                p.setDays(m);
                setOpen(false);
              }}
            >
              <span className="dopt-k" />
              <span className="dopt-d">{dayLabel(m, p.lang)}</span>
              {/* The renewal fee of that cycle, not the eSIM's price
                  (vande-1411 #008). */}
              {offerOf(v)?.cycleFeeVnd ? (
                <>
                  <span className="dopt-l">{tx("Giá cước")}</span>
                  <span className="dopt-p">{vnd(Number(offerOf(v)!.cycleFeeVnd))}</span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── quantity (.qty-sel) ───────────── */

export function Qty({
  p,
  labelId,
  ids = ["qtyMinus", "qtyVal", "qtyPlus"],
  compact,
  className = "qty-sel",
}: {
  p: PriceState;
  labelId?: string;
  ids?: [string, string, string];
  compact?: boolean;
  className?: string;
}) {
  const tx = useT();
  return (
    <div className={className} role="group" {...(labelId ? { "aria-labelledby": labelId } : { "aria-label": tx("Số lượng") })}>
      <button
        className="qty-btn"
        type="button"
        aria-label={tx("Giảm số lượng")}
        id={ids[0]}
        disabled={p.quantity <= 1}
        onClick={() => p.setQty(Math.max(1, p.quantity - 1))}
      >
        −
      </button>
      <span className="qty-val" id={ids[1]} aria-live="polite">
        {compact ? p.quantity : `${p.quantity} eSIM`}
      </span>
      <button
        className="qty-btn"
        type="button"
        aria-label={tx("Tăng số lượng")}
        id={ids[2]}
        disabled={p.atMax}
        onClick={() => p.setQty(p.quantity + 1)}
      >
        +
      </button>
    </div>
  );
}

export function StockAlert({ p }: { p: PriceState }) {
  const tx = useT();
  return (
    <div className="alert alert--sm alert--warning qstock" id="qStock" role="status" hidden={!p.atMax || p.stock === Infinity}>
      <Ic name="ic-package" w={15} />
      <span id="qStockTxt">
        {p.atMax && p.stock !== Infinity
          ? tx("Gói này chỉ còn {0} eSIM trong kho — bạn đã chọn số lượng tối đa có thể mua.", p.stock)
          : ""}
      </span>
    </div>
  );
}

/**
 * The carrier's retail price struck through, and how much less we sell for
 * (vande-0612 #019): "~~470.000₫~~ −39%". Nothing when it is not higher.
 */
export function WasPrice({ list, now }: { list: number; now: number }) {
  const vnd = useVnd();
  if (!(now > 0) || !(list > now)) return null;
  const pct = Math.round(((list - now) / list) * 100);
  return (
    <span className="nd-was" data-testid="nd-was-price">
      <s>{vnd(list)}</s>
      {pct > 0 && <span className="nd-off">−{pct}%</span>}
    </span>
  );
}

/* ───────────── voucher price breakdown (.vpop-bd) ───────────── */

/** The price lines (`dl.vpop-bd`) and the voucher note — shared by popover and modal. */
export function VoucherRows({ p }: { p: PriceState }) {
  const vnd = useVnd();
  const tx = useT();
  const [ok, copy] = useCopied();
  const orig = p.listTotal > p.total ? p.listTotal : p.total;
  const disc = orig - p.total;
  const pct = orig > 0 ? Math.round((disc / orig) * 100) : 0;
  return (
    <>
      <dl className="vpop-bd">
        {" "}
        <div>
          <dt>{tx("Giá gốc")}</dt>
          <dd id="vpOrig">{vnd(orig)}</dd>
        </div>{" "}
        <div id="vpDiscRow" hidden={disc <= 0}>
          <dt>{tx("Giảm giá sản phẩm")}{" "}
            <span className="vpop-pct" id="vpPct">
              −{pct}%
            </span>
          </dt>
          <dd id="vpDisc" className="is-neg">
            −{vnd(disc)}
          </dd>
        </div>{" "}
        {p.voucher && (
          <div className="vpop-v">
            <dt>
              Voucher esim.vn<span className="vpop-ast" aria-hidden="true">*</span>
              <button
                className={`vcode${ok ? " is-ok" : ""}`}
                type="button"
                aria-label={tx("Sao chép mã voucher {0}", p.voucher.code)}
                data-code={p.voucher.code}
                onClick={() => copy(p.voucher!.code)}
              >
                <Ic name={ok ? "ic-yes" : "ic-copy"} w={14} />
                <span className="vcode-t">{ok ? tx("Đã sao chép") : p.voucher.code}</span>
              </button>
              <small>{tx("Giảm")}{" "}{p.voucher.discountPercent}%
                {p.voucherMax ? tx(", tối đa {0} mỗi đơn", vnd(p.voucherMax)) : ""}.<br />{tx("Số lượng voucher có hạn.")}</small>
            </dt>
            <dd id="vchOff" className="is-neg">
              −{vnd(p.voucher.discountVnd)}
            </dd>
          </div>
        )}{" "}
        <div className="vpop-net">
          <dt>{tx("Giá tạm tính")}<small>{p.voucher ? tx("khi áp dụng voucher trên") : tx("chưa gồm voucher")}</small>
          </dt>
          <dd id="vchNet">{vnd(p.net)}</dd>
        </div>{" "}
      </dl>{" "}
      {p.voucher && <div className="vpop-note">{tx("*Nhập mã voucher ở bước giỏ hàng để được giá như trên.")}</div>}
    </>
  );
}

/** Desktop popover content (`#vchPop`). */
export function VoucherBreakdown({ p, planLine }: { p: PriceState; planLine: string }) {
  const tx = useT();
  return (
    <>
      <div className="vpop-hd">
        <div>
          <div className="vpop-t" id="vpT">{tx("Chi tiết giá")}</div>
          <div className="vpop-plan" id="vchPlan">
            {planLine}
          </div>
        </div>
        <button className="vpop-x" type="button" aria-label={tx("Đóng")} data-close="">
          <Ic name="ic-x" w={20} />
        </button>
      </div>{" "}
      <VoucherRows p={p} />
    </>
  );
}

/* ───────────── feature rows (Tính năng eSIM / Giao hàng & Kích hoạt) ───────────── */

export function FeatureRows({
  meta,
  plan,
  onEkyc,
  ekycTitle,
}: {
  meta: CarrierMeta;
  plan: Plan | null;
  onEkyc: () => void;
  ekycTitle: string;
}) {
  const vnd = useVnd();
  const tx = useT();
  const lang = useDesignLang();
  const [bannerOpen, setBannerOpen] = useState(false);
  const hotspot = plan ? hotspotLabel(plan, lang) : null;
  const prefix = phonePrefixLabel(meta, plan, lang);
  const fee = plan ? renewalLabel(plan, vnd, lang) : null;
  const calls = callLines(plan, lang);
  const perks = perkLines(plan, lang);
  return (
    <>
      <div className="sr sr--nets sr--nets-fix">
        <span className="sl">{tx("Nhà mạng hỗ trợ")}</span>
        <div className="nets" id="specNets">
          <span className="net" id="specNet">
            {networkLabel(meta, plan, lang)}
          </span>
        </div>
      </div>{" "}
      {hotspot && (
        <div className="sr">
          <span className="sl">{tx("Chia sẻ kết nối / Hotspot")}</span>
          <span className="pill pill--info">
            <Ic name="ic-wifi" w={13} />
            <span id="specHotspot">{hotspot}</span>
          </span>
        </div>
      )}{" "}
      <div className="sr" data-testid="spec-calls">
        <span className="sl">{tx("Gọi & Nhắn tin")}</span>
        {/* The real minutes and texts, one per line, rather than a bare "Có"
            (vande-0612 #046 C30). */}
        {calls.length > 0 ? (
          <span className="sv-2 sv-wrap">
            {calls.map((c) => (
              <b key={c}>{c}</b>
            ))}
          </span>
        ) : (
          <span className="v-yes">
            <Ic name="ic-yes" w={16} />
            {plan && !plan.call && !plan.sms ? tx("Không") : tx("Có")}
          </span>
        )}
      </div>{" "}
      {perks.length > 0 && (
        <div className="sr" data-testid="spec-perks">
          <span className="sl">{tx("Ưu đãi khác")}</span>
          <span className="sv-2 sv-wrap">
            {perks.map((c) => (
              <b key={c}>{c}</b>
            ))}
          </span>
        </div>
      )}{" "}
      {prefix && (
        <div className="sr">
          <span className="sl">{tx("Số điện thoại")}</span>
          <span className="pill pill--sm pill--success">
            <Ic name="ic-phone" w={13} />
            {prefix}
          </span>
        </div>
      )}{" "}
      {fee && (
        <div className="sr">
          <span className="sl">{tx("Cước phí gia hạn gói")}</span>
          <span className="sv" id="specFee">
            {fee}
          </span>
        </div>
      )}
      {plan?.isKyc && (
        <div className="ekyc-banner" id="ekycBanner">
          {" "}
          <button
            className="ekyc-banner-hd"
            type="button"
            aria-expanded={bannerOpen}
            aria-controls="ekycBannerBody"
            onClick={() => setBannerOpen(!bannerOpen)}
          >
            {" "}
            <span className="ekyc-banner-icon">
              <Ic name="ic-id-card" w={16} />
            </span>{" "}
            <span className="ekyc-banner-title">{ekycTitle}</span>{" "}
            <span className="ekyc-banner-toggle">
              <Ic name="ic-chev-down" w={14} />
            </span>{" "}
          </button>{" "}
          <div className="ekyc-banner-body" id="ekycBannerBody" hidden={!bannerOpen}>
            {" "}
            <ol className="ekyc-steps">
              {" "}
              <li className="ekyc-step">
                <span className="ekyc-step-num">1</span>
                <span>{tx("Mua eSIM & nhận mã QR qua email.")}</span>
              </li>{" "}
              <li className="ekyc-step">
                <span className="ekyc-step-num">2</span>
                <span>{tx("Quét mã QR để cài đặt vào thiết bị.")}</span>
              </li>{" "}
              <li className="ekyc-step">
                <span className="ekyc-step-num">3</span>
                <span>
                  <strong>{tx("Hoàn tất xác thực thuê bao")}</strong>{" "}{tx("(CCCD hoặc Hộ chiếu nước ngoài) → Bắt đầu sử dụng.")}</span>
              </li>{" "}
            </ol>{" "}
            <button className="btn btn-block btn-danger btn-sm" type="button" onClick={onEkyc}>
              <Ic name="ic-file" w={15} />{tx("Xem hướng dẫn đăng ký chi tiết")}<Ic name="ic-chev-right" w={13} />
            </button>{" "}
          </div>{" "}
        </div>
      )}
    </>
  );
}

export function DeliveryRows({ plan }: { plan: Plan | null }) {
  const tx = useT();
  const deadline = plan?.activationDeadline ? formatActivationDate(plan.activationDeadline) : null;
  // From the plan's own reset data (vande #033), in the page's language: the
  // old check compared a Vietnamese label with a translated one, so the row
  // never showed in English and always said UTC+7.
  const lang = useDesignLang();
  // A domestic eSIM renews at midnight Vietnam time, and only a daily
  // allowance renews at all: a monthly or fixed plan has no such row. The
  // install-time start does not apply to a SIM bought for use at home
  // (vande-0612 #046 C30).
  const daily = resetsDaily(plan);
  return (
    <>
      <div className="sr">
        <span className="sl">{tx("Thời gian nhận eSIM")}</span>
        <span className="pill pill--sm pill--success dlv-pill">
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
              {plan?.isDomesticEsim !== false ? tx("Sau đó eSIM sẽ KHÔNG thể kích hoạt.") : tx("Sau đó eSIM sẽ tự động được kích hoạt.")}
            </small>
          </span>
        ) : (
          <span className="sv-text">{tx("Theo quy định của nhà cung cấp (ghi trong email nhận eSIM)")}</span>
        )}
      </div>{" "}
      {daily && (
        <div className="sr" data-testid="daily-reset">
          <span className="sl">{tx("Giờ làm mới mỗi ngày")}</span>
          <span className="sv-2">
            <b>{tx("00:00 mỗi ngày")}</b>
            <small>{tx("giờ Việt Nam (UTC+7)")}</small>
          </span>
        </div>
      )}{" "}
      <div className="sr">
        <span className="sl">{tx("Đổi trả & bảo hành")}</span>
        <span className="sv-2">
          <b>{tx("Không hỗ trợ trả hàng")}</b>
          <small>{tx("Có hướng dẫn cài đặt & sử dụng")}</small>
        </span>
      </div>
    </>
  );
}

/* ───────────── supported devices ───────────── */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "";

/**
 * A brand as the CMS names it ("iPhone", "Samsung", "Xiaomi"…): every brand
 * there is shown under its own name, not folded into four (vande-0612 #026).
 */
export type Brand = string;

const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

/** Every supported device, with its CMS brand. */
export function useDeviceList(lang: string) {
  const { data } = useQuery({
    queryKey: ["supported-devices", "grouped", lang],
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}/api/v1/supported-devices/grouped`, {
        headers: { "x-custom-lang": lang },
      });
      if (!res.ok) throw new Error("devices");
      return (await res.json()) as SupportedDevicesResponse;
    },
    staleTime: 10 * 60 * 1000,
  });
  return useMemo(() => {
    const list: { name: string; brand: Brand }[] = [];
    const seen = new Set<string>();
    for (const type of data?.data ?? []) {
      for (const mfr of type.manufacturers) {
        for (const d of mfr.devices) {
          if (seen.has(d.device)) continue;
          seen.add(d.device);
          list.push({ name: d.device, brand: mfr.manufacturer.trim() });
        }
      }
    }
    return list;
  }, [data]);
}

/** The brands of a device list, in CMS order, each once. */
export function brandsOf(list: { brand: Brand }[]): Brand[] {
  return Array.from(new Set(list.map((d) => d.brand).filter(Boolean)));
}

const isAppleBrand = (b: string) => /iphone|ipad|apple/.test(fold(b));

/**
 * The CMS brand a detected name belongs to ("iPhone 16 / 15" → "iPhone",
 * "Samsung Galaxy S20 5G · Android 13" → "Samsung"), or "" (vande-0612 #026).
 */
export function brandFromName(name: string, brands: Brand[]): Brand {
  const n = fold(name);
  if (!n) return "";
  const byName = brands
    .filter((b) => {
      const k = fold(b);
      return k && (n === k || n.startsWith(`${k} `) || n.includes(` ${k} `));
    })
    .sort((a, b) => b.length - a.length)[0];
  if (byName) return byName;
  // "iPhone …" when the CMS calls the brand "Apple", and the other way round.
  if (/^ip(hone|ad)\b/.test(n)) {
    const want = n.startsWith("ipad") ? "ipad" : "iphone";
    return brands.find((b) => fold(b).includes(want)) ?? brands.find(isAppleBrand) ?? "";
  }
  if (/^google /.test(n)) return brands.find((b) => /google|pixel/.test(fold(b))) ?? "";
  return "";
}

/** Typed text narrows a select's options; the one picked always stays (vande-0612 #026). */
function narrow<T extends { value: string; label: string; unknown?: boolean }>(options: T[], q: string, keep: string): T[] {
  const needle = fold(q.trim());
  if (!needle) return options;
  return options.filter((o) => o.unknown || o.value === keep || fold(o.label).includes(needle));
}

/** The search box over a select (vande-0612 #026). */
function SelectSearch({ id, value, onChange, label }: { id: string; value: string; onChange: (v: string) => void; label: string }) {
  const tx = useT();
  return (
    <div className="search dc-q" style={{ marginTop: "0.375rem", marginBottom: "0.375rem", height: "2.5rem" }}>
      <Ic name="ic-search" w={14} />
      <input
        id={id}
        type="search"
        autoComplete="off"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent" }}
      />
      <button className="search-clr" type="button" aria-label={tx("Xoá tìm kiếm")} hidden={!value} onClick={() => onChange("")}>
        <Ic name="ic-close" w={12} />
      </button>
    </div>
  );
}

/** The design's custom select (`.dd`), built from a native `<select>`'s options. */
export function DesignSelect({
  id,
  labelId,
  value,
  options,
  placeholder,
  disabled,
  onChange,
}: {
  id: string;
  labelId: string;
  value: string;
  options: { value: string; label: string; unknown?: boolean }[];
  placeholder: string;
  disabled?: boolean;
  onChange: (v: string) => void;
}) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(0);
  const [up, setUp] = useState(false);
  const [maxH, setMaxH] = useState<number | undefined>();
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", off);
    // Open upward when there is no room below (the sticky bar counts as no room).
    const r = btn.current!.getBoundingClientRect();
    const bar = document.querySelector(".dsb.show");
    const floor = (bar ? bar.getBoundingClientRect().top : innerHeight) - 8;
    const h = list.current?.offsetHeight ?? 0;
    const below = floor - r.bottom - 4;
    const above = r.top - 8;
    if (h > below && above > below) {
      setUp(true);
      setMaxH(h > above ? above : undefined);
    } else {
      setUp(false);
      setMaxH(h > below ? Math.max(below, 120) : undefined);
    }
    list.current?.focus({ preventScroll: true });
    return () => document.removeEventListener("click", off);
  }, [open]);

  const pick = (i: number) => {
    const o = options[i];
    if (!o) return;
    onChange(o.value);
    setOpen(false);
    btn.current?.focus();
  };

  return (
    <div className="dd" ref={ref}>
      <button
        type="button"
        className="dsel-btn dd-btn"
        id={`${id}Btn`}
        ref={btn}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}List`}
        aria-labelledby={`${labelId} ${id}V`}
        disabled={disabled}
        onClick={() => {
          setAct(Math.max(0, options.findIndex((o) => o.value === value)));
          setOpen(!open);
        }}
      >
        <span className={`dsel-v${current ? "" : " is-ph"}`} id={`${id}V`}>
          {current?.label ?? placeholder}
        </span>
        <Ic name="ic-chev-down" w={16} />
      </button>
      <ul
        className={`dsel-list dd-list${up ? " is-up" : ""}`}
        id={`${id}List`}
        role="listbox"
        tabIndex={-1}
        aria-labelledby={labelId}
        aria-activedescendant={open ? `${id}O${act}` : undefined}
        hidden={!open}
        ref={list}
        style={maxH ? { maxHeight: maxH } : undefined}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setAct((a) => Math.min(a + 1, options.length - 1));
          else if (e.key === "ArrowUp") setAct((a) => Math.max(a - 1, 0));
          else if (e.key === "Enter" || e.key === " ") pick(act);
          else if (e.key === "Escape" || e.key === "Tab") {
            setOpen(false);
            if (e.key === "Escape") btn.current?.focus();
            return;
          } else return;
          e.preventDefault();
        }}
      >
        {open &&
          options.map((o, i) => (
            <li
              key={o.value}
              className={`dd-o${o.unknown ? " dd-o--x" : ""}${i === act ? " is-act" : ""}`}
              role="option"
              id={`${id}O${i}`}
              aria-selected={o.value === value}
              onMouseDown={(e) => e.preventDefault()}
              // The pointer moves the grey highlight, as in the design (vande-0612 #046 C27).
              onMouseEnter={() => setAct(i)}
              onClick={() => pick(i)}
            >
              {tx(o.label)}
            </li>
          ))}
      </ul>
    </div>
  );
}

const APPLE_NOTE = "Trừ máy bán tại Trung Quốc đại lục, Hồng Kông, Ma Cao… Và các dòng máy Lock (khóa mạng).";

/** "Kiểm tra thiết bị hỗ trợ eSIM" body (`.dc-body`). */
export function DeviceCheck({
  lang,
  onAll,
  native,
  flash,
  hint,
}: {
  lang: string;
  onAll: (brand: Brand | "") => void;
  /** Mobile keeps native selects with a `.dc-v` label over them. */
  native?: boolean;
  flash?: number;
  /** The phone's detected name: its brand is picked already (vande-0612 #026). */
  hint?: string;
}) {
  const tx = useT();
  const devices = useDeviceList(lang);
  const brands = useMemo(() => brandsOf(devices), [devices]);
  const [brand, setBrand] = useState<Brand | "">("");
  const [model, setModel] = useState("");
  const [qBrand, setQBrand] = useState("");
  const [qModel, setQModel] = useState("");
  // "Chọn đời máy của bạn" after "iPhone": the brand is set, only the model is left.
  const hinted = useRef("");
  useEffect(() => {
    if (!hint || hinted.current === hint || !brands.length) return;
    hinted.current = hint;
    const b = brandFromName(hint, brands);
    if (b) {
      setBrand(b);
      setModel("");
      setQModel("");
    }
  }, [hint, brands]);
  const [ok, copy] = useCopied();
  const brandId = useId();
  void brandId;
  const models = devices.filter((d) => d.brand === brand);
  const modelOptions = brand
    ? narrow(
        [...models.map((d) => ({ value: d.name, label: d.name })), { value: "?", label: tx("Không thấy máy của tôi"), unknown: true }],
        qModel,
        model,
      )
    : [];
  const result =
    model === "?"
      ? { cls: "unk", text: tx("Máy của bạn chưa có trong danh sách. Hãy bấm *#06# trên bàn phím gọi điện: thấy mã EID là máy hỗ trợ eSIM.") }
      : model
        ? { cls: "ok", text: tx("✓ Có, {0} hỗ trợ eSIM.", model) }
        : null;
  const brandOptions = narrow(
    brands.map((b) => ({ value: b, label: b })),
    qBrand,
    brand,
  );

  const selectFor = (
    kind: "brand" | "model",
    id: string,
    labelId: string,
    value: string,
    options: { value: string; label: string; unknown?: boolean }[],
    ph: string,
    disabled: boolean,
    onChange: (v: string) => void,
  ) =>
    native ? (
      <div className="dc-sw dc-sw--v">
        <select className="dc-s" id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">{ph}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {tx(o.label)}
            </option>
          ))}
        </select>
        <span className={`dc-v${value ? "" : " is-ph"}`} aria-hidden="true">
          {options.find((o) => o.value === value)?.label ?? ph}
        </span>
        <Ic name="ic-chev-down" w={16} />
      </div>
    ) : (
      <DesignSelect
        id={id}
        labelId={labelId}
        value={value}
        options={options}
        placeholder={ph}
        disabled={disabled}
        onChange={onChange}
        key={kind}
      />
    );

  return (
    <div className="dc-body" data-flash={flash}>
      {" "}
      <div className="dc-how">
        {" "}
        <p className="dc-how-t">{tx("Cách nhanh nhất")}</p>{" "}
        <p>{tx("Mở bàn phím gọi điện, bấm")}{" "}
          <button
            className={`dc-code${ok ? " is-ok" : ""}`}
            type="button"
            aria-label={ok ? tx("Đã sao chép mã *#06#") : tx("Sao chép mã *#06#")}
            title={tx("Sao chép mã")}
            onClick={() => copy("*#06#")}
          >
            <span className="dc-code-t">*#06#</span>
            <Ic name={ok ? "ic-yes" : "ic-copy"} w={14} />
          </button>
        </p>{" "}
        <p>{tx("Thấy mã")}{" "}<b>EID</b>{" "}{tx("là máy hỗ trợ eSIM; không thấy là không hỗ trợ.")}</p>{" "}
        <p className="dc-how-n">{tx("Lưu ý: chỉ tính EID (32 chữ số), không tính IMEI hay MEID.")}</p>{" "}
      </div>{" "}
      <p className="dc-lbl" id="dcPick">{tx("Hoặc chọn kiểu máy của bạn để kiểm tra:")}</p>{" "}
      <div className="dc-sels">
        {" "}
        <div className="dc-f">
          <label className="dc-fl" htmlFor={native ? "dcBrand" : "dcBrandBtn"} id="dcBrandL">{tx("Hãng")}</label>
          <SelectSearch id="dcBrandQ" value={qBrand} onChange={setQBrand} label={tx("Tìm hãng")} />
          {selectFor("brand", "dcBrand", "dcBrandL", brand, brandOptions, tx("Chọn hãng"), false, (v) => {
            setBrand(v as Brand | "");
            setModel("");
            setQModel("");
          })}
        </div>{" "}
        <div className="dc-f">
          <label className="dc-fl" htmlFor={native ? "dcModel" : "dcModelBtn"} id="dcModelL">{tx("Kiểu máy")}</label>
          <SelectSearch id="dcModelQ" value={qModel} onChange={setQModel} label={tx("Tìm kiểu máy")} />
          {selectFor("model", "dcModel", "dcModelL", model, modelOptions, tx("Chọn kiểu máy"), !brand, setModel)}
        </div>{" "}
      </div>{" "}
      <div className={`dc-res${result ? " " + result.cls : ""}`} id="dcRes" role="status" hidden={!result} aria-live="polite">
        {result?.text}
        {result?.cls === "ok" && isAppleBrand(brand) && <small> {tx(APPLE_NOTE)}</small>}
      </div>{" "}
      <button className="dc-all" type="button" aria-haspopup="dialog" onClick={() => onAll(brand)}>{tx("Xem tất cả thiết bị hỗ trợ")}<Ic name="ic-chev-right" w={13} />
      </button>{" "}
    </div>
  );
}

/** "Thiết bị hỗ trợ eSIM" modal (#devOv). */
export function DeviceModal({
  open,
  onClose,
  lang,
  initialBrand,
}: {
  open: boolean;
  onClose: () => void;
  lang: string;
  initialBrand: Brand | "";
}) {
  const tx = useT();
  const devices = useDeviceList(lang);
  const brands = useMemo(() => brandsOf(devices), [devices]);
  const [q, setQ] = useState("");
  const [picked, setBrand] = useState<Brand>("");
  // The sheet keeps the height it opened with while searching or switching
  // brands, as in the design: a search with no match no longer shrinks it
  // (vande-0612 #046 C27).
  const sheet = useRef<HTMLDivElement>(null);
  const freeze = () => {
    const el = sheet.current;
    if (el && !el.style.height) el.style.height = `${el.offsetHeight}px`;
  };
  useEffect(() => {
    if (open) {
      setQ("");
      setBrand(initialBrand);
      if (sheet.current) sheet.current.style.height = "";
    }
  }, [open, initialBrand]);
  // Every CMS brand is a tab, under its own name (vande-0612 #026).
  const brand = picked && brands.includes(picked) ? picked : (brands[0] ?? "");
  // With every brand a tab the row scrolls: bring the chosen one into view.
  useEffect(() => {
    if (!open || !brand) return;
    const t = window.setTimeout(() => {
      const tab = Array.from(document.querySelectorAll<HTMLElement>("#devTabs .dv-tab")).find((el) => el.dataset.brand === brand);
      tab?.scrollIntoView({ block: "nearest", inline: "center" });
    }, 50);
    return () => window.clearTimeout(t);
  }, [open, brand]);
  const needle = fold(q.trim());
  const shown = devices.filter((d) =>
    needle ? fold(d.name).includes(needle) || fold(d.brand).includes(needle) : d.brand === brand,
  );
  return (
    <Overlay id="devOv" open={open} onClose={onClose}>
      <div className="modal modal--md" role="dialog" aria-labelledby="devTitle" aria-modal="true" ref={sheet}>
        {" "}
        <div className="modal-hd">
          {" "}
          <div className="modal-top">
            <div>
              <div className="modal-title modal-title--sm" id="devTitle">{tx("Thiết bị hỗ trợ eSIM")}</div>
              <p className="modal-desc">{tx("Chọn hãng hoặc gõ tên máy để tìm nhanh")}</p>
            </div>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>{" "}
          <div className="search" id="devSearch">
            <Ic name="ic-search" w={15} />
            <input
              aria-label={tx("Tìm thiết bị")}
              autoComplete="off"
              id="devQ"
              placeholder={tx("Tìm thiết bị…")}
              type="search"
              value={q}
              onChange={(e) => {
                freeze();
                setQ(e.target.value);
              }}
            />
            <button className="search-clr" type="button" aria-label={tx("Xoá tìm kiếm")} hidden={!q} onClick={() => setQ("")}>
              <Ic name="ic-close" w={12} />
            </button>
          </div>{" "}
          <div className="dv-tabs" id="devTabs" role="group" aria-label={tx("Hãng")}>
            {brands.map((b) => (
              <button
                key={b}
                className="dv-tab"
                type="button"
                aria-pressed={!needle && b === brand}
                data-brand={b}
                onClick={() => {
                  freeze();
                  setBrand(b);
                  setQ("");
                }}
              >
                {b}
              </button>
            ))}
          </div>{" "}
        </div>{" "}
        <div className="modal-body" tabIndex={0}>
          {" "}
          <ul className="dv-list" id="devList">
            {shown.map((d) => (
              <li className="dv-item" data-b={isAppleBrand(d.brand) ? "apple" : d.brand} key={d.name}>
                {d.name}
              </li>
            ))}{" "}
          </ul>{" "}
          <div className="ctr-empty" id="devEmpty" hidden={shown.length > 0}>
            <Ic name="ic-search" w={36} />
            <p>{tx("Không tìm thấy thiết bị phù hợp.")}<br />{tx("Hãy kiểm tra bằng mã")}{" "}<b>*#06#</b>{" "}{tx("hoặc xem danh sách đầy đủ bên dưới.")}</p>
          </div>{" "}
        </div>{" "}
        <div className="modal-ft dv-ft">
          <p className="modal-note">{tx("Không thấy thiết bị của bạn? Danh sách đầy đủ, cập nhật mới nhất có trên esim.vn.")}</p>
          <a href={localizedHref(lang, "esim-supported-devices")} className="btn btn-block btn-dark" rel="noopener" target="_blank">{tx("Xem danh sách đầy đủ trên esim.vn")}<Ic name="ic-chev-right" w={14} />
          </a>
        </div>{" "}
      </div>
    </Overlay>
  );
}

/** "Xác thực thuê bao (eKYC)" modal (#ekycOv). */
export function EkycModal({ open, onClose, carrierLabel }: { open: boolean; onClose: () => void; carrierLabel: string }) {
  const tx = useT();
  const app = `app ${carrierLabel}`;
  const [guide, setGuide] = useState<number | null>(null);
  const card = (i: number, icon: string, name: string, sub: string, steps: ReactNode[]) => (
    <button className="opt-card" type="button" aria-expanded={guide === i} onClick={() => setGuide(guide === i ? null : i)}>
      <span className="opt-ico">
        <Ic name={icon} w={48} />
      </span>
      <span className="opt-name">
        {name}
        <small>{sub}</small>
      </span>
      <span className="opt-link">{tx("Xem hướng dẫn")}{" "}<Ic name="ic-chev-right" w={12} />
      </span>{" "}
      <span className="opt-guide" hidden={guide !== i}>
        <ol>
          {steps.map((s, k) => (
            <li key={k}>{s}</li>
          ))}
        </ol>
      </span>
    </button>
  );
  const openStep = (
    <>{tx("Mở")}{" "}{app}{tx(", chọn")}{" "}<strong>{tx("“Xác thực danh tính”")}</strong>
    </>
  );
  return (
    <Overlay id="ekycOv" open={open} onClose={onClose} top>
      <div className="modal modal--kyc" role="dialog" aria-labelledby="ekycTitle" aria-modal="true">
        {" "}
        <div className="modal-hd modal-hd--danger">
          {" "}
          <div className="modal-top">
            <span className="modal-badge">
              <Ic name="ic-id-card" w={12} />{tx("Hướng dẫn xác thực thuê bao")}</span>
            <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
              <Ic name="ic-x" w={24} />
            </button>
          </div>{" "}
          <div className="modal-title" id="ekycTitle">{tx("Xác thực thuê bao (eKYC)")}</div>{" "}
          <ul className="modal-sub">
            {" "}
            <li>
              <Ic name="ic-info" w={15} />
              <span>{tx("Theo quy định tại Việt Nam, mọi khách hàng phải xác thực danh tính để sử dụng eSIM.")}</span>
            </li>{" "}
            <li>
              <Ic name="ic-device-lines" w={15} />
              <span>{tx("Cần cài đặt ứng dụng của nhà mạng để xác thực danh tính.")}</span>
            </li>{" "}
          </ul>{" "}
        </div>{" "}
        <div className="modal-body">
          {" "}
          <div className="notice">
            💡 <strong>{tx("Mẹo nhanh:")}</strong>{" "}{tx("Chuẩn bị sẵn")}{" "}<strong>{tx("CCCD gắn chip")}</strong>{" "}{tx("hoặc")}{" "}<strong>{tx("Hộ chiếu")}</strong>{" "}{tx("trước khi bắt đầu để quá trình xác thực diễn ra nhanh và suôn sẻ nhất.")}</div>{" "}
          <div className="section-lbl">{tx("Hình thức xác thực được hỗ trợ")}</div>{" "}
          <div className="opt-grid">
            {" "}
            {card(0, "ic-id-lg", tx("CCCD gắn chip"), tx("Dành cho công dân Việt Nam"), [
              openStep,
              tx("Chụp mặt trước và mặt sau CCCD gắn chip"),
              tx("Quét khuôn mặt để đối chiếu (nhìn thẳng, đủ sáng)"),
            ])}{" "}
            {card(1, "ic-passport-lg", tx("Hộ chiếu nước ngoài"), tx("Dành cho người nước ngoài"), [
              openStep,
              tx("Chụp trang thông tin cá nhân của hộ chiếu (còn hiệu lực)"),
              tx("Quét khuôn mặt để đối chiếu (nhìn thẳng, đủ sáng)"),
            ])}{" "}
          </div>{" "}
          <div className="acc acc--line">
            <div className="acc-title">{tx("Câu hỏi thường gặp")}</div>{" "}
            <AccItem q={<>{tx("Thông tin của tôi có được bảo mật không?")}<Ic name="ic-chev-down" w={15} /></>}>{tx("Hoàn toàn. Dữ liệu được mã hoá và chỉ dùng để đăng ký thuê bao chính chủ theo quy định của cơ quan quản lý viễn thông.")}</AccItem>{" "}
            <AccItem q={<>{tx("Người nước ngoài có đăng ký được không?")}<Ic name="ic-chev-down" w={15} /></>}>{tx("Có. Hệ thống chấp nhận Hộ chiếu nước ngoài còn hiệu lực khi xác thực trên")}{" "}{app}.
            </AccItem>{" "}
            <AccItem q={<>{tx("Một CCCD đăng ký được bao nhiêu thuê bao?")}<Ic name="ic-chev-down" w={15} /></>}>{tx("Theo quy định hiện hành, mỗi giấy tờ tuỳ thân được đăng ký tối đa 3 thuê bao trên mỗi nhà mạng.")}</AccItem>{" "}
            <AccItem q={<>{tx("Nếu xác thực thất bại, tôi phải làm gì?")}<Ic name="ic-chev-down" w={15} /></>}>{tx("Bạn có thể thử lại nhiều lần. Nếu vẫn thất bại, liên hệ hỗ trợ 24/7 qua chat trong ứng dụng hoặc gửi email hotro@esim.com.vn.")}</AccItem>{" "}
          </div>{" "}
        </div>{" "}
        <div className="modal-ft">
          {" "}
          <button className="btn btn-block btn-danger btn-lg" type="button" data-close="">
            <Ic name="ic-check-badge" w={16} />{tx("Đã hiểu, tiếp tục mua eSIM")}</button>{" "}
          <p className="modal-note">
            <Ic name="ic-info" w={13} />{tx("Cần hỗ trợ? Liên hệ qua Chat hoặc email hotro@esim.com.vn")}</p>{" "}
        </div>{" "}
      </div>
    </Overlay>
  );
}

/** Cross-sell card for another domestic carrier (`.cross-card`). */
export function CrossCard({
  href,
  meta,
  fromVnd,
  showPrefix,
}: {
  href: string;
  meta: CarrierMeta;
  fromVnd: number;
  showPrefix?: boolean;
}) {
  const vnd = useVnd();
  const tx = useT();
  const lang = useDesignLang();
  // No price until its eSIMs are imported (vande-1411 #025).
  const parts = fromVnd > 0 ? [tx("Từ {0}", vnd(fromVnd))] : [];
  if (meta.network) parts.push(tx("Hạ tầng {0}", meta.network));
  // v62/v47: price and network only, no prefix (spec D8).
  void showPrefix;
  const name = meta.label;
  return (
    <a href={href} className="cross-card">
      <span className="cross-logo cross-op" style={{ "--op": meta.logoBg } as React.CSSProperties}>
        <svg viewBox="0 0 36 36" aria-hidden="true" focusable="false">
          <text
            x="18"
            y="21.5"
            textAnchor="middle"
            textLength={Math.min(28, 4 + name.length * 4)}
            lengthAdjust="spacingAndGlyphs"
            fill="#fff"
            fontSize="10"
            fontWeight="700"
          >
            {name}
          </text>
        </svg>
      </span>
      <div className="cross-txt">
        <h3 className="cross-title">{esimName(meta.label, lang as "vi" | "en")}</h3>
        <span className="cross-price">{parts.join(" · ")}</span>
      </div>
      {/* The design's arrow carries only class "ic" (its markup drops cross-arrow), so no -90° turn. */}
      <Ic name="ic-chev-right" w={18} cls="ic" />
    </a>
  );
}

/** The plan line used in summaries: "WIN119P · 30 ngày". */
export function planCycleLine(plan: Plan | null, days: number, lang: string): string {
  return plan ? `${plan.providerPlanId} · ${dayLabel(days, lang)}` : "";
}

/** Vietnam's picture and flag as set in the CMS (vande #029). */
export type DomesticCountry = { avatarUrl: string | null; flagUrl: string | null };

/** Vietnam's flag: the CMS image when set, else the design's drawing. */
export function VnFlag({ url, w, h }: { url?: string | null; w: number; h: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="flag" src={url} alt="VN" width={w} height={h} loading="lazy" decoding="async" />;
  }
  return <Ic name="fl-vn" w={w} h={h} cls="flag" label="VN" />;
}
