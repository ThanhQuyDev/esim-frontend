import { test, expect } from "@playwright/test";
import { inPageLanguage } from "../components/layout/sections/blog-page/blog-detail-helpers";

// vande-0612 #038: a post opens only under its own language; the other one 404s.
test.describe("blog post language", () => {
  test("should show a Vietnamese post on the Vietnamese site only", () => {
    expect(inPageLanguage({ language: "vi" }, "vi")).toBe(true);
    expect(inPageLanguage({ language: "vi" }, "en")).toBe(false);
  });

  test("should show an English post on the English site only", () => {
    expect(inPageLanguage({ language: "en" }, "en")).toBe(true);
    expect(inPageLanguage({ language: "en" }, "vi")).toBe(false);
  });

  test("should leave a post with no language recorded alone", () => {
    expect(inPageLanguage({ language: null }, "en")).toBe(true);
    expect(inPageLanguage({}, "vi")).toBe(true);
  });
});
