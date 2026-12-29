# 株式会社雪風 コーポレートサイト

https://www.yukikaze.games — [Next.js](https://nextjs.org) (App Router) + [Tailwind CSS v4](https://tailwindcss.com)。日本語（`/`）と英語（`/en`）。

## 開発

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm test
npm run build
```

## 掲載情報の更新

文言・リンク・プロジェクトの状態は、すべて `src/content/site.ts` にあります。

- `ja` と `en` は同じ構成です。片方だけを更新しないでください。
- 根拠を確認できた事実だけを載せ、出典はコメントに残します。受賞・調達・ユーザー数・公開日は、根拠がない限り載せません。
- 事実の分類と、刷新時の判断は `docs/redesign-2026-10.md` にまとめています。

## 研究の置き場（/research）

ゲーム開発で使える研究とツールの置き場です。実験ログ・部品・ゲーム設計・記事まとめの棚があります。`src/content/research/` に MDX を 1 つ置くと、一覧・記事のページ・`.md`・`/llms.txt`・`/llms-full.txt`・サイトマップに自動で載ります。部品なら `/r/<名前>.json` と MCP にも載ります。

### 実験ログを 1 本足す

1. `src/content/research/logs/` に `<英小文字・数字・ハイフン>.mdx` を置く（ファイル名が URL になる）。
2. 先頭の `---` の間に `title` `date` `lang` `tags` `summary`（図があれば `demo`）を書き、その下に本文を書く。
3. `npm run dev` で `/research/logs` を開いて確かめ、コミットして公開する。

```mdx
---
title: "CONTRACT BLOCK 経済実験 #02：題名"
date: 2027-01-15
lang: ja
tags: [ゲーム経済, シミュレーション]
summary: 一覧・検索結果・llms.txt に出る要約。
demo: insurance-casino
---

本文。図は好きな場所に置けます。

<Demo name="insurance-casino">図を動かせない人と AI のための説明。</Demo>
```

書き間違いがあると、ファイル名と直し方を出してビルドが止まります。

- **題名など**：` #` や `: ` を含む文は `"…"` で囲む（囲まないと、YAML ではそこから後ろが消えたり、読めなくなったりする）。
- **言語**：`lang: ja` は `/research/…`、`lang: en` は `/en/research/…` に出る。どちらの一覧にも全部の記事が並ぶ。日本語の記事に `en: { title: "…", summary: "…" }` を足すと、英語の一覧にはそれが出る。
- **図**：`src/research/demos/<名前>.tsx` に React の部品を置き（`'use client'` と `export default`）、本文に `<Demo name="<名前>">` と書く。frontmatter の `demo` だけを書いて本文に置かなければ、記事の先頭に出る。つまみやボタンは `src/components/research/controls.tsx` にある。
- **`.mdx` と `.md`**：図を置くなら `.mdx`。`.mdx` の本文では `<` と `{` が特別な字になるので、そのまま書きたいときは `` ` `` で囲むか、`.md` で置く。

### 部品を足す

`primitives/` に置き、`kind`（`item` / `facility` / `rule`）と `version`（`0.1.0` の形）を足します。0.1 の部品は、一覧・記事・レジストリで「0.1 下書き / Draft」と出ます。配るコードは、本文のコード枠に `file="入れる先"` と書きます。

````mdx
```ts file="lib/flat-tax/tax.ts"
export const tax = (amount: number) => Math.ceil(amount * 0.1);
```
````

`src="primitives/flat-tax/tax.ts"` も書くと、`src/research/` の実物のファイルが入ります（中身を書き写さなくてよく、型検査とテストを通せる）。

### ゲーム設計の記事を足す

`design/` に置きます。実験ログと同じ frontmatter です。日本語と英語の両方を出すときは、言語ごとにファイルを分けます。

### 記事まとめを足す

`notes/` に置き、`source`（一次資料の URL）と `checked`（確かめた日）を足します。

### AI エージェント用の口

| URL | 中身 |
|---|---|
| `/llms.txt`・`/llms-full.txt` | 目次と、全文 |
| `/research/….md` | そのページの Markdown。`Accept: text/markdown` で同じ URL を呼んでも返る |
| `/r/registry.json`・`/r/<名前>.json` | shadcn 形式の部品。`npx shadcn@latest add <URL>` で入る |
| `/skills/yukikaze-composable-games/SKILL.md` | 開発 AI 用のスキル。`npx skills add https://www.yukikaze.games` で入る |
| `/api/mcp` | MCP（`list_primitives`・`get_primitive`） |

