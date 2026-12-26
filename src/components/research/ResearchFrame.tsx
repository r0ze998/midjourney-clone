import type { ReactNode } from 'react';
import { content, type Lang } from '../../content/site';
import { SECTIONS, researchPath, type Section } from '../../lib/research/content';
import { SiteFooter, SiteHeader } from '../SiteHeader';
import ThemeToggle from './ThemeToggle';

// 研究の置き場のページの枠：サイト共通のヘッダー、棚の並び、明るさの切り替え、フッター。
export default function ResearchFrame({ lang, section, otherHref, children }: {
  lang: Lang;
  /** 今いる棚。なければ入口のページ */
  section?: Section;
  /** もう一方の言語へのリンク先 */
  otherHref: string;
  children: ReactNode;
}) {
  const c = content[lang], r = c.research;
  const tabs = [
    { label: r.overview, href: researchPath(lang), current: !section },
    ...SECTIONS.map((s) => ({ label: r.sections[s].tab ?? r.sections[s].name, href: researchPath(lang, s), current: s === section })),
  ];
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        {c.skip}
      </a>
      <SiteHeader lang={lang} page="research" otherHref={otherHref} />
      <div id="top" className="border-b border-rule">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 pl-5 pr-2 sm:pl-8 sm:pr-5 lg:pl-12 lg:pr-9">
          <nav aria-label={r.sectionsLabel} className="research-tabs">
            {tabs.map(({ label, href, current }) => (
              <a key={href} href={href} aria-current={current ? 'page' : undefined}>{label}</a>
            ))}
          </nav>
          <ThemeToggle label={r.theme} />
        </div>
      </div>
      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-10 sm:px-8 lg:px-12 lg:pt-14">{children}</div>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
