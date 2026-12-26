'use client';
import { useDeferredValue, useId, useMemo, useState, type CSSProperties } from 'react';
import { Check, Choice, Slider } from '../../components/research/controls';
import { GAME, PROTOTYPE, TOWN, TOWNS, deal, run, serving, survey, type Rules, type Town } from '../sims/insurance-casino';

// ログ #01 の図。つまみを動かすと、1000 の街をその場で回し直す。計算は sims/insurance-casino.ts。

const VAULTS = [420, 1000, 2000, 5000, 10000, 20000];
const GUESTS = TOWN.combo + TOWN.roller + TOWN.casual;
const n = (v: number) => Math.round(v).toLocaleString('ja-JP');
const signed = (v: number) => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '±') + n(Math.abs(v));
const percent = (v: number) => (v > 0 && v < 0.005 ? '1%未満' : `${Math.round(v * 100)}%`);

function Bar({ label, note, value, base, color }: { label: string; note: string; value: number; base?: number; color: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 leading-snug">
        <span className="flex flex-wrap items-baseline gap-x-2">{label}<span className="text-[0.75rem] text-ink-3">{note}</span></span>
        <b className="shrink-0 font-semibold tabular-nums">{percent(value)}</b>
      </div>
      <div className="relative mt-1 h-3 bg-paper-2 sm:h-3.5">
        <div className="h-full rounded-r-[4px]" style={{ width: `${value * 100}%`, background: color }} />
        {base !== undefined && <div className="absolute -inset-y-1 border-l-2 border-dashed border-ink" style={{ left: `${base * 100}%` }} />}
      </div>
    </div>
  );
}

const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="border-t border-rule pt-2">
    <dt className="text-[0.8125rem] text-ink-2">{label}</dt>
    <dd className="text-[1.25rem] font-semibold leading-snug">{value}</dd>
  </div>
);

/** 1 つの街の 15 日。店ごとの残高を線で描き、選んだ日の額を右に出す */
function OneTown({ rules, seed }: { rules: Rules; seed: number }) {
  const [day, setDay] = useState(GAME.days);
  const slider = useId();
  const { town, cash } = useMemo(() => {
    const now = (t: Town) => [t.insurer, ...t.casinos].map((s) => s.cash);
    const rows: number[][] = [];
    const end = run(rules, seed, (t) => rows.push(now(t)));
    const first = [rules.vault, ...end.casinos.map(() => GAME.house)];
    // 全部の賭場が倒れたら街は止まるので、残りの日は最後の額のままにする
    while (rows.length < GAME.days * GUESTS) rows.push(now(end));
    return { town: end, cash: [first, ...rows] };
  }, [rules, seed]);

  const top = Math.max(...cash.flatMap((row) => row.slice(1))), last = cash.length - 1;
  const shops = [
    { name: '保険屋', shop: town.insurer, color: 'var(--color-human)', top: Math.max(...cash.map((r) => r[0])) },
    ...town.casinos.map((shop, i) => ({
      name: `賭場 ${i + 1}`, shop, color: shop.leaning ? 'var(--color-ai)' : 'var(--color-ink-3)', top,
    })),
  ];
  // 店の名前・線・額の 3 列。日のつまみも同じ列に置き、つまみの位置と縦の線をそろえる
  const row = 'grid grid-cols-[3.75rem_minmax(0,1fr)_6rem] items-center gap-3 text-[0.8125rem]';
  const when = day ? `${day}日目` : '始まり';
  return (
    <div className="mt-3">
      <ul
        onPointerMove={(e) => {
          // マウスを動かしたときだけ。ページを送って図がマウスの下に来ても、選んだ日は変えない
          if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return;
          const box = e.currentTarget.querySelector('svg')!.getBoundingClientRect();
          setDay(Math.min(GAME.days, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * GAME.days))));
        }}
      >
        {shops.map(({ name, shop, color, top: high }, i) => {
          const at = cash[day * GUESTS][i], fell = shop.failed > 0 && shop.failed <= day;
          return (
            <li key={name} className={`${row} border-t border-rule`}>
              <span>{name}</span>
              <svg viewBox={`0 0 ${last} 100`} preserveAspectRatio="none" className="h-8 w-full overflow-visible" aria-hidden="true">
                <line x1={day * GUESTS} x2={day * GUESTS} y1="0" y2="100" stroke="var(--color-ink-3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <path
                  d={`M${cash.map((r, x) => `${x} ${96 - (r[i] / high) * 90}`).join('L')}`}
                  fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
                />
              </svg>
              <span className={`text-right tabular-nums ${fell ? 'text-ink-2' : ''}`}>
                {fell ? `${shop.failed}日目に破産` : day === GAME.days && i > 0 && !serving(shop) ? '受けられない' : n(at)}
              </span>
            </li>
          );
        })}
      </ul>
      <div className={`${row} border-t border-rule`}>
        <label htmlFor={slider}>見る日</label>
        {/* 丸の中心が線の端に届くよう、左右に半分ずつはみ出させる */}
        <input
          id={slider} type="range" className="slider -mx-2 !w-[calc(100%+1rem)]" min={0} max={GAME.days} value={day} aria-valuetext={when}
          style={{ '--fill': `${(day / GAME.days) * 100}%` } as CSSProperties} onChange={(e) => setDay(Number(e.target.value))}
        />
        <output htmlFor={slider} className="text-right tabular-nums">{when}</output>
      </div>
    </div>
  );
}

