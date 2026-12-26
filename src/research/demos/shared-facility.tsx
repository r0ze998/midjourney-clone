'use client';
import { useState } from 'react';
import { Choice, Slider } from '../../components/research/controls';
import { casino, lender, nursery } from '../primitives/composable-facility-interface/examples';
import { isRefusal, type Bundle, type Facility, type Quote, type Receipt, type Refusal, type Thing, type Ticket } from '../primitives/composable-facility-interface/facility';

// composable-facility-interface の図。2 つのゲームから、同じ施設を呼ぶ。
// 使っているのは、部品として配っている facility.ts と examples.ts そのもの。

const things: Record<string, Thing & { name: string }> = {
  bike: { type: 'racer:bike', amount: 1, grade: 0.7, name: 'バイク' },
  chick: { type: 'harvest:chick', amount: 1, grade: 0.3, name: 'ひよこ' },
};
const GAMES = {
  racer: { name: '砂漠のレース', who: 'racer:ken', pledge: 'bike' },
  harvest: { name: '農園', who: 'harvest:mio', pledge: 'chick' },
};
const KINDS = {
  casino: { name: '賭場', action: 'bet', verb: '賭ける', open: () => casino() },
  lender: { name: '闇金', action: 'borrow', verb: '担保を渡して借りる', open: () => lender() },
  nursery: { name: '育て屋', action: 'leave', verb: '預ける', open: () => nursery() },
};
type Game = keyof typeof GAMES;
type Kind = keyof typeof KINDS;
const n = (v: number) => v.toLocaleString('ja-JP');

const bundle = (b: Bundle) => {
  const parts = [
    ...(b.money ? [`${n(b.money)}枚`] : []),
    ...(b.things ?? []).map((t) => `${Object.values(things).find((x) => x.type === t.type)?.name}（強さ${(t.grade ?? 0).toFixed(2)}）`),
  ];
  return parts.length ? parts.join('と') : 'なし';
};
const REFUSED: Record<Refusal['refused'], string> = {
  'unknown-action': 'この施設にはない注文です', 'bad-offer': '条件に合わない注文です', 'vault-short': '最悪の場合の支払いが、金庫の残りを超えます',
  'stale-quote': '見積もりが古くなっています', 'unknown-ticket': 'この引換券はありません', 'not-yet': 'まだ受け取れません', 'too-late': '期限を過ぎました。預けた物は施設に残ります',
};

interface World { facilities: Record<Kind, Facility>; day: number; count: number; tickets: { kind: Kind; game: Game; ticket: Ticket }[]; log: { id: number; text: string }[] }
const start = (): World => ({
  facilities: { casino: KINDS.casino.open(), lender: KINDS.lender.open(), nursery: KINDS.nursery.open() }, day: 1, count: 0, tickets: [], log: [],
});

