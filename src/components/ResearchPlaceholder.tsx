import { content, type Lang } from '../content/site';
import { SiteFooter, SiteHeader } from './SiteHeader';

/** /research と /en/research の仮置き。題名と「準備中です。」だけを出す。 */
export default function ResearchPlaceholder({ lang }: { lang: Lang }) {
  const c = content[lang];
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        {c.skip}
      </a>
      <SiteHeader lang={lang} page="research" />
      <main id="main" tabIndex={-1} className="outline-none">
        <div id="top" className="mx-auto max-w-[1440px] px-5 pb-24 pt-14 sm:px-8 lg:px-12 lg:pt-20">
          <h1 className="font-display text-[clamp(2rem,6vw,3.5rem)] font-extrabold leading-none tracking-[-0.005em]">
            {c.research.heading}
          </h1>
          <p className="mt-6 text-[1rem] leading-[1.95] text-ink-2">{c.research.lead}</p>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
