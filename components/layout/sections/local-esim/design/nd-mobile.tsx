"use client";


import { esimName } from "@/lib/esim-name";
import type { Locale } from "@/lib/i18n-config";
import { footerReached, useChatAboveBar } from "../../region-group/design/buy-bar";
import { useT } from "./design-i18n";
import { getCloudinaryTransformedUrl } from "@/lib/image-utils";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LocalCarrier } from "@/lib/api";
import { carrierName, getCarrierMeta, carrierInitial, type CarrierMeta } from "../carrier-meta";
import { Ic } from "./nd-icons";
import { dataTitle, dayLabel, techOf, variantFor } from "./nd-model";
import { useVnd, type DomesticPurchase } from "./nd-state";
import {
  AccItem,
  CrossCard,
  DeliveryRows,
  DeviceCheck,
  DeviceModal,
  FeatureRows,
  Overlay,
  Qty,
  StockAlert,
  VoucherRows,
  planCycleLine,
  radioKeys,
  type Brand,
  VnFlag,
  type DomesticCountry,
  WasPrice,
  FloatTip,
} from "./nd-parts";
import { DeviceNow } from "./device-check-tabs";
import { ClampDesc, SpecModal } from "./m-shared";
import { CycleChips, NdEkycNote, NdKycModal, NdpCard } from "./nd-v70";

const HERO =
  "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop";

interface Props {
  p: DomesticPurchase;
  meta: CarrierMeta;
  lang: string;
  otherCarriers: LocalCarrier[];
  crossHref: (provider: string) => string;
  breadcrumb: { home: string; destinations: string; vietnam: string };
  /** Vietnam's picture and flag from the CMS (vande #029). */
  country: DomesticCountry | null;
  /** Its local destination's description P1, in place of the stock copy (vande-1411 #025). */
  intro?: string | null;
}

/**
 * Mobile layout of the domestic-eSIM carrier page — a port of
 * "esim-noi-dia-mobile-v45.html" (#066, test round 4). The design's own top
 * bar is left out: the site header is shared by every page.
 */
