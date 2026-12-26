import { entries } from '../../../lib/research/content';
import { registryIndex, registryItem } from '../../../lib/research/registry';

// 部品の配り口：/r/registry.json（一覧）、/r/<部品>.json（shadcn 形式）、/r/<部品>/<ファイル>（そのままのファイル）

const json = (data: object) => `${JSON.stringify(data, null, 2)}\n`;
function files() {
  const all = new Map([['registry.json', json(registryIndex())]]);
  for (const p of entries('primitives')) {
    all.set(`${p.slug}.json`, json(registryItem(p)));
    for (const f of p.files) all.set(`${p.slug}/${f.name}`, f.content);
  }
  return all;
}

export const dynamicParams = false;
export const generateStaticParams = () => [...files().keys()].map((p) => ({ path: p.split('/') }));

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/'), body = files().get(path);
  if (body === undefined) return new Response('Not found\n', { status: 404 });
  return new Response(body, {
    headers: { 'Content-Type': `${path.endsWith('.json') ? 'application/json' : 'text/plain'}; charset=utf-8` },
  });
}
