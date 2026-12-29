import { content, type Lang } from '../../content/site';
import { SECTIONS, absolute, allEntries, entries, leadDemo, listed, outsideCode, researchPath, type Entry, type Section } from './content';
import { installCommand, registryUrl, skills } from './registry';

// AI 向けの文章。各ページの .md、/llms.txt、/llms-full.txt をここで作る。

export const MCP_PATH = '/api/mcp';

/** 本文（MDX）を、ただの Markdown にする。図は説明の文と、開く場所に置き換える */
function plain(e: Entry) {
  const lead = leadDemo(e);
  return outsideCode(lead ? `<Demo name="${lead}" />\n\n${e.body}` : e.body, (text) => text
    .replace(/\{\/\*[\s\S]*?\*\/\}\n?/g, '')
    .replace(/<Demo\s+name="([^"]*)"\s*>([\s\S]*?)<\/Demo>|<Demo\s+name="([^"]*)"\s*\/>/g, (_, a, about, b) =>
      [`> **Interactive demo:** ${absolute(e.path)}#demo-${a ?? b}`, ...(about ?? '').trim().split('\n').filter(Boolean).map((l: string) => `> ${l.trim()}`)].join('\n'))
    // 置き場の中へのリンクは、相手の .md に向ける
    .replace(/\]\((\/[^)\s]*)\)/g, (_, href: string) => {
      const [to, hash] = href.split('#');
      return `](${absolute(/^(\/en)?\/research(\/|$)/.test(to) ? `${to}.md` : to)}${hash ? `#${hash}` : ''})`;
    }));
}

export function entryMarkdown(e: Entry) {
  const facts = [
    `URL: ${absolute(e.path)}`,
    `Date: ${e.date}`,
    `Language: ${e.lang}`,
    e.tags.length && `Tags: ${e.tags.join(', ')}`,
    ...(e.section === 'primitives' ? [`Kind: ${e.kind}`, `Version: ${e.version}`, `Status: 0.1 Draft`, `Install: \`${installCommand(e)}\``, `Registry JSON: ${registryUrl(e)}`] : []),
    ...(e.section === 'notes' ? [`Source: ${e.source} (checked ${e.checked})`] : []),
  ];
  return `# ${e.title}\n\n> ${e.summary}\n\n${facts.filter(Boolean).map((f) => `- ${f}`).join('\n')}\n\n${plain(e).trim()}\n`;
}

const link = (e: Entry, lang: Lang) => {
  const { title, summary } = listed(e, lang);
  return `- [${title}](${absolute(`${e.path}.md`)}): ${summary}`;
};

/** 入口と 3 つの棚の .md */
export function indexMarkdown(lang: Lang, section?: Section) {
  const c = content[lang].research;
  const list = (s: Section) => entries(s).map((e) => link(e, lang)).join('\n');
  if (section) return `# ${c.sections[section].name}\n\n> ${c.sections[section].lead}\n\n${list(section)}\n`;
  return [
    `# ${c.heading}`, `> ${c.lead}`,
    ...SECTIONS.map((s) => `## ${c.sections[s].name}\n\n${list(s)}`),
    `## ${c.agents.name}\n\n- [llms.txt](${absolute('/llms.txt')})\n- [llms-full.txt](${absolute('/llms-full.txt')})\n- [MCP](${absolute(MCP_PATH)})`,
  ].join('\n\n') + '\n';
}

/** 1 行の紹介。日本語の記事は、英訳があれば続けて書く */
const both = (e: Entry) =>
  `- [${e.title}](${absolute(`${e.path}.md`)}): (${e.lang}, ${e.date}) ${e.summary}${e.lang === 'ja' && e.en ? ` / ${e.en.title}: ${e.en.summary}` : ''}`;

const INTRO = `# Yukikaze Research

> A place for research and tools that can be used in game development. It holds parts such as items and facilities, and records of things we tried. AI agents can read it too. Published by Yukikaze Inc. (株式会社雪風), a game studio in Kyoto, Japan.

Base URL: ${absolute('/')}

Add .md to any page URL under /research to get it as Markdown. Most articles are in Japanese; the code, schemas and JSON are in English. The item and facility parts marked 0.1 are drafts and may change.`;

/** /llms.txt。サイト全体の構造と、全記事・全部品の場所と要約 */
export function llmsTxt() {
  const primitives = entries('primitives');
  return `${INTRO}

To put a primitive in a project, run the shadcn command listed with it (it works without components.json), or save the files in its registry JSON. To write a new facility, start from composable-facility-interface and run its checkFacility().

## Primitives

${primitives.map((p) => `${both(p)} Install: \`${installCommand(p)}\``).join('\n')}

## Experiment logs

${entries('logs').map(both).join('\n')}

## Game design

${entries('design').map(both).join('\n')}

## Case notes

${entries('notes').map(both).join('\n') || '(none)'}

## For agents

- [llms-full.txt](${absolute('/llms-full.txt')}): Every article and schema in one file
- [Primitive registry](${absolute('/r/registry.json')}): All primitives in the shadcn registry format. One primitive: /r/{name}.json. One file: /r/{name}/{file}
- [MCP server](${absolute(MCP_PATH)}): Streamable HTTP, no sign-in. Tools: list_primitives, get_primitive
${skills().map((s) => `- [Skill: ${s.name}](${absolute(s.path)}): ${s.description}`).join('\n')}

## Site

- [Research](${absolute(`${researchPath('ja')}.md`)}): Entry page of this library in Japanese. English: ${absolute(researchPath('en'))}
- [Yukikaze Inc.](${absolute('/')}): Company site in Japanese. English: ${absolute('/en')}
- [Games](${absolute('/games')}): List of games in Japanese. English: ${absolute('/en/games')}
`;
}

/** /llms-full.txt。全記事と全スキーマの本文を 1 つにまとめる */
export const llmsFull = () => [INTRO, ...allEntries().map(entryMarkdown)].join('\n\n---\n\n');
