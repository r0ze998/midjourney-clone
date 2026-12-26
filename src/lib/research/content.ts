import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { ja as jaErrors } from 'zod/locales';
import { site, type Lang } from '../../content/site';

// 研究の置き場（/research）の読み取り口。content/research の MDX を読むのは、このファイルだけ。
// ページ・.md・llms.txt・部品の JSON・MCP・サイトマップは、すべてここの entries() から作る。
// だから MDX を 1 つ置けば、全部の出口に載る。

export const SECTIONS = ['logs', 'primitives', 'notes'] as const;
export type Section = (typeof SECTIONS)[number];

const CONTENT = path.join(process.cwd(), 'src/content/research');
/** 記事から src="…" で読み込むコードの置き場 */
const CODE = path.join(process.cwd(), 'src/research');

/** 事例メモに必ず要る 3 つの見出し */
export const NOTE_PARTS: Record<Lang, [overview: string, borrow: string, gap: string]> = {
  ja: ['概要', '雪風視点で真似る点', '残っている空白'],
  en: ['Overview', 'What Yukikaze would borrow', 'What is still missing'],
};

const text = z.string().trim().min(1);
const front = z.strictObject({
  title: text,
  date: z.iso.date(),
  lang: z.enum(['ja', 'en']),
  tags: z.array(text).default([]),
  summary: text,
  /** src/research/demos の図の名前。本文に <Demo> がなければ、記事の先頭に出る */
  demo: text.optional(),
  /** 日本語の記事を英語の一覧に載せるときの題名と要約 */
  en: z.strictObject({ title: text, summary: text, borrow: text.optional(), gap: text.optional() }).optional(),
});
const schemas = {
  logs: front,
  primitives: front.extend({ kind: z.enum(['item', 'facility', 'rule']), version: z.string().regex(/^\d+\.\d+\.\d+$/) }),
  notes: front.extend({ source: z.url(), checked: z.iso.date() }),
} satisfies Record<Section, z.ZodType>;

/** 部品として配るファイル。file は入れる先（プロジェクトの根からの道） */
export interface CodeFile { file: string; name: string; lang: string; content: string }

interface Common<S extends Section> {
  section: S;
  slug: string;
  /** .md は飾りのない Markdown、.mdx は図（<Demo>）を埋め込める Markdown */
  format: 'md' | 'mdx';
  /** エラーに出す、このリポジトリでの場所 */
  where: string;
  /** コードの読み込みを済ませた本文 */
  body: string;
  files: CodeFile[];
  /** 公開される場所。記事の言語で決まる */
  path: string;
}
export type Entry<S extends Section = Section> = S extends Section ? z.infer<(typeof schemas)[S]> & Common<S> : never;

export const researchPath = (lang: Lang, ...rest: string[]) =>
  [lang === 'en' ? '/en/research' : '/research', ...rest].join('/');
export const absolute = (p: string) => new URL(p, site.url).href;

const FENCE = /^(`{3,})([\w-]*)[ \t]*([^\n]*)\n([\s\S]*?)^\1[ \t]*$/gm;
const attr = (meta: string, key: string) => meta.match(new RegExp(`(?:^|\\s)${key}="([^"]*)"`))?.[1];

