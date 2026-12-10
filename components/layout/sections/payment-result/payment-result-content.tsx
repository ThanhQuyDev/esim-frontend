"use client";

import { planDisplayName } from "@/lib/plan-display-name";
import { useState, useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle,
  Home,
  Mail,
  User,
  Clock,
  Wallet,
  Coins,
  Loader2,
  AlertTriangle,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { localizedHref } from "@/lib/route-mapping";
import { Button } from "@/components/ui/button";
import { getResponseCodeMessage } from "@/lib/onepay";
import { formatExu, useOrderByNumber, useCart, type EsimInfo, type OrderItemPlan } from "@/lib/hooks";
import { clearCart as clearLocalCart } from "@/lib/cart";
import { OrderInfoCard } from "./order-info-card";
import { EsimLoadingState } from "./esim-loading-state";
import { EsimCard } from "./esim-card";
import { PaymentFailedState } from "./payment-failed-state";
import { paymentResultTranslations } from "./translations";

interface PaymentResultContentProps {
  lang: "en" | "vi";
}

function formatVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PaymentResultContent({ lang }: PaymentResultContentProps) {
  const searchParams = useSearchParams();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [lastOrderInfo, setLastOrderInfo] = useState<{
    exuUsed?: number;
    referralDiscount?: number;
    referralCode?: string | null;
  } | null>(null);
  const t = paymentResultTranslations[lang];
  const { isApiCart, clear: clearApiCart } = useCart();
  const cartClearedRef = useRef(false);

  // Parse OnePay callback query params
  const responseCode = searchParams.get("vpc_TxnResponseCode") || "";
  const orderNumber = searchParams.get("vpc_MerchTxnRef") || searchParams.get("orderNumber") || "";
  const transactionNo = searchParams.get("vpc_TransactionNo") || "";
  const amount = parseInt(searchParams.get("vpc_Amount") || "0", 10) / 100;
  const message = searchParams.get("vpc_Message") || "";

  const isSuccess = responseCode === "0";
  const isPending = responseCode === "" && !!orderNumber;
  const responseMessage = getResponseCodeMessage(responseCode, lang);

  // Detect topup orders by their orderNumber prefix; ADDON- is an add-on.
  const isTopup = orderNumber.startsWith("TOPUP-") || orderNumber.startsWith("ADDON-");

  // Fetch order details when payment succeeded OR when checking pending order status
  const {
    data: orderData,
    isFetching: isPolling,
    dataUpdatedAt,
  } = useOrderByNumber(orderNumber, isSuccess || isPending);

  // Check if a "pending" page visit is actually a paid order
  const isOrderPaid = orderData?.status === "paid";
  const showSuccess = isSuccess || (isPending && isOrderPaid);

  // Topup-specific status flags driven by polling
  const orderStatus = orderData?.status;
  const isTopupCompleted = isTopup && orderStatus === "completed";
  const isTopupFailed = isTopup && orderStatus === "failed";
  const isTopupManual = isTopup && orderStatus === "MANUAL_INTERVENTION";
  const isTopupAwaiting =
    isTopup && (isPolling || orderStatus === "pending" || orderStatus === "paid");

  /**
   * Every eSIM in the order, each labelled with the package it came from (#044).
   *
   * `#n` is appended only when the customer bought more than one of THAT
   * package, and the count is taken per plan rather than per order item: a
   * Gadget Korea purchase is split into one order item per unit, so counting
   * within an item would label every eSIM as the only one of its kind.
   */
  const esimEntries = useMemo(() => {
    const items = orderData?.items ?? [];

    const planKeyOf = (item: (typeof items)[number]) =>
      String(item.planId ?? item.plan?.id ?? item.plan?.name ?? "unknown");

    const countByPlan = new Map<string, number>();
    for (const item of items) {
      const key = planKeyOf(item);
      countByPlan.set(key, (countByPlan.get(key) ?? 0) + (item.esims?.length ?? 0));
    }

    const seenByPlan = new Map<string, number>();
    const entries: { esim: EsimInfo; title: string; plan: OrderItemPlan | null }[] = [];
    for (const item of items) {
      const key = planKeyOf(item);
      // No plan on the item (an older order, or a provider payload without it)
      // falls back to the previous generic heading rather than showing nothing.
      // Named like the CMS, minutes / SMS spelled out (#033, test round 4).
      const name = planDisplayName(item.plan, (item as { periodNum?: number | null }).periodNum) || t.esimDetails;
      for (const esim of item.esims ?? []) {
        const position = (seenByPlan.get(key) ?? 0) + 1;
        seenByPlan.set(key, position);
        entries.push({
          esim,
          title: (countByPlan.get(key) ?? 0) > 1 ? `${name} #${position}` : name,
          plan: item.plan ?? null,
        });
      }
    }
    return entries;
  }, [orderData, t.esimDetails]);

  const hasEsims = esimEntries.length > 0;
  const pollingFinished = !isPolling && dataUpdatedAt > 0 && !hasEsims;

  // Load last order info for eXU/referral display
  useEffect(() => {
    try {
      const raw = localStorage.getItem("esim_last_order");
      if (raw) {
        const parsed = JSON.parse(raw);
        setLastOrderInfo({
          exuUsed: parsed.exuUsed,
          referralDiscount: parsed.referralDiscount,
          referralCode: parsed.referralCode,
        });
      }
    } catch {
      // ignore
    }
  }, []);

  // Clear the cart once payment is confirmed successful. Top-ups don't touch
  // the cart, so skip them. The backend already empties the server-side cart on
  // paid orders, but the navbar badge and cart pages read a cached copy — we
  // clear here (API cache + guest localStorage) so the UI updates without a
  // manual refresh. Guarded by a ref so it only runs once per visit.
  useEffect(() => {
    if (!showSuccess || isTopup || cartClearedRef.current) return;
    cartClearedRef.current = true;
    if (isApiCart) {
      clearApiCart();
    } else {
      clearLocalCart();
    }
  }, [showSuccess, isTopup, isApiCart, clearApiCart]);

  const cashbackAmount = orderData?.cashbackAmountVnd ?? 0;

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      /* ignore */
    }
  };

  // ===== Pending state (order not yet paid) =====
  if (isPending && !isOrderPaid) {
    return (
      <PaymentFailedState
        status="pending"
        responseMessage={lang === "vi" ? "Giao dịch đang chờ xử lý" : "Transaction is pending"}
        orderId={orderNumber}
        transactionNo={transactionNo}
        amount={amount}
        isValid={true}
        lang={lang}
      />
    );
  }

  if (!showSuccess) {
    return (
      <PaymentFailedState
        status="failed"
        responseMessage={responseMessage}
        orderId={orderNumber}
        transactionNo={transactionNo}
        amount={amount}
        isValid={true}
        lang={lang}
      />
    );
  }

  // ===== Topup success / processing / manual / failed states =====
  if (isTopup) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-blue-50/80 via-white to-white">
        <div className="container mx-auto px-4 py-12 max-w-2xl">
          {/* Header — varies by topup state */}
          <div className="text-center mb-8">
            {isTopupCompleted ? (
              <>
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-100 mb-6">
                  <CheckCircle className="w-10 h-10 text-emerald-600" />
                </div>
                <h1 className="text-[1.7rem] md:text-3xl font-medium text-gray-900 mb-3">
                  {t.topupSuccessTitle}
                </h1>
                <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
                  {t.topupSuccessSubtitle}
                </p>
              </>
            ) : isTopupManual ? (
              <>
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-amber-100 mb-6">
                  <AlertTriangle className="w-10 h-10 text-amber-600" />
                </div>
                <h1 className="text-[1.7rem] md:text-3xl font-medium text-gray-900 mb-3">
                  {t.topupManualTitle}
                </h1>
                <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
                  {t.topupManualDesc}
                </p>
              </>
            ) : isTopupFailed ? (
              <>
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-100 mb-6">
                  <AlertTriangle className="w-10 h-10 text-red-600" />
                </div>
                <h1 className="text-[1.7rem] md:text-3xl font-medium text-gray-900 mb-3">
                  {t.topupFailedTitle}
                </h1>
                <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
                  {t.topupFailedDesc}
                </p>
              </>
            ) : (
              <>
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-blue-100 mb-6">
                  <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                </div>
                <h1 className="text-[1.7rem] md:text-3xl font-medium text-gray-900 mb-3">
                  {t.topupProcessingTitle}
                </h1>
                <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
                  {t.topupProcessingDesc}
                </p>
              </>
            )}
          </div>

          {/* Order Info */}
          <OrderInfoCard
            orderNumber={orderNumber}
            transactionNo={transactionNo}
            amount={amount}
            t={t}
          />

          {/* Awaiting hint while polling */}
          {isTopupAwaiting && !isTopupCompleted && !isTopupFailed && !isTopupManual && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 mb-6 flex items-center gap-3">
              <Clock className="w-5 h-5 text-blue-600 flex-shrink-0" />
              <p className="text-base sm:text-sm text-blue-800">
                {lang === "vi"
                  ? "Đang đợi xác nhận từ nhà cung cấp. Trang sẽ tự động cập nhật."
                  : "Waiting for provider confirmation. This page will refresh automatically."}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 mt-8">
            <Button
              asChild
              className="flex-1 h-12 rounded-full bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Link href={localizedHref(lang, "profile")}>
                <Zap className="w-4 h-4 mr-2" />
                {t.topupBackToProfile}
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="flex-1 h-12 rounded-full border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <Link href={localizedHref(lang, "/")}>
                <Home className="w-4 h-4 mr-2" />
                {t.backHome}
              </Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  // ===== Success state =====
  return (
    <main className="min-h-screen">
      {/* The green reaches the top of the page, under the breadcrumb (vande-0612 #046 C31). */}
      <div
        aria-hidden="true"
        data-testid="pay-success-band"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem] bg-gradient-to-b from-emerald-50 via-emerald-50/60 to-white"
      />
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-100 mb-6">
            <CheckCircle className="w-10 h-10 text-emerald-600" />
          </div>
          <h1 className="text-[1.7rem] md:text-3xl font-medium text-gray-900 mb-3">
            {t.successTitle}
          </h1>
          <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
            {t.successSubtitle}
          </p>
          <p className="text-base sm:text-sm text-gray-500 mt-2">{t.checkProfile}</p>
        </div>

        {/* Order Info */}
        <OrderInfoCard
          orderNumber={orderNumber}
          transactionNo={transactionNo}
          amount={amount}
          t={t}
        />

        {/* eXU Cashback Banner */}
        {cashbackAmount > 0 && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 mb-6">
            <div className="flex items-start gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-100 flex-shrink-0">
                <Coins className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="text-base sm:text-sm font-semibold text-emerald-800">
                  {lang === "vi" ? "Bạn đã được tích" : "You earned"} {formatExu(cashbackAmount, lang)}!
                </p>
                <p className="text-base sm:text-sm text-emerald-600 mt-0.5">
                  {lang === "vi"
                    ? "Điểm eXU sẽ được cộng vào tài khoản của bạn."
                    : "Your eXU points have been added to your account."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* eSIM Loading */}
        {isPolling && !hasEsims && <EsimLoadingState t={t} />}

        {/* eSIM Cards */}
        {hasEsims &&
          esimEntries.map(({ esim, title, plan }, idx) => (
            <EsimCard
              plan={plan}
              lang={lang}
              key={esim.iccid || idx}
              esim={esim}
              title={title}
              index={idx}
              copiedField={copiedField}
              onCopy={copyToClipboard}
              t={t}
            />
          ))}

        {/* Email notice */}
        {hasEsims && (
          <div className="flex items-center gap-3 rounded-xl bg-blue-50 border border-blue-100 p-4 mb-6">
            <Mail className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <p className="text-base sm:text-sm text-blue-800">{t.emailSent}</p>
          </div>
        )}

        {/* Polling finished but no eSIM yet */}
        {pollingFinished && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 mb-6 text-center">
            <Clock className="w-8 h-8 text-amber-500 mx-auto mb-3" />
            <p className="text-amber-800 font-medium mb-1">{t.esimProcessing}</p>
            <p className="text-base sm:text-sm text-amber-600">{t.esimProcessingDesc}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 mt-8">
          <Button
            asChild
            className="flex-1 h-12 rounded-full bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Link href={localizedHref(lang, "/")}>
              <Home className="w-4 h-4 mr-2" />
              {t.backHome}
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="flex-1 h-12 rounded-full border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 hover:text-gray-700 transition-colors cursor-pointer"
          >
            <Link href={localizedHref(lang, "profile")}>
              <User className="w-4 h-4 mr-2" />
              {t.myProfile}
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="flex-1 h-12 rounded-full border-emerald-200 text-emerald-700 font-semibold hover:bg-emerald-50 hover:text-emerald-700 transition-colors cursor-pointer"
          >
            <Link href={localizedHref(lang, "profile")}>
              <Wallet className="w-4 h-4 mr-2" />
              {lang === "vi" ? "Xem ví" : "View Wallet"}
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
