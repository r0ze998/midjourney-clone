// 研究の置き場（/research）を、動いているサーバーに向けて確かめる。
// 使い方:
//   CHROME_PATH=/path/to/chrome node scripts/research-qa.mjs <baseUrl>
//   例) node scripts/research-qa.mjs http://localhost:3211
// `next dev` と `next build && next start` のどちらにも使える。
// 見るページはサイトマップから取るので、記事が増えても直さなくてよい。
// 図の操作だけは、最初に入れた 3 つの図の中身に合わせて書いてある。
// 失敗が 1 つでもあれば終了コード 1。
import { chromium } from 'playwright-core';

const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const SITE = 'https://www.yukikaze.games';
const LOG = '/research/logs/contract-block-01-insurance-casino';
const SKILL = '/skills/yukikaze-composable-games/SKILL.md';
let count = 0, failed = 0;
const ok = (name, pass, detail = '') => {
  count++;
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} ${detail}`);
};
const get = async (path, headers = {}) => {
  const r = await fetch(base + path, { headers });
  return { status: r.status, type: r.headers.get('content-type') ?? '', open: r.headers.get('access-control-allow-origin') === '*', text: await r.text() };
};
const isType = (r, type) => r.status === 200 && r.type.startsWith(type) && r.open;

// ---- AI 用の口 ----
const sitemap = await get('/sitemap.xml');
const pages = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => /^(\/en)?\/research(\/|$)/.test(p));
const articles = pages.filter((p) => /\/research\/[^/]+\/[^/]+$/.test(p));
ok('サイトマップに入口・棚・記事がある', pages.length >= 8 + articles.length && articles.length > 0, `${pages.length} ページ（記事 ${articles.length}）`);

async function machines() {
  const [index, full, skill, skills, registry] = await Promise.all(['/llms.txt', '/llms-full.txt', SKILL, '/.well-known/agent-skills/index.json', '/r/registry.json'].map((p) => get(p)));
  ok('/llms.txt', isType(index, 'text/plain') && index.text.startsWith('# '), index.type);
  ok('/llms.txt に全記事の場所と要約がある', articles.every((p) => new RegExp(`\\(${SITE}${p}\\.md\\): .{20,}`).test(index.text)));
  ok('/llms-full.txt', isType(full, 'text/plain'), `${full.text.length} 字`);
  ok('SKILL.md', isType(skill, 'text/markdown') && /^---\nname: yukikaze-composable-games\ndescription: .+/.test(skill.text), skill.type);
  ok('スキルの一覧が SKILL.md を指す', isType(skills, 'application/json') && JSON.parse(skills.text).skills.some((s) => s.url === SKILL));

  await Promise.all(pages.map(async (p) => {
    const [md, asked] = await Promise.all([get(`${p}.md`), get(p, { accept: 'text/markdown' })]);
    ok(`${p}.md`, isType(md, 'text/markdown') && md.text.startsWith('# ') && !md.text.includes('<Demo') && asked.text === md.text && (!articles.includes(p) || full.text.includes(md.text.trim())));
  }));

  const { items } = JSON.parse(registry.text);
  ok('/r/registry.json', isType(registry, 'application/json') && items.length > 0, items.map((i) => i.name).join(', '));
  await Promise.all(items.map(async ({ name }) => {
    const r = await get(`/r/${name}.json`), item = JSON.parse(r.text);
    const raw = await Promise.all(item.meta.raw.map((u) => get(new URL(u).pathname)));
    ok(`/r/${name}.json`, isType(r, 'application/json') && item.name === name && item.type === 'registry:item' && item.files.every((f, i) => f.content.length > 50 && f.content === raw[i].text), `${item.files.length} ファイル`);
  }));

  // MCP：2025 年の版（initialize から）と、2026-07-28 の版（前置きなし）
  const call = async (method, params, headers) => {
    const r = await fetch(`${base}/api/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    const text = await r.text();
    return JSON.parse(text.match(/^data: (.*)$/m)?.[1] ?? text).result;
  };
  const V = '2026-07-28', K = 'io.modelcontextprotocol';
  const now = (method, params) => call(method, { ...params, _meta: { [`${K}/protocolVersion`]: V, [`${K}/clientInfo`]: { name: 'qa', version: '1' }, [`${K}/clientCapabilities`]: {} } }, { 'mcp-protocol-version': V, 'mcp-method': method, ...(params.name && { 'mcp-name': params.name }) });
  const before = (method, params) => call(method, params, { 'mcp-protocol-version': '2025-06-18' });
  const hello = await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'qa', version: '1' } });
  ok('MCP: initialize', hello.serverInfo.name === 'yukikaze-primitives');
  for (const [label, rpc] of [['2025-06-18', before], [V, now]]) {
    const { tools } = await rpc('tools/list', {});
    const list = JSON.parse((await rpc('tools/call', { name: 'list_primitives', arguments: {} })).content[0].text);
    const one = await rpc('tools/call', { name: 'get_primitive', arguments: { name: list[0].name } });
    const none = await rpc('tools/call', { name: 'get_primitive', arguments: { name: 'nothing' } });
    ok(`MCP ${label}: list_primitives と get_primitive`, tools.map((t) => t.name).sort().join() === 'get_primitive,list_primitives' && list.length === items.length && full.text.includes(one.content[0].text.trim()) && none.isError === true);
  }
}

