"use client";

import { formatDate, langPrefix } from "./blog-detail-helpers";
import Link from "next/link";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import type { Blog } from "@/lib/api";
import { authorHref } from "./blog-detail-helpers";


export function categorySlug(cat: string): string {
  return cat
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function blogDetailHref(
  blog: { slug: string; category?: string | null; parent?: string | null },
  lang: string
): string {
  const articleSlug = (blog.slug || "").replace(/^\//, "");
  return lang==='vi'?`/blog/${encodeURIComponent(articleSlug)}` : `${langPrefix(lang)}/blog/${encodeURIComponent(articleSlug)}`;
}

export function CategoryBadge({
  category,
  lang,
}: {
  category: string | null;
  lang: string;
}) {
  if (!category) return null;
  return (
    <Link
      href={`${langPrefix(lang)}/blog/${categorySlug(category)}`}
      className="align-bottom transition-colors ease-out focus-visible:outline-hidden focus-visible:shadow-focus"
    >
      <span className="text-center whitespace-nowrap rounded-full inline-block bg-tertiary text-primary py-0.5 px-2 body-2xs-medium hover:bg-neutral-300">
        {category}
      </span>
    </Link>
  );
}

export function BlogMeta({
  date,
  timeRead,
  lang,
}: {
  date: string | null;
  timeRead: string | null;
  lang?: string;
}) {
  return (
    <div className="h-full flex flex-row justify-end flex-wrap items-center gap-x-4 gap-y-4">
      {date && (
        <div>
          <time dateTime={date} className="flex gap-2 items-center text-secondary">
            <p className="body-xs">{formatDate(date, lang)}</p>
          </time>
        </div>
      )}
      {timeRead && (
        <div>
          <div className="flex gap-2 items-center text-secondary">
            <BookOpen size={16} />
            <p className="body-xs">
              {timeRead} {lang === "vi" ? "phút đọc" : "min read"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function AuthorLink({
  author,
  authorSlug: profileSlug,
  authorAvatar,
  lang,
}: {
  author: string | null;
  authorSlug?: string | null;
  authorAvatar?: string | null;
  lang: string;
}) {
  if (!author) return null;
  // One shared rule for author links: the profile slug wins, the name is only a
  // fallback, and it is normalized the way the backend stores it (#068).
  const href = authorHref({ author, authorSlug: profileSlug }, lang);
  if (!href) return null;
  return (
    <Link
      href={href}
      className="align-bottom transition-colors ease-out focus-visible:outline-hidden focus-visible:shadow-focus"
    >
      <div className="flex flex-row items-center gap-3">
        <div className="relative rounded-full overflow-hidden w-[24px] min-w-[24px] h-[24px] bg-tertiary">
          <div className="relative overflow-hidden w-full h-full flex items-center justify-center">
            {authorAvatar ? (
              <Image src={authorAvatar} alt={author} fill className="object-cover" />
            ) : (
              <span className="text-[12px] text-secondary font-medium">
                {author.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
        </div>
        <address className="body-sm text-secondary not-italic hover:underline">
          {author}
        </address>
      </div>
    </Link>
  );
}

export function BlogCard({ blog, lang }: { blog: Blog; lang: string }) {
  return (
    <article className="flex flex-col gap-4">
      <Link
        href={blogDetailHref(blog, lang)}
        className="align-bottom transition-colors ease-out focus-visible:outline-hidden focus-visible:shadow-focus"
      >
        <figure className="overflow-hidden rounded-sm">
          <div>
            {blog.coverImage ? (
              <Image
                alt={blog.title}
                loading="lazy"
                width={968}
                height={507}
                className="w-full aspect-[968/507] object-cover"
                style={{ color: "transparent" }}
                src={blog.coverImage}
              />
            ) : (
              <div className="w-full aspect-[968/507] bg-tertiary flex items-center justify-center">
                <span className="text-4xl opacity-40">📝</span>
              </div>
            )}
          </div>
        </figure>
      </Link>
      <div className="h-full w-full flex flex-col text-start items-start justify-start gap-y-4">
        <div>
          <CategoryBadge category={blog.category} lang={lang} />
        </div>
        <div>
          <div className="h-full w-full flex flex-col text-start items-start justify-start gap-y-2">
            <div>
              <BlogMeta
                date={blog.updatedAt}
                timeRead={String(blog.timeRead)}
                lang={lang}
              />
            </div>
            <div>
              {/* 1.375rem (1.4rem gave 22.4px); at most 3 lines, the whole title
                  in the hover bubble (vande-0612 #046 C14). */}
              <h3 className="heading-sm !text-[1.25rem] sm:!text-[1.375rem] !leading-snug line-clamp-3" title={blog.title}>
                <Link
                  href={blogDetailHref(blog, lang)}
                  className="text-[1.25rem] sm:text-[1.375rem] leading-snug hover:underline font-medium align-bottom transition-colors ease-out focus-visible:outline-hidden focus-visible:shadow-focus"
                >
                  {blog.title}
                </Link>
              </h3>
            </div>
          </div>
        </div>
        <div>
          <AuthorLink
            author={blog.author ?? blog.authorProfile?.name ?? null}
            authorSlug={blog.authorProfile?.slug ?? blog.authorSlug}
            authorAvatar={blog.authorProfile?.avatar ?? blog.authorAvatar}
            lang={lang}
          />
        </div>
      </div>
    </article>
  );
}
