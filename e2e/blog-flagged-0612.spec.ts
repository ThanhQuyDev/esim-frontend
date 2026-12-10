import { test, expect } from "@playwright/test";
import { blogIndexSections, withFlaggedPosts } from "../lib/blog-listing";
import type { Blog } from "../lib/api";

/**
 * vande-0612 #046 C14 — /blog features a post ticked "Nổi bật" even when the
 * ticked posts are older than the latest page the listing loads.
 */
const post = (id: string, isPopular = false) => ({ id, slug: id, title: id, isPopular, isPublished: true }) as unknown as Blog;

test.describe("blog index — posts ticked Nổi bật", () => {
  const latest = Array.from({ length: 20 }, (_, i) => post(`new-${i}`));
  const flagged = [post("old-a", true), post("old-b", true), post("old-c", true), post("old-d", true)];

  test("without the ticked posts the newest one was featured", () => {
    const { featured, popular } = blogIndexSections(latest);
    expect(featured?.id).toBe("new-0");
    expect(popular).toHaveLength(0);
  });

  test("with them, a ticked post is featured and up to three more are popular", () => {
    const { featured, popular, recent } = blogIndexSections(withFlaggedPosts(latest, flagged));
    expect(featured?.id).toBe("old-a");
    expect(popular.map((b) => b.id)).toEqual(["old-b", "old-c", "old-d"]);
    expect(recent[0].id).toBe("new-0");
  });

  test("a ticked post already in the latest page is not added twice", () => {
    const merged = withFlaggedPosts([post("x", true), ...latest], [post("x", true), post("old-a", true)]);
    expect(merged.filter((b) => b.id === "x")).toHaveLength(1);
    expect(merged.at(-1)?.id).toBe("old-a");
  });
});
