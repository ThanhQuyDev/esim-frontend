"use client";
import { useMoney } from "@/lib/money";

import { useState, useEffect, useRef } from "react";
import {
  Mail,
  CreditCard,
  QrCode,
  FileText,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ShoppingBag,
  ArrowLeft,
  Wallet,
  Coins,
} from "lucide-react";
import {
  getSubtotal,
  getDiscount,
  getTotal,
  getVndDiscount,
  removeCoupon,
  type CartItem,
  type Coupon,
} from "@/lib/cart";
import { useExchangeRate, useCheckout, useBankTransferCheckout, useCart, convertUsdToVnd, formatVnd, formatExu, useWalletMe, useMyProfile, useValidateReferral, type BankTransferCheckoutResponse } from "@/lib/hooks";
import { BankTransferPanel } from "@/components/layout/sections/payment/bank-transfer-panel";
import { captureTrafficSignals } from "@/lib/traffic-signals";
import { useAuth } from "@/lib/auth";
import { getOrCreateVisitorId } from "@/lib/visitor-id";
import { partnerClickForOrder } from "@/lib/partner-click-id";
import { trackJourney } from "@/lib/journey-tracking";
import { walletTranslations } from "@/components/layout/sections/wallet/translations";
import Link from "next/link";
import { localizedHref } from "@/lib/route-mapping";
import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, phoneError } from "@/lib/phone";
import { usePlanStock, stockProblem } from "@/lib/plan-stock-client";
import { citySaleOf } from "@/lib/city-sale";

interface CheckoutPageContentProps {
  dict: Record<string, any>;
  lang: string;
}

type PaymentMethod = "onepay" | "bank_transfer" | "wallet";

interface InvoiceInfo {
  companyName: string;
  taxCode: string;
  address: string;
  email: string;
  phone: string;
}

