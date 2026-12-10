import { test, expect } from "@playwright/test";
import { inPageLanguage } from "../components/layout/sections/blog-page/blog-detail-helpers";
import { authorPath, authorSubPath, isAuthorSubPath } from "../lib/blog-author-path";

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

// vande-0612 #039: the Vietnamese author page is /blog/tac-gia/<slug>.

test.describe("author page address", () => {
  test("should use tac-gia in Vietnamese and author in English", () => {
    expect(authorPath("vi", "lai-ha")).toBe("/blog/tac-gia/lai-ha");
    expect(authorPath("en", "lai-ha")).toBe("/en/blog/author/lai-ha");
    expect(authorSubPath("en", "lai-ha")).toBe("/blog/author/lai-ha");
  });

  test("should recognise an author path per language", () => {
    expect(isAuthorSubPath("/blog/tac-gia/lai-ha")).toBe(true);
    expect(isAuthorSubPath("/blog/author/lai-ha")).toBe(false);
    expect(isAuthorSubPath("/blog/author/lai-ha", "en")).toBe(true);
  });
});
