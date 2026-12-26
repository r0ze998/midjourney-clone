'use client';
import { useId, useState } from 'react';
import { Choice, Slider } from '../../components/research/controls';
import { ITEM_SPEC, importItem, onScale, type ImportRule, type Item } from '../primitives/composable-item-schema/item';

// composable-item-schema の図。1 つのアイテムを、架空の 3 つのゲームへ持ち込む。
// 使っているのは、部品として配っている item.ts そのもの。

const item = (slug: string, name: string, traits: Item['traits'], grade: number, amount: number, ext: unknown): Item =>
  ({ spec: ITEM_SPEC, id: `harvest:${slug}-0042`, type: `harvest:${slug}`, name, amount, traits, grade, ext: { harvest: ext } });
const ITEMS = {
  apple: item('apple', '蜜りんご', ['food', 'fuel'], 0.6, 3, { sweetness: 14 }),
  chick: item('chick', 'ひよこ', ['creature'], 0.3, 1, { hatched: 12 }),
  sickle: item('sickle', '鎌', ['tool', 'weapon'], 0.45, 1, { uses: 80 }),
  medal: item('medal', '収穫祭のメダル', ['record'], 0.9, 1, { year: 3 }),
};

/** それぞれのゲームが書くのは、どの役割を何として使うかの対応だけ */
const GAMES: { name: string; about: string; rules: ImportRule<string>[] }[] = [
  {
    name: '地下牢のRPG', about: '体力10〜60、攻撃力5〜40の世界',
    rules: [
      { trait: 'food', make: (i) => `体力を${onScale(i.grade, 10, 60)}回復する食べ物` },
      { trait: 'weapon', make: (i) => `攻撃力${onScale(i.grade, 5, 40)}の武器` },
      { trait: 'creature', make: (i) => `強さ${onScale(i.grade, 1, 10)}の仲間` },
    ],
  },
  {
    name: '砂漠のレース', about: '燃料は1〜5周ぶん、道具は修理に使う世界',
    rules: [
      { trait: 'fuel', make: (i) => `${onScale(i.grade, 1, 5)}周ぶんの燃料` },
      { trait: 'tool', make: (i) => `${onScale(i.grade, 2, 12)}秒で直せる修理道具` },
    ],
  },
  {
    name: '港町の経営', about: '何でも値段がつくが、生き物は扱わない世界',
    rules: (['food', 'tool', 'record'] as const).map((trait) => ({ trait, make: (i) => `1つ${onScale(i.grade, 20, 400)}枚の${trait === 'record' ? '展示品' : '商品'}` })),
  },
];
const TRAIT: Partial<Record<Item['traits'][number], string>> = { food: '食べ物', fuel: '燃料', creature: '生き物', tool: '道具', weapon: '武器', record: '記録' };

export default function CarryItem() {
  const [pick, setPick] = useState<keyof typeof ITEMS>('apple');
  const [grades, setGrades] = useState<Partial<Record<keyof typeof ITEMS, number>>>({});
  const title = useId();
  const carried: Item = { ...ITEMS[pick], grade: grades[pick] ?? ITEMS[pick].grade };

  return (
    <div>
      <Choice
        legend="農園のゲームから持ち出すもの" value={pick} onChange={setPick}
        options={(Object.keys(ITEMS) as (keyof typeof ITEMS)[]).map((value) => ({ value, label: ITEMS[value].name }))}
      />
      <div className="mt-4 max-w-[22rem]">
        <Slider
          label="農園での強さ（grade）" value={carried.grade} min={0} max={1} step={0.05} show={(v) => v.toFixed(2)}
          onChange={(v) => setGrades((g) => ({ ...g, [pick]: v }))}
        />
      </div>
      <p className="mt-3 text-[0.8125rem] text-ink-2">役割：{carried.traits.map((t) => `${TRAIT[t]}（${t}）`).join('、')}</p>

      <h3 id={title} className="mt-5 border-t border-rule pt-4 font-semibold">行き先のゲームでの姿</h3>
      <ul aria-labelledby={title} aria-live="polite" className="mt-1">
        {GAMES.map(({ name, about, rules }) => {
          const got = importItem(carried, rules);
          return (
            <li key={name} className="grid gap-x-6 border-b border-rule py-3 last:border-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <div>
                <p>{name}</p>
                <p className="text-[0.8125rem] text-ink-3">{about}</p>
              </div>
              <div>
                <p className={got.as ? 'font-semibold' : 'text-ink-2'}>{got.use ?? '使い道がない。記念品として棚に残る'}</p>
                <p className="text-[0.8125rem] text-ink-3">{got.as ? `「${TRAIT[got.as]}」として受け取った` : 'どの役割も、この世界にはない'}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <details className="fold mt-2">
        <summary>運ばれているデータを見る</summary>
        <pre tabIndex={0} className="overflow-x-auto bg-paper-2 p-3 font-mono text-[0.8125rem] leading-relaxed">{JSON.stringify(carried, null, 2)}</pre>
      </details>
    </div>
  );
}
