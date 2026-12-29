import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

// 研究の置き場の「MDX を 1 つ置けば、全部の出口に載る」を確かめる。
// 本物の記事を仮の場所に写し、そこに記事を足したり壊したりする。リポジトリの中身は変えない。

const root = process.cwd(), copy = mkdtempSync(join(tmpdir(), 'research-'));
for (const dir of ['src/content/research', 'src/research', 'public/skills']) cpSync(join(root, dir), join(copy, dir), { recursive: true });
process.chdir(copy);
after(() => { process.chdir(root); rmSync(copy, { recursive: true }); });

const { SECTIONS, allEntries, entries, listed } = await import('../src/lib/research/content.ts');
const { entryMarkdown, indexMarkdown, llmsFull, llmsTxt } = await import('../src/lib/research/markdown.ts');
const { registryIndex, registryItem, skillIndex } = await import('../src/lib/research/registry.ts');

const file = (section, name) => join(copy, 'src/content/research', section, name);
const put = (section, name, text) => writeFileSync(file(section, name), text);
/** 記事を置いて試し、終わったら消す */
const withFile = (section, name, text, check) => { put(section, name, text); try { check(); } finally { rmSync(file(section, name)); } };
const head = (more = '') => `---\ntitle: 仮の題名\ndate: 2099-01-15\nlang: ja\ntags: [仮]\nsummary: 仮の要約です。\n${more}---\n\n`;

// いま置いてある記事。あとから足しても、このテストは直さなくてよい
const FIRST = {
  logs: ['contract-block-01-insurance-casino'],
  primitives: ['composable-facility-interface', 'composable-item-schema'],
  design: ['games-as-social-models', 'games-as-social-models-en', 'antithesis-to-visuals-first', 'antithesis-to-visuals-first-en'],
  notes: [],
};
const first = (section) => FIRST[section].map((slug) => entries(section).find((e) => e.slug === slug));

test('いまの記事が、それぞれの棚にある', () => {
  for (const s of SECTIONS) assert.ok(first(s).every(Boolean), s);
  assert.equal(entries('notes').length, 0, '外した事例メモは載らない');
  for (const slug of ['eve-frontier-smart-assemblies', 'machinations-ai-economic-harness', 'openzeppelin-contracts']) {
    assert.ok(!allEntries().some((e) => e.slug === slug), slug);
  }
});

