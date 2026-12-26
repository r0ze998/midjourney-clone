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

/** 研究の置き場は、端末の設定に合わせて明るい・暗いが変わる（色は app/research.css） */
export const researchViewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf8f3' },
    { media: '(prefers-color-scheme: dark)', color: '#050706' },
  ],
};

export function buildMetadata(lang: Lang, page: Page = 'home'): Metadata {
  const meta = page === 'home' ? content[lang].meta : { ...content[lang].meta, ...content[lang].games.meta };
  return pageMetadata(lang, { ...meta, path: PATHS[page][lang], languages: PATHS[page] });
}

/** どのページにも共通のメタ情報。languages は同じ内容の別の言語版があるとき、markdown は .md 版があるときに渡す */
export function pageMetadata(lang: Lang, { title, description, ogAlt = content[lang].meta.ogAlt, path, languages, markdown, article }: {
  title: string; description: string; ogAlt?: string; path: string;
  languages?: Record<Lang, string>; markdown?: string; article?: { publishedTime: string; tags: string[] };
}): Metadata {
  const ogImage = {
    url: `/og/${lang}.jpg`,
    width: 1200,
    height: 630,
    alt: ogAlt,
  };
  return {
    metadataBase: new URL(site.url),
    title,
    description,
    alternates: {
      canonical: path,
      ...(languages && { languages: { ja: languages.ja, en: languages.en, 'x-default': languages.ja } }),
      ...(markdown && { types: { 'text/markdown': markdown } }),
    },
    openGraph: {
      url: path,
      title,
      description,
      siteName: lang === 'ja' ? '株式会社雪風' : 'Yukikaze Inc.',
      locale: lang === 'ja' ? 'ja_JP' : 'en_US',
      ...(languages && { alternateLocale: lang === 'ja' ? 'en_US' : 'ja_JP' }),
      ...(article ? { type: 'article' as const, ...article } : { type: 'website' as const }),
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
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
