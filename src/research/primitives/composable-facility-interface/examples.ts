import { openFacility } from './facility';

/** Casino: settled at once, by luck. */
export const casino = (vault = 950, win = 0.35, times = 2.6, min = 50, max = 500) => openFacility({
  name: 'Casino', currency: 'credit', vault,
  actions: {
    bet: {
      needs: `money from ${min} to ${max}`,
      plan: ({ money = 0 }) => money < min || money > max ? `Bet ${min} to ${max}` : {
        takes: { money },
        outcomes: [
          { p: win, gives: { money: Math.floor(money * times) } },
          { p: 1 - win, gives: {} },
        ],
      },
    },
  },
});

/** Lender: money now, a debt later. It cannot chase a debtor into another game, so it holds the pledge first. */
export const lender = (vault = 1200, loan = 500, due = 650, days = 3) => openFacility({
  name: 'Lender', currency: 'credit', vault,
  actions: {
    borrow: {
      needs: 'exactly one thing to pledge',
      plan: ({ things = [] }, now) => things.length !== 1 ? 'Pledge exactly one thing' : {
        takes: { things },
        outcomes: [{
          p: 1, gives: { money: loan },
          later: { from: now, until: now + days, takes: { money: due }, gives: { things } },
        }],
      },
    },
  },
});

/** Nursery: leave a creature, pick it up stronger. */
export const nursery = (fee = 60, days = 2, growth = 0.2) => openFacility({
  name: 'Nursery', currency: 'credit', vault: 0,
  actions: {
    leave: {
      needs: 'exactly one creature',
      plan: ({ things = [] }, now) => {
        const [creature, ...others] = things;
        if (!creature || others.length) return 'Leave exactly one creature';
        const grown = { ...creature, grade: Math.min(1, Math.round(((creature.grade ?? 0) + growth) * 100) / 100) };
        return {
          takes: { things },
          outcomes: [{ p: 1, gives: {}, later: { from: now + days, until: null, takes: { money: fee }, gives: { things: [grown] } } }],
        };
      },
    },
  },
});
