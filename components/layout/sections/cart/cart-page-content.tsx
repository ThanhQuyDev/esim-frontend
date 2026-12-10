"use client";
import { useMoney } from "@/lib/money";

import { useState, useEffect, useCallback, useRef } from "react";
import { Minus, Plus, Trash2, Tag, ShoppingCart, ArrowRight, Ticket, Gift, AlertTriangle, CheckCircle2, Wallet, Coins, X, Wifi, CalendarDays, Phone, MessageSquare } from "lucide-react";
import { dataPeriodSuffix } from "@/lib/plan-display-name";
import {
  applyCoupon,
  removeCoupon,
  getSavedCoupons,
  fetchApiCoupons,
  fetchCouponByCode,
  getSubtotal,
  couponDiscountLabel,
  couponListBadge,
  getDiscount,
  getTotal,
  getVndDiscount,
  type CartItem,
  type Cart,
  type Coupon,
} from "@/lib/cart";
import { useExchangeRate, convertUsdToVnd, useCart, useReferralProfile, useWalletMe, formatExu, useValidateReferral } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { walletTranslations } from "@/components/layout/sections/wallet/translations";
import Link from "next/link";
import { localizedHref } from "@/lib/route-mapping";
import { usePlanStock, stockLeft, stockProblem } from "@/lib/plan-stock-client";

interface CartPageContentProps {
  dict: Record<string, any>;
  lang: string;
}