export function NdMobile({ p, meta, lang, otherCarriers, crossHref, breadcrumb, country, intro }: Props) {
  const vnd = useVnd();
  // The CMS picture of Vietnam when set; the design's photo otherwise (vande #029).
  const hero = getCloudinaryTransformedUrl(country?.avatarUrl ?? undefined, { width: 1200, height: 840, quality: "auto:good", gravity: "center" });
  const tx = useT();
  const plan = p.plan;
  const [ekyc, setEkyc] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [devBrand, setDevBrand] = useState<Brand | "">("");
  const [vch, setVch] = useState(false);
  const [spec, setSpec] = useState(false);

  // The local destination's icon when set, else the brand colour (vande-1411 #025).
  const logoStyle: CSSProperties = meta.iconUrl
    ? { backgroundImage: `url(${meta.iconUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
    : { background: meta.logoBg };
  const line = planCycleLine(plan, p.days, lang);

  // "Xem thêm N gói 5G": on a page that sells both, 5G cards fold away until
  // asked for — the chosen one always stays in view (design's #moreBtn).
  const [more, setMore] = useState(false);
  const is5g = (g: (typeof p.highSpeed)[number]) => techOf(variantFor(g, p.days)) === "5G";
  const foldable = p.highSpeed.some((g) => !is5g(g)) && p.highSpeed.some(is5g);
  const folded = foldable ? p.highSpeed.filter((g) => is5g(g) && !more && p.group?.key !== g.key).length : 0;

  // The buy bar shows once the page is scrolled and the plans are in reach.
  const buyRef = useRef<HTMLDivElement>(null);
  const plansRef = useRef<HTMLDivElement>(null);
  const [buyShow, setBuyShow] = useState(false);
  useChatAboveBar(buyRef, buyShow);
  const [tight, setTight] = useState(0);
  useEffect(() => {
    const update = () => {
      const bar = buyRef.current;
      const plans = plansRef.current;
      if (!bar || !plans) return;
      setBuyShow(
        scrollY > 0 && plans.getBoundingClientRect().top < innerHeight - bar.offsetHeight && !footerReached()
      );
    };
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    requestAnimationFrame(update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, []);
  // Shrink the price text when the plan line and price do not fit (is-tight).
  useEffect(() => {
    const info = buyRef.current?.querySelector<HTMLElement>(".m-buy-info");
    if (!info) return;
    setTight(0);
    requestAnimationFrame(() => {
      if (info.scrollWidth > info.clientWidth) {
        setTight(1);
        requestAnimationFrame(() => info.scrollWidth > info.clientWidth && setTight(2));
      }
    });
  }, [p.net, p.quantity, p.days, p.plan?.id]);

  // "Không đúng máy của bạn?" (spec B9.8): open the device check, bring it into view, flash it.
  const [devGo, setDevGo] = useState(0);
  // The detected name ("iPhone") picks its brand in the check (vande-0612 #026).
  const [devHint, setDevHint] = useState("");
  const goDeviceCheck = (hint?: string) => {
    setDevHint(hint ?? "");
    setDevGo((n) => n + 1);
  };
  useEffect(() => {
    if (!devGo) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(
      () => document.getElementById("dcCard")?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }),
      60,
    );
    return () => window.clearTimeout(t);
  }, [devGo]);

  const pickFromKeys = (el: HTMLElement) => {
    const g = [...p.highSpeed, ...p.unlimited].find((x) => x.variants.some((v) => `p${v.providerPlanId}` === el.id));
    if (g) p.selectGroup(g);
  };

  return (
    <div className="ndm nd dv4 m tidy tv">
      <FloatTip />
      <main className="m-app">
        {" "}
        <nav aria-label="Breadcrumb" className="bc">
          <ol>
            <li>
              <a href={breadcrumb.home} aria-label={tx("Trang chủ")} style={{ display: "inline-flex", alignItems: "center" }}>
                {/* Phones: the house icon in place of the word (vande-0612 #046 C27). */}
                <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg>
              </a>
            </li>
            <li>
              <a href={breadcrumb.destinations}>{tx("Điểm đến")}</a>
            </li>
            <li>
              <a href={breadcrumb.vietnam}>{tx("Việt Nam")}</a>
            </li>
            <li>
              <span aria-current="page">{esimName(meta.label, lang as Locale)}</span>
            </li>
          </ol>
        </nav>{" "}
        <div className="m-hero" style={{ "--hero-bg": `linear-gradient(160deg,${meta.logoBg},#F2784B,#F5C518)` } as CSSProperties}>
          {" "}
          <picture>
            <source
              media="(min-width:37.5rem)"
              sizes="100vw"
              srcSet={hero || `${HERO}&q=60&w=1200&h=540 1200w, ${HERO}&q=60&w=1800&h=800 1800w, ${HERO}&q=45&w=2400&h=1067 2400w`}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={tx("Thành phố Việt Nam về đêm")}
              decoding="async"
              fetchPriority="high"
              height={336}
              sizes="100vw"
              src={hero || `${HERO}&q=60&w=800&h=560`}
              srcSet={hero ? undefined : `${HERO}&q=60&w=480&h=336 480w, ${HERO}&q=60&w=800&h=560 800w, ${HERO}&q=50&w=1200&h=840 1200w, ${HERO}&q=45&w=1320&h=924 1320w`}
              width={480}
            />
          </picture>{" "}
          <div className="m-hero-in">
            {" "}
            <div className="m-rate" role="img" aria-label={tx("Đánh giá 4,7 trên 5 từ hơn 97.000 lượt trên Trustpilot")}>
              <b>4.7</b>
              <Ic name="ic-star" w={13} />{tx("97.400+ đánh giá")}<span className="m-rate-tp">
                <Ic name="ic-star" w={11} />
                Trustpilot
              </span>
            </div>{" "}
            <div className="m-hero-t">
              <span className="nd-logo pic-flag" aria-hidden="true" style={logoStyle}>
                {meta.iconUrl ? null : carrierInitial(meta)}
              </span>
              <h1>{esimName(meta.label, lang as Locale)}</h1>
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <div className="m-sec m-sheet">
          {" "}
          {/* The local destination's description P1 (vande-1411 #025). */}
          <ClampDesc>
          {intro ? <p className="m-desc" data-testid="product-description">{intro}</p> : <p className="m-desc">
            {esimName(meta.label, lang as Locale)}{" "}{tx("— nhà mạng nội địa")}{meta.network ? tx(" trên hạ tầng {0}", meta.network) : ""}{tx(", sóng 4G/5G toàn quốc.")}{meta.phonePrefix ? tx(" Có số thuê bao đầu {0},", meta.phonePrefix) : tx(" Có số thuê bao,")}{" "}{tx("tất cả gói đều dùng được Data + Gọi + SMS, gia hạn theo chu kỳ hàng tháng.")}</p>}
          </ClampDesc>{" "}
          <div className="price-row price-row--vch" id="priceAnchor">
            <button className="pv" type="button" id="vchTag" aria-haspopup="dialog" onClick={() => setVch(true)}>
              <span className="price-now" id="priceNet">
                {plan ? vnd(p.net) : "—"}
              </span>
            {plan && <WasPrice list={p.listTotal} now={p.total} />}
              <span className="pv-lbl">
                <Ic name="ic-ticket" w={14} />
                {p.voucher ? tx("Giá sau voucher") : tx("Chi tiết giá")}
                <Ic name="ic-chev-right" w={12} />
              </span>
            </button>
          </div>{" "}
          <div className="daily-row">
            <span className="daily-detail" id="dOSDetail">
              {plan
                ? `${tx("Gói: {0}", `${plan.providerPlanId} · ${dataTitle(plan, lang)} · ${dayLabel(p.days, lang)}`)}${p.quantity > 1 ? ` · ${p.quantity} eSIM` : ""}`
                : ""}
            </span>
          </div>
          <DeviceNow lang={lang} onGo={goDeviceCheck} />
        </div>{" "}
        <section className="m-step" aria-labelledby="step1">
          {" "}
          <h2 className="sec-lbl" id="step1">
            <span className="sec-num">
              <span className="sr-only">{tx("Bước")}{" "}</span>1
            </span>
            <span className="sr-only">. </span>
            <span>{tx("Chọn gói cước")}</span>
          </h2>{" "}
          <div id="plans" role="radiogroup" aria-labelledby="step1" ref={plansRef} onKeyDown={(e) => radioKeys(e, pickFromKeys)}>
            {p.highSpeed.length > 0 && (
              <div className="pg pg--scroll" role="group" aria-labelledby="pg1">
                {" "}
                <div className="pg-hd">
                  <Ic name="ic-zap" w={14} />
                  <h3 className="pg-title" id="pg1">{tx("Gói Data tốc độ cao")}</h3>
                  <span className="pg-line" aria-hidden="true" />
                  <span className="pg-count">{p.highSpeed.length}{" "}{tx("gói")}</span>
                </div>{" "}
                <div className="ndp-grid">
                  {p.highSpeed.map((g) => {
                    const extra = foldable && is5g(g);
                    return (
                      <NdpCard
                        key={g.key}
                        group={g}
                        days={p.days}
                        carrier={meta.label}
                        selected={p.group?.key === g.key}
                        onSelect={() => p.selectGroup(g)}
                        extra={extra}
                        hidden={extra && !more && p.group?.key !== g.key}
                      />
                    );
                  })}
                </div>{" "}
                {foldable && (
                  <button
                    className={`nd-more${more ? " is-open" : ""}`}
                    type="button"
                    aria-expanded={more}
                    id="moreBtn"
                    hidden={!more && folded === 0}
                    onClick={() => setMore(!more)}
                  >
                    <span id="moreTxt">{more ? tx("Thu gọn gói 5G") : tx("Xem thêm {0} gói 5G", folded)}</span>
                    <Ic name="ic-chev-down" w={16} />
                  </button>
                )}
              </div>
            )}
            {p.unlimited.length > 0 && (
              <div className="pg pg--scroll" role="group" aria-labelledby="pg2">
                {" "}
                <div className="pg-hd">
                  <Ic name="ic-infinity" w={14} />
                  <h3 className="pg-title" id="pg2">{tx("Gói Data không giới hạn")}</h3>
                  <span className="pg-line" aria-hidden="true" />
                  <span className="pg-count">{p.unlimited.length}{" "}{tx("gói")}</span>
                </div>{" "}
                <div className="ndp-grid">
                  {p.unlimited.map((g) => (
                    <NdpCard key={g.key} group={g} days={p.days} carrier={meta.label} selected={p.group?.key === g.key} onSelect={() => p.selectGroup(g)} />
                  ))}
                </div>{" "}
              </div>
            )}
          </div>{" "}
          {p.groups.length > 0 && <NdEkycNote onOpen={() => setEkyc(true)} mobile />}
        </section>{" "}
        <section className="m-step" aria-labelledby="stepC">
          <h2 className="sec-lbl" id="stepC">
            <span className="sec-num">
              <span className="sr-only">{tx("Bước")}{" "}</span>2
            </span>
            <span className="sr-only">. </span>
            <span>{tx("Chọn chu kỳ sử dụng")}</span>
          </h2>
          <CycleChips p={p} />
        </section>{" "}
        <section className="m-step" aria-labelledby="step2">
          {" "}
          <h2 className="sec-lbl" id="step2">
            <span className="sec-num">
              <span className="sr-only">{tx("Bước")}{" "}</span>3
            </span>
            <span className="sr-only">. </span>
            <span>{tx("Số lượng eSIM")}</span>
          </h2>{" "}
          <div className="m-qty">
            <div className="m-row">
              <span className="m-row-l" id="qtyLbl">{tx("Mỗi eSIM dùng cho 1 máy")}</span>
              <Qty p={p} labelId="qtyLbl" />
            </div>
            <StockAlert p={p} />
          </div>{" "}
          <div className="trust">
            <div className="ti">
              <Ic name="ic-shield" w={14} />{tx("Thanh toán an toàn")}</div>
            <div className="ti">
              <Ic name="ic-headset" w={14} />{tx("Hỗ trợ 24/7")}</div>
            <div className="ti">
              <Ic name="ic-mailfast" w={14} />{tx("Nhận eSIM ngay")}</div>
          </div>{" "}
        </section>{" "}
        <section className="m-acc" aria-label={tx("Thông tin chi tiết")}>
          <AccItem
            heading
            openSignal={devGo}
            q={
              <>
                <Ic name="ic-device" w={16} />
                <span>{tx("Kiểm tra thiết bị hỗ trợ eSIM")}</span>
                <Ic name="ic-chev-down" w={16} />
              </>
            }
          >
            <section className={`dc dc--sel${devGo ? " is-flash" : ""}`} aria-label={tx("Kiểm tra thiết bị hỗ trợ eSIM")} id="dcCard" key={`dc${devGo}`}>
              {" "}
              <DeviceCheck
                lang={lang}
                native
                hint={devHint}
                onAll={(b) => {
                  setDevBrand(b);
                  setDevOpen(true);
                }}
              />{" "}
            </section>
          </AccItem>{" "}
        </section>{" "}
        {otherCarriers.length > 0 && (
          <section className="m-cross" aria-labelledby="crossHd">
            {" "}
            <h2 className="cross-hd" id="crossHd">{tx("Xem các eSIM nội địa khác")}</h2>{" "}
            <p className="cross-lead">{tx("Mỗi nhà mạng có hạ tầng sóng, đầu số và bảng giá riêng — chọn gói phù hợp nhất với nhu cầu data và gọi của bạn.")}</p>{" "}
            <div className="m-cross-list">
              {otherCarriers.map((c) => (
                <CrossCard key={c.provider} href={crossHref(c.provider)} meta={{ ...getCarrierMeta(c.provider), label: carrierName(c.provider, lang, c.destination) }} fromVnd={c.fromVndPrice} />
              ))}
            </div>{" "}
          </section>
        )}{" "}
      </main>
      <div
        className={`m-buy${buyShow ? " show" : ""}${tight ? " is-tight" : ""}${tight > 1 ? " is-tight2" : ""}`}
        id="mBuy"
        role="region"
        aria-label={tx("Mua nhanh")}
        ref={buyRef}
      >
        {" "}
        <div className="m-buy-info">
          <div className="m-buy-plan">
            <span className="m-buy-pn">
              <span id="mPlan">{line}</span>
              <span className="m-buy-qty" id="mQty" hidden={p.quantity < 2}>
                {p.quantity} eSIM
              </span>
            </span>
            <button className="m-buy-det" type="button" aria-haspopup="dialog" onClick={() => setSpec(true)}>
              <Ic name="ic-info" w={14} />
              <span className="m-det-t">{tx("Chi tiết gói")}</span>
            </button>
          </div>
          <button className="m-buy-price" type="button" aria-haspopup="dialog" onClick={() => setVch(true)}>
            <Ic name="ic-ticket" w={14} />
            <span className="sr-only">{p.voucher ? tx("Giá sau voucher ") : tx("Giá ")}</span>
            <span id="mTotal">{vnd(p.net)}</span>
            {p.net < p.total && (
              <>
                <span className="sr-only">{tx(", giá trước voucher")}{" "}</span>
                <s className="m-buy-old" id="mTotalOld">
                  {vnd(p.total)}
                </s>
              </>
            )}
          </button>
        </div>{" "}
        <button className="btn btn-outline m-cart" type="button" aria-label={tx("Thêm vào giỏ hàng")} disabled={!plan} onClick={p.addToCart}>
          <Ic name="ic-cart" w={20} />
        </button>{" "}
        <button className="btn btn-primary m-buy-cta" type="button" id="buyBtn" disabled={!plan} onClick={p.buyNow}>{tx("Mua ngay")}</button>{" "}
      </div>{" "}
      <NdKycModal open={ekyc} onClose={() => setEkyc(false)} />
      <SpecModal open={spec} onClose={() => setSpec(false)} title={tx("Chi tiết {0}", esimName(meta.label, lang as Locale))} planLine={plan ? tx("Gói: {0}", line) : ""}>
        {(t) =>
          t === 0 ? (
            <FeatureRows meta={meta} plan={plan} onEkyc={() => setEkyc(true)} ekycTitle={tx("eSIM {0} cần xác thực thuê bao (eKYC)", meta.label)} />
          ) : (
            <DeliveryRows plan={plan} />
          )
        }
      </SpecModal>
      <DeviceModal open={devOpen} onClose={() => setDevOpen(false)} lang={lang} initialBrand={devBrand} />
      <Overlay id="vchOv" open={vch} onClose={() => setVch(false)}>
        <div className="modal modal--vch" role="dialog" aria-labelledby="vpT" aria-modal="true">
          {" "}
          <div className="modal-hd">
            <div className="modal-top">
              <div>
                <div className="modal-title modal-title--sm" id="vpT">{tx("Chi tiết giá")}</div>
                <p className="modal-desc" id="vchPlan">
                  {p.quantity} eSIM · {line}
                </p>
              </div>
              <button className="btn-close" type="button" aria-label={tx("Đóng")} data-close="">
                <Ic name="ic-x" w={24} />
              </button>
            </div>
          </div>{" "}
          <div className="modal-body">
            <VoucherRows p={p} />
          </div>{" "}
          <div className="modal-ft">
            <button className="btn btn-block btn-dark" type="button" data-close="">{tx("Đã hiểu")}</button>
          </div>{" "}
        </div>
      </Overlay>
    </div>
  );
}
