import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Bản tự host trên VPS (esim.vn) chạy từ một server bundle standalone, còn
  // bản Vercel thì không — nên bật theo biến môi trường thay vì bật cứng như
  // nhánh `main`. `BUILD_STANDALONE=true npm run build` tạo `.next/standalone`
  // để đóng gói lên VPS; build cho Vercel giữ nguyên như trước.
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  // A KOL hands out esim.vn/go/<code>; the handler lives at /api/go/<code>.
  // Without this the only working link carried an /api/ segment in front of
  // customers.
  async rewrites() {
    return [
      { source: "/go/:code", destination: "/api/go/:code" },
      // Partner API reference: a static page in public/api-docs. The path
      // starts with "api", so the i18n middleware leaves it alone.
      { source: "/api-docs", destination: "/api-docs/index.html" },
    ];
  },
  // The HTML sitemap lives at /sitemap and /en/sitemap; the .html addresses
  // answered with the home page, a duplicate (vande-2011 #045, spec 10.3).
  async redirects() {
    return [
      { source: "/sitemap.html", destination: "/sitemap", permanent: true },
      { source: "/en/sitemap.html", destination: "/en/sitemap", permanent: true },
      { source: "/sitemap-en.html", destination: "/en/sitemap", permanent: true },
    ];
  },
  // The handler sets these itself (lib/partner-link TRACKING_LINK_HEADERS);
  // repeated here so that even an answer it never wrote — an error page, a
  // platform redirect — is not cached publicly or indexed (doitac-3010 #021).
  async headers() {
    const tracking = [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    // Every answer (vande-0612 #043). The CSP restricts what cannot break the
    // site — framing, <base>, plugins — and leaves script sources open: GTM,
    // GA4, Ads and the scripts the SEO team pastes into the CMS load from
    // hosts nobody can list in advance. No includeSubDomains on HSTS, so a
    // subdomain still on plain HTTP is not locked out.
    const security = [
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), usb=(), payment=()",
      },
      {
        key: "Content-Security-Policy",
        value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
      },
    ];
    // Cart, checkout, profile and payment result: never in search results,
    // whatever the page renders (vande-0612 #043).
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    const privatePaths = [
      "/gio-hang", "/thanh-toan", "/ho-so", "/payment",
      "/cart", "/checkout", "/profile",
      "/en/cart", "/en/checkout", "/en/profile", "/en/payment",
    ].flatMap((path) => [
      { source: path, headers: noindex },
      { source: `${path}/:path*`, headers: noindex },
    ]);
    return [
      { source: "/:path*", headers: security },
      ...privatePaths,
      // Last, so its Referrer-Policy wins on tracking links.
      { source: "/go/:path*", headers: tracking },
      { source: "/api/go/:path*", headers: tracking },
    ];
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    formats: ["image/webp", "image/avif"],
    deviceSizes: [360, 414, 640, 768, 1024, 1200, 1600],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "github.com",
      },
      {
        protocol: "https",
        hostname: "sb.nordcdn.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "api.dicebear.com",
      },
      {
        protocol: "https",
        hostname: "cdn-revamp.airalo.com",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
