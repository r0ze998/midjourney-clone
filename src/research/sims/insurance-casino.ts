// 保険×賭博の小さな街。CONTRACT BLOCK の試作から、保険屋 1 軒と賭場だけを抜き出した模型。
// 純粋な関数なので、同じ設定と同じ種なら結果は必ず同じになる。

/** 試作にある数値（r0ze998/8000000 の PR #12） */
export const GAME = { win: 0.35, times: 2.6, min: 50, max: 500, house: 950, cap: 800, days: 15 };

/** この模型のために置いた仮定。試作にはない */
export const TOWN = { casinos: 8, leaning: 5, combo: 3, roller: 1, casual: 6, small: 100, margin: 1.1 };

export interface Rules {
  /** 保険屋がいるか。いなければ、賭場は上限を広げない */
  insurer: boolean;
  /** 補償率。1.3 なら、損の 130% を払う */
  rate: number;
  /** 掛け金（1 回） */
  premium: number;
  /** 保険屋の金庫 */
  vault: number;
  /** 保険を後ろ盾にした賭場が、賭け金の上限を何倍に広げるか */
  widen: number;
  /** 直し方ア（値段）：掛け金を、払う見込みの 1.1 倍にする */
  priced: boolean;
  /** 直し方イ（約束）：どの店も、いま払い切れる額しか約束しない */
  solvent: boolean;
  /**
   * 直し方ウ（寄りかかり方）：賭場が広げた上限を、いつ元に戻すか。
   * never＝戻さない（試作）、failed＝保険屋が倒れたら、balance＝保険屋がいま払える分だけ広げる
   */
  lean: 'never' | 'failed' | 'balance';
}

export const PROTOTYPE: Rules = {
  insurer: true, rate: 1.3, premium: 40, vault: 420, widen: 1.8, priced: false, solvent: false, lean: 'never',
};

/** 種つきの乱数（mulberry32） */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 保険の約束と値段。金庫の残りで決まる */
function policy(r: Rules, vault: number) {
  const cover = (loss: number) => Math.min(r.rate * loss, GAME.cap, r.solvent ? vault : Infinity);
  const fee = (chance: number, loss: number) => (r.priced ? chance * cover(loss) * TOWN.margin : r.premium);
  /** 保険をかけて stake を賭けた客の、平均の儲け */
  const gain = (stake: number) =>
    stake * (GAME.win * GAME.times - 1) + (1 - GAME.win) * cover(stake) - fee(1 - GAME.win, stake);
  return { cover, fee, gain };
}

/** 保険をかけて、上限まで賭ける 1 回の取引。保険屋が約束どおり払えたとき、だれがいくら得るか */
export function deal(r: Rules, stake = GAME.max, bothInsured = false) {
  const { cover, fee } = policy(r, r.vault), prize = stake * (GAME.times - 1);
  const price = fee(1 - GAME.win, stake), backing = bothInsured ? fee(GAME.win, prize) : 0;
  const mean = (lose: number, win: number) => ({ lose, win, mean: (1 - GAME.win) * lose + GAME.win * win });
  return {
    guest: mean(-stake + cover(stake) - price, prize - price),
    insurer: mean(price + backing - cover(stake), price + backing - (bothInsured ? cover(prize) : 0)),
  };
}

/** failed は、約束した額を払い切れなかった日。0 なら一度も破っていない */
export interface Shop { leaning: boolean; cash: number; failed: number }
export interface Town { insurer: Shop; casinos: Shop[]; staked: number; refused: number }

/** 最低の賭けに当たっても払えるか。払えない賭場は、もう客を受けられない */
export const serving = (c: Shop) => !c.failed && c.cash >= GAME.min * (GAME.times - 1);

