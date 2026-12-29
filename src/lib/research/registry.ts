import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'yaml';
import { site } from '../../content/site';
import { absolute, entries, type Entry } from './content';

// 部品とスキルを、機械がそのまま取り込める形にする。中身はすべて content.ts から。

type Primitive = Entry<'primitives'>;
export const registryUrl = (p: Primitive) => absolute(`/r/${p.slug}.json`);
export const rawUrl = (p: Primitive, name: string) => absolute(`/r/${p.slug}/${name}`);
export const installCommand = (p: Primitive) => `npx shadcn@latest add ${registryUrl(p)}`;

/**
 * shadcn のレジストリ形式。registry:file と ~/ の組にしているので、
 * components.json も React もないプロジェクトにそのまま入る。
 */
export function registryItem(p: Primitive) {
  const { title, summary } = p.en ?? p;
  return {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name: p.slug,
    type: 'registry:item',
    title,
    description: summary.startsWith('0.1 Draft') ? summary : `0.1 Draft. ${summary}`,
    author: `Yukikaze Inc. <${site.url}>`,
    files: p.files.map((f) => ({ path: f.file, type: 'registry:file', target: `~/${f.file}`, content: f.content })),
    categories: [p.kind],
    docs: `Docs: ${absolute(p.path)}`,
    meta: {
      version: p.version,
      kind: p.kind,
      status: '0.1 Draft',
      updated: p.date,
      url: absolute(p.path),
      markdown: absolute(`${p.path}.md`),
      raw: p.files.map((f) => rawUrl(p, f.name)),
    },
  };
}

/** 部品の一覧。中身（content）は入れず、それぞれの JSON で渡す */
export function registryIndex() {
  return {
    $schema: 'https://ui.shadcn.com/schema/registry.json',
    name: 'yukikaze',
    homepage: absolute('/research/primitives'),
    items: entries('primitives').map((p) => {
      const item = registryItem(p);
      return { ...item, $schema: undefined, files: item.files.map((f) => ({ ...f, content: undefined })) };
    }),
  };
}

const SKILLS = path.join(process.cwd(), 'public/skills');

/** public/skills に置いた SKILL.md を読む */
export function skills() {
  return fs.readdirSync(SKILLS).filter((name) => fs.existsSync(path.join(SKILLS, name, 'SKILL.md'))).map((dir) => {
    const source = fs.readFileSync(path.join(SKILLS, dir, 'SKILL.md'), 'utf8');
    const { name, description } = parse(source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '') ?? {};
    if (name !== dir || !description) throw new Error(`public/skills/${dir}/SKILL.md: name はフォルダ名と同じにし、description を書いてください。`);
    return { name: name as string, description: description as string, path: `/skills/${dir}/SKILL.md`, source };
  });
}

/** /.well-known/agent-skills/index.json の中身（発見の規格 0.2.0） */
export const skillIndex = () => ({
  $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
  skills: skills().map((s) => ({
    name: s.name,
    type: 'skill-md',
    description: s.description,
    url: s.path,
    digest: `sha256:${createHash('sha256').update(s.source).digest('hex')}`,
  })),
});
