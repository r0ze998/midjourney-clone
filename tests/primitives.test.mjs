import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import { annotate, checkItem, importItem, onScale, stackable, TRAITS } from '../src/research/primitives/composable-item-schema/item.ts';
import { casino, lender, nursery } from '../src/research/primitives/composable-facility-interface/examples.ts';
import { checkFacility, openFacility } from '../src/research/primitives/composable-facility-interface/facility.ts';

const schema = JSON.parse(readFileSync(new URL('../src/research/primitives/composable-item-schema/item-0.1.schema.json', import.meta.url), 'utf8'));
const valid = new Ajv().compile(schema);
const apple = {
  spec: 'yukikaze.item/0.1', id: 'harvest:apple-0042', type: 'harvest:apple', name: '蜜りんご',
  amount: 3, traits: ['food', 'fuel'], grade: 0.6, ext: { harvest: { sweetness: 14 } },
};

test('JSON Schema と checkItem は、同じ物を通し、同じ物を断る', () => {
  const good = [apple, { ...apple, ext: undefined }, { ...apple, image: 'https://example.com/a.png' }, { ...apple, grade: 0 }, { ...apple, grade: 1, amount: 1 }, { ...apple, ext: {} }];
  const bad = [
    null, 'apple', [], {}, { ...apple, spec: 'yukikaze.item/9' }, { ...apple, id: 'apple' }, { ...apple, id: 'Harvest:apple' }, { ...apple, type: 'harvest:' },
    { ...apple, id: `harvest:${'a'.repeat(130)}` }, { ...apple, name: '' }, { ...apple, name: 'あ'.repeat(81) }, { ...apple, amount: 0 }, { ...apple, amount: 1.5 }, { ...apple, amount: '3' },
    { ...apple, traits: [] }, { ...apple, traits: ['food', 'food'] }, { ...apple, traits: ['magic'] }, { ...apple, traits: 'food' }, { ...apple, grade: 1.01 }, { ...apple, grade: -0.1 },
    { ...apple, image: 'http://example.com/a.png' }, { ...apple, ext: [] }, { ...apple, ext: { 'Not a game': 1 } }, { ...apple, attack: 12 },
  ];
  // JSON に undefined はないので、送ったときの形にしてから比べる
  const wire = (x) => JSON.parse(JSON.stringify(x));
  for (const x of good) { assert.deepEqual(checkItem(wire(x)), []); assert.ok(valid(wire(x)), JSON.stringify(valid.errors)); }
  for (const x of bad) { assert.notDeepEqual(checkItem(wire(x)), [], JSON.stringify(x)); assert.equal(valid(wire(x)), false, JSON.stringify(x)); }
  assert.deepEqual(schema.properties.traits.items.enum, [...TRAITS]);
});

test('持ち込みは、最も大事な役割から探し、分からない物も捨てない', () => {
  const rules = [{ trait: 'fuel', make: (i) => ({ laps: onScale(i.grade, 1, 5) }) }, { trait: 'food', make: (i) => ({ heal: onScale(i.grade, 10, 60) }) }];
  const before = structuredClone(apple), got = importItem(apple, rules);
  assert.deepEqual([got.as, got.use], ['food', { heal: 40 }]);
  assert.deepEqual(got.item, before, '元のアイテムは変わらない');
  assert.deepEqual(importItem(apple, [{ trait: 'weapon', make: () => 1 }]), { item: apple, as: null, use: null });
  assert.throws(() => importItem({ ...apple, amount: 0 }, rules), /amount/);
});

test('ほかのゲームのデータは残り、まったく同じ物だけが重なる', () => {
  const noted = annotate(apple, 'racer', { used: 1 });
  assert.deepEqual(noted.ext, { harvest: { sweetness: 14 }, racer: { used: 1 } });
  assert.deepEqual(checkItem(noted), []);
  assert.ok(stackable(apple, { ...apple, id: 'harvest:apple-0099', amount: 9 }));
  assert.ok(stackable({ ...apple, ext: { a: 1, b: 2 } }, { ...apple, ext: { b: 2, a: 1 } }));
  assert.equal(stackable(apple, { ...apple, grade: 0.7 }), false);
  assert.equal(stackable(apple, noted), false);
});

const call = (action, offer, id = 'c1') => ({ id, caller: 'racer:ken', action, offer });
const bike = { type: 'racer:bike', amount: 1, grade: 0.7 };
const chick = { ...apple, id: 'harvest:chick-7', type: 'harvest:chick', name: 'ひよこ', amount: 1, traits: ['creature'], grade: 0.3 };

test('見本の 3 つの施設は、規則をすべて守る', () => {
  assert.deepEqual(checkFacility(() => casino(), [50, 77, 500].map((money) => call('bet', { money }))), []);
  assert.deepEqual(checkFacility(() => lender(), [call('borrow', { things: [bike] })], 10), []);
  assert.deepEqual(checkFacility(() => nursery(), [call('leave', { things: [chick] })], 10), []);
});