/** 1 つの街を 15 日ぶん回す。watch には、客が 1 人帰るたびに街の様子を渡す */
export function run(r: Rules, seed: number, watch?: (town: Town) => void): Town {
  const next = random(seed), prize = GAME.times - 1;
  const insurer: Shop = { leaning: false, cash: r.insurer ? r.vault : 0, failed: 0 };
  const casinos = Array.from({ length: TOWN.casinos }, (_, i): Shop => ({ leaning: i < TOWN.leaning, cash: GAME.house, failed: 0 }));
  const town: Town = { insurer, casinos, staked: 0, refused: 0 };
  const guests = TOWN.combo + TOWN.roller + TOWN.casual;

  for (let day = 1; day <= GAME.days; day++) {
    for (let guest = 0; guest < guests; guest++) {
      // 店選びと勝ち負けの乱数は、設定を変えても同じ順で使う。だから街どうしを比べられる
      const pick = next(), luck = next();
      const open = casinos.filter((c) => !c.failed);
      if (!open.length) return town;
      const shop = open[Math.floor(pick * open.length)];
      const alive = r.insurer && !insurer.failed;
      const { cover, fee, gain } = policy(r, insurer.cash);
      const claim = (loss: number) => {
        const due = cover(loss), paid = Math.min(due, insurer.cash);
        insurer.cash -= paid;
        if (paid < due) insurer.failed = day; // 約束した額を払い切れない＝破産
        return paid;
      };

      // 広げた上限。試作では、保険屋が倒れても元に戻らない
      let limit = GAME.max;
      if (r.insurer && shop.leaning && (alive || r.lean === 'never')) limit *= r.widen;
      if (r.lean === 'balance') limit = Math.min(limit, GAME.max + Math.min(cover(Infinity), insurer.cash) / prize);
      limit = Math.floor(limit);
      const insured = guest < TOWN.combo && alive && gain(limit) > 0;
      const roller = guest >= TOWN.combo && guest < TOWN.combo + TOWN.roller;
      let stake = insured || roller ? limit : TOWN.small;

      const backed = alive && shop.leaning;
      if (r.solvent) {
        // 保険屋の約束ではなく、保険屋の金庫にいまある額で数える
        const short = (s: number) =>
          prize * s + (backed ? fee(GAME.win, prize * s) - Math.min(cover(prize * s), insurer.cash) : 0) > shop.cash;
        while (stake >= GAME.min && short(stake)) stake -= 10;
        if (stake < GAME.min) { town.refused++; watch?.(town); continue; }
      }

      town.staked += stake;
      if (insured) insurer.cash += fee(1 - GAME.win, stake);
      if (backed) { const f = fee(GAME.win, prize * stake); shop.cash -= f; insurer.cash += f; }
      if (luck < GAME.win) {
        shop.cash -= prize * stake;
        if (backed) shop.cash += claim(prize * stake);
        if (shop.cash < 0) { shop.cash = 0; shop.failed = day; }
      } else {
        shop.cash += stake;
        if (insured) claim(stake);
      }
      watch?.(town);
    }
  }
  return town;
}

export const TOWNS = 1000;

/** 種を変えた 1000 の街を回して数える */
export function survey(r: Rules, towns = TOWNS) {
  let insurer = 0, day = 0, leaning = 0, others = 0, broken = 0, staked = 0, refused = 0;
  for (let seed = 1; seed <= towns; seed++) {
    const t = run(r, seed);
    if (t.insurer.failed) { insurer++; broken++; day += t.insurer.failed; }
    for (const c of t.casinos) {
      if (c.failed) broken++;
      if (!serving(c)) { if (c.leaning) leaning++; else others++; }
    }
    staked += t.staked;
    refused += t.refused;
  }
  return {
    /** 保険屋が破産した街の割合と、その平均の日 */
    insurer: insurer / towns, day: insurer ? day / insurer : 0,
    /** 15 日目に、もう客を受けられない賭場の割合 */
    leaning: leaning / towns / TOWN.leaning, others: others / towns / (TOWN.casinos - TOWN.leaning),
    /** 1 つの街で、約束した額が払われなかった回数 */
    broken: broken / towns,
    /** 1 つの街で賭けられた額と、断られた客の数 */
    staked: staked / towns, refused: refused / towns,
  };
}