export function CartPageContent({ dict, lang }: CartPageContentProps) {
  // Dollars on the English site; still charged in đồng (doitac-1410 #073).
  const money = useMoney();
  const [cart, setCart] = useState<Cart>({ items: [], appliedCoupon: null });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showCoupons, setShowCoupons] = useState(false);
  // Unified promo input: handles both coupon codes and referral codes
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState("");
  const [promoApplied, setPromoApplied] = useState<{ type: "coupon" | "referral"; code: string; discountVnd: number } | null>(null);
  const { data: usdToVndRate = 25_500 } = useExchangeRate();
  const { isApiCart, apiCartItems, getLocalCartData, updateItem, removeItem, isLoading: cartLoading } = useCart();
  const { user, openAuthModal, token, authModalOpen } = useAuth();
  const { data: referralProfile } = useReferralProfile();
  const { data: wallet } = useWalletMe();
  const { mutateAsync: validateReferral } = useValidateReferral();
  const pendingCheckoutRef = useRef(false);
  const autoValidatedReferralRef = useRef<string | null>(null);
  const wt = walletTranslations[lang as "en" | "vi"];

  // What was ticked before signing in, by plan and days (vande-2011 #002 →
  // #007): the guest cart's line keys are not the server cart's, so the
  // selection used to point at nothing and the cart read "0 sản phẩm".
  const guestSelectionRef = useRef<{ planId?: number; days?: number }[] | null>(null);

  // Sync cart items from API or localStorage
  // On mount: clear any stale coupon from previous checkout session
  useEffect(() => {
    if (isApiCart) {
      setCart({ items: apiCartItems, appliedCoupon: null });
      setSelectedIds((prev) => {
        const known = apiCartItems.filter((i) => prev.has(i.id));
        if (prev.size > 0 && known.length > 0) return prev;
        // Just signed in: tick the server lines matching what was ticked as
        // a guest; nothing matched (or nothing ticked) → tick everything.
        const wanted = guestSelectionRef.current;
        if (wanted && wanted.length > 0) {
          const matched = apiCartItems.filter((i) =>
            wanted.some(
              (w) =>
                w.planId === i.planId && (w.days ?? null) === (i.durationDays ?? null)
            )
          );
          if (matched.length > 0) return new Set(matched.map((i) => i.id));
        }
        return new Set(apiCartItems.map((i) => i.id));
      });
    } else {
      const c = getLocalCartData();
      // Clear stale coupon — user must re-apply each session
      if (c.appliedCoupon) {
        removeCoupon();
        c.appliedCoupon = null;
      }
      setCart(c);
      setSelectedIds((prev) => prev.size === 0 ? new Set(c.items.map((i) => i.id)) : prev);
    }
  }, [isApiCart, apiCartItems, getLocalCartData]);

  // Listen for localStorage cart-updated events (guest mode)
  useEffect(() => {
    if (isApiCart) return;
    const handler = () => {
      const c = getLocalCartData();
      setCart(c);
    };
    window.addEventListener("cart-updated", handler);
    return () => window.removeEventListener("cart-updated", handler);
  }, [isApiCart, getLocalCartData]);

  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);

  // Fetch coupons from API on mount
  useEffect(() => {
    setCouponsLoading(true);
    fetchApiCoupons()
      .then(setAvailableCoupons)
      .finally(() => setCouponsLoading(false));
  }, []);

  const selectedItems = cart.items.filter((i) => selectedIds.has(i.id));
  const subtotal = getSubtotal(selectedItems);

  // VND-aware calculations
  const getVndSubtotal = (items: CartItem[]): number => {
    return items.reduce((sum, item) => {
      if (item.vndPrice) return sum + item.vndPrice * item.quantity;
      return sum + convertUsdToVnd(item.price * item.quantity, usdToVndRate);
    }, 0);
  };
  const hasVndPricing = selectedItems.some((i) => i.vndPrice);
  const vndSubtotalValue = getVndSubtotal(selectedItems);
  const vndDiscountValue = getVndDiscount(vndSubtotalValue, cart.appliedCoupon);
  // The USD figures follow the VND ones: a flat-amount or capped code (#082)
  // is a dong figure, so the same share has to come off both.
  const discount = getDiscount(subtotal, cart.appliedCoupon, vndSubtotalValue);
  const total = getTotal(selectedItems, cart.appliedCoupon, vndSubtotalValue);
  const vndTotalBeforePromo = Math.max(0, vndSubtotalValue - vndDiscountValue);

  // Apply promo discount only when valid (referral requires subtotal >= 100k)
  const isReferralValid = promoApplied?.type === "referral" ? vndSubtotalValue >= 100000 : true;
  const promoDiscountVnd = promoApplied && isReferralValid ? promoApplied.discountVnd : 0;
  const vndTotalValue = Math.max(0, vndTotalBeforePromo - promoDiscountVnd);

  const cashbackPercent = wallet?.cashbackPercent ?? 2;
  const cashbackVnd = Math.round((vndTotalValue * cashbackPercent) / 100);

  // Reactive referral validation: when selected items change, re-validate
  useEffect(() => {
    if (promoApplied?.type === "referral") {
      if (vndSubtotalValue < 100000) {
        setPromoError(wt.referralMinOrder);
        // Auto-remove invalid referral so discount is not applied
        setPromoApplied(null);
      } else {
        setPromoError("");
      }
    }
  }, [vndSubtotalValue, promoApplied, wt.referralMinOrder]);

  // Reactive coupon validation: auto-remove coupon when subtotal drops below minimum
  useEffect(() => {
    if (!cart.appliedCoupon) return;
    const coupon = cart.appliedCoupon;
    const belowMin = coupon.minOrderAmountVnd
      ? vndSubtotalValue < coupon.minOrderAmountVnd
      : coupon.minAmount
        ? subtotal < coupon.minAmount
        : false;

    if (belowMin) {
      removeCoupon();
      setCart((prev) => ({ ...prev, appliedCoupon: null }));
      setPromoApplied(null);
      const minDisplay = coupon.minOrderAmountVnd
        ? `${money.format(coupon.minOrderAmountVnd)}`
        : `$${coupon.minAmount}`;
      setPromoError(
        lang === "vi"
          ? `Mã giảm giá không còn hợp lệ vì giá trị đơn hàng dưới ${minDisplay}`
          : `Coupon is no longer valid because order total is below ${minDisplay}`
      );
    }
  }, [vndSubtotalValue, subtotal, cart.appliedCoupon, lang]);

  const validateAndApplyPromo = useCallback(async (code: string) => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;

    // Check if it's a known coupon code
    let foundCoupon = availableCoupons.find(
      (c) => c.code.toUpperCase() === trimmed
    );

    // Not in the public list: it may be a private coupon, which is never listed
    // but still works when typed in. Ask the server before deciding it must be
    // a referral code — otherwise a valid private coupon was reported as an
    // invalid referral code (#037).
    if (!foundCoupon && user && token) {
      try {
        foundCoupon = (await fetchCouponByCode(trimmed, token)) ?? undefined;
      } catch {
        // Lookup failed — fall through to the referral check as before.
      }
    }

    if (foundCoupon) {
      // Validate coupon min amount
      if (foundCoupon.minOrderAmountVnd && foundCoupon.minOrderAmountVnd > 0) {
        if (vndSubtotalValue < foundCoupon.minOrderAmountVnd) {
          setPromoError(
            dict.couponMinAmount?.replace("{amount}", `${money.format(foundCoupon.minOrderAmountVnd)}`) ||
              `Minimum order ${money.format(foundCoupon.minOrderAmountVnd)}`
          );
          return;
        }
      } else if (foundCoupon.minAmount && subtotal < foundCoupon.minAmount) {
        setPromoError(
          dict.couponMinAmount?.replace("{amount}", `$${foundCoupon.minAmount}`) ||
            `Minimum order $${foundCoupon.minAmount}`
        );
        return;
      }

      // If user is logged in, validate via backend API (checks per-user usage, expiry, etc.)
      if (user && token) {
        try {
          const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.saily.example.com";
          const res = await fetch(`${API_BASE_URL}/api/v1/coupons/validate`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ code: trimmed, orderAmount: vndSubtotalValue }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            const msg = err.message || err.errors?.code;
            if (msg?.includes("maximum usage")) {
              setPromoError(lang === "vi" ? "Bạn đã sử dụng hết số lần dùng mã này" : "You have reached the maximum usage for this coupon");
            } else if (msg?.includes("expired")) {
              setPromoError(lang === "vi" ? "Mã giảm giá đã hết hạn" : "Coupon has expired");
            } else if (msg?.includes("inactive")) {
              setPromoError(lang === "vi" ? "Mã giảm giá không còn hoạt động" : "Coupon is inactive");
            } else if (msg?.includes("usage limit")) {
              setPromoError(lang === "vi" ? "Mã giảm giá đã hết lượt sử dụng" : "Coupon usage limit reached");
            } else {
              setPromoError(msg || (lang === "vi" ? "Mã giảm giá không hợp lệ" : "Invalid coupon"));
            }
            return;
          }
        } catch {
          // If API fails, fall through to local validation
        }
      }

      // Apply coupon
      setPromoError("");
      applyCoupon(foundCoupon);
      setCart((prev) => ({ ...prev, appliedCoupon: foundCoupon }));
      setPromoApplied({ type: "coupon", code: foundCoupon.code, discountVnd: vndDiscountValue });
      setPromoInput("");
      return;
    }

    // Not a coupon — treat as referral code, validate via backend API
    if (!user) {
      openAuthModal();
      return;
    }

    // Can't use with coupon
    if (cart.appliedCoupon) {
      setPromoError(wt.referralWithCoupon);
      return;
    }

    try {
      const result = await validateReferral({
        code: trimmed,
        subtotalVnd: vndSubtotalValue,
        hasCoupon: !!cart.appliedCoupon,
      });
      setPromoError("");
      setPromoApplied({ type: "referral", code: result.referralCode, discountVnd: result.buyerDiscountVnd });
      setPromoInput("");
    } catch (err: any) {
      setPromoError(err.message || "Mã giới thiệu không hợp lệ");
    }
  }, [
    availableCoupons,
    vndSubtotalValue,
    dict.couponMinAmount,
    subtotal,
    user,
    token,
    lang,
    openAuthModal,
    cart.appliedCoupon,
    wt.referralWithCoupon,
    validateReferral,
    vndDiscountValue,
  ]);

  useEffect(() => {
    const storedRef = localStorage.getItem("esim_referral_code");
    if (!storedRef || promoApplied) return;

    setPromoInput(storedRef);
    if (!user || autoValidatedReferralRef.current === storedRef) return;

    autoValidatedReferralRef.current = storedRef;
    void validateAndApplyPromo(storedRef);
  }, [user, promoApplied, validateAndApplyPromo]);

  const handleApplyPromo = async () => {
    if (promoApplied) {
      // Remove current promo
      if (promoApplied.type === "coupon") {
        removeCoupon();
        setCart((prev) => ({ ...prev, appliedCoupon: null }));
      }
      setPromoApplied(null);
      setPromoError("");
      return;
    }
    await validateAndApplyPromo(promoInput);
  };

  const persistCheckoutContext = useCallback(() => {
    // Store selected items & coupon for the checkout page
    localStorage.setItem("esim_checkout_items", JSON.stringify(selectedItems));
    if (cart.appliedCoupon) {
      localStorage.setItem("esim_checkout_coupon", JSON.stringify(cart.appliedCoupon));
    } else {
      localStorage.removeItem("esim_checkout_coupon");
    }
    // Persist referral code
    if (promoApplied?.type === "referral") {
      localStorage.setItem(
        "esim_checkout_referral",
        JSON.stringify({
          code: promoApplied.code,
          buyerDiscountVnd: promoApplied.discountVnd,
        })
      );
    } else {
      localStorage.removeItem("esim_checkout_referral");
    }
  }, [selectedItems, cart.appliedCoupon, promoApplied]);

  const handleCheckout = () => {
    if (selectedItems.length === 0) return;
    if (stockBlocked()) return;

    // If not logged in, persist the selected items FIRST (so they survive
    // the localStorage → API cart sync that happens on login), then show
    // the auth modal and queue the checkout redirect for after login.
    if (!user) {
      persistCheckoutContext();
      pendingCheckoutRef.current = true;
      openAuthModal();
      return;
    }

    persistCheckoutContext();
    window.location.href = localizedHref(lang, "checkout");
  };

  // Remember the guest's ticked lines for after sign-in (vande-2011 #007).
  useEffect(() => {
    if (isApiCart) return;
    guestSelectionRef.current = cart.items
      .filter((i) => selectedIds.has(i.id))
      .map((i) => ({ planId: i.planId ?? Number(i.id), days: i.durationDays }));
  }, [isApiCart, cart.items, selectedIds]);

  // After login completes, if checkout was pending, proceed to checkout.
  // We no longer re-read `cart.items` here because the API cart may still
  // be refetching (and will be empty for a brief moment). The selected
  // items were already persisted to localStorage before the auth modal
  // opened, so the checkout page will have everything it needs.
  //
  // Only once the sign-in window is closed (vande-2011 #007): signing up goes
  // on after the code (the password is saved, then "Hoàn tất"), and the user
  // object changed meanwhile, which cancelled the timer below after the flag
  // was already cleared — the new customer stayed on the cart for good.
  const signedIn = !!user;
  useEffect(() => {
    if (!signedIn || authModalOpen || !pendingCheckoutRef.current) return;
    pendingCheckoutRef.current = false;
    // Brief delay so the auth modal close animation finishes and the server
    // cart has the guest's lines before the checkout page reads them.
    const timer = setTimeout(() => {
      window.location.href = localizedHref(lang, "checkout");
    }, 800);
    return () => {
      clearTimeout(timer);
      // Cancelled before it went: keep it pending for the next render.
      pendingCheckoutRef.current = true;
    };
  }, [signedIn, authModalOpen, lang]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === cart.items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(cart.items.map((i) => i.id)));
    }
  };

  // Viettel / domestic eSIMs left (vande-1411 #008): the quantity never goes
  // past them, and a line over the stock cannot go to checkout.
  const { data: stock } = usePlanStock(cart.items.map((i) => i.planId));
  const quantityOfPlan = (planId?: number) =>
    cart.items.filter((i) => i.planId === planId).reduce((sum, i) => sum + i.quantity, 0);
  /** The most this line may hold, the plan's other lines counted. */
  const maxFor = (item: CartItem) => {
    const left = stockLeft(stock, item.planId);
    if (left === Infinity) return Infinity;
    return Math.max(0, left - (quantityOfPlan(item.planId) - item.quantity));
  };
  const problemOf = (item: CartItem) =>
    stockProblem(item, stock, lang, quantityOfPlan(item.planId));
  const [stockError, setStockError] = useState<string | null>(null);
  const stockBlocked = () => {
    const bad = selectedItems.map(problemOf).find(Boolean) ?? null;
    setStockError(bad);
    return !!bad;
  };

  // A line already over the stock (added before it ran low) comes down to it.
  useEffect(() => {
    if (!stock) return;
    for (const item of cart.items) {
      const max = maxFor(item);
      if (max !== Infinity && max > 0 && item.quantity > max) {
        void handleQuantity(item.id, max);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stock]);

  const handleQuantity = async (id: string, wanted: number) => {
    const line = cart.items.find((i) => i.id === id);
    const max = line ? maxFor(line) : Infinity;
    const qty = Math.max(1, max === Infinity ? wanted : Math.min(wanted, Math.max(1, max)));
    setStockError(null);
    await updateItem(id, qty);
    if (!isApiCart) {
      setCart(getLocalCartData());
    }
  };

  const handleRemove = async (id: string) => {
    await removeItem(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (!isApiCart) {
      setCart(getLocalCartData());
    }
  };

  const handleRemoveSelected = async () => {
    const ids = Array.from(selectedIds);
    for (const id of ids) {
      await removeItem(id);
    }
    setSelectedIds(new Set());
    if (!isApiCart) {
      setCart(getLocalCartData());
    }
  };

  const formatPrice = (usd: number) => money.format(convertUsdToVnd(usd, usdToVndRate));

  const displaySubtotal = hasVndPricing
    ? `${money.format(vndSubtotalValue)}`
    : formatPrice(subtotal);
  const displayDiscount = hasVndPricing
    ? `${money.format(vndDiscountValue)}`
    : formatPrice(discount);
  const displayTotal = hasVndPricing
    ? `${money.format(vndTotalValue)}`
    : formatPrice(total);

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-bg-secondary">
          <ShoppingCart className="h-10 w-10 text-text-tertiary" />
        </div>
        <h2 className="text-2xl sm:text-xl font-semibold text-text-primary">
          {dict.emptyCart || "Your cart is empty"}
        </h2>
        <p className="text-text-secondary text-center max-w-md">
          {dict.emptyCartDescription || "Browse our eSIM plans and add them to your cart."}
        </p>
        <Link
          href={localizedHref(lang, "/")}
          className="inline-flex items-center gap-2 rounded-full bg-bg-accent px-7 py-3 font-medium text-text-primary transition-colors hover:bg-bg-accent-hover"
        >
          {dict.browsePlans || "Browse Plans"}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Cart Items */}
      <div className="lg:col-span-2 space-y-4">
        {/* Select All + Delete Selected */}
        <div className="flex items-center justify-between pb-4 border-b border-border-primary">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedIds.size === cart.items.length}
              onChange={toggleSelectAll}
              className="h-5 w-5 rounded border-border-secondary accent-[var(--bg-accent)] cursor-pointer"
            />
            <span className="text-base sm:text-sm font-medium text-text-primary">
              {dict.selectAll || "Select all"} ({cart.items.length})
            </span>
          </label>
          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleRemoveSelected}
              className="inline-flex items-center gap-1.5 text-base sm:text-sm text-red-600 hover:text-red-700 font-medium transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              {lang === "vi" ? `Xóa (${selectedIds.size})` : `Delete (${selectedIds.size})`}
            </button>
          )}
        </div>

        {/* Items List */}
        {cart.items.map((item) => (
          <CartItemRow
            key={item.id}
            item={item}
            selected={selectedIds.has(item.id)}
            onToggle={() => toggleSelect(item.id)}
            onQuantityChange={(qty) => handleQuantity(item.id, qty)}
            onRemove={() => handleRemove(item.id)}
            maxQuantity={maxFor(item)}
            stockNote={problemOf(item)}
            lang={lang}
            formatPrice={formatPrice}
            dict={dict}
          />
        ))}
      </div>

      {/* Order Summary Sidebar */}
      <div className="lg:col-span-1">
        <div className="sticky top-24 rounded-2xl border border-border-primary bg-white p-6 space-y-5">
          <h3 className="text-xl sm:text-lg font-medium text-text-primary">
            {dict.orderSummary || "Order Summary"}
          </h3>

          {/* Selected count */}
          <div className="text-base sm:text-sm text-text-secondary">
            {dict.selectedItems || "Selected items"}: {selectedItems.length}
          </div>

          {/* Subtotal */}
          <div className="flex justify-between text-base sm:text-sm">
            <span className="text-text-secondary">{dict.subtotal || "Subtotal"}</span>
            <span className="font-medium text-text-primary">{displaySubtotal}</span>
          </div>

          {/* Unified Promo Section */}
          <div className="space-y-3 border-t border-border-primary pt-4">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-text-tertiary" />
              <span className="text-base sm:text-sm font-medium text-text-primary">
                {dict.coupon || "Promo Code"}
              </span>
            </div>

            {promoApplied ? (
              <div className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    {promoApplied.type === "referral" ? (
                      <Gift className="h-4 w-4 text-green-600" />
                    ) : (
                      <Ticket className="h-4 w-4 text-green-600" />
                    )}
                    <span className="text-base sm:text-sm font-semibold text-green-700">
                      {promoApplied.code}
                    </span>
                  </div>
                  <span className="text-sm text-green-600">
                    {promoApplied.type === "referral"
                      ? `-${money.format(promoApplied.discountVnd)}`
                      : cart.appliedCoupon
                        ? couponDiscountLabel(cart.appliedCoupon, money)
                        : ""}
                  </span>
                </div>
                <button
                  onClick={handleApplyPromo}
                  className="text-sm text-red-500 hover:text-red-700 cursor-pointer"
                >
                  {dict.remove || "Remove"}
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  {/* The box gives way so "Áp dụng" stays on one line, and an
                      X clears what was typed (vande-1411 #022). */}
                  <div className="relative min-w-0 flex-1">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        setPromoError("");
                      }}
                      placeholder={dict.enterCoupon || "Enter promo or referral code"}
                      data-testid="cart-promo-input"
                      className={`w-full min-w-0 rounded-xl border border-border-primary py-2.5 pl-4 ${promoInput ? "pr-9" : "pr-4"} text-base sm:text-sm outline-none focus:border-[var(--border-focus)] transition-colors`}
                    />
                    {promoInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoInput("");
                          setPromoError("");
                        }}
                        aria-label={lang === "vi" ? "Xoá mã" : "Clear code"}
                        data-testid="cart-promo-clear"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <button
                    onClick={handleApplyPromo}
                    disabled={!promoInput.trim()}
                    data-testid="cart-promo-apply"
                    className="shrink-0 whitespace-nowrap rounded-xl bg-bg-brand-black px-4 py-2.5 text-base sm:text-sm font-medium text-white transition-colors hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {dict.apply || "Apply"}
                  </button>
                </div>

                {/* Available Coupons Toggle */}
                <button
                  onClick={() => setShowCoupons(!showCoupons)}
                  className="flex items-center gap-2 text-base sm:text-sm text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  <Ticket className="h-4 w-4" />
                  {couponsLoading
                    ? (dict.loadingCoupons || "Loading coupons...")
                    : `${dict.availableCoupons || "Available coupons"} (${availableCoupons.length})`}
                </button>

                {showCoupons && (
                  <div className="space-y-2">
                    {couponsLoading ? (
                      <div className="flex justify-center py-3">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                      </div>
                    ) : availableCoupons.length === 0 ? (
                      <p className="text-sm text-text-tertiary text-center py-2">
                        {dict.noCoupons || "No coupons available"}
                      </p>
                    ) : availableCoupons.map((coupon) => (
                      <button
                        key={coupon.code}
                        onClick={() => {
                          setPromoInput(coupon.code);
                          validateAndApplyPromo(coupon.code);
                        }}
                        className="w-full flex items-center justify-between gap-3 rounded-xl border border-dashed border-border-secondary p-3 text-left transition-colors hover:bg-bg-secondary cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-base sm:text-sm font-semibold text-text-primary">
                            {coupon.code}
                          </span>
                          <p className="text-sm text-text-tertiary mt-0.5">
                            {coupon.description}
                          </p>
                          {(coupon.minOrderAmountVnd || coupon.minAmount) ? (
                            <p className="text-sm text-text-tertiary">
                              {dict.minOrder || "Min order"}:{" "}
                              {coupon.minOrderAmountVnd
                                ? `${money.format(coupon.minOrderAmountVnd)}`
                                : `$${coupon.minAmount}`}
                            </p>
                          ) : null}
                        </div>
                        {/* One line, never squeezed: the code's details wrap instead. */}
                        <span className="shrink-0 whitespace-nowrap text-base sm:text-sm font-medium text-green-600">
                          {couponListBadge(coupon, money)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {promoError && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 flex-shrink-0" />{promoError}
              </p>
            )}
          </div>

          {/* Coupon Discount */}
          {(hasVndPricing ? vndDiscountValue > 0 : discount > 0) && (
            <div className="flex justify-between text-base sm:text-sm">
              <span className="text-green-600">{dict.discount || "Discount"}</span>
              <span className="font-medium text-green-600">-{displayDiscount}</span>
            </div>
          )}

          {/* Referral Discount */}
          {promoApplied?.type === "referral" && promoDiscountVnd > 0 && (
            <div className="flex justify-between text-base sm:text-sm">
              <span className="text-blue-600">{wt.referralDiscount}</span>
              <span className="font-medium text-blue-600">-{money.format(promoDiscountVnd)}</span>
            </div>
          )}

          {/* Total */}
          <div className="flex justify-between border-t border-border-primary pt-4">
            <span className="text-lg sm:text-base font-medium text-text-primary">
              {dict.total || "Total"}
            </span>
            <span className="text-xl font-medium text-text-primary">{displayTotal}</span>
          </div>

          {/* eXU Cashback Preview */}
          {cashbackVnd > 0 && (
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-100 p-3">
              <Coins className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <div>
                <p className="text-base sm:text-sm font-medium text-emerald-700">
                  {lang === "vi" ? "Tích" : "Earn"} {formatExu(cashbackVnd, lang)}
                </p>
                <p className="text-sm text-emerald-600">
                  {lang === "vi"
                    ? `Tích ${cashbackPercent}% giá trị đơn thành điểm eXU sau khi thanh toán`
                    : `Earn ${cashbackPercent}% of the order value as eXU points after payment`}
                </p>
              </div>
            </div>
          )}

          {/* eXU Pay Button — 3 states per business rules */}
          {!user ? (
            <button
              onClick={() => openAuthModal()}
              // 1rem on a phone as on a computer (vande-1411 #022).
              data-testid="cart-exu-login"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gray-100 py-3.5 text-base font-semibold text-gray-500 transition-colors hover:bg-gray-200 cursor-pointer"
            >
              <Wallet className="h-5 w-5" />
              {lang === "vi" ? "Bạn có eXU không?" : "Do you have eXU?"}
            </button>
          ) : wallet && wallet.status === "active" && wallet.availableBalanceVnd > 0 ? (
            <button
              onClick={() => {
                localStorage.setItem("esim_checkout_items", JSON.stringify(selectedItems));
                if (cart.appliedCoupon) {
                  localStorage.setItem("esim_checkout_coupon", JSON.stringify(cart.appliedCoupon));
                }
                if (promoApplied?.type === "referral") {
                  localStorage.setItem(
                    "esim_checkout_referral",
                    JSON.stringify({
                      code: promoApplied.code,
                      buyerDiscountVnd: promoApplied.discountVnd,
                    })
                  );
                }
                if (stockBlocked()) return;
                localStorage.setItem("esim_checkout_use_exu", "true");
                window.location.href = localizedHref(lang, "checkout");
              }}
              data-testid="cart-exu-use"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-500 py-3.5 text-base font-semibold text-white transition-colors hover:bg-emerald-600 cursor-pointer"
            >
              <Wallet className="h-5 w-5" />
              {lang === "vi"
                ? `Dùng eXU (${formatExu(wallet.availableBalanceVnd, lang)})`
                : `Use eXU (${formatExu(wallet.availableBalanceVnd, lang)})`}
            </button>
          ) : null}

          {stockError && (
            <p className="text-sm text-red-600" role="alert" data-testid="cart-stock-error">
              {stockError}
            </p>
          )}

          {/* Checkout Button */}
          <button
            onClick={handleCheckout}
            disabled={selectedItems.length === 0}
            className={`flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-base font-semibold transition-colors ${
              selectedItems.length > 0
                ? "bg-bg-accent text-text-primary hover:bg-bg-accent-hover cursor-pointer"
                : "bg-gray-200 text-gray-400 cursor-not-allowed"
            }`}
          >
            {dict.proceedToCheckout || "Thanh toán"}
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ===== Cart Item Row =====

type CartTag = { key: string; text: string; icon: typeof Wifi; cls: string };

/**
 * The line's second row as tags, in the visitor's language (vande-0612 #031):
 * "5 GB/ngày", "5 ngày sử dụng", "30 phút gọi", "30 SMS" — "5 GB / 5 days"
 * was read as 5 GB a day for 5 days, or the other way round.
 */
export function cartTags(item: CartItem, lang: string): CartTag[] {
  const en = lang === "en";
  const tags: CartTag[] = [];
  const mb = Number(item.dataMb) || 0;
  const unlimited = item.planType === "unlimited" || mb >= 9999999;
  // Lines saved before the tags existed: their days are only in the text.
  const days =
    item.validityDays ||
    item.durationDays ||
    Number(/\/\s*(\d+)\s*days?/i.exec(item.description || "")?.[1]) ||
    0;
  if (unlimited) {
    tags.push({ key: "data", text: en ? "Unlimited data" : "Không giới hạn", icon: Wifi, cls: "bg-violet-50 text-violet-700" });
  } else if (mb > 0) {
    const size = mb >= 1024 ? `${parseFloat((mb / 1024).toFixed(1))}GB` : `${mb}MB`;
    const perDay = item.planType
      ? dataPeriodSuffix(
          { type: item.planType, isAbleMultidate: item.multidate, domesticOffer: { dataPeriod: item.dataPeriod } },
          lang,
        )
      : "";
    tags.push({ key: "data", text: `${size}${perDay}`, icon: Wifi, cls: "bg-violet-50 text-violet-700" });
  }
  if (days > 0) {
    tags.push({
      key: "days",
      text: en ? `${days} day${days > 1 ? "s" : ""} of use` : `${days} ngày sử dụng`,
      icon: CalendarDays,
      cls: "bg-orange-50 text-orange-700",
    });
  }
  if (item.callMinutes) {
    tags.push({ key: "call", text: en ? `${item.callMinutes} call minutes` : `${item.callMinutes} phút gọi`, icon: Phone, cls: "bg-sky-50 text-sky-700" });
  }
  if (item.smsCount) {
    tags.push({ key: "sms", text: `${item.smsCount} SMS`, icon: MessageSquare, cls: "bg-emerald-50 text-emerald-700" });
  }
  return tags;
}

function CartItemRow({
  item,
  selected,
  onToggle,
  onQuantityChange,
  onRemove,
  formatPrice,
  dict,
  maxQuantity = Infinity,
  stockNote,
  lang,
}: {
  item: CartItem;
  selected: boolean;
  onToggle: () => void;
  onQuantityChange: (qty: number) => void;
  onRemove: () => void;
  formatPrice: (usd: number) => string;
  dict: Record<string, any>;
  /** eSIMs of this plan left for this line (vande-1411 #008). */
  maxQuantity?: number;
  stockNote?: string | null;
  lang: string;
}) {
  const atMax = maxQuantity !== Infinity && item.quantity >= maxQuantity;
  const tags = cartTags(item, lang);
  // Dollars on the English site; still charged in đồng (doitac-1410 #073).
  const money = useMoney();
  const displayPrice = item.vndPrice
    ? `${money.format((item.vndPrice * item.quantity))}`
    : formatPrice(item.price * item.quantity);

  const hasItemDiscount = item.discount != null && item.discount > 0 && item.originalVndPrice;
  const displayOriginalPrice = hasItemDiscount
    ? `${money.format((item.originalVndPrice! * item.quantity))}`
    : null;

  return (
    <div
      className={`flex items-start gap-4 rounded-2xl border p-4 transition-colors ${
        selected
          ? "border-[var(--bg-accent)] bg-yellow-50/30"
          : "border-border-primary bg-white"
      }`}
    >
      {/* Checkbox */}
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        className="mt-1 h-5 w-5 rounded border-border-secondary accent-[var(--bg-accent)] cursor-pointer flex-shrink-0"
      />

      {/* Flag */}
      {item.flagUrl && (
        <div className="flex-shrink-0 mt-0.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.flagUrl}
            alt={item.destination || ""}
            className="w-8 h-8 rounded-full object-cover border border-border-primary"
          />
        </div>
      )}

      {/* Product Info */}
      <div className="flex-1 min-w-0">
        <h4 className="text-base sm:text-sm font-semibold text-text-primary truncate">{item.name}</h4>
        {tags.length ? (
          <ul className="mt-2 flex flex-wrap gap-1.5" data-testid={`cart-tags-${item.id}`} aria-label={lang === "en" ? "Plan details" : "Thông tin gói"}>
            {tags.map(({ key, text, icon: Icon, cls }) => (
              <li key={key} className={`inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-full px-2.5 sm:px-3 py-1 text-xs sm:text-sm font-medium ${cls}`}>
                <Icon className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-tertiary mt-1 line-clamp-2">{item.description}</p>
        )}
        {item.destination && (
          <span className="inline-flex items-center gap-1 mt-2 text-sm bg-bg-secondary rounded-full px-3 py-1 text-text-secondary">
            {item.destination}
          </span>
        )}
      </div>

      {/* Price & Quantity */}
      <div className="flex flex-col items-end gap-3 flex-shrink-0">
        <div className="flex flex-col items-end">
          {displayOriginalPrice && (
            <span className="text-sm text-[#6b7280] line-through">
              {displayOriginalPrice}
            </span>
          )}
          <span className="text-base sm:text-sm font-medium text-text-primary">
            {displayPrice}
          </span>
          {hasItemDiscount && (
            <span className="text-[12px] font-medium text-green-600 bg-green-50 px-1.5 py-0.5 rounded mt-0.5">
              -{item.discount}%
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-border-primary">
          <button
            onClick={() => onQuantityChange(item.quantity - 1)}
            disabled={item.quantity <= 1}
            className="p-1.5 text-text-tertiary hover:text-text-primary disabled:opacity-30 cursor-pointer transition-colors"
            aria-label={dict.decrease || "Decrease quantity"}
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-8 text-center text-base sm:text-sm font-medium text-text-primary">
            {item.quantity}
          </span>
          <button
            onClick={() => onQuantityChange(item.quantity + 1)}
            disabled={atMax}
            className="p-1.5 text-text-tertiary hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            aria-label={dict.increase || "Increase quantity"}
            data-testid={`cart-qty-plus-${item.id}`}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {(stockNote || atMax) && (
          <p
            className={`max-w-[11rem] text-right text-xs ${stockNote ? "text-red-600" : "text-text-tertiary"}`}
            data-testid={`cart-stock-${item.id}`}
          >
            {stockNote ??
              (lang === "vi"
                ? `Còn ${maxQuantity} eSIM — đã chọn tối đa.`
                : `${maxQuantity} eSIM left — that is the most.`)}
          </p>
        )}
        <button
          onClick={onRemove}
          className="text-sm text-red-400 hover:text-red-600 cursor-pointer transition-colors flex items-center gap-1"
          aria-label={dict.removeItem || "Remove item"}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {dict.remove || "Remove"}
        </button>
      </div>
    </div>
  );
}
