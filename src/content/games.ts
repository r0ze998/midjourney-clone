// ゲーム一覧（/games・/en/games）に載せる作品。作品を足すときは、このファイルだけを触る。
//
// 掲載ルール（site.ts と同じ）
// - 根拠を確認できた事実だけを書く（出典はコメント）。紹介文は、作品のページにある持ち主自身の説明から。
// - 受賞・遊ばれた数・評価は載せない。
// - 名前・技術・リンクの名前は日英とも英語。紹介文だけ各言語。

import type { Lang } from './site';

export type GameLink = { kind: 'play' | 'site' | 'source' | 'video' | 'x'; label: Record<Lang, string>; href: string; note: string };

export type Game = {
  id: string;
  name: string;
  year?: string;
  /** 技術・遊べる場所・ジャンル。絞り込みにも使う */
  tags: string[];
  desc?: Record<Lang, string>;
  /** 16:9 の画像（public 配下）。ないときは名前だけの札を出す */
  image?: string;
  imageAlt?: Record<Lang, string>;
  links: GameLink[];
};

const PLAY = { ja: '遊ぶ', en: 'Play' };
const SITE = { ja: '紹介サイト', en: 'Project site' };
const SOURCE = { ja: 'ソースコード', en: 'Source code' };

export const games: Game[] = [
  {
    // 出典：Game Jolt の作品ページ（2026-12-24 に確認）、wylls-site.vercel.app、サイトの Wylls の欄
    id: 'wylls',
    name: 'Wylls',
    year: '2026',
    tags: ['Browser', 'Strategy', 'Solana'],
    desc: {
      ja: 'ブラウザで遊べる、小さなターン制の 4X 戦略ゲーム。6 つの国が一つのヘックスの地図を分け合い、村を育て、兵を鍛え、土地を一マスずつ広げて、AI が率いる 5 つの国と競う。人と AI のエージェントが同じ地図で暮らすオンチェーン版を開発中。',
      en: 'A small, turn-based 4X strategy game that plays in your browser. Six nations share one hex map: build up your village, train troops, claim land tile by tile, and race five rival nations run by the AI. An on-chain version, where humans and AI agents share the map, is in development.',
    },
    image: '/media/games/wylls.webp',
    imageAlt: { ja: 'Wylls のキーアート。ヘックスの地図と 6 人の指導者', en: 'Wylls key art: a hex map and six leaders' },
    links: [
      { kind: 'play', label: PLAY, href: 'https://gamejolt.com/games/wylls/1133737', note: 'Game Jolt' },
      { kind: 'site', label: SITE, href: 'https://wylls-site.vercel.app/', note: 'wylls-site.vercel.app' },
      { kind: 'source', label: SOURCE, href: 'https://github.com/r0ze998/wylls', note: 'GitHub' },
    ],
  },
  {
    // 出典：Spawn の作品ページ（2026-12-24 に公開、ジャンル Strategy・Party Game）。説明は 2026-12-25 の更新（On Your Head）後のもの
    id: 'babel-market',
    name: 'BABEL MARKET',
    year: '2026',
    tags: ['Browser', 'Strategy', 'Party', 'Spawn'],
    desc: {
      ja: '金の上を走ると、頭の上に積み上がる。積むほど一本ごとの値打ちは上がるが、支えるのは難しくなる。急に曲がる、ぶつかる、風にあおられる。それだけで全部崩れる。柱まで運べば確定。嵐のあいだは金庫が倍払う。',
      en: 'Run over gold and it stacks on your head. Every bar is worth more than the last, and harder to keep up: turn too fast, get bumped or catch the wind, and it all comes down. Carry it to the column to bank it. In a storm the vault pays double.',
    },
    image: '/media/games/babel-market.webp',
    imageAlt: { ja: 'BABEL MARKET のキーアート。嵐の海と金の塔', en: 'BABEL MARKET key art: a stormy sea and a tower of gold' },
    links: [{ kind: 'play', label: PLAY, href: 'https://www.spawn.co/@ykkz/babel-market', note: 'Spawn' }],
  },
  {
    // 出典：Spawn の作品ページ（2026-12-24 に公開、ジャンル Deckbuilder・Strategy。説明は作品ページの文）
    id: 'out-of-print',
    name: 'OUT OF PRINT',
    year: '2026',
    tags: ['Browser', 'Deckbuilder', 'Strategy', 'Spawn'],
    desc: {
      ja: '10種のカードを集めて、島を脱出しよう。どのカードも、数には限りがある。',
      en: 'Collect ten kinds of cards and escape the island. Every card is limited in number.',
    },
    image: '/media/games/out-of-print.webp',
    imageAlt: { ja: 'OUT OF PRINT のキーアート。カードの文字のタイトルと南の島々', en: 'OUT OF PRINT key art: a title spelled on cards over tropical islands' },
    links: [{ kind: 'play', label: PLAY, href: 'https://www.spawn.co/@ykkz/out-of-print', note: 'Spawn' }],
  },
  {
    // 出典：Spawn の作品ページ（2026-12-24 に公開、ジャンル Strategy・Sim・Sandbox。説明は作品ページの文）
    id: 'tax-riot',
    name: 'TAX & RIOT',
    year: '2026',
    tags: ['Browser', 'Strategy', 'Sim', 'Sandbox', 'Spawn'],
    desc: {
      ja: '小さな島の新任の大臣になる。大統領は金の像がほしい。お金を刷って金を買い、5 日ごとの注文に応えなければクビ。刷るほどパンも金も高くなり、150 人の島民が自分の計算で働き、売り買いし、飢え、暴動を起こす。筋書きはない。ひとりでも、友だち 3 人まで政府を分け合っても遊べる。',
      en: 'You are the new minister of a tiny island, and the President wants his statue. In gold. Print the money, buy the gold, fill an order every 5 days, or lose your job. Printing makes bread and gold dearer, and 150 islanders work, trade, starve and riot by their own arithmetic. Nothing is scripted. Play alone, or split the government with up to 3 friends.',
    },
    image: '/media/games/tax-riot.webp',
    imageAlt: { ja: 'TAX & RIOT のキーアート。島の広場と官邸', en: 'TAX & RIOT key art: an island square and a government building' },
    links: [{ kind: 'play', label: PLAY, href: 'https://www.spawn.co/@ykkz/tax-riot', note: 'Spawn' }],
  },
  {
    // 出典：作品ページ（earth-2026-2100.vercel.app/vow）の説明と画面の文。ページに「試作」とある。年・技術は未確認
    id: 'earth-2026-2100',
    name: 'EARTH 2026→2100',
    tags: ['Browser', 'Sim', 'Prototype'],
    desc: {
      ja: '全員で一つの地球を生きる、SF の人生シムと予測市場。未来の予言に Karma を賭けて世界を動かす。ただし世界を動かすほど、自分の命が削れる。試作版。',
      en: 'One Earth that everyone lives on together: a sci-fi life sim crossed with a prediction market. Bet your Karma on a prophecy and move the world, but the more you move it, the more of your own life it costs. A prototype.',
    },
    image: '/media/games/earth-2026-2100.webp',
    imageAlt: { ja: 'EARTH 2026→2100 の画面。「世界を、どこへ動かして死ぬか。」と 3 つの予言', en: 'EARTH 2026→2100 screen: a headline and three prophecies to bet on' },
    links: [{ kind: 'play', label: PLAY, href: 'https://earth-2026-2100.vercel.app/vow', note: 'earth-2026-2100.vercel.app' }],
  },
  {
    // 出典：作品ページ（guilty-is-human.vercel.app）のタイトル画面の文。年・技術は未確認
    id: 'guilty-is-human',
    name: 'GUILTY IS HUMAN',
    tags: ['Browser', 'Story'],
    desc: {
      ja: '罪だけが、人間である証になる。音ありでの本編がおすすめ。',
      en: 'Only your sins prove you’re human. The main story is best with sound.',
    },
    image: '/media/games/guilty-is-human.webp',
    imageAlt: { ja: 'GUILTY IS HUMAN のタイトル画面。提灯の下の登場人物たち', en: 'GUILTY IS HUMAN title screen: the cast under paper lanterns' },
    links: [{ kind: 'play', label: PLAY, href: 'https://guilty-is-human.vercel.app', note: 'guilty-is-human.vercel.app' }],
  },
  {
    // 出典：作品ページ（cultural-shrine-village-starknet.netlify.app）の題名と説明。年・技術は未確認
    id: '8000000',
    name: '8000000',
    tags: ['Browser', 'App'],
    desc: {
      ja: '祈ると木が育ち、神社に参拝すると境内がひらける。全国の神社をめぐって、自分の神社を育てるアプリ。',
      en: 'Pray and a tree grows; visit a shrine and your grounds open up. An app for growing your own shrine as you visit shrines across Japan.',
    },
    image: '/media/games/8000000.webp',
    imageAlt: { ja: '8000000 の画面。雪の浮島の上の神社の境内', en: '8000000 screen: shrine grounds on a snowy floating island' },
    links: [{ kind: 'play', label: PLAY, href: 'https://cultural-shrine-village-starknet.netlify.app', note: 'netlify.app' }],
  },
  {
    // 出典：持ち主からのリンク（itch.io）と、持ち主から届いたキービジュアル（紹介文はその中の一文）。年・技術は未確認
    id: 'koma',
    name: 'KOMA',
    tags: ['itch.io'],
    desc: {
      ja: '駒にステッカーを貼って、王冠を捕まえる。',
      en: 'Sticker your pieces. Catch the Crown.',
    },
    image: '/media/games/koma.webp',
    imageAlt: { ja: 'KOMA のキービジュアル。木の盤の上の駒と王冠', en: 'KOMA key art: pieces and a crown on a wooden board' },
    links: [{ kind: 'play', label: PLAY, href: 'https://r0ze998.itch.io/koma', note: 'itch.io' }],
  },
  {
    // 出典：以前このサイトに載せていた文面（コミット 63c96d3 で外したもの）、作品ページ
    id: '0xark',
    name: '0xARK',
    year: '2026',
    tags: ['Browser', 'Card battle', 'Solana'],
    desc: {
      ja: '1対1のカード対戦。手札を暗号学的に封をしてから公開し、カードごとの戦績がチェーン上に残る。Solana の devnet で動く試験版。',
      en: 'One-on-one card battles. Hands are sealed cryptographically before reveal, and each card keeps its record on-chain. A test version on Solana devnet.',
    },
    image: '/media/games/0xark.webp',
    imageAlt: { ja: '0xARK の画面。3 枚のカードと対戦の入口', en: '0xARK screen: three cards and the arena entrance' },
    links: [
      { kind: 'play', label: PLAY, href: 'https://r0ze998.github.io/0xark/', note: 'r0ze998.github.io' },
      { kind: 'source', label: SOURCE, href: 'https://github.com/r0ze998/0xark', note: 'GitHub' },
    ],
  },
  {
    // 出典：以前このサイトに載せていた文面（0xciv/README.md、dojoengine/game-jams PR #270。受賞なし）
    id: '0xciv',
    name: '0xCIV',
    year: '2026',
    tags: ['Browser', 'Strategy', 'Starknet', 'Dojo', 'Game jam'],
    desc: {
      ja: 'AIエージェントが文明を率いる小さな戦略ゲーム。Dojo Game Jam VIII の参加作。',
      en: 'A small strategy game where AI agents lead civilizations. An entry to Dojo Game Jam VIII.',
    },
    image: '/media/games/0xciv.webp',
    imageAlt: { ja: '0xCIV のタイトル画面', en: '0xCIV title screen' },
    links: [
      { kind: 'play', label: PLAY, href: 'https://r0ze998.github.io/0xciv/', note: 'r0ze998.github.io' },
      { kind: 'source', label: SOURCE, href: 'https://github.com/r0ze998/0xciv', note: 'GitHub' },
    ],
  },
];

/** 絞り込みの札（作品の多い順） */
export function allTags(list: Game[] = games): string[] {
  const n = new Map<string, number>();
  for (const g of list) for (const t of g.tags) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}