// ---- 画面 ----
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
async function open(path, options = {}) {
  // 滑らかなスクロールは止める。途中で押すと、別の場所に当たることがある
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'], ...options });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  const r = await page.goto(base + path, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.querySelector('.demo [inert]'), null, { timeout: 15000 });
  return { ctx, page, errors, status: r.status() };
}

/** 全ページを、4 つの幅と明暗で開く。図は最後まで読み込まれるのを待つ */
async function looks() {
  const sizes = [[1440, 'dark'], [768, 'light'], [390, 'dark'], [320, 'light']];
  const jobs = pages.flatMap((p) => sizes.map(([width, colorScheme]) => ({ p, width, colorScheme })));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; (job = jobs.shift());) {
      const { p, width, colorScheme } = job, phone = width < 600;
      const { ctx, page, errors, status } = await open(p, { viewport: { width, height: 850 }, colorScheme, isMobile: phone, hasTouch: phone });
      const seen = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        theme: document.documentElement.dataset.theme,
        h1: document.querySelectorAll('h1').length,
        demos: [...document.querySelectorAll('.demo')].every((d) => d.querySelector('input, button')),
      }));
      ok(`${p} ${width}px ${colorScheme}`, status === 200 && seen.wide <= 0 && seen.theme === colorScheme && seen.h1 === 1 && seen.demos && !errors.length, [seen.wide > 0 && `横に ${seen.wide}px はみ出し`, ...errors].filter(Boolean).join(' | '));
      await ctx.close();
    }
  }));
}

/** その文字が出るまで待つ。5 秒で出なければ false */
const shows = (where, text) => where.filter({ hasText: text }).waitFor({ timeout: 5000 }).then(() => true, () => false);

