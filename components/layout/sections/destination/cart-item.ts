import type { Plan } from "@/lib/api";
import { multidayVnd } from "@/lib/multiday-price";
import type { CartItem } from "@/lib/cart";
import { withChosenDays } from "@/lib/plan-display-name";
import { calcTotalPrice, calcTotalVndPrice, getFixedPrice, getFixedVndPrice } from "./types";

/**
 * The cart line for one plan. One implementation for every "add to cart": the
 * product page's buttons and sticky bar, and the data calculator's suggestions
 * (v3 #013) — they used to each spell out the same price/duration rules.
 *
 * `isFixed` is a plan sold for its own duration; otherwise a multi-day plan is
 * bought for `days`.
 */
export function planCartItem(
  plan: Plan,
  { days, isFixed, destination }: { days: number; isFixed: boolean; destination?: string },
): Omit<CartItem, "quantity"> {
  const isMultidate = !!plan.isAbleMultidate;
  const unitPrice = isFixed ? getFixedPrice(plan) : calcTotalPrice(plan, days);
  const unitVndPrice = isFixed ? getFixedVndPrice(plan) : calcTotalVndPrice(plan, days);
  const originalVndPrice = isFixed
    ? Number(plan.vndPrice)
    : isMultidate
      ? multidayVnd(plan, days)
      : Number(plan.vndPrice);
  const cartDurationDays = isMultidate ? days : undefined;
  const displayDays = isFixed ? plan.durationDays : isMultidate ? days : plan.durationDays;
  const isUnlimited = plan.type === "unlimited" || plan.type === "unlimited-reduce";
  const data = isUnlimited
    ? "Unlimited"
    : plan.dataMb >= 1024
      ? `${parseFloat((plan.dataMb / 1024).toFixed(1))} GB`
      : `${plan.dataMb} MB`;

  return {
    id: `${plan.id}:${cartDurationDays ?? "fixed"}`,
    planId: plan.id,
    // The days bought, not the day pass's 1 (vande-1411 #011).
    name:
      withChosenDays(plan.displayName || plan.standardName || plan.name, cartDurationDays) ||
      `eSIM ${destination || ""}`.trim(),
    description: `${data} / ${displayDays} days`,
    price: unitPrice,
    vndPrice: unitVndPrice,
    destination,
    dataMb: Number(plan.dataMb),
    durationDays: cartDurationDays,
    planType: plan.type,
    dataPeriod: (plan as { domesticOffer?: { dataPeriod?: string | null } | null }).domesticOffer?.dataPeriod ?? null,
    multidate: isMultidate,
    validityDays: Number(displayDays) || undefined,
    callMinutes: Number(plan.call) || undefined,
    smsCount: Number(plan.sms) || undefined,
    ...(plan.discount != null && plan.discount > 0
      ? { discount: plan.discount, originalVndPrice }
      : {}),
  };
}
