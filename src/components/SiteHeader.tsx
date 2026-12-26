import Image from 'next/image';
import { content, type Lang } from '../content/site';

export type Page = 'home' | 'games' | 'research';

const HOME: Record<Lang, string> = { ja: '/', en: '/en' };
const GAMES: Record<Lang, string> = { ja: '/games', en: '/en/games' };
const RESEARCH: Record<Lang, string> = { ja: '/research', en: '/en/research' };
/** 同じページのもう一方の言語 */
export const otherLangHref = (lang: Lang, page: Page) =>
  ({ home: HOME, games: GAMES, research: RESEARCH })[page][lang === 'ja' ? 'en' : 'ja'];
export const gamesHref = (lang: Lang) => GAMES[lang];
export const homeHref = (lang: Lang) => HOME[lang];

// サイト共通のヘッダー。トップの中の見出しへの印（#why など）は、ほかのページからはトップの見出しへ向ける。
// otherHref は、言語の切り替え先がいつもの場所と違うとき（研究の記事など）に渡す。
export function SiteHeader({ lang, page, otherHref }: { lang: Lang; page: Page; otherHref?: string }) {
  const c = content[lang];
  const home = HOME[lang];
  const items: { label: string; href: string; current?: boolean; always?: boolean }[] = [
    // トップの中の見出しへ：ほかのページからは /#why・/en#why
    ...c.nav.map(({ label, href }) => ({ label, href: page === 'home' ? href : `${home}${href}` })),
    // ほかのページへの入口なので、狭い画面でも出す
    { label: c.games.navLabel, href: GAMES[lang], current: page === 'games', always: true },
    { label: c.research.navLabel, href: RESEARCH[lang], current: page === 'research', always: true },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-rule/70 bg-paper/85 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:h-16 lg:px-12">
        <a href={home} className="flex min-h-11 items-center gap-2.5">
          <Image src="/images/logo.png" alt="" width={22} height={22} className="site-logo invert mix-blend-screen" priority />
          <span className="serif whitespace-nowrap text-[0.9375rem] tracking-[0.08em] max-[349px]:sr-only">{c.name}</span>
        </a>
        <nav aria-label="Main" className="flex items-center gap-3.5 min-[380px]:gap-5 lg:gap-7">
          {items.map(({ label, href, current, always }) => (
            <a
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={`label min-h-11 items-center whitespace-nowrap transition-colors hover:!text-ink ${always ? 'flex' : 'hidden lg:flex'} ${current ? '!text-signal' : '!text-ink-2'}`}
            >
              {label}
            </a>
          ))}
          <a
            href={otherHref ?? otherLangHref(lang, page)}
            hrefLang={c.langSwitch.hrefLang}
            lang={c.langSwitch.hrefLang}
            className="label flex min-h-11 items-center !text-ink transition-colors hover:!text-ai-ink"
          >
            {c.langSwitch.label}
          </a>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const c = content[lang];
  return (
    <footer className="border-t border-rule bg-paper">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-6 text-[0.6875rem] text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <p className="font-mono tracking-[0.06em]">
          © {new Date().getFullYear()} {lang === 'ja' ? '株式会社雪風' : 'Yukikaze Inc.'}
        </p>
        <a href="#top" className="label inline-flex min-h-11 items-center !text-ink-3 transition-colors hover:!text-ink">
          {c.footer.top} <span aria-hidden="true" className="ml-2">↑</span>
        </a>
      </div>
    </footer>
  );
}