export function CheckoutPageContent({ dict, lang }: CheckoutPageContentProps) {
  // Dollars on the English site; still charged in đồng (doitac-1410 #073).
  const money = useMoney();
  const [items, setItems] = useState<CartItem[]>([]);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  // QR bank transfer is ticked by default — it is the method listed first
  // (#032, test round 4); the card (OnePay) is the alternative.
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bank_transfer");
  const [wantInvoice, setWantInvoice] = useState(false);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<InvoiceInfo>({
    companyName: "",
    taxCode: "",
    address: "",
    email: "",
    phone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Viettel / domestic eSIMs left (vande-1411 #008): no order of more.
  const { data: stock } = usePlanStock(items.map((i) => i.planId));
  const [orderComplete, setOrderComplete] = useState(false);

  // eXU wallet state
  const [useExu, setUseExu] = useState(false);
  const [exuAmount, setExuAmount] = useState("");

  // Referral code state (read from cart, not editable here)
  const [referralCode, setReferralCode] = useState("");
  const [referralDiscountVnd, setReferralDiscountVnd] = useState(0);
  const [referralApplied, setReferralApplied] = useState(false);

  // KOL marketing-link attribution — set by /go/[code] as a 30-day cookie.
  // Independent of referralCode/coupon: a buyer can have both a discount code
  // and have arrived via a KOL link.
  const [partnerLinkCode, setPartnerLinkCode] = useState<string | undefined>(undefined);
  // When that visit happened, so the API can apply the 30-day rule itself
  // rather than assuming the cookie above expired on time (#095, ý 3).
  const [partnerLinkClickedAt, setPartnerLinkClickedAt] = useState<string | undefined>(undefined);

  const { data: usdToVndRate = 25_500 } = useExchangeRate();
  const checkout = useCheckout();
  const bankTransferCheckout = useBankTransferCheckout();
  const [bankTransfer, setBankTransfer] =
    useState<BankTransferCheckoutResponse | null>(null);
  const { mutateAsync: validateReferral } = useValidateReferral();
  const cart = useCart();
  const { data: wallet } = useWalletMe();

  const { user, token, openAuthModal } = useAuth();

  const wt = walletTranslations[lang as "en" | "vi"];

  useEffect(() => {
    try {
      const storedItems = localStorage.getItem("esim_checkout_items");
      const storedCoupon = localStorage.getItem("esim_checkout_coupon");
      const storedReferral = localStorage.getItem("esim_checkout_referral") || localStorage.getItem("esim_referral_code");
      const storedUseExu = localStorage.getItem("esim_checkout_use_exu");
      if (storedItems) setItems(JSON.parse(storedItems));
      if (storedCoupon) setCoupon(JSON.parse(storedCoupon));
      // Referral codes are re-validated against the backend by the
      // validateReferral effect below. Never trust the cached
      // `buyerDiscountVnd` / applied flag from localStorage: a buyer who has
      // already completed an order is no longer eligible, and marking the code
      // as applied here short-circuited that check so the discount stuck.
      if (storedReferral) {
        try {
          const parsed = JSON.parse(storedReferral) as { code?: string };
          if (parsed.code) setReferralCode(parsed.code);
        } catch {
          setReferralCode(storedReferral);
        }
        setReferralDiscountVnd(0);
        setReferralApplied(false);
      }
      if (storedUseExu === "true") {
        setUseExu(true);
        localStorage.removeItem("esim_checkout_use_exu");
      }

      // KOL marketing-link attribution, set as a cookie by /go/[code].
      const partnerLinkMatch = document.cookie.match(
        /(?:^|;\s*)esim_partner_link=([^;]+)/
      );
      if (partnerLinkMatch) {
        setPartnerLinkCode(decodeURIComponent(partnerLinkMatch[1]));
      }
      const partnerLinkAtMatch = document.cookie.match(
        /(?:^|;\s*)esim_partner_link_at=([^;]+)/
      );
      if (partnerLinkAtMatch) {
        setPartnerLinkClickedAt(decodeURIComponent(partnerLinkAtMatch[1]));
      }
    } catch {
      // ignore
    }

    // The last step of the journey (#040): reaching the payment screen. An
    // order that has only this step and nothing before it is worth a look.
    trackJourney("checkout_start");
  }, []);

  // Auto-fill email + phone from logged-in user profile
  const { data: myProfile } = useMyProfile();
  useEffect(() => {
    if (!user?.email) return;
    setEmail((currentEmail) => currentEmail || user.email);
  }, [user?.email]);

  useEffect(() => {
    if (!myProfile?.phoneNumber) return;
    setPhone((currentPhone) =>
      currentPhone || normalizePhone(myProfile.phoneNumber ?? "")
    );
  }, [myProfile?.phoneNumber]);

  const subtotal = getSubtotal(items);
  const discount = getDiscount(subtotal, coupon);
  const total = getTotal(items, coupon);
  const formatPrice = (usd: number) => money.format(convertUsdToVnd(usd, usdToVndRate));

  // VND-aware subtotal/total for checkout display
  const hasVndPricing = items.some((i) => i.vndPrice);
  const vndSubtotal = items.reduce((sum, i) => {
    if (i.vndPrice) return sum + i.vndPrice * i.quantity;
    return sum + convertUsdToVnd(i.price * i.quantity, usdToVndRate);
  }, 0);

  const vndDiscount = getVndDiscount(vndSubtotal, coupon);
  const vndTotal = Math.max(0, vndSubtotal - vndDiscount);

  useEffect(() => {
    if (!referralCode || referralApplied || !user || vndSubtotal <= 0) return;

    validateReferral({
      code: referralCode,
      subtotalVnd: vndSubtotal,
      hasCoupon: !!coupon,
    })
      .then((result) => {
        setReferralCode(result.referralCode);
        setReferralDiscountVnd(result.buyerDiscountVnd);
        setReferralApplied(true);
      })
      .catch(() => {
        setReferralCode("");
        setReferralDiscountVnd(0);
        localStorage.removeItem("esim_checkout_referral");
      });
  }, [referralCode, referralApplied, user, vndSubtotal, coupon, validateReferral]);

  // eXU calculations
  const exuAmountNum = useExu ? Math.max(0, parseInt(exuAmount.replace(/\D/g, ""), 10) || 0) : 0;
  const referralDiscountAmount = referralApplied ? referralDiscountVnd : 0;
  const maxExuUsable = wallet && wallet.status === "active"
    ? Math.min(wallet.availableBalanceVnd, Math.max(0, vndTotal - referralDiscountAmount))
    : 0;
  const actualExuUsed = Math.min(exuAmountNum, maxExuUsable);
  const finalVndTotal = Math.max(0, vndTotal - actualExuUsed - referralDiscountAmount);
  const isWalletOnlyPayment = useExu && maxExuUsable > 0 && finalVndTotal === 0;

  useEffect(() => {
    if (!useExu || maxExuUsable <= 0) return;

    setExuAmount(maxExuUsable.toLocaleString("vi-VN"));
  }, [useExu, maxExuUsable]);

  // Prices in dollars (the menu's currency, vande-0612 #034): the card
  // gateway is the only way to pay — VietQR is a Vietnamese bank transfer.
  const cardOnly = money.isUsd;
  // The card picked for the shopper, not by them: given back to the QR when
  // dollars are no longer shown — the page wakes up in the language's
  // currency before reading the menu's.
  const autoCard = useRef(false);
  useEffect(() => {
    if (isWalletOnlyPayment && paymentMethod !== "wallet") {
      setPaymentMethod("wallet");
    } else if (!isWalletOnlyPayment && paymentMethod === "wallet") {
      setPaymentMethod(cardOnly ? "onepay" : "bank_transfer");
    } else if (cardOnly && paymentMethod === "bank_transfer") {
      autoCard.current = true;
      setPaymentMethod("onepay");
    } else if (!cardOnly && autoCard.current && paymentMethod === "onepay") {
      autoCard.current = false;
      setPaymentMethod("bank_transfer");
    }
  }, [isWalletOnlyPayment, paymentMethod, cardOnly]);

  const checkoutDisplaySubtotal = hasVndPricing
    ? money.format(vndSubtotal)
    : formatPrice(subtotal);
  const checkoutDisplayDiscount = hasVndPricing
    ? money.format(vndDiscount)
    : formatPrice(discount);
  const checkoutDisplayTotal = hasVndPricing
    ? money.format(finalVndTotal)
    : formatPrice(total);

  const cashbackPercent = wallet?.cashbackPercent ?? 2;
  const cashbackBaseVnd = Math.max(0, vndTotal - referralDiscountAmount);
  const cashbackVnd = Math.round((cashbackBaseVnd * cashbackPercent) / 100);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!email.trim()) {
      newErrors.email = dict.emailRequired || "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = dict.emailInvalid || "Invalid email address";
    }

    // Not more local eSIMs than are left; lines of one plan count together.
    const stockIssue = items
      .map((item) =>
        stockProblem(
          item,
          stock,
          lang,
          items.filter((i) => i.planId === item.planId).reduce((n, i) => n + i.quantity, 0),
        ),
      )
      .find(Boolean);
    if (stockIssue) newErrors.stock = stockIssue;

    // Phone is optional — only validate format if provided, by the rules of
    // the country picked beside it (vande-1411 #007).
    const phoneProblem = phoneError(phone, lang);
    if (phoneProblem) newErrors.phone = phoneProblem;

    if (wantInvoice) {
      if (!invoiceInfo.companyName.trim()) {
        newErrors.companyName = dict.companyRequired || "Company name is required";
      }
      if (!invoiceInfo.taxCode.trim()) {
        newErrors.taxCode = dict.taxCodeRequired || "Tax code is required";
      }
      if (!invoiceInfo.address.trim()) {
        newErrors.invoiceAddress = dict.addressRequired || "Address is required";
      }
      if (!invoiceInfo.email.trim()) {
        newErrors.invoiceEmail = dict.invoiceEmailRequired || "Invoice email is required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invoiceInfo.email)) {
        newErrors.invoiceEmail = dict.emailInvalid || "Invalid invoice email address";
      }
      if (!invoiceInfo.phone.trim()) {
        newErrors.invoicePhone = dict.invoicePhoneRequired || "Invoice phone number is required";
      } else if (phoneError(invoiceInfo.phone, lang)) {
        newErrors.invoicePhone = phoneError(invoiceInfo.phone, lang)!;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    // If user is not logged in, show auth modal
    if (!user) {
      openAuthModal();
      return;
    }

    if (!validate()) return;

    // The signed click lives in an HttpOnly cookie the page cannot read; our
    // server hands it over for the order (doitac-1410 #026).
    const partnerClick = await partnerClickForOrder();

    const checkoutItems = items.map((item) => {
      const planId = item.planId ?? Number(item.id);
      // Bought on a city's page (vande-0612 #022).
      const sourceDestinationId = citySaleOf(planId);
      return {
        planId,
        quantity: item.quantity,
        ...(item.durationDays ? { periodNum: item.durationDays } : {}),
        ...(sourceDestinationId ? { sourceDestinationId } : {}),
      };
    });

    const payload = {
        token: token || undefined,
        paymentMethod,
        paymentId: "",
        currency: "USD",
        items: checkoutItems,
        couponCode: coupon?.code || "",
        referralCode: referralApplied ? referralCode : undefined,
        partnerLinkCode,
        partnerLinkClickedAt,
        // The server-signed click from the HttpOnly cookie (#039, doitac-1410
        // #026); it outranks the code above, which now only counts when this
        // device really clicked that link.
        partnerClickId: partnerClick ?? undefined,
        // Lets the API flag several affiliate orders from one device (#036);
        // it never changes whether the order earns commission.
        visitorId: getOrCreateVisitorId() ?? undefined,
        // "Nguồn truy cập" on the order (vande-0411 #052).
        trafficSignals: captureTrafficSignals() ?? undefined,
        useWalletAmountVnd: actualExuUsed > 0 ? actualExuUsed : undefined,
        // Pass the current locale and a locale-aware absolute return URL so
        // OnePay redirects the buyer back to the result page in the same
        // language they checked out in (vi has no prefix, en is /en/...).
        locale: lang,
        returnUrl:
          typeof window !== "undefined"
            ? `${window.location.origin}${localizedHref(lang, "payment/result")}`
            : undefined,
        ...(phone.trim() ? { phoneNumber: phone.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
        // Only attach `invoice` when the user opted in. Backend rejects
        // partial/empty invoice objects with 422, so we omit entirely otherwise.
        ...(wantInvoice
          ? {
            invoice: {
              companyName: invoiceInfo.companyName.trim(),
              taxCode: invoiceInfo.taxCode.trim(),
              address: invoiceInfo.address.trim(),
              invoiceEmail: invoiceInfo.email.trim(),
              invoicePhone: invoiceInfo.phone.trim(),
            },
          }
          : {}),
    };

    /** Bookkeeping both payment methods share once the order exists. */
    const rememberOrder = (orderNumber: string) => {
      localStorage.setItem(
        "esim_last_order",
        JSON.stringify({
          orderNumber,
          items,
          coupon,
          email,
          phone,
          wantInvoice: wantInvoice ? invoiceInfo : null,
          paymentMethod,
          exuUsed: actualExuUsed,
          referralDiscount: referralDiscountAmount,
          referralCode: referralApplied ? referralCode : null,
        })
      );
      localStorage.removeItem("esim_checkout_items");
      localStorage.removeItem("esim_checkout_coupon");
      localStorage.removeItem("esim_checkout_referral");
      localStorage.removeItem("esim_checkout_use_exu");
      localStorage.removeItem("esim_referral_code");
      removeCoupon();
    };

    const showError = (error: Error) => {
      alert(
        error.message ||
        (lang === "vi"
          ? "Lỗi kết nối. Vui lòng thử lại."
          : "Network error. Please try again.")
      );
    };

    // Bank transfer has its own endpoint and never goes to OnePay. Without this
    // branch the buyer could pick "Chuyển khoản ngân hàng" and still be sent to
    // the OnePay gateway.
    if (paymentMethod === "bank_transfer") {
      bankTransferCheckout.mutate(payload, {
        onSuccess: (data) => {
          rememberOrder(data.orderNumber ?? data.orderId ?? "");
          // `paymentUrl` is only set when the eXU wallet already covered the
          // whole order — then there is nothing to transfer.
          if (data.paymentUrl) {
            window.location.href = data.paymentUrl;
            return;
          }
          setBankTransfer(data);
        },
        onError: showError,
      });
      return;
    }

    checkout.mutate(payload,
      {
        onSuccess: (data) => {
          // Persist order info for the result page
          rememberOrder(data.orderNumber);

          // Redirect to OnePay payment gateway (or result page for wallet-only)
          window.location.href = data.paymentUrl;
        },
        onError: showError,
      }
    );
  };

  // Bank-transfer instructions: the order exists and is pending until SePay
  // confirms the money arrived.
  if (bankTransfer) {
    return (
      <div className="mx-auto w-full max-w-2xl py-6">
        <BankTransferPanel
          info={bankTransfer}
          lang={lang as "en" | "vi"}
          // Once SePay confirms the transfer, go on to the same result page a
          // OnePay payment lands on: it shows the success state and the eSIMs.
          onPaid={(orderNumber) => {
            window.location.href = `${localizedHref(lang, "payment/result")}?orderNumber=${encodeURIComponent(orderNumber)}&method=bank_transfer`;
          }}
          // Back to choosing how to pay, the cart untouched; or out of
          // checkout altogether (vande #061).
          onBack={() => setBankTransfer(null)}
          onCancelled={() => {
            window.location.href = localizedHref(lang, "cart");
          }}
        />
      </div>
    );
  }

  // Order Complete Screen
  if (orderComplete) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
        </div>
        <h2 className="text-[1.7rem] sm:text-2xl font-medium text-text-primary">
          {dict.orderSuccess || "Order placed successfully!"}
        </h2>
        <p className="text-text-secondary text-center max-w-md">
          {dict.orderSuccessDescription ||
            "Thank you for your order. You will receive a confirmation email shortly."}
        </p>
        <Link
          href={localizedHref(lang, "/")}
          className="inline-flex items-center gap-2 rounded-full bg-bg-accent px-7 py-3 font-medium text-text-primary transition-colors hover:bg-bg-accent-hover"
        >
          {dict.backToHome || "Back to Home"}
        </Link>
      </div>
    );
  }

  // Empty checkout
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-bg-secondary">
          <ShoppingBag className="h-10 w-10 text-text-tertiary" />
        </div>
        <h2 className="text-2xl sm:text-xl font-semibold text-text-primary">
          {dict.noItems || "No items to checkout"}
        </h2>
        <Link
          href={localizedHref(lang, "cart")}
          className="inline-flex items-center gap-2 rounded-full bg-bg-accent px-7 py-3 font-medium text-text-primary transition-colors hover:bg-bg-accent-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          {dict.backToCart || "Back to Cart"}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Left: Form */}
      <div className="lg:col-span-2 space-y-6">
        {/* Back to cart */}
        <Link
          href={localizedHref(lang, "cart")}
          className="inline-flex items-center gap-2 text-base sm:text-sm text-text-secondary hover:text-text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {dict.backToCart || "Back to Cart"}
        </Link>

        {/* Contact Info */}
        <div className="rounded-2xl border border-border-primary bg-white p-6 space-y-4">
          <h3 className="text-lg font-medium text-text-primary flex items-center gap-2">
            <Mail className="h-5 w-5 text-text-tertiary" />
            {dict.contactInfo || "Contact Information"}
          </h3>
          <p className="text-base sm:text-sm text-text-tertiary">
            {dict.contactInfoDescription ||
              "Your eSIM QR codes and order confirmation will be sent to this email."}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-base sm:text-sm font-medium text-text-primary">
                Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-tertiary" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrors((prev) => ({ ...prev, email: "" }));
                  }}
                  placeholder={dict.emailPlaceholder || "your@email.com"}
                  className={`w-full rounded-xl border pl-10 pr-4 py-2.5 text-base sm:text-sm outline-none transition-colors ${errors.email ? "border-red-400" : "border-border-primary focus:border-[var(--border-focus)]"
                    }`}
                />
              </div>
              {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <label htmlFor="phone" className="text-base sm:text-sm font-medium text-text-primary">
                {dict.phone || "Phone"}
              </label>
              {/* Country, then number (vande-1411 #007). */}
              <PhoneInput
                id="phone"
                lang={lang}
                value={phone}
                onChange={(next) => {
                  setPhone(next);
                  setErrors((prev) => ({ ...prev, phone: "" }));
                }}
                invalid={!!errors.phone}
                testId="checkout-phone"
              />
              {errors.phone && <p className="text-sm text-red-500">{errors.phone}</p>}
            </div>
          </div>
        </div>
        {/* eXU Wallet */}
        {wallet && wallet.status === "active" && wallet.availableBalanceVnd > 0 && (
          <div className="rounded-2xl border border-border-primary bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-emerald-600" />
                <h3 className="text-lg font-medium text-text-primary">{wt.useExuBalance}</h3>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={useExu}
                  onClick={() => {
                    setUseExu(!useExu);
                    if (useExu) setExuAmount("");
                  }}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${useExu ? "bg-emerald-500" : "bg-gray-200"
                    }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${useExu ? "translate-x-6" : "translate-x-1"
                      }`}
                  />
                </button>
              </label>
            </div>
            <p className="text-base sm:text-sm text-text-tertiary">
              {wt.useExuBalanceDesc} — <span className="font-medium text-emerald-600">{formatExu(wallet.availableBalanceVnd, lang)}</span>
            </p>
            {useExu && (
              <div className="space-y-2">
                <label className="text-base sm:text-sm font-medium text-text-primary">{wt.enterExuAmount}</label>
                <div className="relative">
                  <input
                    type="text"
                    value={exuAmount}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, "");
                      const num = parseInt(raw, 10) || 0;
                      if (num <= maxExuUsable) {
                        setExuAmount(raw ? num.toLocaleString("vi-VN") : "");
                      }
                    }}
                    placeholder={maxExuUsable.toLocaleString(lang === "vi" ? "vi-VN" : "en-US")}
                    className="w-full rounded-xl border border-border-primary px-4 py-2.5 text-base sm:text-sm outline-none focus:border-[var(--border-focus)] transition-colors"
                  />
                  {/* Points, not dong: eXU is not money (#052). */}
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-text-tertiary">
                    {lang === "vi" ? "điểm" : "points"}
                  </span>
                </div>
                <p className="text-sm text-text-tertiary">
                  {wt.exuBalance}: {formatExu(wallet.availableBalanceVnd, lang)} · {lang === "vi" ? "Tối đa" : "Max"}: {formatExu(maxExuUsable, lang)}
                </p>
              </div>
            )}
          </div>
        )}
        {/* Payment Method */}
        <div className="rounded-2xl border border-border-primary bg-white p-6 space-y-4">
          <h3 className="text-lg font-medium text-text-primary flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-text-tertiary" />
            {dict.paymentMethod || "Payment Method"}
          </h3>

          {/* Nothing left to charge: say so, otherwise the customer just sees
              two greyed-out boxes and no explanation. */}
          {isWalletOnlyPayment && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-base sm:text-sm font-medium text-emerald-700">
                {lang === "vi"
                  ? "Giá trị đơn hàng đã được trừ toàn bộ bằng điểm eXU."
                  : "This order is fully covered by your eXU points."}
              </p>
              <p className="mt-1 text-sm text-emerald-600">
                {lang === "vi"
                  ? "Bạn không cần thanh toán thêm, nên các phương thức bên dưới đã được tắt."
                  : "There is nothing left to pay, so the methods below are disabled."}
              </p>
            </div>
          )}

          {/* QR first, card second (#043). The QR route confirms itself through
              the SePay webhook in seconds, so it is the one to put in front of
              the customer. */}
          <div className="space-y-3">
            {/* Bank Transfer (VietQR) — not offered with dollar prices (#034). */}
            {!cardOnly && (
            <label
              data-testid="payment-method-bank_transfer"
              aria-disabled={isWalletOnlyPayment}
              className={`flex items-center gap-4 rounded-xl border p-4 transition-colors ${isWalletOnlyPayment
                  ? "cursor-not-allowed border-border-primary bg-bg-secondary opacity-45 grayscale"
                  : paymentMethod === "bank_transfer"
                    ? "cursor-pointer border-[var(--bg-accent)] bg-yellow-50/30"
                    : "cursor-pointer border-border-primary hover:bg-bg-secondary"
                }`}
            >
              <input
                type="radio"
                name="payment"
                value="bank_transfer"
                checked={paymentMethod === "bank_transfer"}
                disabled={isWalletOnlyPayment}
                onChange={() => setPaymentMethod("bank_transfer")}
                className="h-4 w-4 accent-[var(--bg-accent)] disabled:cursor-not-allowed"
              />
              <div className="flex items-center gap-3 flex-1">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50">
                  <QrCode className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  {/* Named after what the customer gets — a QR to scan — not
                      after the mechanism. Labelling it "Chuyển khoản ngân hàng"
                      is why buyers kept picking the card gateway and then
                      hunting for VietQR inside it. */}
                  <p className="text-base sm:text-sm font-semibold text-text-primary">
                    {dict.qrPayment || "Pay by QR code"}
                  </p>
                  <p className="text-sm text-text-tertiary">
                    {dict.qrPaymentDescription ||
                      "Scan the VietQR code in your banking app — confirmed automatically in seconds"}
                  </p>
                </div>
              </div>
            </label>
            )}

            {/* OnePay */}
            <label
              data-testid="payment-method-onepay"
              aria-disabled={isWalletOnlyPayment}
              className={`flex items-center gap-4 rounded-xl border p-4 transition-colors ${isWalletOnlyPayment
                  ? "cursor-not-allowed border-border-primary bg-bg-secondary opacity-45 grayscale"
                  : paymentMethod === "onepay"
                    ? "cursor-pointer border-[var(--bg-accent)] bg-yellow-50/30"
                    : "cursor-pointer border-border-primary hover:bg-bg-secondary"
                }`}
            >
              <input
                type="radio"
                name="payment"
                value="onepay"
                checked={paymentMethod === "onepay"}
                disabled={isWalletOnlyPayment}
                onChange={() => { autoCard.current = false; setPaymentMethod("onepay"); }}
                className="h-4 w-4 accent-[var(--bg-accent)] disabled:cursor-not-allowed"
              />
              <div className="flex items-center gap-3 flex-1">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                  <CreditCard className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-base sm:text-sm font-semibold text-text-primary">
                    {dict.cardPayment || "Pay by card"}
                  </p>
                  <p className="text-sm text-text-tertiary">
                    {dict.cardPaymentDescription ||
                      "Domestic ATM, Visa, Mastercard or JCB via the OnePay gateway"}
                  </p>
                </div>
              </div>
            </label>
          </div>
        </div>



        {/* Invoice Option */}
        <div className="rounded-2xl border border-border-primary bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-text-primary flex items-center gap-2">
              <FileText className="h-5 w-5 text-text-tertiary" />
              {dict.invoice || "Invoice"}
            </h3>
            <label className="flex items-center gap-3 cursor-pointer">
              <span className="text-base sm:text-sm text-text-secondary">
                {dict.wantInvoice || "I want an invoice"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={wantInvoice}
                onClick={() => {
                  setWantInvoice(!wantInvoice);
                  setShowInvoiceForm(!wantInvoice);
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${wantInvoice ? "bg-bg-accent" : "bg-gray-200"
                  }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${wantInvoice ? "translate-x-6" : "translate-x-1"
                    }`}
                />
              </button>
            </label>
          </div>

          {wantInvoice && (
            <>
              <button
                onClick={() => setShowInvoiceForm(!showInvoiceForm)}
                className="flex items-center gap-2 text-base sm:text-sm text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {showInvoiceForm ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                {dict.fillInvoiceInfo || "Fill invoice information"}
              </button>

              {showInvoiceForm && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {/* Company Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="companyName" className="text-base sm:text-sm font-medium text-text-primary">
                      {dict.companyName || "Company Name"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="companyName"
                      type="text"
                      value={invoiceInfo.companyName}
                      onChange={(e) => {
                        setInvoiceInfo((prev) => ({ ...prev, companyName: e.target.value }));
                        setErrors((prev) => ({ ...prev, companyName: "" }));
                      }}
                      placeholder={dict.companyNamePlaceholder || "Company name"}
                      className={`w-full rounded-xl border px-4 py-2.5 text-base sm:text-sm outline-none transition-colors ${errors.companyName ? "border-red-400" : "border-border-primary focus:border-[var(--border-focus)]"
                        }`}
                    />
                    {errors.companyName && <p className="text-sm text-red-500">{errors.companyName}</p>}
                  </div>

                  {/* Tax Code */}
                  <div className="space-y-1.5">
                    <label htmlFor="taxCode" className="text-base sm:text-sm font-medium text-text-primary">
                      {dict.taxCode || "Tax Code"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="taxCode"
                      type="text"
                      value={invoiceInfo.taxCode}
                      onChange={(e) => {
                        setInvoiceInfo((prev) => ({ ...prev, taxCode: e.target.value }));
                        setErrors((prev) => ({ ...prev, taxCode: "" }));
                      }}
                      placeholder={dict.taxCodePlaceholder || "Tax identification number"}
                      className={`w-full rounded-xl border px-4 py-2.5 text-base sm:text-sm outline-none transition-colors ${errors.taxCode ? "border-red-400" : "border-border-primary focus:border-[var(--border-focus)]"
                        }`}
                    />
                    {errors.taxCode && <p className="text-sm text-red-500">{errors.taxCode}</p>}
                  </div>

                  {/* Invoice Email */}
                  <div className="space-y-1.5">
                    <label htmlFor="invoiceEmail" className="text-base sm:text-sm font-medium text-text-primary">
                      {dict.invoiceEmail || "Invoice Email"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="invoiceEmail"
                      type="email"
                      value={invoiceInfo.email}
                      onChange={(e) => {
                        setInvoiceInfo((prev) => ({ ...prev, email: e.target.value }));
                        setErrors((prev) => ({ ...prev, invoiceEmail: "" }));
                      }}
                      placeholder={dict.invoiceEmailPlaceholder || "Email to receive invoice"}
                      className={`w-full rounded-xl border px-4 py-2.5 text-base sm:text-sm outline-none transition-colors ${errors.invoiceEmail ? "border-red-400" : "border-border-primary focus:border-[var(--border-focus)]"
                        }`}
                    />
                    {errors.invoiceEmail && <p className="text-sm text-red-500">{errors.invoiceEmail}</p>}
                  </div>

                  {/* Invoice Phone */}
                  <div className="space-y-1.5">
                    <label htmlFor="invoicePhone" className="text-base sm:text-sm font-medium text-text-primary">
                      {dict.invoicePhone || "Invoice Phone Number"} <span className="text-red-500">*</span>
                    </label>
                    <PhoneInput
                      id="invoicePhone"
                      lang={lang}
                      value={invoiceInfo.phone}
                      onChange={(next) => {
                        setInvoiceInfo((prev) => ({ ...prev, phone: next }));
                        setErrors((prev) => ({ ...prev, invoicePhone: "" }));
                      }}
                      invalid={!!errors.invoicePhone}
                      testId="checkout-invoice-phone"
                    />
                    {errors.invoicePhone && <p className="text-sm text-red-500">{errors.invoicePhone}</p>}
                  </div>

                  {/* Address */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="invoiceAddress" className="text-base sm:text-sm font-medium text-text-primary">
                      {dict.address || "Address"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="invoiceAddress"
                      type="text"
                      value={invoiceInfo.address}
                      onChange={(e) => {
                        setInvoiceInfo((prev) => ({ ...prev, address: e.target.value }));
                        setErrors((prev) => ({ ...prev, invoiceAddress: "" }));
                      }}
                      placeholder={dict.addressPlaceholder || "Company address"}
                      className={`w-full rounded-xl border px-4 py-2.5 text-base sm:text-sm outline-none transition-colors ${errors.invoiceAddress ? "border-red-400" : "border-border-primary focus:border-[var(--border-focus)]"
                        }`}
                    />
                    {errors.invoiceAddress && <p className="text-sm text-red-500">{errors.invoiceAddress}</p>}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right: Order Summary */}
      <div className="lg:col-span-1">
        <div className="sticky top-24 rounded-2xl border border-border-primary bg-white p-6 space-y-5">
          <h3 className="text-lg font-medium text-text-primary">
            {dict.orderSummary || "Order Summary"}
          </h3>

          {/* Items */}
          <div className="space-y-3 max-h-60 overflow-y-auto">
            {items.map((item) => {
              const itemPrice = item.vndPrice
                ? money.format(item.vndPrice * item.quantity)
                : formatPrice(item.price * item.quantity);
              return (
                <div key={item.id} className="flex justify-between text-base sm:text-sm">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-text-primary truncate">
                      {item.destination ? `${item.destination} — ` : ""}{item.name}
                    </p>
                    <p className="text-sm text-text-tertiary">x{item.quantity}</p>
                  </div>
                  <span className="font-medium text-text-primary ml-4 flex-shrink-0">
                    {itemPrice}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border-primary pt-4 space-y-3">
            {/* Subtotal */}
            <div className="flex justify-between text-base sm:text-sm">
              <span className="text-text-secondary">{dict.subtotal || "Subtotal"}</span>
              <span className="font-medium text-text-primary">{checkoutDisplaySubtotal}</span>
            </div>

            {/* Discount */}
            {(hasVndPricing ? vndDiscount > 0 : discount > 0) && (
              <div className="flex justify-between text-base sm:text-sm">
                <span className="text-green-600">
                  {dict.discount || "Discount"} ({coupon?.code})
                </span>
                <span className="font-medium text-green-600">-{checkoutDisplayDiscount}</span>
              </div>
            )}

            {/* Referral Discount */}
            {referralApplied && (
              <div className="flex justify-between text-base sm:text-sm">
                <span className="text-blue-600">{wt.referralDiscount}</span>
                <span className="font-medium text-blue-600">-{money.format(referralDiscountAmount)}</span>
              </div>
            )}

            {/* eXU Spent */}
            {actualExuUsed > 0 && (
              <div className="flex justify-between text-base sm:text-sm">
                <span className="text-emerald-600">{wt.exuSpent}</span>
                <span className="font-medium text-emerald-600">-{money.format(actualExuUsed)}</span>
              </div>
            )}

            {/* Total */}
            <div className="flex justify-between border-t border-border-primary pt-3">
              <span className="text-lg sm:text-base font-medium text-text-primary">
                {dict.total || "Total"}
              </span>
              <span className="text-xl font-medium text-text-primary">{checkoutDisplayTotal}</span>
            </div>
            {/* The English site shows dollars, but the order is paid in đồng
                (doitac-1410 #073) — say exactly how much will be taken. */}
            {money.isUsd && (
              <p className="text-sm text-text-tertiary" data-testid="checkout-vnd-charge">
                {/* Dollars can be chosen on the Vietnamese site too (#034). */}
                {lang === "vi" ? (
                  <>
                    Số tiền sẽ thanh toán: <span className="font-medium text-text-primary">{formatVnd(finalVndTotal)}</span>{" "}
                    (Việt Nam đồng). Giá đô la được quy đổi theo tỷ giá hôm nay (1 USD ≈{" "}
                    {Math.round(money.usdToVnd).toLocaleString("vi-VN")}₫).
                  </>
                ) : (
                  <>
                    You will be charged <span className="font-medium text-text-primary">{formatVnd(finalVndTotal)}</span>{" "}
                    (Vietnamese đồng). The dollar prices are converted at today&apos;s rate (1 USD ≈{" "}
                    {Math.round(money.usdToVnd).toLocaleString("vi-VN")}₫).
                  </>
                )}
              </p>
            )}

            {/* eXU Cashback Preview */}
            {cashbackVnd > 0 && (
              <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-100 p-3">
                <Coins className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-emerald-700">
                    {lang === "vi" ? "Tích" : "Earn"} {formatExu(cashbackVnd, lang)}
                  </p>
                  <p className="text-xs text-emerald-600">
                    {lang === "vi"
                      ? `Tích ${cashbackPercent}% giá trị đơn thành điểm eXU sau khi thanh toán`
                      : `Earn ${cashbackPercent}% of the order value as eXU points after payment`}
                  </p>
                </div>
              </div>
            )}
          </div>

          {errors.stock && (
            <p className="mb-3 text-sm text-red-600" role="alert" data-testid="checkout-stock-error">
              {errors.stock}{" "}
              <a href={localizedHref(lang, "cart")} className="underline underline-offset-4">
                {lang === "vi" ? "Sửa giỏ hàng" : "Edit the cart"}
              </a>
            </p>
          )}

          {/* Complete Order Button */}
          <button
            onClick={handleSubmit}
            disabled={checkout.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-bg-accent py-3.5 text-base font-semibold text-text-primary transition-colors hover:bg-bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {checkout.isPending ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {dict.processing || "Processing..."}
              </span>
            ) : (
              <>
                <CheckCircle2 className="h-5 w-5" />
                {dict.completeOrder || "Complete Order"}
              </>
            )}
          </button>

          {/* Payment note */}
          <p className="text-sm text-text-tertiary text-center">
            {dict.paymentNote ||
              "By completing your order, you agree to our Terms of Service and Privacy Policy."}
          </p>
        </div>
      </div>
    </div>
  );
}