test('規則を破る施設は、破った規則の番号つきで見つかる', () => {
  const calls = [call('bet', { money: 500 })];
  const twist = (change) => () => { const f = casino(); return { ...f, ...change(f) }; };
  const numbers = (open, list = calls) => checkFacility(open, list).map((r) => r[0]);
  let asked = 0;
  assert.ok(numbers(twist((f) => ({ quote: (c, e) => ({ ...f.quote(c, e), nonce: asked++ }) }))).includes('1'));
  assert.ok(numbers(twist((f) => ({ quote: (c, e) => { const q = f.quote(c, e); return { ...q, outcomes: q.outcomes.slice(0, 1) }; } }))).includes('2'));
  assert.ok(numbers(twist((f) => ({ describe: () => ({ ...f.describe(), vault: 100 }) }))).includes('3'), '看板より金庫が小さい');
  assert.ok(numbers(twist((f) => ({ execute: (q, e) => f.execute(q, { ...e, roll: 0.99 }) }))).includes('4'), 'いつも負けにする');
  assert.ok(numbers(twist((f) => { let paid = 0; return { execute: (q, e) => { paid++; return f.execute(q, e); }, describe: () => ({ ...f.describe(), vault: f.describe().vault - paid }) }; })).includes('5'));
  assert.ok(numbers(twist((f) => { let n = 0; return { execute: (q, e) => { const c = { ...q.call, id: `x${n++}` }; return { ...f.execute(f.quote(c, e), e), call: q.call.id, n }; } }; }), [call('bet', { money: 50 })]).includes('6'), '同じ番号で 2 回動く');
  assert.ok(checkFacility(() => { const f = nursery(); return { ...f, settle: (t) => ({ call: t.id, took: t.takes, gave: t.gives }) }; }, [call('leave', { things: [chick] })]).some((r) => r[0] === '7'), '早すぎる受け取り');
  assert.deepEqual(checkFacility(() => casino(), [call('steal', {})]), ['Nothing was checked: every call was refused']);
});

test('賭場は最悪の支払いが金庫を超えると断り、受けられる額を返す', () => {
  const f = casino(950), win = { now: 0, roll: 0 };
  const paid = f.execute(f.quote(call('bet', { money: 500 }, 'a'), win), win);
  assert.deepEqual([paid.gave.money, f.describe().vault], [1300, 150]);
  const no = f.quote(call('bet', { money: 500 }, 'b'), win);
  assert.deepEqual([no.refused, no.most], ['vault-short', 94]);
  assert.equal(f.quote(call('bet', { money: no.most }, 'b'), win).outcomes[0].gives.money, 244);
  assert.equal(f.quote(call('bet', { money: no.most + 1 }, 'b'), win).refused, 'vault-short');
  assert.equal(casino(20).quote(call('bet', { money: 500 }), win).most, undefined, '最低の賭けも払えないときは、額を示さない');
});

test('申し出や見積もりをごまかしても通らない', () => {
  const f = casino(), env = { now: 0, roll: 0.9 };
  for (const offer of [{ money: -500 }, { money: 99.5 }, {}, { money: 501 }]) assert.equal(f.quote(call('bet', offer), env).refused, 'bad-offer');
  for (const action of ['constructor', '__proto__', 'borrow']) assert.equal(f.quote(call(action, { money: 100 }), env).refused, 'unknown-action');
  const q = f.quote(call('bet', { money: 100 }), env), forged = structuredClone(q);
  forged.outcomes[1].gives = { money: 900 };
  assert.equal(f.execute(forged, env).refused, 'stale-quote');
  assert.equal(f.execute(q, { ...env, now: 1 }).refused, 'stale-quote', '時刻が進んだ見積もりは使えない');
  assert.equal(f.describe().vault, 950, '断ったら何も動かない');
});

test('担保は返済期限を過ぎると施設に残り、預けた生き物は中身ごと育って返る', () => {
  const f = lender(), t = f.execute(f.quote(call('borrow', { things: [bike] }), { now: 0 }), { now: 0, roll: 0 });
  assert.equal(f.describe().vault, 700);
  assert.equal(f.settle(t.ticket, { now: 4 }).refused, 'too-late');
  assert.equal(f.describe().vault, 700);
  const g = nursery(), u = g.execute(g.quote(call('leave', { things: [chick] }), { now: 5 }), { now: 5, roll: 0 });
  assert.equal(g.settle(u.ticket, { now: 6 }).refused, 'not-yet');
  assert.deepEqual(g.settle(u.ticket, { now: 7 }).gave.things, [{ ...chick, grade: 0.5 }]);
  assert.deepEqual(checkItem(g.settle(u.ticket, { now: 9 }).gave.things[0]), []);
});

test('あとで払う約束は、その場で金庫から取り分ける', () => {
  const bank = () => openFacility({ name: 'Bank', currency: 'credit', vault: 100, actions: { save: { needs: 'money', plan: ({ money = 0 }, now) => ({ takes: { money }, outcomes: [{ p: 1, gives: {}, later: { from: now + 1, until: null, takes: {}, gives: { money: money + 60 } } }] }) } } });
  assert.deepEqual(checkFacility(bank, [call('save', { money: 500 })]), []);
  const f = bank(), env = { now: 0, roll: 0 };
  f.execute(f.quote(call('save', { money: 500 }, 'a'), env), env);
  assert.equal(f.describe().vault, 40);
  assert.equal(f.quote(call('save', { money: 500 }, 'b'), env).refused, 'vault-short');
});
