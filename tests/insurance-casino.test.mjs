import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GAME, PROTOTYPE, TOWN, TOWNS, deal, run, survey } from '../src/research/sims/insurance-casino.ts';

// ログ #01 の数字を、模型から計算し直して照合する。模型や設定を変えて数字が動いたら、ここで気づく。

const article = readFileSync(new URL('../src/content/research/logs/contract-block-01-insurance-casino.mdx', import.meta.url), 'utf8');
const says = (text) => assert.ok(article.includes(text), `記事に「${text}」がありません`);
const percent = (v) => `${Math.round(v * 100)}%`;
const n = (v) => v.toLocaleString('ja-JP');
const signed = (v) => (v > 0 ? '+' : '−') + n(Math.abs(v));
const at = (change) => survey({ ...PROTOTYPE, ...change });

test('同じ種なら、同じ街になる', () => {
  assert.deepEqual(run(PROTOTYPE, 7), run(PROTOTYPE, 7));
  assert.notDeepEqual(run(PROTOTYPE, 7), run(PROTOTYPE, 8));
});

test('1 回の取引の表', () => {
  const { guest, insurer } = deal(PROTOTYPE);
  says(`| 客 | ${signed(guest.lose)} | ${signed(guest.win)} | ${signed(guest.mean)} |`);
  says(`| 保険屋 | ${signed(insurer.lose)} | ${signed(insurer.win)} | ${signed(insurer.mean)} |`);
  assert.ok(guest.lose > 0 && guest.win > 0, '勝っても負けても得をする');
  assert.ok(GAME.max * PROTOTYPE.rate > PROTOTYPE.vault, '最初の負けで金庫が足りない');
  const wide = GAME.max * PROTOTYPE.widen, prize = wide * (GAME.times - 1);
  assert.deepEqual([wide, prize], [900, 1440]);
  assert.ok(prize > GAME.house && prize - GAME.cap < GAME.house, '保険があれば耐え、なければ払えない');
});

test('結果の表', () => {
  const row = (name, change) => {
    const s = at(change);
    says(`| ${name} | ${change.insurer === false ? '—' : percent(s.insurer)} | ${percent(s.leaning)} | ${percent(s.others)} | ${s.broken.toFixed(1)} |`);
    return s;
  };
  const priced = { priced: true }, solvent = { solvent: true }, failed = { lean: 'failed' }, balance = { lean: 'balance' };
  const none = row('保険なし', { insurer: false }), proto = row('試作の数値', {}), narrow = row('上限だけ広げない', { widen: 1 });
  row('ア：掛け金を見込みに合わせる', priced);
  const promise = row('イ：払い切れる額しか約束しない', solvent), back = row('ウ：保険屋が破産したら上限を戻す', failed);
  row('ウ′：上限を保険屋の残高に合わせる', balance);
  const clash = row('イとウ', { ...solvent, ...failed }), best = row('イとウ′', { ...solvent, ...balance });
  row('アとイとウ′', { ...priced, ...solvent, ...balance });

  assert.equal(proto.insurer, 1);
  const first = Array.from({ length: TOWNS }, (_, i) => run(PROTOTYPE, i + 1)).filter((t) => t.insurer.failed === 1).length;
  says(`そのうち${first}の街では初日`);
  assert.ok(Math.abs(narrow.leaning - none.leaning) < 0.01, '上限を広げなければ、保険のない街と変わらない');
  assert.equal(clash.leaning, promise.leaning, 'イと一緒だと、ウは一度も働かない');
  assert.ok(back.leaning < clash.leaning && best.leaning < clash.leaning);
  says(`150人のうち平均${Math.round(best.refused)}人`);
  assert.equal(GAME.days * (TOWN.combo + TOWN.roller + TOWN.casual), 150);
});

test('金庫を厚くしても、遅れるだけ', () => {
  for (const vault of [2000, 5000, 10000, 20000]) {
    const s = at({ vault });
    assert.equal(s.insurer, 1, `金庫 ${vault} でも、${TOWNS} の街すべてで破産する`);
    says(`${n(vault)}${vault === 2000 ? 'にすると平均' : 'で'}${s.day.toFixed(1)}日目`);
  }
});

test('仮定を 15 通りに変えても、3 つの結論は同じ', () => {
  const variations = [
    { roller: 0 }, { roller: 2 }, { roller: 4 }, { casual: 2 }, { casual: 12 }, { small: 50 }, { small: 200 }, { combo: 0 }, { combo: 6 },
    { casinos: 6 }, { casinos: 16 }, { leaning: 2 }, { house: 1500 }, { house: 3000 }, { days: 30 },
  ];
  assert.equal(variations.length, 15);
  const original = [{ ...TOWN }, { ...GAME }];
  try {
    for (const change of variations) {
      for (const [k, v] of Object.entries(change)) (k in TOWN ? TOWN : GAME)[k] = v;
      const label = JSON.stringify(change), leaning = (c) => at(c).leaning;
      const none = leaning({ insurer: false }), back = leaning({ lean: 'failed' }), clash = leaning({ solvent: true, lean: 'failed' });
      assert.ok(leaning({}) > none, `${label}: 試作の数値は、保険のない街より悪い`);
      assert.ok(clash > back, `${label}: イとウは、ウだけより悪い`);
      assert.ok(leaning({ solvent: true, lean: 'balance' }) < clash, `${label}: イとウ′は、イとウよりよい`);
      if (change.roller === 0) assert.equal(back, leaning({}), '上限まで賭ける客がいない街では、ウは効かない');
      Object.assign(TOWN, original[0]);
      Object.assign(GAME, original[1]);
    }
  } finally {
    Object.assign(TOWN, original[0]);
    Object.assign(GAME, original[1]);
  }
});
