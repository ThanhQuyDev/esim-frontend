import Link from "next/link";
import { routing } from "@/i18n/routing";
import { localizedHref } from "@/lib/route-mapping";
import { getFooters, type Footer as ApiFooter } from "@/lib/api";
import { buildFooterColumns } from "@/lib/footer-groups";
import type { Locale } from "@/lib/i18n-config";
import { FooterColumns, type FooterColumn } from "./footer-columns";
import { LEGAL_POLICIES, getPolicyHref } from "./legal";

interface FooterLink {
  id?: string;
  label: string;
  href: string;
  iconUrl?: string | null;
}

interface FooterSectionProps {
  dict: Record<string, any>;
  footerLinks?: ApiFooter[];
  lang?: Locale;
}

const paymentIcons = [
  { name: "Apple Pay", src: "/images/site/apple-pay.svg", width: 38 },
  { name: "Google Pay", src: "/images/site/google-pay.svg", width: 46 },
  { name: "Visa", src: "/images/site/visa.svg", width: 36 },
  { name: "Mastercard", src: "/images/site/mastercard.svg", width: 29 },
  { name: "Amex", src: "/images/site/amex.svg", width: 25 },
  { name: "UnionPay", src: "/images/site/union-pay.svg", width: 38 },
  { name: "JCB", src: "/images/site/jcb.svg", width: 31 },
];

function getFallbackColumns(dict: Record<string, any>): FooterColumn[] {
  return [
    { title: dict.popularDestinations.title, links: dict.popularDestinations.links },
    { title: dict.company.title, links: dict.company.links },
    { title: dict.esim.title, links: dict.esim.links },
    { title: dict.helpLinks.title, links: dict.helpLinks.links },
    { title: dict.followUs.title, links: dict.followUs.links },
  ];
}

/* Grouping moved to `lib/footer-groups.ts` so the bilingual headings and the
   language-independent grouping key can be tested on their own (#088). */

export async function FooterSection({
  dict,
  footerLinks,
  lang = routing.defaultLocale,
}: FooterSectionProps) {
  const resolvedFooterLinks = footerLinks ?? (await getFooters({ lang }));
  // Headings come from the row's own language field, and rows group by the
  // default heading so one column cannot split in two (#088).
  const apiColumns = buildFooterColumns(
    resolvedFooterLinks,
    lang,
    lang === "vi" ? "Liên kết" : "Links"
  );
  const columns = apiColumns.length > 0 ? apiColumns : getFallbackColumns(dict);

  return (
    <footer className="bg-white text-text-secondary">
      <div className="max-w-[1168px] mx-auto py-12 px-4 sm:px-0">
        {/* Logo, and the "Đã thông báo" badge on the right (under it on phones)
            in place of the store buttons (vande-0612 #046 C31). */}
        <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center pb-8">
          <Link href={localizedHref(lang, "/")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="esim.vn logo"
              width={100}
              height={45}
              loading="lazy"
              style={{ color: "transparent" }}
            />
          </Link>
          <a
            href="http://online.gov.vn/nen-tang/f86f2973-99df-4d63-a3af-1fa2f2cf94c2"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block"
            data-testid="footer-moit"
          >
            {/* The badge the rules now ask for: "Đã thông báo thương mại điện tử". */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/site/da-thong-bao-tmdt.webp"
              alt={lang === "vi" ? "Đã thông báo thương mại điện tử" : "Registered e-commerce website"}
              width={123}
              height={46}
              loading="lazy"
              style={{ color: "transparent" }}
            />
          </a>
        </div>

        <hr className="pb-8 border-border-primary" />

        {/* Footer Columns - Mobile: Accordion, Desktop: Grid */}
        <FooterColumns columns={columns} />

        {/* Bottom: policies, then © · content owner · email on the left, the
            payment marks on the right. Phones: marks, "© … | Email", the
            content owner, the policies (vande-0612 #046 C31). */}
        <div className="border-t border-border-primary pt-6 flex flex-col md:flex-row md:items-center justify-between gap-6 body-xs font-normal text-text-tertiary" data-testid="footer-bottom">
          <div className="order-2 md:order-1 flex flex-col gap-4 min-w-0">
            <span className="order-3 md:order-1 flex flex-wrap gap-x-6 gap-y-3 items-center">
              {LEGAL_POLICIES.map((policy) => (
                <Link
                  key={policy.slug}
                  className="align-bottom transition-colors ease-out focus-visible:outline-hidden focus-visible:shadow-focus hover:underline inline-block text-text-tertiary"
                  data-ga-slug={policy.navLabel.en}
                  href={getPolicyHref(policy, lang ?? "vi")}
                >
                  {policy.navLabel[lang ?? "vi"]}
                </Link>
              ))}
              {/* After "Chính sách bảo mật" (vande-2011 #015). */}
              <a
                className="align-bottom transition-colors ease-out focus-visible:outline-hidden focus-visible:shadow-focus hover:underline inline-block text-text-tertiary"
                href={lang === "en" ? "/en/sitemap" : "/sitemap"}
                data-testid="footer-sitemap"
              >
                {lang === "en" ? "Sitemap" : "Sơ đồ trang web"}
              </a>
            </span>
            <span className="order-1 md:order-2 flex flex-wrap justify-between md:justify-start gap-x-2 md:gap-x-6 gap-y-3">
              <span>© 2026 esim.vn. All rights reserved.</span>
              <span className="hidden md:inline">
                {lang === "vi"
                  ? "Chịu trách nhiệm nội dung: Nguyễn Đức Thọ"
                  : "Content responsibility: Nguyen Duc Tho"}
              </span>
              <a className="hover:underline" href="mailto:support@esim.com.vn" data-testid="footer-email">
                Email: support@esim.com.vn
              </a>
            </span>
            <span className="order-2 md:hidden">
              {lang === "vi"
                ? "Chịu trách nhiệm nội dung: Nguyễn Đức Thọ"
                : "Content responsibility: Nguyen Duc Tho"}
            </span>
          </div>
          <div className="order-1 md:order-2 flex flex-row flex-wrap items-center gap-3 shrink-0" data-testid="footer-payments">
            {paymentIcons.map((payment) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={payment.name}
                alt={payment.name.toLowerCase()}
                loading="lazy"
                width={payment.width}
                height={24}
                src={payment.src}
                style={{ color: "transparent" }}
              />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
