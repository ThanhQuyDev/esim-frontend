import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['vi', 'en'],
  defaultLocale: 'vi',
  localePrefix: 'as-needed', // vi không có prefix, en có /en
  localeDetection: false,

  pathnames: {
    // Home
    '/': '/',

    // Dynamic destination/product slug
    '/[slug]': {
      vi: '/[slug]',
      en: '/[slug]',
    },


    // Destinations
    '/destinations': {
      vi: '/diem-den',
      en: '/destinations',
    },

    // Cart
    '/cart': {
      vi: '/gio-hang',
      en: '/cart',
    },

    // Checkout
    '/checkout': {
      vi: '/thanh-toan',
      en: '/checkout',
    },

    // Review
    '/review': {
      vi: '/danh-gia',
      en: '/review',
    },

    // Public eSIM usage lookup by ICCID — no sign-in (#003)
    '/check-esim': {
      vi: '/tra-cuu-esim',
      en: '/check-esim',
    },

    // Data Calculator
    '/data-calculator': {
      vi: '/cong-cu-tinh-data',
      en: '/data-usage-calculator',
    },

    // What is eSIM
    // The sitemap for people (vande-2011 #015): /sitemap, /en/sitemap.
    '/sitemap': '/sitemap',

    '/what-is-esim': {
      vi: '/esim-la-gi',
      en: '/what-is-esim',
    },

    // eSIM setup guide (#065)
    '/install-guide': {
      vi: '/huong-dan-cai-dat-esim',
      en: '/how-to-install-esim',
    },

    // Coupon
    '/coupon': {
      vi: '/ma-giam-gia',
      en: '/coupon',
    },

    // Blog
    '/blog': {
      vi: '/blog',
      en: '/blog',
    },
    '/blog/[slug]': {
      vi: '/blog/[slug]',
      en: '/blog/[slug]',
    },
    '/blog/[slug]/[parent]': {
      vi: '/blog/[slug]/[parent]',
      en: '/blog/[slug]/[parent]',
    },
    '/blog/search': {
      vi: '/blog/search',
      en: '/blog/search',
    },
    // An author's page (vande-0612 #039): /blog/tac-gia/<slug> in Vietnamese.
    '/blog/author/[authorSlug]': {
      vi: '/blog/tac-gia/[authorSlug]',
      en: '/blog/author/[authorSlug]',
    },

    // About Us
    '/about-us': {
      vi: '/gioi-thieu',
      en: '/about-us',
    },

    // Press Area
    '/press-area': {
      vi: '/khu-vuc-bao-chi',
      en: '/press-area',
    },

    // Help Center
    '/help-center': {
      vi: '/ho-tro',
      en: '/help-center',
    },
    '/help-center/[slug]': {
      vi: '/ho-tro/[slug]',
      en: '/help-center/[slug]',
    },
    '/help-center/[slug]/[parent]': {
      vi: '/ho-tro/[slug]/[parent]',
      en: '/help-center/[slug]/[parent]',
    },
    '/help-center/categories': {
      vi: '/ho-tro/danh-muc',
      en: '/help-center/categories',
    },
    '/help-center/search': {
      vi: '/ho-tro/tim-kiem',
      en: '/help-center/search',
    },
    // The support request form: /ho-tro/yeu-cau-ho-tro (vande-0612 #041; it
    // was /ho-tro/lien-he, which middleware sends on).
    '/help-center/support': {
      vi: '/ho-tro/yeu-cau-ho-tro',
      en: '/help-center/support',
    },
    '/help-center/support/success': {
      vi: '/ho-tro/yeu-cau-ho-tro/thanh-cong',
      en: '/help-center/support/success',
    },

    // eSIM Supported Devices
    '/esim-supported-devices': {
      vi: '/thiet-bi-ho-tro-esim',
      en: '/esim-supported-devices',
    },

    // Profile
    '/profile': {
      vi: '/ho-so',
      en: '/profile',
    },

    // Payment
    '/payment/result': {
      vi: '/thanh-toan/ket-qua',
      en: '/payment/result',
    },

    // KYC Guide
    '/kyc-guide': {
      vi: '/kyc-guide',
      en: '/kyc-guide',
    },

    // Refer a Friend
    '/refer-a-friend': {
      vi: '/gioi-thieu-ban-be',
      en: '/refer-a-friend',
    },

    // Affiliate programme (#095)
    '/affiliate': {
      vi: '/affiliate',
      en: '/affiliate',
    },
    // The other two kinds of partner, beside the affiliate programme, under
    // the "Đối tác" menu (doitac-1410 #014).
    '/distribution-partners': {
      vi: '/doi-tac-phan-phoi',
      en: '/distribution-partners',
    },
    '/api-partners': {
      vi: '/doi-tac-tich-hop-api',
      en: '/api-partners',
    },
    // Its own address, not under /affiliate: the form now takes every kind
    // of partner (doitac-1410 #013). The old paths redirect in middleware.ts.
    '/affiliate/register': {
      vi: '/dang-ky-doi-tac',
      en: '/partner-register',
    },

    // Terms of Service
    '/terms-of-service': {
      vi: '/dieu-khoan-dich-vu',
      en: '/terms-of-service',
    },

    // Landing pages of the account emails (#012, test round 4)
    '/password-change': {
      vi: '/password-change',
      en: '/password-change',
    },
    '/confirm-email': {
      vi: '/confirm-email',
      en: '/confirm-email',
    },
    '/confirm-new-email': {
      vi: '/confirm-new-email',
      en: '/confirm-new-email',
    },

    // Legal policies (refund, delivery, terms, privacy) and their index page
    // (vande-2011 #043: /phap-ly was a 404).
    '/legal': {
      vi: '/phap-ly',
      en: '/legal',
    },
    '/legal/[slug]': {
      vi: '/phap-ly/[slug]',
      en: '/legal/[slug]',
    },
  },
});

export type Locale = (typeof routing.locales)[number];
export type Pathnames = keyof typeof routing.pathnames;
