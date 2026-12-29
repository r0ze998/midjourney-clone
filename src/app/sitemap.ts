import type { MetadataRoute } from 'next';
import { site } from '../content/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const pairs = [
    { ja: `${site.url}/`, en: `${site.url}/en` },
    { ja: `${site.url}/games`, en: `${site.url}/en/games` },
    { ja: `${site.url}/research`, en: `${site.url}/en/research` },
  ];
  return pairs.flatMap((languages) => [languages.ja, languages.en].map((url) => ({ url, alternates: { languages } })));
}
