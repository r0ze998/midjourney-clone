import type { MetadataRoute } from 'next';
import { site } from '../content/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { ja: `${site.url}/`, en: `${site.url}/en` };
  const gamesLanguages = { ja: `${site.url}/games`, en: `${site.url}/en/games` };
  return [
    { url: `${site.url}/`, alternates: { languages } },
    { url: `${site.url}/en`, alternates: { languages } },
    { url: `${site.url}/games`, alternates: { languages: gamesLanguages } },
    { url: `${site.url}/en/games`, alternates: { languages: gamesLanguages } },
  ];
}