async function logDemo() {
  const { ctx, page, errors } = await open(LOG), { mouse } = page;
  const demo = page.locator('.demo'), says = demo.locator('[aria-live]'), day = demo.locator('output').last();
  ok('ログの図: 準備が済むまでは触れない（inert で届く）', (await get(LOG)).text.includes('<div inert="">'));
  const press = async (label, key) => { const s = demo.getByLabel(label); await s.focus(); await s.press(key); };
  ok('ログの図: 試作の数値では、1000 の街すべてで保険屋が破産', await shows(says, '1,000の街のうち1,000の街で破産'));
  await press('保険つきの賭場が広げる上限', 'Home');
  ok('ログの図: 矢印キーで上限を広げなくすると 23% に下がる', await shows(says, '賭場の23%は'));
  await demo.getByRole('button', { name: '試作の数値に戻す' }).click();
  await demo.getByText('直し方イ').click();
  ok('ログの図: 直し方イで、どの街でも保険屋が破産しない', await shows(says, 'どの街でも破産しませんでした'));
  const pick = demo.getByText('ウ′：保険屋の残高に合わせる');
  await pick.scrollIntoViewIfNeeded();
  const at = await pick.boundingBox();
  await mouse.move(at.x + 20, at.y + 20); await mouse.down(); await mouse.move(at.x + 80, at.y + 20, { steps: 4 }); await mouse.up();
  ok('ログの図: 直し方イとウ′で 28%（記事の表と同じ）。引きずって押しても効く', await shows(says, '賭場の28%は'));

  const last = await shows(day, '15日目');
  await press('見る日', 'ArrowLeft');
  ok('ログの図: 見る日をキーで動かせる', last && await shows(day, '14日目'));
  const chart = demo.locator('svg').first(), box = await chart.boundingBox(), x = box.x + box.width / 3;
  await mouse.move(x, box.y - 60); await mouse.wheel(0, 80); await page.waitForTimeout(400);
  ok('ログの図: ページを送って図がマウスの下に来ても、見る日は変わらない', await day.innerText() === '14日目');
  await mouse.move(x + 1, box.y - 60);
  ok('ログの図: 図の上でマウスを動かすと、その日になる', await shows(day, '5日目'));
  await demo.getByText('数値を表で見る').click();
  ok('ログの図: 数値の表が開く', await demo.getByRole('table').isVisible());
  ok('ログの図: コンソールのエラーなし', !errors.length, errors.join(' | '));
  await ctx.close();
}

async function primitiveDemos() {
  const item = await open('/research/primitives/composable-item-schema'), it = item.page.locator('.demo');
  const first = await it.innerText();
  await it.getByText('ひよこ').click();
  ok('アイテムの図: 運ぶ物を替えると、3 つのゲームでの姿が変わる', await it.innerText() !== first);
  await item.ctx.close();
  const facility = await open('/research/primitives/composable-facility-interface'), fa = facility.page.locator('.demo');
  const vault = () => fa.innerText().then((t) => t.match(/約束できる額：\s*([\d,]+)枚/)?.[1]);
  const start = await vault();
  await fa.getByRole('button', { name: '賭ける' }).click();
  const after = await vault();
  ok('施設の図: 賭けると、金庫と記録が変わる', start === '950' && after !== start && /渡した500枚/.test(await fa.innerText()), `${start} → ${after}`);
  await fa.getByText('農園', { exact: true }).click();
  ok('施設の図: もう一方のゲームから見ても、同じ金庫', await vault() === after);
  ok('部品の図: コンソールのエラーなし', !item.errors.length && !facility.errors.length);
  await facility.ctx.close();
}

async function pageTools() {
  const { ctx, page } = await open(LOG, { colorScheme: 'dark' });
  await page.getByRole('button', { name: 'Markdownでコピー' }).click();
  await page.getByRole('button', { name: 'コピーしました' }).first().waitFor({ timeout: 5000 });
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  ok('「Markdownでコピー」で、.md と同じ文章が写る', copied.trim() === (await get(`${LOG}.md`)).text.trim());
  const theme = () => page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor].join(' '));
  const dark = await theme();
  await page.getByRole('button', { name: '明るさ' }).click();
  const light = await theme();
  await page.goto(`${base}/research/notes`, { waitUntil: 'load' });
  ok('明るさの切り替えが効き、次のページでも続く', dark.startsWith('dark') && light.startsWith('light') && dark !== light && await theme() === light, `${dark} → ${light}`);
  await page.goto(`${base}/games`, { waitUntil: 'load' });
  ok('ほかのページは暗いまま', await page.evaluate(() => !document.documentElement.dataset.theme));
  const missing = await get('/research/logs/nothing');
  ok('ない記事は 404', missing.status === 404);
  await ctx.close();
}

await Promise.all([machines(), looks(), logDemo(), primitiveDemos(), pageTools()].map((job) => job.catch((e) => ok('途中で止まった', false, e.message.split('\n').slice(0, 3).join(' ')))));
await browser.close();
console.log(`\n${count} 項目のうち、失敗 ${failed}`);
process.exit(failed ? 1 : 0);
