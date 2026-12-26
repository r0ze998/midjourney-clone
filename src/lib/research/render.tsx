import type { ComponentProps, ReactNode } from 'react';
import * as runtime from 'react/jsx-runtime';
import { evaluate } from '@mdx-js/mdx';
import rehypeSlug from 'rehype-slug';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';
import { bundledLanguages, codeToHast, createCssVariablesTheme } from 'shiki';
import type { Element, Root } from 'hast';
import CodeBlock from '../../components/research/CodeBlock';
import Demo from '../../components/research/Demo';
import { content } from '../../content/site';
import type { Entry } from './content';

// 本文（MDX）を React の要素にする。サーバーだけで動き、読み手に MDX の処理は送らない。

export interface Heading { id: string; text: string }

// 色は CSS の変数（--code-…）で受け取る。明るい・暗いの切り替えに、同じ HTML のまま付いてくる
const theme = createCssVariablesTheme({ variablePrefix: '--code-' });

const textOf = (node: Element | Root): string =>
  node.children.map((c) => (c.type === 'text' ? c.value : c.type === 'element' ? textOf(c) : '')).join('');

/** 見出し（##）を目次に集める */
const collect = (toc: Heading[]) => () => (tree: Root) => {
  for (const n of tree.children) {
    if (n.type === 'element' && n.tagName === 'h2') toc.push({ id: String(n.properties.id), text: textOf(n) });
  }
};

/** コード枠に色を付ける */
const highlight = () => async (tree: Root) => {
  const jobs: Promise<void>[] = [];
  const walk = (parent: Element | Root) => {
    for (const node of parent.children) {
      if (node.type !== 'element') continue;
      const code = node.tagName === 'pre' && node.children[0];
      if (!code || code.type !== 'element') { walk(node); continue; }
      const source = textOf(code).replace(/\n$/, '');
      const lang = String((code.properties.className as string[] | undefined)?.[0] ?? '').replace('language-', '');
      const file = (code.data as { meta?: string } | undefined)?.meta?.match(/file="([^"]*)"/)?.[1];
      node.properties = { lang: lang || undefined, file, lines: source.split('\n').length };
      jobs.push(codeToHast(source, { lang: lang in bundledLanguages ? lang : 'text', theme }).then((root) => {
        const pre = root.children[0] as Element;
        node.children = pre.children;
      }));
    }
  };
  walk(tree);
  await Promise.all(jobs);
};

const heading = (Tag: 'h2' | 'h3') =>
  function LinkedHeading({ id, children }: { id?: string; children?: ReactNode }) {
    return <Tag id={id}><a href={`#${id}`}>{children}</a></Tag>;
  };

export async function renderBody(e: Entry) {
  const toc: Heading[] = [];
  const ui = content[e.lang].research;
  const { default: Body } = await evaluate(e.body, {
    ...runtime,
    format: e.format,
    // cjk：「**「太字」**の」のような、日本語の太字が効かなくなる規則を直す
    remarkPlugins: [remarkGfm, remarkCjkFriendly],
    rehypePlugins: [rehypeSlug, collect(toc), highlight],
  }).catch((error: Error) => {
    throw new Error(`${e.where}: 本文を読めません。文中の { と < は \\{ と \\< と書いてください。\n${error.message}`);
  });
  const components = {
    h2: heading('h2'),
    h3: heading('h3'),
    a: (props: ComponentProps<'a'>) => <a className="text-link" {...props} />,
    // 幅の狭い画面では、表だけを横に送る
    table: (props: ComponentProps<'table'>) => <div className="table-scroll" tabIndex={0}><table {...props} /></div>,
    pre: ({ children, lang, file, lines }: { children?: ReactNode; lang?: string; file?: string; lines?: number }) => (
      <CodeBlock lang={lang} file={file} lines={lines} ui={ui}>{children}</CodeBlock>
    ),
    Demo: (props: { name: string; children?: ReactNode }) => <Demo {...props} text={ui.demoText} />,
  };
  return { toc, body: <Body components={components} /> };
}
