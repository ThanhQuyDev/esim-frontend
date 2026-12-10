import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { resolveGeoLocaleRedirect } from './i18n/geo-locale';
import { isDirectVariantRequest, isMobileUserAgent, mobileVariantPath } from './i18n/device-variant';

const handleI18nRouting = createMiddleware(routing);

/**
 * Addresses that moved, so links already shared keep working
 * (doitac-1410 #013: the partner sign-up left /affiliate).
 */
const MOVED: Record<string, string> = {
  '/affiliate/dang-ky': '/dang-ky-doi-tac',
  '/vi/affiliate/dang-ky': '/dang-ky-doi-tac',
  '/en/affiliate/register': '/en/partner-register',
  // Internal links that answered 404 (vande-2011 #045, sitemap spec 13.5):
  // most sit in CMS content, so the old address is sent where it meant to go.
  '/en/esim-china': '/en/china-esim',
  '/en/destination': '/en/destinations',
  '/destination': '/diem-den',
  '/vi/destination': '/diem-den',
  '/chinh-sach-hoan-tien': '/phap-ly/chinh-sach-hoan-tien',
  '/chinh-sach-giao-hang': '/phap-ly/chinh-sach-giao-hang',
  '/huong-dan-thanh-toan': '/ho-tro/goi-cuoc-thanh-toan/thanh-toan',
  '/huong-dan-mua-hang': '/ho-tro/goi-cuoc-thanh-toan',
  '/en/blog/ket-noi-di-dong': '/en/blog/mobile-connectivity',
  // The support form moved to /ho-tro/yeu-cau-ho-tro (vande-0612 #041);
  // /ho-tro/support was the address the help articles linked to by mistake.
  '/ho-tro/lien-he': '/ho-tro/yeu-cau-ho-tro',
  '/ho-tro/lien-he/thanh-cong': '/ho-tro/yeu-cau-ho-tro/thanh-cong',
  '/ho-tro/support': '/ho-tro/yeu-cau-ho-tro',
  '/vi/ho-tro/support': '/ho-tro/yeu-cau-ho-tro',
  '/vi/ho-tro/lien-he': '/ho-tro/yeu-cau-ho-tro',
  '/blog/mobile-connectivity': '/blog/ket-noi-di-dong',
  // The old terms page duplicated the legal one (vande-0612 #043).
  '/dieu-khoan-dich-vu': '/phap-ly/dieu-khoan-dieu-kien',
  '/vi/dieu-khoan-dich-vu': '/phap-ly/dieu-khoan-dieu-kien',
  '/en/terms-of-service': '/en/legal/terms-of-service',
  '/terms-of-service': '/phap-ly/dieu-khoan-dieu-kien',
};

/** Moves answered with 301, as asked; the rest keep 308. */
const PERMANENT_301 = new Set([
  '/ho-tro/yeu-cau-ho-tro',
  '/ho-tro/yeu-cau-ho-tro/thanh-cong',
  '/phap-ly/dieu-khoan-dieu-kien',
  '/en/legal/terms-of-service',
]);

/** English legal slugs reached without /en (spec 13.5: /legal/privacy-policy). */
const LEGAL_EN_SLUGS = new Set(['refund-policy', 'delivery-policy', 'terms-of-service', 'privacy-policy']);

