import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { content, site, type Lang } from '../../content/site';
import {
  NOTE_PARTS, SECTIONS, absolute, entries, firstParagraphs, hasDemo, leadDemo, listed, researchPath, type Entry, type Section,
} from '../../lib/research/content';
import { installCommand, rawUrl, registryUrl } from '../../lib/research/registry';
import { renderBody, type Heading } from '../../lib/research/render';
import { pageMetadata } from '../../lib/metadata';
import CopyButton from './CopyButton';
import Demo from './Demo';
import ResearchFrame from './ResearchFrame';

// 研究の置き場の 3 種類のページ：入口、棚の一覧、記事。日本語と英語で同じものを使う。

type Ui = (typeof content)['ja']['research'];
const other = (lang: Lang): Lang => (lang === 'ja' ? 'en' : 'ja');
const JsonLd = ({ data }: { data: object }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
);

/** 1 行で打てる命令と、コピーのボタン */
function Command({ code, href, ui }: { code: string; href?: string; ui: Ui }) {
  return (
    <div className="command">
      <code>{href ? <a className="text-link" href={href}>{code}</a> : code}</code>
      <CopyButton text={code} label={ui.copy} done={ui.copied} failed={ui.copyFailed} />
    </div>
  );
}

/** 題名。「：」の後ろで先に折り、言葉の途中では折れにくくする */
const Title = ({ text }: { text: string }) => text.split(/(?<=：)/).map((part) => <span key={part} className="inline-block">{part}</span>);

const Tags = ({ tags }: { tags: string[] }) =>
  tags.length ? <ul className="tags">{tags.map((t) => <li key={t}>{t}</li>)}</ul> : null;

/** 事例メモの 3 項目。英語の一覧では、frontmatter の英訳があるものだけを出す */
function noteParts(e: Entry, lang: Lang): [string, string][] {
  const labels = NOTE_PARTS[lang];
  if (listed(e, lang).lang === e.lang) {
    const has = firstParagraphs(e.body);
    return NOTE_PARTS[e.lang].map((part, i) => [lang === e.lang ? labels[i] : part, has[part]]);
  }
  return ([[labels[0], e.en?.summary], [labels[1], e.en?.borrow], [labels[2], e.en?.gap]] as [string, string | undefined][])
    .filter((row): row is [string, string] => Boolean(row[1]));
}

