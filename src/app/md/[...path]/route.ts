import { SECTIONS, absolute, allEntries, researchPath } from '../../../lib/research/content';
import { entryMarkdown, indexMarkdown } from '../../../lib/research/markdown';

// 研究の置き場のページの Markdown 版。/research/….md は next.config.ts がここへ回す。

const pages = new Map<string, () => string>();
for (const lang of ['ja', 'en'] as const) {
  pages.set(researchPath(lang), () => indexMarkdown(lang));
  for (const s of SECTIONS) pages.set(researchPath(lang, s), () => indexMarkdown(lang, s));
}
const find = (path: string) => {
  const index = pages.get(path);
  if (index) return index();
  const e = allEntries().find((x) => x.path === path);
  return e && entryMarkdown(e);
};

export const dynamicParams = false;
export const generateStaticParams = () =>
  [...pages.keys(), ...allEntries().map((e) => e.path)].map((p) => ({ path: p.slice(1).split('/') }));

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = `/${(await params).path.join('/')}`, text = find(path);
  if (!text) return new Response('Not found\n', { status: 404 });
  return new Response(text, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', Link: `<${absolute(path)}>; rel="canonical"` },
  });
}
