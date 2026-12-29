import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { entries } from '../../../lib/research/content';
import { entryMarkdown } from '../../../lib/research/markdown';
import { installCommand, registryItem } from '../../../lib/research/registry';

// AI が会話の途中で部品を引く口（MCP・Streamable HTTP）。読むだけで、登録も鍵も要らない。

const handler = createMcpHandler((server) => {
  const annotations = { readOnlyHint: true, openWorldHint: false };
  const text = (value: string, isError = false) => ({ content: [{ type: 'text' as const, text: value }], isError });

  server.registerTool('list_primitives', {
    title: 'List primitives',
    description: 'List the ready-to-install primitives for composable games (item, facility and economic rule specs) with a summary and install command for each.',
    inputSchema: z.object({ kind: z.enum(['item', 'facility', 'rule']).optional().describe('Only this kind') }),
    annotations,
  }, async ({ kind }) => text(JSON.stringify(entries('primitives').filter((p) => !kind || p.kind === kind).map((p) => {
    const { name, title, description, meta } = registryItem(p);
    return { name, title, description, kind: p.kind, version: p.version, status: meta.status, url: meta.url, install: installCommand(p) };
  }), null, 2)));

  server.registerTool('get_primitive', {
    title: 'Get a primitive',
    description: 'Get the full documentation and source files of one primitive. Use a name from list_primitives.',
    inputSchema: z.object({ name: z.string().describe('For example composable-item-schema') }),
    annotations,
  }, async ({ name }) => {
    const all = entries('primitives'), p = all.find((x) => x.slug === name);
    return p ? text(entryMarkdown(p)) : text(`No primitive named "${name}". Available: ${all.map((x) => x.slug).join(', ')}`, true);
  });
}, { serverInfo: { name: 'yukikaze-primitives', version: '0.1.0' } });

export { handler as GET, handler as POST, handler as DELETE };