/** 一覧の 1 件。short は入口のページ用で、題名と要約だけにする */
function Row({ e, lang, ui, short, level: H }: { e: Entry; lang: Lang; ui: Ui; short?: boolean; level: 'h2' | 'h3' }) {
  const t = listed(e, lang);
  const note = e.section === 'notes' && !short;
  return (
    <li className="entry">
      <p className="entry-facts">
        <time dateTime={e.date}>{e.date}</time>
        {e.section === 'primitives' && <span>{ui.kinds[e.kind]} v{e.version}</span>}
        {note && <span>{new URL(e.source).hostname}</span>}
        {hasDemo(e) && <span className="text-ai-ink">{ui.demo}</span>}
        {e.lang !== lang && <span>{ui.language[e.lang]}</span>}
      </p>
      <H lang={t.lang}><a href={e.path} hrefLang={e.lang}><Title text={t.title} /></a></H>
      {note ? (
        <dl className="note-parts" lang={t.lang}>
          {noteParts(e, lang).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
      ) : <p className="entry-summary" lang={t.lang}>{t.summary}</p>}
      {e.section === 'primitives' && !short && <Command code={installCommand(e)} ui={ui} />}
      {!short && <Tags tags={e.tags} />}
    </li>
  );
}

const List = ({ section, ...rest }: { section: Section; lang: Lang; ui: Ui; short?: boolean; level: 'h2' | 'h3' }) => {
  const list = entries(section) as Entry[];
  return list.length ? <ul>{list.map((e) => <Row key={e.slug} e={e} {...rest} />)}</ul> : <p className="text-ink-2">{rest.ui.empty}</p>;
};

const indexMetadata = (lang: Lang, title: string, description: string, ...rest: string[]) => {
  const languages = { ja: researchPath('ja', ...rest), en: researchPath('en', ...rest) };
  return pageMetadata(lang, { title, description, path: languages[lang], languages, markdown: absolute(`${languages[lang]}.md`) });
};

export const homeMetadata = (lang: Lang) => indexMetadata(lang, content[lang].research.meta.title, content[lang].research.meta.description);

/** /research：3 つの棚と、AI から使う方法 */
export function ResearchHome({ lang }: { lang: Lang }) {
  const ui = content[lang].research;
  return (
    <ResearchFrame lang={lang} otherHref={researchPath(other(lang))}>
      <header className="max-w-[46rem]">
        <h1 lang="en" className="page-title">{ui.heading}</h1>
        <p className="page-lead">{ui.lead}</p>
      </header>
      {SECTIONS.map((s) => (
        <section key={s} aria-labelledby={s} className="shelf">
          <div>
            <h2 id={s}><a href={researchPath(lang, s)}>{ui.sections[s].name}</a></h2>
            <p>{ui.sections[s].lead}</p>
          </div>
          <List section={s} lang={lang} ui={ui} short level="h3" />
        </section>
      ))}
      <section aria-labelledby="agents" className="shelf">
        <div>
          <h2 id="agents">{ui.agents.name}</h2>
          <p>{ui.agents.lead}</p>
        </div>
        <ul>
          {ui.agents.rows.map((row) => (
            <li key={row.name} className="entry">
              <h3>{row.name}</h3>
              <p className="entry-summary">{row.text}</p>
              <Command code={row.code} href={row.href} ui={ui} />
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-10 text-[0.8125rem] text-ink-3">{ui.licenseText}</p>
    </ResearchFrame>
  );
}

const isSection = (s: string): s is Section => (SECTIONS as readonly string[]).includes(s);
export const sectionParams = () => SECTIONS.map((section) => ({ section }));
export const articleParams = (lang: Lang) =>
  SECTIONS.flatMap((section) => (entries(section) as Entry[]).filter((e) => e.lang === lang).map(({ slug }) => ({ section, slug })));

export function sectionMetadata(lang: Lang, section: string): Metadata {
  if (!isSection(section)) return {};
  const s = content[lang].research.sections[section];
  return indexMetadata(lang, `${s.name} | ${content[lang].research.meta.title}`, s.lead, section);
}

/** /research/logs など：棚の一覧 */
export function ResearchSection({ lang, section }: { lang: Lang; section: string }) {
  if (!isSection(section)) return null;
  const ui = content[lang].research;
  return (
    <ResearchFrame lang={lang} section={section} otherHref={researchPath(other(lang), section)}>
      <header className="max-w-[46rem]">
        <h1 className="page-title">{ui.sections[section].name}</h1>
        <p className="page-lead">{ui.sections[section].lead}</p>
      </header>
      <div className="mt-10 max-w-[52rem]"><List section={section} lang={lang} ui={ui} level="h2" /></div>
    </ResearchFrame>
  );
}

export const articleMetadata = (e: Entry): Metadata =>
  pageMetadata(e.lang, {
    title: `${e.title} | ${content[e.lang].research.meta.title}`,
    description: e.summary,
    path: e.path,
    markdown: absolute(`${e.path}.md`),
    article: { publishedTime: e.date, tags: e.tags },
  });

const Toc = ({ toc }: { toc: Heading[] }) => <ol>{toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}</ol>;

/** 記事のページ。部品には入れ方、事例メモには出典が付く */
export async function ResearchArticle({ entry: e }: { entry: Entry }) {
  const ui = content[e.lang].research, { toc, body } = await renderBody(e), lead = leadDemo(e);
  const facts: [string, ReactNode][] =
    e.section === 'primitives' ? [
      [ui.kind, ui.kinds[e.kind]],
      [ui.version, e.version],
      [ui.files, e.files.map((f) => <a key={f.name} className="text-link" href={new URL(rawUrl(e, f.name)).pathname}>{f.name}</a>)],
      [ui.registryJson, <a key="json" className="text-link" href={new URL(registryUrl(e)).pathname}>/r/{e.slug}.json</a>],
    ] : e.section === 'notes' ? [
      [ui.source, <a key="source" className="text-link" href={e.source}>{e.source.replace(/^https:\/\/(www\.)?|\/$/g, '')}</a>],
      [ui.checked, e.checked],
    ] : [];
  return (
    <ResearchFrame lang={e.lang} section={e.section} otherHref={researchPath(other(e.lang), e.section)}>
      <div className="article-grid">
        <article className="min-w-0">
          <header>
            <p className="entry-facts"><time dateTime={e.date}>{e.date}</time><span>{ui.sections[e.section].name}</span></p>
            <h1 className="article-title"><Title text={e.title} /></h1>
            <p className="page-lead">{e.summary}</p>
            <Tags tags={e.tags} />
            <p className="mt-5 flex flex-wrap gap-2">
              <CopyButton href={`${e.path}.md`} label={ui.copyPage} done={ui.copied} failed={ui.copyFailed} />
              <a className="research-button" href={`${e.path}.md`}>{ui.viewMarkdown}</a>
            </p>
          </header>
          {e.section === 'primitives' && (
            <section aria-label={ui.install} className="mt-8"><Command code={installCommand(e)} ui={ui} /></section>
          )}
          {facts.length > 0 && <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
          {toc.length > 1 && <details className="fold toc-short"><summary>{ui.toc}</summary><Toc toc={toc} /></details>}
          <div className="article-body">
            {lead && <Demo name={lead} text={ui.demoText} />}
            {body}
          </div>
          <footer className="mt-16 border-t border-rule pt-5 text-[0.8125rem] text-ink-2">
            <p>{ui.licenseText}</p>
            <p className="mt-2"><a className="text-link" href={researchPath(e.lang, e.section)}>{ui.back}</a></p>
          </footer>
        </article>
        {toc.length > 1 && <nav aria-label={ui.toc} className="toc"><p>{ui.toc}</p><Toc toc={toc} /></nav>}
      </div>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'TechArticle', headline: e.title, description: e.summary, inLanguage: e.lang,
        datePublished: e.date, url: absolute(e.path), keywords: e.tags, license: 'https://creativecommons.org/licenses/by/4.0/',
        author: { '@type': 'Organization', name: 'Yukikaze Inc.', alternateName: '株式会社雪風', url: site.url },
      }} />
    </ResearchFrame>
  );
}