export default function middleware(request: NextRequest) {
  const moved = MOVED[request.nextUrl.pathname.replace(/\/$/, '')];
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = moved;
    // 301 for the support form (vande-0612 #041) and the old terms page
    // (#043), as asked; the rest keep 308.
    return NextResponse.redirect(url, PERMANENT_301.has(moved) ? 301 : 308);
  }
  const legalEn = request.nextUrl.pathname.match(/^\/legal\/([^/]+)\/?$/);
  if (legalEn && LEGAL_EN_SLUGS.has(legalEn[1])) {
    const url = request.nextUrl.clone();
    url.pathname = `/en/legal/${legalEn[1]}`;
    return NextResponse.redirect(url, 308);
  }

  // The Vietnamese author page moved to /blog/tac-gia/<slug> (vande-0612 #039).
  const oldAuthor = request.nextUrl.pathname.match(/^(?:\/vi)?\/blog\/author\/([^/]+)\/?$/);
  if (oldAuthor) {
    const url = request.nextUrl.clone();
    url.pathname = `/blog/tac-gia/${oldAuthor[1]}`;
    return NextResponse.redirect(url, 301);
  }

  // The carrier pages' old address, permanently (vande-0411 #072). Written out
  // here because lib/domestic-url.ts reaches the API module.
  const oldCarrier = request.nextUrl.pathname.match(
    /^(?:\/(vi|en))?\/(?:esim-noi-dia|domestic-esim)\/([^/]+)\/?$/,
  );
  if (oldCarrier && oldCarrier[2] !== 'test') {
    const url = request.nextUrl.clone();
    const prefix = oldCarrier[1] === 'en' ? '/en' : '';
    url.pathname = `${prefix}/esim-${oldCarrier[2].toLowerCase()}`;
    return NextResponse.redirect(url, 301);
  }

  // Visitors outside Vietnam landing on the ambiguous home page get the
  // English homepage instead of the Vietnamese default. Every other URL keeps
  // stating its own language — see `i18n/geo-locale.ts` for why this is
  // limited to `/`.
  const geoRedirect = resolveGeoLocaleRedirect({
    pathname: request.nextUrl.pathname,
    getHeader: (name) => request.headers.get(name),
    getCookie: (name) => request.cookies.get(name)?.value,
  });

  if (geoRedirect) {
    const url = request.nextUrl.clone();
    url.pathname = geoRedirect;
    // 307, never 308: the target depends on who is asking, so it must not be
    // remembered as permanent. `no-store` keeps a CDN from serving one
    // visitor's geo redirect to everyone else.
    const redirect = NextResponse.redirect(url, 307);
    redirect.headers.set('Cache-Control', 'no-store');
    redirect.headers.set('Vary', 'Cookie, User-Agent');
    return redirect;
  }

  // The Vietnamese author address under /en is not a page (vande-0612 #039):
  // left to next-intl it was redirected to the English author page, so every
  // /en/blog/tac-gia/<anything> answered.
  if (/^\/en\/blog\/tac-gia(?:\/|$)/.test(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/en/__not-found';
    return NextResponse.rewrite(url, { status: 404 });
  }

  // The mobile variant route is internal only — never a second public URL.
  if (isDirectVariantRequest(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/vi/__not-found';
    return NextResponse.rewrite(url, { status: 404 });
  }

  const response = handleI18nRouting(request);
  // How this page was opened, readable only here: typed in ("none") or from a
  // link that may hide where it was ("cross-site"). The page keeps it with the
  // session's first signals (vande-0411 #052).
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && request.headers.get('sec-fetch-dest') === 'document') {
    response.cookies.set('esim_sfs', fetchSite, { path: '/', sameSite: 'lax' });
  }
  // Expose the current request path to server components so per-page SEO /
  // structured-data lookups know exactly which page is being rendered.
  // next-intl does not set this header on its own.
  response.headers.set('x-pathname', request.nextUrl.pathname);

  // Phones get the product page's mobile-only render, so the HTML carries a
  // single layout and a single <h1> (#001) — see `i18n/device-variant.ts`.
  if (response.status < 300 && isMobileUserAgent(request.headers.get('user-agent'))) {
    const rewritten = response.headers.get('x-middleware-rewrite');
    const internal = rewritten ? new URL(rewritten) : request.nextUrl.clone();
    const variant = mobileVariantPath(internal.pathname);
    if (variant) {
      internal.pathname = variant;
      response.headers.set('x-middleware-rewrite', internal.toString());
    }
  }
  return response;
}

export const config = {
  matcher: [
    // Match tất cả paths trừ static files, api, _next
    // `go` is also excluded: /go/<code> is the KOL marketing link, rewritten
    // to /api/go/<code> by next.config. Without the exclusion the i18n
    // middleware redirects it to /vi/go/<code> first and the link 404s.
    // `opengraph-image` / `twitter-image` are served straight from
    // app/[locale]; letting the i18n middleware touch them would put a
    // redirect in front of every social-share preview image.
    '/((?!_next|api|go|.*opengraph-image|.*twitter-image|.*\\..*).*)',
  ],
};