export default function InsuranceCasino() {
  const [rules, setRules] = useState(PROTOTYPE);
  const [seed, setSeed] = useState(1);
  const table = useId();
  const set = (change: Partial<Rules>) => setRules((r) => ({ ...r, ...change }));

  // つまみの動きを先に描き、街の計算はそのあとに回す
  const shown = useDeferredValue(rules);
  const base = useMemo(() => survey({ ...PROTOTYPE, insurer: false }), []);
  const result = useMemo(() => survey(shown), [shown]);
  const none = (base.leaning * TOWN.leaning + base.others * (TOWN.casinos - TOWN.leaning)) / TOWN.casinos;
  const { guest, insurer } = deal(shown);
  const bankrupt = Math.round(result.insurer * TOWNS);

  return (
    <div>
      <div>
        {/* 結果。スマホでは操作より上に留め、つまみを動かしながら見えるようにする */}
        <div className="sticky top-14 z-10 -mx-5 -mt-5 grid gap-2.5 rounded-t-[8px] border-b border-rule bg-card px-5 pb-4 pt-4 sm:static sm:gap-3 lg:pt-5">
          <Bar label="保険屋" note="破産した街" value={result.insurer} color="var(--color-human)" />
          <Bar label="保険つきの賭場" note="客を受けられない" value={result.leaning} base={none} color="var(--color-ai)" />
          <Bar label="ほかの賭場" note="客を受けられない" value={result.others} base={none} color="var(--color-ink-3)" />
          <p className="flex items-center gap-2 text-[0.75rem] leading-snug text-ink-2">
            <span aria-hidden="true" className="h-4 border-l-2 border-dashed border-ink" />
            保険のない街では、どの賭場も{percent(none)}
          </p>
        </div>

        <div className="mt-3 grid gap-x-8 gap-y-1 sm:grid-cols-2">
          <Slider label="補償率（損の何%を払うか）" value={Math.round(rules.rate * 100)} min={0} max={150} step={5} show={(v) => `${v}%`} onChange={(v) => set({ rate: v / 100 })} />
          <Slider label="掛け金" value={rules.premium} min={0} max={400} step={10} disabled={rules.priced} show={(v) => (rules.priced ? '見込みに合わせる' : n(v))} onChange={(premium) => set({ premium })} />
          <Slider label="保険屋の金庫" value={VAULTS.indexOf(rules.vault)} min={0} max={VAULTS.length - 1} show={(i) => n(VAULTS[i])} onChange={(i) => set({ vault: VAULTS[i] })} />
          <Slider label="保険つきの賭場が広げる上限" value={rules.widen} min={1} max={2} step={0.1} show={(v) => `${v.toFixed(1)}倍`} onChange={(widen) => set({ widen })} />
        </div>
        <div className="mt-2 border-t border-rule pt-2">
          <Check label="直し方ア：掛け金を、払う見込みの1.1倍にする" checked={rules.priced} onChange={(priced) => set({ priced })} />
          <Check label="直し方イ：どの店も、いま払い切れる額しか約束しない" checked={rules.solvent} onChange={(solvent) => set({ solvent })} />
          <div className="mt-1.5">
            <Choice
              legend="直し方ウ：広げた上限を、いつ戻すか" value={rules.lean} onChange={(lean) => set({ lean })}
              options={[
                { value: 'never', label: '戻さない（試作）' },
                { value: 'failed', label: 'ウ：保険屋が破産したら' },
                { value: 'balance', label: 'ウ′：保険屋の残高に合わせる' },
              ]}
            />
          </div>
          <button type="button" className="research-button mt-3" onClick={() => setRules(PROTOTYPE)}>試作の数値に戻す</button>
        </div>
      </div>

      <div className="mt-5 border-t border-rule pt-4">
        <p aria-live="polite">
          {bankrupt === 0 ? '保険屋は、どの街でも破産しませんでした。'
            : `保険屋は${n(TOWNS)}の街のうち${n(bankrupt)}の街で破産しました（平均${result.day.toFixed(1)}日目）。`}
          保険つきの賭場の{percent(result.leaning)}は、15日目に客を受けられません。
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <Tile label="客：負けたとき" value={signed(guest.lose)} />
          <Tile label="客：1回の平均" value={signed(guest.mean)} />
          <Tile label="保険屋：1回の平均" value={signed(insurer.mean)} />
          <Tile label="破られた約束" value={`1街に${result.broken.toFixed(1)}回`} />
        </dl>
      </div>

      <div className="mt-6 border-t border-rule pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">1つの街の15日（街{seed}）</p>
          <button type="button" className="research-button" onClick={() => setSeed((s) => (s % TOWNS) + 1)}>別の街を見る</button>
        </div>
        <p className="mt-1 text-[0.8125rem] text-ink-2">線は店の残高です。賭場の線の高さは、8軒で同じ物差しです。</p>
        <ul className="mt-1 flex flex-wrap gap-x-5 text-[0.8125rem] text-ink-2">
          {[['保険屋', 'bg-human'], ['保険つきの賭場', 'bg-ai'], ['ほかの賭場', 'bg-ink-3']].map(([name, color]) => (
            <li key={name} className="flex items-center gap-2 whitespace-nowrap"><span className={`h-0.5 w-4 ${color}`} />{name}</li>
          ))}
        </ul>
        <OneTown rules={shown} seed={seed} />
      </div>

      <details className="fold mt-5">
        <summary id={table}>数値を表で見る</summary>
        <div className="table-scroll" tabIndex={0}>
          <table aria-labelledby={table}>
            <thead><tr><th scope="col">{n(TOWNS)}の街の結果</th><th scope="col" style={{ textAlign: 'right' }}>今の設定</th><th scope="col" style={{ textAlign: 'right' }}>保険なし</th></tr></thead>
            <tbody>
              {([
                ['保険屋が破産した街', percent(result.insurer), '—'],
                ['破産した日の平均', result.insurer ? result.day.toFixed(1) : '—', '—'],
                ['客を受けられない賭場（保険つき）', percent(result.leaning), percent(base.leaning)],
                ['客を受けられない賭場（ほか）', percent(result.others), percent(base.others)],
                ['破られた約束（1街）', result.broken.toFixed(1), base.broken.toFixed(1)],
                ['賭けられた額（1街）', n(result.staked), n(base.staked)],
                ['断られた客（1街）', result.refused.toFixed(1), base.refused.toFixed(1)],
              ]).map(([name, ...cells]) => (
                <tr key={name}><th scope="row">{name}</th>{cells.map((c, i) => <td key={i} style={{ textAlign: 'right' }}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
