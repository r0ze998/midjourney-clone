import type { MetadataRoute } from 'next';
import { site } from '../content/site';
import { SECTIONS, absolute, allEntries, researchPath } from '../lib/research/content';

export default function sitemap(): MetadataRoute.Sitemap {
  // 日本語と英語の両方があるページ
  const pairs = [
    { ja: `${site.url}/`, en: `${site.url}/en` },
    { ja: `${site.url}/games`, en: `${site.url}/en/games` },
    ...[[], ...SECTIONS.map((s) => [s])].map((rest) => ({ ja: absolute(researchPath('ja', ...rest)), en: absolute(researchPath('en', ...rest)) })),
  ];
  return [
    ...pairs.flatMap((languages) => [languages.ja, languages.en].map((url) => ({ url, alternates: { languages } }))),
    ...allEntries().map((e) => ({ url: absolute(e.path), lastModified: e.date })),
  ];
}