export default function SharedFacility() {
  // 施設は中に金庫を持つので、作り直さずに持ち続ける。画面の更新は world を差し替えて行う
  const [world, setWorld] = useState(start);
  const [kind, setKind] = useState<Kind>('casino');
  const [game, setGame] = useState<Game>('racer');
  const [money, setMoney] = useState(500);
  const { facilities, day, count, tickets, log } = world, facility = facilities[kind], { vault, name } = { ...facility.describe(), name: KINDS[kind].name };

  const thing = things[GAMES[game].pledge], offered: Thing = { type: thing.type, amount: thing.amount, grade: thing.grade };
  const used = kind !== 'casino' && tickets.some((t) => t.game === game);
  const call = { id: `demo-${count}`, caller: GAMES[game].who, action: KINDS[kind].action, offer: kind === 'casino' ? { money } : { things: [offered] } };
  const quote: Quote | Refusal = facility.quote(call, { now: day });

  const add = (w: World, text: string) => [{ id: w.count, text: `${w.day}日目　${text}` }, ...w.log].slice(0, 6);
  const agree = (roll: number) => {
    if (isRefusal(quote)) return;
    const r = facility.execute(quote, { now: day, roll }) as Receipt;
    setWorld((w) => ({
      ...w, count: w.count + 1, tickets: r.ticket ? [...w.tickets, { kind, game, ticket: r.ticket }] : w.tickets,
      log: add(w, `${GAMES[game].name} → ${name}：渡した${bundle(r.took)}、受け取った${bundle(r.gave)}`),
    }));
  };
  const settle = (t: World['tickets'][number]) => {
    const r = facilities[t.kind].settle(t.ticket, { now: day });
    const done = !isRefusal(r), text = done ? `渡した${bundle(r.took)}、受け取った${bundle(r.gave)}` : REFUSED[r.refused];
    setWorld((w) => ({
      ...w, count: w.count + 1, tickets: done || r.refused === 'too-late' ? w.tickets.filter((x) => x !== t) : w.tickets,
      log: add(w, `${GAMES[t.game].name} → ${KINDS[t.kind].name}：${text}`),
    }));
  };

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Choice legend="呼ぶゲーム" value={game} onChange={setGame} options={(Object.keys(GAMES) as Game[]).map((value) => ({ value, label: GAMES[value].name }))} />
        <Choice legend="使う施設" value={kind} onChange={setKind} options={(Object.keys(KINDS) as Kind[]).map((value) => ({ value, label: KINDS[value].name }))} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
        <p>{day}日目。{name}がいま約束できる額：<b className="font-semibold tabular-nums">{n(vault)}枚</b></p>
        <button type="button" className="research-button" onClick={() => setWorld((w) => ({ ...w, day: w.day + 1 }))}>1日進める</button>
      </div>
      {kind === 'casino' && (
        <div className="mt-3 max-w-[22rem]"><Slider label="賭け金" value={money} min={50} max={500} step={10} show={(v) => `${n(v)}枚`} onChange={setMoney} /></div>
      )}

      <section aria-label="見積もり" className="mt-3 bg-paper-2 p-4">
        <p className="font-semibold">見積もり{!isRefusal(quote) && `：渡すもの${bundle(quote.takes)}`}</p>
        {isRefusal(quote) ? (
          <p aria-live="polite" className="mt-1">
            断られました。{REFUSED[quote.refused]}。
            {quote.most && <button type="button" className="text-link ml-1 cursor-pointer" onClick={() => setMoney(Math.floor(quote.most! / 10) * 10)}>受けられるのは{n(quote.most)}枚まで</button>}
          </p>
        ) : (
          <ul className="mt-1">
            {quote.outcomes.map((o, i) => (
              <li key={i} className="flex gap-4">
                <span className="w-10 shrink-0 text-right tabular-nums">{Math.round(o.p * 100)}%</span>
                <span>
                  {o.later && !o.gives.money ? '引換券を受け取る' : `${bundle(o.gives)}を受け取る`.replace('なしを受け取る', '何も受け取れない')}
                  {o.later && `。${o.later.from > day ? `${o.later.from}日目から` : ''}${o.later.until ? `${o.later.until}日目までに` : ''} ${bundle(o.later.takes)}を渡すと、${bundle(o.later.gives)}が返る`}
                </span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" data-primary className="research-button mt-3" disabled={isRefusal(quote) || used} onClick={() => agree(Math.random())}>
          {used ? `${thing.name}はもう預けています` : `${KINDS[kind].verb}`}
        </button>
      </section>

      {tickets.length > 0 && (
        <ul className="mt-4">
          {tickets.map((t) => (
            <li key={t.ticket.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-rule py-2">
              <span className="text-[0.875rem]">{GAMES[t.game].name}の引換券（{KINDS[t.kind].name}）</span>
              <button type="button" className="research-button" onClick={() => settle(t)}>{bundle(t.ticket.takes)}を渡して受け取る</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 border-t border-rule pt-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">動いたもの</p>
          <button type="button" className="research-button" onClick={() => setWorld(start())}>最初に戻す</button>
        </div>
        <ol aria-live="polite" className="mt-1 text-[0.875rem]">
          {log.length ? log.map((l) => <li key={l.id}>{l.text}</li>) : <li className="text-ink-2">まだありません。見積もりだけでは、金庫は変わりません。</li>}
        </ol>
      </div>
    </div>
  );
}