動いているサーバーに向けて、全部の口と図の操作を確かめるには：

```bash
npm run build && npm run start -- -p 3211
CHROME_PATH=/path/to/chrome node scripts/research-qa.mjs http://localhost:3211
```

### 利用条件

ページ上のライセンス表示は、持ち主が確認するまで外しています。リポジトリの `src/research/LICENSE` はそのまま残しています。

## 構成

```
src/
├── app/
│   ├── (ja)/ , (en)/en/   # 言語ごとのルートレイアウトとページ（1 時間ごとに作り直す）
│   ├── llms.txt, llms-full.txt, md/, r/, api/mcp/  # 研究の置き場の、AI 用の口
│   ├── research.css, researchTheme.ts              # 研究の置き場だけの見た目と、明暗の切り替え
│   ├── global-not-found.tsx, robots.ts, sitemap.ts
│   ├── fonts.ts           # Zen Old Mincho / Geist Mono（本文は端末の書体）
│   └── globals.css        # 色・書体のトークン
├── model/                 # Wylls の世界の模型（描画以外は純粋な関数）
│   ├── hex.ts  world.ts  state.ts  timeline.ts  tiers.ts  store.ts  globe.ts
├── model3d/               # three.js の組み立て・視点・計器（後から読み込む）
│   ├── world3d.ts  props.ts  camera.ts  console.ts  globe3d.ts
├── components/
│   ├── HomePage.tsx       # ページの構成（各セクションに data-scene）
│   ├── WorldStage.tsx     # 画面に固定した模型。スクロールで場面が移る
│   ├── ModelControls.tsx  # スライダー・層のボタン・読み値・自動ツアーのカーソル
│   ├── Rain.tsx           # 背景の文字の雨
│   ├── WorldGlobe.tsx     # 社名の項の球体（6 集落と物流）
│   ├── ScreenFrame.tsx    # Wylls の画面を収める窓
│   ├── CartVideo.tsx, ExternalLink.tsx
│   └── research/          # 研究の置き場のページと、図の操作の部品
├── lib/research/          # 記事の読み取り口（content.ts）と、各出口の組み立て
├── research/              # 模型（sims）・部品の実物（primitives）・図（demos）
├── content/
│   ├── site.ts            # 掲載情報（ja / en）と模型の中の英語表示
│   └── research/          # 記事（logs / primitives / design / notes）
film/                      # X 投稿用の映像の台本と音（teardown の sfx）
public/
├── skills/                # AI に読ませるスキル
├── media/                 # 模型から書き出した映像、模型の止めた絵
└── og/                    # OG画像
```

模型の考え方と計測は `docs/redesign-2026-11.md`。

## 映像の書き出し（X 投稿用）

`?capture` を付けて開くと、ページは自分では動かず、`window.__ykCapture.render(t)`（ツアーの t 秒の 1 コマ）と `window.__ykRain.step(dt)` を外から呼べるようになります。Playwright で 1 コマずつ撮って ffmpeg に渡します。

```bash
npx jiti film/timeline.mts > film/timeline.json         # 台本と、荷の到着・AIの判断の時刻
python ~/.claude/skills/teardown/run_sfx.py film/score.py # 音 → film/out/score.wav（-14 LUFS）
```

## スクリーンショット

```bash
npm run build && npm run start -- -p 3210
CHROME_PATH=/path/to/chrome node scripts/screenshot.mjs http://localhost:3210/ /tmp/yk-shots
```

ヘッドレスで WebGL を動かすには Chrome に `--use-gl=angle --use-angle=swiftshader` を渡します（スクリプト内で設定済み）。