test('実験ログを 1 つ置くと、目次・全文・一覧・.md に載る', () => {
  withFile('logs', 'new-log.mdx', `${head('demo: insurance-casino\n')}本文です。\n\n<Demo name="insurance-casino">図の説明</Demo>\n\n\`\`\`mdx\n<Demo name="そのまま残る例">\n\`\`\`\n`, () => {
    const [newest] = entries('logs');
    assert.deepEqual([newest.slug, newest.path], ['new-log', '/research/logs/new-log'], '新しい順なので先頭に来る');
    for (const text of [llmsTxt(), llmsFull(), indexMarkdown('ja'), indexMarkdown('en'), indexMarkdown('ja', 'logs')]) assert.match(text, /仮の題名/);
    const md = entryMarkdown(newest);
    assert.match(md, /^# 仮の題名\n\n> 仮の要約です。/);
    assert.match(md, /> \*\*Interactive demo:\*\* https:\/\/www\.yukikaze\.games\/research\/logs\/new-log#demo-insurance-casino\n> 図の説明/);
    assert.match(md, /```mdx\n<Demo name="そのまま残る例">\n```/, 'コードの中は書き換えない');
  });
});

test('.md で書いた英語の記事は /en に出て、図は先頭に付く', () => {
  withFile('logs', 'english-log.md', head('demo: insurance-casino\n').replace('lang: ja', 'lang: en') + 'Plain text with <angle> and {braces}.\n', () => {
    const [e] = entries('logs');
    assert.deepEqual([e.path, e.format], ['/en/research/logs/english-log', 'md']);
    assert.match(entryMarkdown(e), /#demo-insurance-casino[\s\S]*Plain text with <angle> and \{braces\}\./);
  });
});

test('部品を 1 つ置くと、JSON・レジストリの一覧・全文に、コードごと載る', () => {
  const code = 'export const tax = (n: number) => Math.ceil(n * 0.1);\n';
  withFile('primitives', 'flat-tax.mdx', `${head('kind: rule\nversion: 0.1.0\n')}税の決まりです。\n\n\`\`\`ts file="lib/flat-tax/tax.ts"\n${code}\`\`\`\n`, () => {
    const p = entries('primitives').find((x) => x.slug === 'flat-tax'), item = registryItem(p);
    assert.deepEqual(item.files, [{ path: 'lib/flat-tax/tax.ts', type: 'registry:file', target: '~/lib/flat-tax/tax.ts', content: code }]);
    assert.deepEqual([item.name, item.type, item.meta.kind, item.meta.status], ['flat-tax', 'registry:item', 'rule', '0.1 Draft']);
    assert.match(item.description, /0\.1 Draft/);
    assert.ok(registryIndex().items.some((x) => x.name === 'flat-tax'));
    assert.ok(llmsTxt().includes('npx shadcn@latest add https://www.yukikaze.games/r/flat-tax.json'));
    assert.ok(llmsFull().includes(code));
  });
});

test('事例メモを 1 つ置くと、出典つきで載る', () => {
  const meta = head('source: https://example.com/\nchecked: 2099-01-15\n');
  withFile('notes', 'new-note.mdx', `${meta}## 概要\n\n**何か**を[する](/x)。\n`, () => {
    const [e] = entries('notes');
    assert.equal(e.slug, 'new-note');
    assert.match(llmsTxt(), /仮の題名/);
  });
});

test('ゲーム設計の記事を 1 つ置くと、目次・全文・一覧・.md に載る', () => {
  withFile('design', 'new-design.mdx', `${head()}本文です。\n`, () => {
    const e = entries('design').find((x) => x.slug === 'new-design');
    assert.equal(e.path, '/research/design/new-design');
    for (const text of [llmsTxt(), llmsFull(), indexMarkdown('ja'), indexMarkdown('en'), indexMarkdown('ja', 'design')]) assert.match(text, /仮の題名/);
  });
});

test('書き間違いは、ファイル名と直し方つきで止まる', () => {
  const wrong = [
    ['logs', 'bad.mdx', '本文だけ\n', /logs\/bad\.mdx: 先頭に --- で囲んだ frontmatter がありません/],
    ['logs', 'bad.mdx', head().replace('仮の題名', '経済実験 #02：税'), /title に「 #」が入っています。"…" で囲んで/],
    ['logs', 'bad.mdx', head().replace('仮の題名', 'a: b'), /frontmatter を読めません。.*"…" で囲んで/],
    ['logs', 'bad.mdx', head().replace('2099-01-15', '2099/1/15'), /date: /],
    ['logs', 'bad.mdx', head('sumary: x\n'), /sumary/],
    ['logs', 'bad.mdx', head('demo: nothing\n'), /図 "nothing" が src\/research\/demos にありません/],
    ['logs', 'bad.mdx', `${head()}<Demo name="nothing" />\n`, /図 "nothing"/],
    ['logs', 'Bad Name.mdx', head(), /ファイル名は URL になります/],
    ['logs', 'contract-block-01-insurance-casino.md', head(), /contract-block-01-insurance-casino が 2 つあります/],
    ['primitives', 'bad.mdx', head('kind: rule\nversion: 0.1.0\n'), /file="…" を付けたコード枠が 1 つ以上要ります/],
    ['primitives', 'bad.mdx', `${head('kind: rule\nversion: 0.1.0\n')}\`\`\`ts file="a.ts" src="../../package.json"\n\`\`\`\n`, /src\/research にありません/],
  ];
  for (const [section, name, text, message] of wrong) withFile(section, name, text, () => assert.throws(() => entries(section), message));
});

test('部品は、テストしている実物のファイルと 1 文字も違わない', () => {
  for (const p of first('primitives')) {
    for (const f of p.files) assert.equal(f.content, readFileSync(join(root, 'src/research/primitives', p.slug, f.name), 'utf8'), f.name);
    assert.ok(p.files.every((f) => f.file.startsWith(`lib/${p.slug}/`)), '入れる先は部品ごとのフォルダ');
  }
});

test('記事の中のリンクは、すべて実在するページを指す', () => {
  const pages = new Set([...allEntries().map((e) => e.path), ...SECTIONS.flatMap((s) => [`/research/${s}`, `/en/research/${s}`]), '/research', '/en/research', '/skills/yukikaze-composable-games/SKILL.md']);
  for (const e of allEntries()) for (const [, href] of e.body.matchAll(/\]\((\/[^)#\s]*)/g)) assert.ok(pages.has(href), `${e.where}: ${href}`);
});

test('英語の一覧では、日本語の記事の英訳を使う', () => {
  for (const e of SECTIONS.flatMap(first).filter((x) => x.lang === 'ja')) assert.equal(listed(e, 'en').lang, 'en', `${e.where} に en がありません`);
  assert.equal(listed(first('logs')[0], 'ja').title, 'CONTRACT BLOCK 経済実験 #01：保険×賭博コンボによる破産連鎖の検証');
});

test('ライセンスの表示はページ用の出口に出さない', () => {
  for (const text of [llmsTxt(), llmsFull(), indexMarkdown('ja'), indexMarkdown('en'), ...allEntries().map(entryMarkdown)]) {
    assert.doesNotMatch(text, /CC BY 4\.0|License: text CC BY/);
  }
});

test('スキルの一覧は、置いてあるファイルの指紋と合う', () => {
  const [skill] = skillIndex().skills, source = readFileSync(join(root, 'public', skill.url));
  assert.equal(skill.name, 'yukikaze-composable-games');
  assert.equal(skill.digest, `sha256:${createHash('sha256').update(source).digest('hex')}`);
  assert.ok(skill.description.length <= 1024);
});
