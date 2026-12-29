/**
 * yukikaze.item/0.1: the smallest item two unrelated games can exchange.
 * https://www.yukikaze.games/research/primitives/composable-item-schema (0.1 Draft, Yukikaze Inc.)
 */
export const ITEM_SPEC = 'yukikaze.item/0.1';

/** What an item can do. The receiving game turns these words into its own effects. */
export const TRAITS = [
  'weapon', 'armor', 'tool', 'food', 'material', 'fuel',
  'key', 'currency', 'creature', 'vehicle', 'container', 'record',
] as const;
export type Trait = (typeof TRAITS)[number];

export interface Item {
  spec: typeof ITEM_SPEC;
  /** This stack, unique in the game that made it: "harvest:apple-0042" */
  id: string;
  /** What it is in that game: "harvest:apple" */
  type: string;
  name: string;
  /** Whole units, 1 or more. If you need fractions, choose a smaller unit. */
  amount: number;
  /** One or more of TRAITS, the most important first. */
  traits: Trait[];
  /** Strength inside its own game, from 0 (weakest) to 1 (strongest). Never raw stats. */
  grade: number;
  /** An https picture, for games that have no art for it. */
  image?: string;
  /** Private data, keyed by game. Carry the keys you do not understand, unchanged. */
  ext?: Record<string, unknown>;
}

const NAMED = /^[a-z0-9]+(-[a-z0-9]+)*:[A-Za-z0-9._-]+$/;
const GAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEYS = ['spec', 'id', 'type', 'name', 'amount', 'traits', 'grade', 'image', 'ext'];
const record = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** What is wrong with it; an empty list means it is a valid item. Same rules as the JSON Schema. */
export function checkItem(x: unknown): string[] {
  if (!record(x)) return ['an item must be an object'];
  const bad: string[] = [];
  const need = (ok: boolean, why: string) => { if (!ok) bad.push(why); };
  const named = (v: unknown) => typeof v === 'string' && v.length <= 128 && NAMED.test(v);
  need(x.spec === ITEM_SPEC, `spec must be "${ITEM_SPEC}"`);
  need(named(x.id), 'id must look like "game:something"');
  need(named(x.type), 'type must look like "game:something"');
  need(typeof x.name === 'string' && x.name.length >= 1 && x.name.length <= 80, 'name must be 1 to 80 characters');
  need(Number.isSafeInteger(x.amount) && (x.amount as number) >= 1, 'amount must be a whole number, 1 or more');
  need(
    Array.isArray(x.traits) && x.traits.length > 0 && new Set(x.traits).size === x.traits.length
      && x.traits.every((t) => TRAITS.includes(t)),
    `traits must be one or more of: ${TRAITS.join(', ')}`,
  );
  need(typeof x.grade === 'number' && x.grade >= 0 && x.grade <= 1, 'grade must be from 0 to 1');
  need(x.image === undefined || (typeof x.image === 'string' && /^https:\/\/\S+$/.test(x.image)), 'image must be an https URL');
  need(x.ext === undefined || (record(x.ext) && Object.keys(x.ext).every((k) => GAME.test(k))), 'ext must be an object keyed by game');
  for (const key of Object.keys(x)) need(KEYS.includes(key), `unknown field "${key}": put it in ext`);
  return bad;
}

/** How your game uses one trait. */
export interface ImportRule<T> { trait: Trait; make: (item: Item) => T }

/** use is null when nothing here understands the item. Keep it anyway: show it, trade it, hand it back. Never delete it. */
export type Imported<T> = { item: Item; as: Trait; use: T } | { item: Item; as: null; use: null };

/** Bring an item in. The item itself never changes, so it can always go home. */
export function importItem<T>(item: Item, rules: ImportRule<T>[]): Imported<T> {
  const bad = checkItem(item);
  if (bad.length) throw new Error(`Not a ${ITEM_SPEC} item: ${bad.join('; ')}`);
  for (const as of item.traits) {
    const rule = rules.find((r) => r.trait === as);
    if (rule) return { item, as, use: rule.make(item) };
  }
  return { item, as: null, use: null };
}

/** Put a grade on your own scale: onScale(0.5, 10, 30) is 20. */
export const onScale = (grade: number, weakest: number, strongest: number) =>
  Math.round(weakest + (strongest - weakest) * grade);

/** Leave your own data on the item. Data from other games stays as it was. */
export const annotate = (item: Item, game: string, data: unknown): Item => ({ ...item, ext: { ...item.ext, [game]: data } });

/** Only items that are identical, apart from id and amount, may share a stack. */
export function stackable(a: Item, b: Item): boolean {
  const sorted = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sorted);
    return record(v) ? Object.keys(v).sort().map((k) => [k, sorted(v[k])]) : v;
  };
  const key = (item: Item) => JSON.stringify(sorted({ ...item, id: '', amount: 0 }));
  return key(a) === key(b);
}