/** コード枠を読む。src="…" の枠には実物のファイルを入れ、file="…" の枠は配るファイルとして集める */
function readCode(source: string, fail: (why: string) => never) {
  const files: CodeFile[] = [];
  const body = source.replace(FENCE, (_, tick: string, lang: string, meta: string, inline: string) => {
    const from = attr(meta, 'src'), file = attr(meta, 'file');
    let content = inline;
    if (from) {
      const full = path.join(CODE, from);
      if (!full.startsWith(CODE + path.sep) || !fs.existsSync(full)) fail(`コード枠の src="${from}" が src/research にありません。`);
      content = fs.readFileSync(full, 'utf8').trimEnd() + '\n';
    }
    if (file) files.push({ file, name: path.basename(file), lang, content });
    // 中身にバッククォートの並びがあれば、それより長い枠で囲む
    const longest = Math.max(0, ...(content.match(/`{3,}/g) ?? []).map((s) => s.length));
    const wall = '`'.repeat(Math.max(tick.length, longest && longest + 1));
    return `${wall}${lang}${file ? ` file="${file}"` : ''}\n${content}${wall}`;
  });
  return { body, files };
}

/** コード枠の外だけを書き換える */
export const outsideCode = (body: string, edit: (text: string) => string) => {
  let out = '', at = 0;
  for (const m of body.matchAll(FENCE)) {
    out += edit(body.slice(at, m.index)) + m[0];
    at = m.index + m[0].length;
  }
  return out + edit(body.slice(at));
};

const demosIn = (body: string) => [...body.replace(FENCE, '').matchAll(/<Demo\s+name="([^"]*)"/g)].map((m) => m[1]);
/** 本文に <Demo> がない記事で、先頭に出す図 */
export const leadDemo = (e: Entry) => (demosIn(e.body).length ? undefined : e.demo);
export const hasDemo = (e: Entry) => Boolean(e.demo) || demosIn(e.body).length > 0;

/** 「## 見出し」ごとの本文。最初の段落だけを、飾りを外した文にして返す */
export function firstParagraphs(body: string): Record<string, string> {
  const prose = body.replace(FENCE, '');
  return Object.fromEntries(prose.split(/^## +/m).slice(1).map((part) => {
    const [title, ...rest] = part.split('\n');
    const first = rest.join('\n').trim().split(/\n\s*\n/)[0] ?? '';
    return [title.trim(), first.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/\n/g, '')];
  }));
}

function read<S extends Section>(section: S, filename: string): Entry<S> {
  const where = `src/content/research/${section}/${filename}`;
  const fail = (why: string): never => { throw new Error(`${where}: ${why}（書き方は README の「研究の置き場」）`); };
  const slug = filename.replace(/\.mdx?$/, '');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail('ファイル名は URL になります。英小文字・数字・ハイフンだけにしてください。');

  const raw = fs.readFileSync(path.join(CONTENT, section, filename), 'utf8').replace(/\r\n/g, '\n');
  const parts = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!parts) return fail('先頭に --- で囲んだ frontmatter がありません。');
  // YAML では「 #」から後ろがコメントになり、題名の #01 などが黙って消える
  const cut = parts[1].match(/^[ \t]*([\w-]+):[ \t]+[^\s"'|>][^\n]*?[ \t]#/m);
  if (cut) fail(`${cut[1]} に「 #」が入っています。"…" で囲んでください。`);
  let data: unknown;
  try { data = parse(parts[1]); } catch (e) { return fail(`frontmatter を読めません。「: 」や記号を含む文は "…" で囲んでください。\n  ${(e as Error).message.split('\n')[0]}\n`); }
  const parsed = schemas[section].safeParse(data, { error: jaErrors().localeError });
  if (!parsed.success) {
    return fail(`frontmatter を直してください。\n${parsed.error.issues.map((i) => `  - ${i.path.join('.') || '全体'}: ${i.message}`).join('\n')}\n`);
  }
  const meta = parsed.data as z.infer<(typeof schemas)[S]>;
  const { body, files } = readCode(parts[2].trim() + '\n', fail);

  for (const name of [meta.demo, ...demosIn(body)]) {
    if (name && !fs.existsSync(path.join(CODE, 'demos', `${name}.tsx`))) fail(`図 "${name}" が src/research/demos にありません。`);
  }
  if (section === 'primitives') {
    if (!files.length) fail('部品には、file="…" を付けたコード枠が 1 つ以上要ります。');
    if (new Set(files.map((f) => f.name)).size < files.length) fail('同じ名前のファイルが 2 つあります。');
  }
  if (section === 'notes') {
    const has = firstParagraphs(body);
    for (const part of NOTE_PARTS[meta.lang]) if (!has[part]) fail(`事例メモには「## ${part}」の見出しと、その文章が要ります。`);
  }
  const format = filename.endsWith('x') ? 'mdx' : 'md';
  return { ...meta, section, slug, format, where, body, files, path: researchPath(meta.lang, section, slug) } as unknown as Entry<S>;
}

const cache = new Map<Section, Entry[]>();

/** 棚の記事を新しい順に返す。開発中は毎回読み直すので、置いたファイルがすぐ出る */
export function entries<S extends Section>(section: S): Entry<S>[] {
  const hit = process.env.NODE_ENV === 'production' && cache.get(section);
  if (hit) return hit as Entry<S>[];
  const dir = path.join(CONTENT, section);
  const list = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.mdx?$/.test(f)).map((f) => read(section, f)) : [];
  const twice = list.find((a, i) => list.findIndex((b) => b.slug === a.slug) !== i);
  if (twice) throw new Error(`src/content/research/${section} に ${twice.slug} が 2 つあります（.md と .mdx）。`);
  list.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  cache.set(section, list as Entry[]);
  return list;
}

export const allEntries = (): Entry[] => SECTIONS.flatMap((s) => entries(s) as Entry[]);
export const findEntry = (lang: Lang, section: string, slug: string) =>
  allEntries().find((e) => e.lang === lang && e.section === section && e.slug === slug);

/** 一覧に出す題名と要約。英語の一覧では、日本語の記事の英訳（en）を使う */
export const listed = (e: Entry, lang: Lang) => {
  const t = lang === 'en' && e.lang === 'ja' && e.en ? e.en : e;
  return { title: t.title, summary: t.summary, lang: (t === e ? e.lang : 'en') as Lang };
};
