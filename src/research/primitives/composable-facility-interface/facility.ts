/**
 * yukikaze.facility/0.1: use a facility that lives in another game (a nursery, a lender, a casino)
 * and see everything that can happen before you agree to it.
 * https://www.yukikaze.games/research/primitives/composable-facility-interface (0.1 Draft, Yukikaze Inc.)
 */
export const FACILITY_SPEC = 'yukikaze.facility/0.1';

/** Anything that changes hands. An Item from composable-item-schema fits as it is. */
export interface Thing { type: string; amount: number; grade?: number }
/** What moves one way. Money is a whole number in the facility's own currency. */
export interface Bundle { money?: number; things?: Thing[] }

export interface Call {
  /** New for every attempt. The same id never runs twice. */
  id: string;
  /** Who is asking: "game:player" */
  caller: string;
  action: string;
  /** What the caller puts on the table. */
  offer: Bundle;
}

/** The part of a deal that is settled later. */
export interface Later {
  /** The first moment it can be settled, and the last (null: no deadline). */
  from: number;
  until: number | null;
  takes: Bundle;
  gives: Bundle;
}
export interface Outcome { p: number; gives: Bundle; later?: Later }
/** Everything that can happen, before anything happens. */
export interface Quote { spec: string; call: Call; at: number; takes: Bundle; outcomes: Outcome[] }
export interface Ticket extends Later { id: string; holder: string }
/** What moved. The host moves it, all at once or not at all. */
export interface Receipt { call: string; took: Bundle; gave: Bundle; ticket?: Ticket }
export interface Refusal {
  refused: 'unknown-action' | 'bad-offer' | 'vault-short' | 'stale-quote' | 'unknown-ticket' | 'not-yet' | 'too-late';
  why: string;
  /** With vault-short: the most money it would accept right now. */
  most?: number;
}
export const isRefusal = (x: Quote | Receipt | Refusal): x is Refusal => 'refused' in x;

/** Time and luck come from the host both sides trust. Neither the caller nor the facility picks them. */
export interface Env {
  /** Counted in the host's own ticks, such as turns or days. A quote is good for one tick. */
  now: number;
  /** 0 or more, less than 1. */
  roll: number;
}

export interface Facility {
  /** vault is the money it can still promise right now. Count on this, not on the signboard. */
  describe(): { spec: string; name: string; currency: string; vault: number; actions: Record<string, string> };
  /** Free, and changes nothing. */
  quote(call: Call, env: Pick<Env, 'now'>): Quote | Refusal;
  execute(quote: Quote, env: Env): Receipt | Refusal;
  settle(ticket: Ticket, env: Pick<Env, 'now'>): Receipt | Refusal;
}

/** The only part you write for a new facility: turn an offer into every outcome, or say why not. */
export type Plan = (offer: Bundle, now: number) => { takes: Bundle; outcomes: Outcome[] } | string;
export interface Definition {
  name: string;
  currency: string;
  vault: number;
  /** needs is one line that tells people and agents what to offer. */
  actions: Record<string, { needs: string; plan: Plan }>;
}

const money = (b?: Bundle) => b?.money ?? 0;
const whole = (b?: Bundle) =>
  Number.isSafeInteger(money(b)) && money(b) >= 0 && (b?.things ?? []).every((t) => Number.isSafeInteger(t.amount) && t.amount > 0);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const owes = (o: Outcome) => money(o.gives) + money(o.later?.gives);

