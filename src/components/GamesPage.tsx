import Rain from './Rain';
import GameGrid from './GameGrid';
import { SiteHeader, SiteFooter } from './SiteHeader';
import { content, type Lang } from '../content/site';
import { games, allTags } from '../content/games';
import { organizationJsonLd } from '../lib/metadata';

// ゲーム一覧のページ。背景はトップと同じコードの雨。作品のデータは content/games.ts。
export default function GamesPage({ lang }: { lang: Lang }) {
  const c = content[lang];
  const g = c.games;
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        {c.skip}
      </a>
      <Rain className="fixed inset-x-0 top-0 -z-30 h-lvh w-full" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-20 bg-[radial-gradient(ellipse_90%_80%_at_50%_30%,rgba(5,7,6,0.35)_30%,rgba(5,7,6,0.9)_100%)]"
      />
      <SiteHeader lang={lang} page="games" />

      <main id="main" tabIndex={-1} className="outline-none">
        <div id="top" className="mx-auto max-w-[1440px] px-5 pb-24 pt-14 sm:px-8 lg:px-12 lg:pt-20">
          <p className="label flex items-center gap-3">
            <span aria-hidden="true" className="inline-block h-px w-8 bg-signal" />
            {g.label}
          </p>
          <h1
            lang="en"
            className="mt-4 font-display text-[clamp(3.5rem,11vw,8.5rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.005em] [font-variation-settings:'opsz'_72]"
          >
            {g.heading}
          </h1>
          <p className="mt-6 max-w-[40rem] text-[1rem] leading-[1.95] text-ink-2">{g.lead}</p>

          <GameGrid
            lang={lang}
            games={games}
            tags={allTags(games)}
            ui={{
              count: games.map((_, i) => g.count(i + 1)),
              filterLabel: g.filterLabel,
              all: g.all,
              linksLabel: g.linksLabel,
              noImage: g.noImage,
              externalHint: c.externalHint,
            }}
          />
        </div>
      </main>

      <SiteFooter lang={lang} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd(lang)) }} />
    </>
  );
}
