---
name: yukikaze-composable-games
description: Build composable games with the primitives published by Yukikaze Inc. Use when designing or coding items that travel between games, facilities (nursery, lender, casino, shop) that another game can call, or game economies where contracts combine, and when checking such designs for exploits, insolvency and chain bankruptcy.
license: MIT
metadata:
  author: Yukikaze Inc.
  homepage: https://www.yukikaze.games/research
---

# Yukikaze composable games

A composable game is one whose parts still work when someone else's game uses them. This skill covers three kinds of part: items, facilities and economic rules.

## 1. Load the current specs first

The specs are 0.x drafts and change. Read the live version instead of relying on memory. Use whichever of these you can reach:

- Index of everything: https://www.yukikaze.games/llms.txt
- All primitives as JSON: https://www.yukikaze.games/r/registry.json
- One primitive with its full code: https://www.yukikaze.games/r/{name}.json
- MCP (Streamable HTTP, no sign-in): https://www.yukikaze.games/api/mcp with the tools `list_primitives` and `get_primitive`

Install a primitive into any project, with or without components.json:

```bash
npx shadcn@latest add https://www.yukikaze.games/r/composable-item-schema.json
```

The files are copied into `lib/` and belong to the project from then on. They have no dependencies. If the project is not TypeScript, port the logic and keep the JSON shapes identical.

## 2. Items that travel: composable-item-schema

- Export `grade` as the item's position inside its own game, from 0 to 1. Never export raw stats: attack 500 means nothing in another game.
- Describe what the item can do with `traits`, most important first. The receiving game decides the effect.
- Put everything else under `ext.<your-game>`. When you receive an item, keep the `ext` keys you do not understand and pass them on unchanged.
- An item no rule matches is still the player's. Show it, store it, let them take it home. Never delete it.
- Run `checkItem()` or the JSON Schema on every item that crosses a boundary, in both directions.
- The spec does not prove who owns an item or that it is genuine. If that matters, add a signature or a ledger yourself and say so to the user.

## 3. Facilities other games can call: composable-facility-interface

Write only a pure `plan` for each action and let `openFacility()` enforce the rules. The flow is `describe`, `quote`, `execute` and, when something is due later, `settle`.

- A quote lists every possible outcome with its probability and changes nothing. Show it to the player before they agree.
- A facility refuses any deal whose worst case is more than its vault. Offer the player `most`, the largest amount it would accept.
- The host supplies time and randomness. Neither the caller nor the facility may choose them.
- The host moves what the receipt says, all at once or not at all.
- Run `checkFacility()` in the project's tests for every facility, including ones that do not use `openFacility()`. An empty list means it conforms.

## 4. Economies where contracts combine

These rules come from published experiments. Read the logs in the index for the evidence and its limits.

1. Enumerate pairs. For every two contracts a player can combine, compute the result of each outcome. If the player gains whether they win or lose, someone else is paying without limit.
2. A bigger vault does not fix a contract that loses money on average. It only delays the failure. Fix the price or the promise.
3. When one shop relies on another, count what the other can pay right now (`describe().vault`). Do not count its promise, its sign, or the fact that it is still open.
4. When a shop widens its limits because it has backing, narrow them as the backing shrinks. A rule that waits for the backer to fail never fires if the backer stops failing.
5. One fix can stop another from working. Test each one alone, then together.

Test with a small simulation before you ship: a pure function, a seeded random number generator, the same seeds for every setting, one change at a time, and at least a few hundred runs. Report the share of runs that fail, not one example.

## 5. Before you finish

- Items pass `checkItem()` after a round trip through your game, with `ext` intact.
- Every facility passes `checkFacility()` with ordinary, minimum and maximum offers.
- No pair of contracts gives a player a profit in every outcome, unless that is intended and paid for.
- Tell the user which version of each spec you used and what the spec leaves undecided.
