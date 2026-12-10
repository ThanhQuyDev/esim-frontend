import { expect, test } from "@playwright/test";
import { cartTags } from "../components/layout/sections/cart/cart-page-content";
import type { CartItem } from "../lib/cart";

// vande-0612 #031: the cart line's second row is tags, in the page language.
const base: CartItem = { id: "1", name: "x", description: "", price: 0, quantity: 1 };
const texts = (item: Partial<CartItem>, lang = "vi") => cartTags({ ...base, ...item }, lang).map((t) => t.text);

test("a day pass reads per day, with its days of use", () => {
  const item = { dataMb: 5120, planType: "daily", multidate: true, validityDays: 5 };
  expect(texts(item)).toEqual(["5GB/ngày", "5 ngày sử dụng"]);
  expect(texts(item, "en")).toEqual(["5GB/day", "5 days of use"]);
});

test("a total plan with calls and SMS", () => {
  const item = { dataMb: 3072, planType: "fixed", validityDays: 7, callMinutes: 30, smsCount: 30 };
  expect(texts(item)).toEqual(["3GB", "7 ngày sử dụng", "30 phút gọi", "30 SMS"]);
  expect(texts(item, "en")).toEqual(["3GB", "7 days of use", "30 call minutes", "30 SMS"]);
});

test("unlimited, and a line saved before the tags existed", () => {
  expect(texts({ dataMb: 9999999, planType: "unlimited", validityDays: 1 }, "en")).toEqual(["Unlimited data", "1 day of use"]);
  expect(texts({ dataMb: 5120, description: "5 GB / 5 days" })).toEqual(["5GB", "5 ngày sử dụng"]);
});
