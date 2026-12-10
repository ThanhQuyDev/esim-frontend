import { test, expect } from "@playwright/test";
import { eidValid, norm, verdictFor, type DeviceInfo } from "../components/layout/sections/supported-devices/design/device-detect";
import { androidModelName, iphoneGroup } from "../components/layout/sections/supported-devices/design/device-models";

/** vande-2011 #031 — the device check on the supported-devices page (spec 8, 9, 11); vande-0612 #025. */

const list = ["Google Pixel 9", "Google Pixel 8 Pro", "Samsung Galaxy S24 Ultra", "Apple iPhone 16"];
const info = (over: Partial<DeviceInfo>): DeviceInfo => ({ type: "phone", name: "", model: "", os: "", osVersion: "", ...over });
/** "{name} · Android {v}", glued with no-break spaces as the page shows it. */
const andr = (name: string, v: string) => `${name} · Android ${v}`;
const iphone = (w: number, h: number, dpr: number, osVersion = "18") =>
  info({ name: "iPhone", os: "iOS", osVersion, screen: { w, h, dpr } });

test("a computer is asked to scan with the phone", () => {
  expect(verdictFor(info({ type: "desktop", os: "Windows" }), list, "Điện thoại Android").state).toBe("pc");
});

test("an iPhone is narrowed to the models sharing its screen (#025)", () => {
  expect(verdictFor(iphone(393, 852, 3), list, "x")).toEqual({ state: "ok", name: "iPhone 16 / 15 / 15 Pro / 14 Pro" });
  // Landscape reads the same.
  expect(verdictFor(iphone(852, 393, 3), list, "x").name).toBe("iPhone 16 / 15 / 15 Pro / 14 Pro");
  expect(verdictFor(iphone(390, 844, 3), list, "x").name).toBe("iPhone 16e / 14 / 13 / 13 Pro / 12 / 12 Pro");
  // Plus models of the 6s–8 years have no eSIM.
  expect(verdictFor(iphone(414, 736, 3, "16"), list, "x")).toEqual({ state: "no", name: "iPhone 8 Plus / 7 Plus / 6s Plus" });
  // The 4.7" screen: an iPhone 8 cannot run iOS 17, so on 17+ it is an SE.
  expect(verdictFor(iphone(375, 667, 2, "17"), list, "x")).toEqual({ state: "ok", name: "iPhone SE (2022) / SE (2020)" });
  expect(verdictFor(iphone(375, 667, 2, "16"), list, "x").state).toBe("no");
  expect(iphoneGroup({ w: 375, h: 812, dpr: 3 }, 16)?.name).toContain("X");
  expect(iphoneGroup({ w: 375, h: 812, dpr: 3 }, 17)).toEqual({ name: "iPhone 13 mini / 12 mini / 11 Pro / XS", esim: true });
});

test("an iPhone with an unknown screen is just 'iPhone', by iOS version", () => {
  expect(verdictFor(iphone(360, 780, 3), list, "x")).toEqual({ state: "ok", name: "iPhone" });
  expect(verdictFor(info({ name: "iPhone", os: "iOS", osVersion: "16" }), list, "x").state).toBe("unk");
});

test("an Android model found on the list is supported", () => {
  const pixel = verdictFor(info({ os: "Android", osVersion: "15", model: "Pixel 9" }), list, "Điện thoại Android");
  expect(pixel.state).toBe("ok");
  expect(pixel.name).toBe(andr("Google Pixel 9", "15"));
  const code = verdictFor(info({ os: "Android", osVersion: "16", model: "SM-S928B" }), list, "Điện thoại Android");
  expect(code).toEqual({ state: "ok", name: andr("Samsung Galaxy S24 Ultra", "16"), model: "SM-S928B" });
});

test("an Android model code is read as a name, and old phones are not supported (#025)", () => {
  expect(verdictFor(info({ os: "Android", osVersion: "13", model: "SM-G981B" }), list, "Điện thoại Android")).toEqual({
    state: "ok",
    name: andr("Samsung Galaxy S20 5G", "13"),
    model: "SM-G981B",
  });
  expect(verdictFor(info({ os: "Android", osVersion: "6", model: "Moto G (4)" }), list, "Điện thoại Android")).toEqual({
    state: "no",
    name: andr("Motorola Moto G4", "6"),
    model: "Moto G (4)",
  });
  expect(verdictFor(info({ os: "Android", osVersion: "10", model: "SM-G973F" }), list, "x").state).toBe("no");
  // Named, but eSIM depends on the market: the list decides, else unsure.
  expect(verdictFor(info({ os: "Android", osVersion: "14", model: "SM-A546E" }), list, "x")).toMatchObject({
    state: "unk",
    name: andr("Samsung Galaxy A54 5G", "14"),
  });
  // An unknown code: unsure, unless Android is too old for eSIM.
  expect(verdictFor(info({ os: "Android", osVersion: "14", model: "CPH2581" }), list, "x").state).toBe("unk");
  expect(verdictFor(info({ os: "Android", osVersion: "7", model: "CPH1701" }), list, "x").state).toBe("no");
  expect(verdictFor(info({ os: "Android" }), list, "Điện thoại Android")).toEqual({ state: "unk", name: "Điện thoại Android" });
});

test("model codes and names", () => {
  expect(androidModelName("SM-F946B/DS")?.name).toBe("Samsung Galaxy Z Fold5");
  expect(androidModelName("moto g(7) power")).toEqual({ name: "Motorola Moto G7 Power", esim: false });
  expect(androidModelName("Pixel 3a XL")).toEqual({ name: "Google Pixel 3a XL", esim: true });
  expect(androidModelName("moto g84 5G")).toEqual({ name: "Motorola Moto G84 5G" });
  expect(androidModelName("motorola edge 30")).toEqual({ name: "Motorola Edge 30" });
  expect(androidModelName("K")).toBeNull();
});

test("search text ignores marks and case", () => {
  expect(norm("  Điện  THOẠI ")).toBe("dien thoai");
});

test("EID: 32 digits, mod 97 = 1 (GSMA)", () => {
  expect(eidValid("89049032000001000000013208484836")).toBe(true);
  expect(eidValid("89049032000001000000013208484837")).toBe(false);
  expect(eidValid("8904903200000100000001320848485")).toBe(false);
});
