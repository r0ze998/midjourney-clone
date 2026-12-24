import type { Metadata, Viewport } from 'next';
import { content, site, type Lang } from '../content/site';

type Page = 'home' | 'games';
const PATHS: Record<Page, Record<Lang, string>> = {
  home: { ja: '/', en: '/en' },
  games: { ja: '/games', en: '/en/games' },
};

export const viewport: Viewport = {
  themeColor: '#050706',
};

export function buildMetadata(lang: Lang, page: Page = 'home'): Metadata {
  const meta = page === 'home' ? content[lang].meta : { ...content[lang].meta, ...content[lang].games.meta };
  const paths = PATHS[page];
  const ogImage = {
    url: `/og/${lang}.jpg`,
    width: 1200,
    height: 630,
    alt: meta.ogAlt,
  };
  return {
    metadataBase: new URL(site.url),
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: paths[lang],
      languages: { ja: paths.ja, en: paths.en, 'x-default': paths.ja },
    },
    openGraph: {
      url: paths[lang],
      title: meta.title,
      description: meta.description,
      siteName: lang === 'ja' ? '株式会社雪風' : 'Yukikaze Inc.',
      locale: lang === 'ja' ? 'ja_JP' : 'en_US',
      alternateLocale: lang === 'ja' ? 'en_US' : 'ja_JP',
      type: 'website',
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
      images: [ogImage],
    },
  };
}

// 構造化データ。確認済みの会社情報だけを入れ、受賞・実績・評価などは入れない。
export function organizationJsonLd(lang: Lang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: lang === 'ja' ? '株式会社雪風' : 'Yukikaze Inc.',
    alternateName: lang === 'ja' ? 'Yukikaze Inc.' : '株式会社雪風',
    url: site.url,
    logo: `${site.url}/images/logo.png`,
    email: site.email,
    address: {
      '@type': 'PostalAddress',
      addressLocality: lang === 'ja' ? '京都市' : 'Kyoto',
      addressRegion: lang === 'ja' ? '京都府' : 'Kyoto',
      addressCountry: 'JP',
    },
    founder: {
      '@type': 'Person',
      name: 'Daichi Takehara',
    },
    sameAs: [site.x, site.github],
  };
}