/** Turns plans into a facility that keeps the rules checkFacility() tests. */
export function openFacility(def: Definition): Facility {
  let vault = def.vault;
  const receipts = new Map<string, Receipt>();
  const tickets = new Map<string, Ticket>();
  const no = (refused: Refusal['refused'], why: string): Refusal => ({ refused, why });

  const quote: Facility['quote'] = (call, { now }) => {
    const plan = def.actions[call.action]?.plan;
    if (typeof plan !== 'function') return no('unknown-action', `${def.name} has no "${call.action}"`);
    if (!whole(call.offer)) return no('bad-offer', 'Money and amounts must be whole numbers');
    const short = (p: Exclude<ReturnType<Plan>, string>) => p.outcomes.some((o) => owes(o) > vault + money(p.takes));
    const deal = plan(call.offer, now);
    if (typeof deal === 'string') return no('bad-offer', deal);
    if (short(deal)) {
      // Look for the largest offer the vault can stand behind.
      let low = 0, high = money(call.offer);
      while (low < high) {
        const mid = Math.ceil((low + high) / 2), p = plan({ ...call.offer, money: mid }, now);
        if (typeof p !== 'string' && short(p)) high = mid - 1; else low = mid;
      }
      const best = plan({ ...call.offer, money: low }, now);
      const refusal = no('vault-short', `The worst case would cost more than the ${vault} in the vault`);
      return low && typeof best !== 'string' && !short(best) ? { ...refusal, most: low } : refusal;
    }
    return { spec: FACILITY_SPEC, call, at: now, ...deal };
  };

  return {
    describe: () => ({
      spec: FACILITY_SPEC, name: def.name, currency: def.currency, vault,
      actions: Object.fromEntries(Object.entries(def.actions).map(([k, a]) => [k, a.needs])),
    }),
    quote,
    execute(given, { now, roll }) {
      const { id, caller } = given.call, before = receipts.get(id);
      if (before) return before;
      const fresh = quote(given.call, { now });
      if (isRefusal(fresh)) return fresh;
      if (!same(fresh, given)) return no('stale-quote', 'The deal has changed. Ask for a new quote');
      let left = roll;
      const outcome = fresh.outcomes.find((o) => (left -= o.p) < 0) ?? fresh.outcomes[fresh.outcomes.length - 1]!;
      // Money promised for later leaves the vault now, so it cannot be promised twice.
      vault += money(fresh.takes) - owes(outcome);
      const receipt: Receipt = { call: id, took: fresh.takes, gave: outcome.gives };
      if (outcome.later) tickets.set(id, receipt.ticket = { id, holder: caller, ...outcome.later });
      receipts.set(id, receipt);
      return receipt;
    },
    settle({ id }, { now }) {
      const before = receipts.get(`${id}/settle`), ticket = tickets.get(id);
      if (before) return before;
      if (!ticket) return no('unknown-ticket', 'No such ticket here');
      if (now < ticket.from) return no('not-yet', `It can be settled from ${ticket.from}`);
      tickets.delete(id);
      if (ticket.until !== null && now > ticket.until) {
        vault += money(ticket.gives);
        return no('too-late', `The deadline was ${ticket.until}. The facility keeps what it holds`);
      }
      vault += money(ticket.takes);
      const receipt: Receipt = { call: `${id}/settle`, took: ticket.takes, gave: ticket.gives };
      receipts.set(receipt.call, receipt);
      return receipt;
    },
  };
}

/**
 * Tests any facility, with or without openFacility(). Returns the rules it breaks; an empty list means it conforms.
 * open() must return a new facility in the same starting state each time.
 */
export function checkFacility(open: () => Facility, calls: Call[], now = 0): string[] {
  const broken = new Set<string>();
  const rule = (ok: boolean, text: string) => { if (!ok) broken.add(text); };
  let quoted = 0;
  for (const call of calls) {
    const first = open(), start = first.describe(), q = first.quote(call, { now });
    rule(same(q, first.quote(call, { now })) && same(start, first.describe()), '1. quote() changes nothing');
    if (isRefusal(q)) continue;
    quoted++;
    rule(q.outcomes.every((o) => o.p > 0) && Math.abs(q.outcomes.reduce((sum, o) => sum + o.p, 0) - 1) < 1e-9
      && q.outcomes.every((o) => [o.gives, o.later?.takes, o.later?.gives].every(whole)), '2. The chances add up to 1, in whole amounts');
    rule(q.outcomes.every((o) => owes(o) <= start.vault + money(q.takes)), '3. It never promises more than its vault can pay');
    let edge = 0;
    for (const o of q.outcomes) {
      const f = open(), roll = edge + o.p / 2, r = f.execute(q, { now, roll }), vault = f.describe().vault;
      edge += o.p;
      if (isRefusal(r)) { rule(false, '4. execute() does what the quote said for that roll'); continue; }
      const { ticket } = r;
      const later = ticket && { from: ticket.from, until: ticket.until, takes: ticket.takes, gives: ticket.gives };
      rule(same([r.took, r.gave, later], [q.takes, o.gives, o.later]), '4. execute() does what the quote said for that roll');
      rule(vault === start.vault + money(q.takes) - owes(o), '5. The books balance, with later promises set aside');
      rule(same(f.execute(q, { now, roll: 0 }), r) && f.describe().vault === vault, '6. The same call never runs twice');
      if (!ticket) continue;
      if (ticket.from > now) rule(isRefusal(f.settle(ticket, { now })), '7. A ticket is settled once, inside its time');
      const done = f.settle(ticket, { now: ticket.from });
      rule(!isRefusal(done) && same([done.took, done.gave], [ticket.takes, ticket.gives])
        && same(done, f.settle(ticket, { now: ticket.from })), '7. A ticket is settled once, inside its time');
    }
  }
  rule(quoted > 0, 'Nothing was checked: every call was refused');
  return [...broken];
}
