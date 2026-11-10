// WORLD GAME の球体の操作・省電力の確認。
// 使い方:
//   CHROME_PATH=/path/to/chrome node scripts/globe-qa.mjs <baseUrl> <dev|prod> [結果の JSON]
//   例) node scripts/globe-qa.mjs http://localhost:3217 dev docs/globe-2026-11-10/qa-result-dev.json
// dev は `next dev`、prod は `next build && next start` で立てたサーバーに向ける。
// ?no-webgl（WebGL 不可時の代わりの絵）は開発時だけ効くので、dev のときだけ確かめる。
// 失敗が 1 つでもあれば終了コード 1。
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';

const [base = 'http://localhost:3217', mode = 'dev', out] = process.argv.slice(2);
if (mode !== 'dev' && mode !== 'prod') throw new Error('mode は dev か prod');
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const SOFT = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const launch = (args) => chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args });
const SEL = 'canvas[role="img"]';
const checks = [];
const ok = (name, pass, detail = '') => {
  checks.push({ name, pass: !!pass, detail: String(detail) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} ${detail}`);
};

async function open(browser, opts, path = '/', init = {}) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript((o) => {
    try { sessionStorage.setItem('yk-intro', '1'); } catch {} // 導入を出さない
    if (o.weak) Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
  }, init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // 開発時の導入の hydration 警告（data-intro）は球体と無関係の既存のもの
  page.on('console', (m) => { if (m.type() === 'error' && !/hydrat/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.goto(base + path, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('#origin')?.scrollIntoView());
  return { ctx, page, errors };
}
const ready = (page) => page.waitForSelector(`${SEL}[data-ready="1"]`, { state: 'attached', timeout: 90000 });
const center = async (page) => {
  await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }, SEL);
  await page.waitForTimeout(600);
};
// 札の位置（球体の向きの指紋）
const tags = (page) => page.evaluate(() => [...document.querySelectorAll('.yk-globe-tags > div')].map((d) => d.style.transform));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 球体の下の数（保管・輸送中・合計）。球体の欄の <dl> だけを読む。
const readout = (page) => page.evaluate((s) => {
  const dl = document.querySelector(s).parentElement.parentElement.querySelector('dl');
  return [...dl.querySelectorAll('dd')].map((d) => Number(d.textContent));
}, SEL);
const conserved = (r) => r.length === 3 && r[0] + r[1] === 300 && r[2] === 300;
const canvasInfo = (page) => page.evaluate((s) => { const c = document.querySelector(s); return { width: c.width, height: c.height, buildMs: Number(c.dataset.buildMs) }; }, SEL);
const info = {};

const browser = await launch(GPU);
// ---- デスクトップ ----
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ready(page);
  await center(page);
  info.desktop = await canvasInfo(page);
  info.gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
  const t0 = await tags(page); await page.waitForTimeout(1200);
  ok('desktop: 自動回転（札が動く）', !same(t0, await tags(page)));
  const r = await readout(page);
  ok('desktop: 保管+輸送中=300', conserved(r), JSON.stringify(r));
  const seen = new Set(); let all = true;
  for (let i = 0; i < 16; i++) { const q = await readout(page); if (!conserved(q)) all = false; seen.add(q[1]); await page.waitForTimeout(500); }
  ok('desktop: 8 秒間ずっと 300、輸送中の量が変わる', all && seen.size > 1, [...seen].join(','));
  const box = await page.locator(SEL).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const a = await tags(page);
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 220, cy + 30, { steps: 12 });
  const b = await tags(page);
  await page.waitForTimeout(500);
  ok('desktop: ドラッグで回る', !same(a, b));
  ok('desktop: 掴んでいる間は自動回転しない', same(b, await tags(page)));
  await page.mouse.up();
  await page.waitForTimeout(700); const c1 = await tags(page); await page.waitForTimeout(3200);
  ok('desktop: 操作後に自動回転へ戻る', !same(c1, await tags(page)));
  await page.locator(SEL).focus();
  const k0 = await tags(page); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(900);
  ok('desktop: 矢印キー（左右）', !same(k0, await tags(page)));
  const sy = await page.evaluate(() => scrollY); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(700);
  ok('desktop: 矢印キー（上下）でページが動かない', (await page.evaluate(() => scrollY)) === sy);
  await page.waitForTimeout(3000); const k2 = await tags(page); await page.waitForTimeout(800);
  ok('desktop: キー操作後に自動回転へ戻る', !same(k2, await tags(page)));
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(800);
  const o0 = await tags(page); await page.waitForTimeout(1200);
  ok('desktop: 画面外では描かない', same(o0, await tags(page)));
  await page.evaluate(() => document.querySelector('#origin')?.scrollIntoView()); await center(page);
  const v0 = await tags(page); await page.waitForTimeout(900);
  ok('desktop: 画面に戻ると再開', !same(v0, await tags(page)));
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(400); const h0 = await tags(page); await page.waitForTimeout(1000); const h1 = await tags(page);
  ok('desktop: 非表示のタブでは描かない', same(h0, h1));
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(900);
  ok('desktop: 表示に戻ると再開', !same(h1, await tags(page)));
  ok('desktop: 横スクロールなし', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('desktop: コンソールエラーなし', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
// ---- スマホ（日英） ----
for (const path of ['/', '/en']) {
  const { ctx, page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, path);
  await ready(page);
  await center(page);
  info[`mobile ${path}`] = await canvasInfo(page);
  const cdp = await ctx.newCDPSession(page);
  const box = await page.locator(SEL).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const touch = async (dx, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + (dx * i) / 10, y: cy + (dy * i) / 10 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const t0 = await tags(page); await page.waitForTimeout(1000);
  ok(`mobile ${path}: 自動回転`, !same(t0, await tags(page)));
  const y0 = await page.evaluate(() => scrollY);
  await touch(0, -260); await page.waitForTimeout(500);
  const y1 = await page.evaluate(() => scrollY);
  ok(`mobile ${path}: 縦スワイプでページがスクロール`, y1 - y0 > 100, `${Math.round(y1 - y0)}px`);
  await page.evaluate((y) => window.scrollTo(0, y), y0); await page.waitForTimeout(500);
  const a = await tags(page); const ys = await page.evaluate(() => scrollY);
  await touch(-150, 6);
  const b = await tags(page);
  const x = (s) => parseFloat(s.match(/translate\(([-\d.]+)px/)?.[1] ?? '0');
  const moved = a.some((s, i) => Math.abs(x(s) - x(b[i])) > 25);
  ok(`mobile ${path}: 横スワイプで回る（ページは動かない）`, moved && Math.abs((await page.evaluate(() => scrollY)) - ys) < 4);
  await page.waitForTimeout(3500); const c1 = await tags(page); await page.waitForTimeout(800);
  ok(`mobile ${path}: 操作後に自動回転へ戻る`, !same(c1, await tags(page)));
  const r = await readout(page);
  ok(`mobile ${path}: 保管+輸送中=300`, conserved(r), JSON.stringify(r));
  ok(`mobile ${path}: 横スクロールなし`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok(`mobile ${path}: コンソールエラーなし`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}
// ---- 動きを減らす設定 ----
{
  const { ctx, page, errors } = await open(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await ready(page);
  await center(page);
  const a = await tags(page); await page.waitForTimeout(1500); const b = await tags(page);
  ok('reduced-motion: 自動では動かない', same(a, b));
  await page.locator(SEL).focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300);
  ok('reduced-motion: キー操作では描き直す', !same(b, await tags(page)));
  const r = await readout(page);
  ok('reduced-motion: 保管+輸送中=300', conserved(r), JSON.stringify(r));
  ok('reduced-motion: コンソールエラーなし', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
// ---- WebGL 不可（開発時だけの ?no-webgl） ----
if (mode === 'dev') {
  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 } }, '/?no-webgl');
  await page.waitForSelector('img[src="/media/globe-still.webp"]', { state: 'attached' });
  await page.waitForTimeout(1500);
  const st = await page.evaluate(() => {
    const img = document.querySelector('img[src="/media/globe-still.webp"]');
    return { opacity: getComputedStyle(img).opacity, alt: img.alt, width: img.naturalWidth, notice: !!document.querySelector('[role="status"]'), canvasHidden: document.querySelector('canvas[role="img"]').getAttribute('aria-hidden') };
  });
  ok('no-webgl: 代わりの絵と注記が出る', st.opacity === '1' && st.alt.length > 0 && st.width === 880 && st.notice && st.canvasHidden === 'true', JSON.stringify(st));
  await ctx.close();
}
// ---- 重い端末：解像度や細部を落としても、止めた絵にしない ----
const moving = async (b, name, init) => {
  const { ctx, page } = await open(b, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, '/', init);
  await ready(page);
  await center(page);
  await page.waitForTimeout(4000); // 最初の 12 フレームの計測が終わるまで
  const a = await tags(page); await page.waitForTimeout(2500);
  const c = await canvasInfo(page);
  info[name] = c;
  ok(`${name}: 動き続ける`, !same(a, await tags(page)), `${c.width}x${c.height}`);
  await ctx.close();
};
await moving(browser, 'weak（コア 2）', { weak: true });
await browser.close();
const soft = await launch(SOFT);
await moving(soft, 'software GL（SwiftShader）', {});
await soft.close();

const failed = checks.filter((c) => !c.pass).length;
const result = { base, mode, date: new Date().toISOString(), total: checks.length, passed: checks.length - failed, failed, info, checks };
if (out) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
  console.log('saved', out);
}
console.log(failed ? `FAILED ${failed}/${checks.length}` : `ALL PASS (${checks.length})`);
process.exit(failed ? 1 : 0);
