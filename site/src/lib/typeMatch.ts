/**
 * Narrows the bond types to the two or three that fit a goal. It uses only what bondTypes.ts already records for each
 * type (its goals, how easily it sells, its rate and tax), so every match can be explained. It is a filter, not advice.
 */
import { TYPES, grow, type BondType, type Goal, type Live } from './bondTypes';

export const MAX_MATCHES = 3;

export interface Matches {
  shown: BondType[];
  /** Fit the goal, but can't easily be sold early, and the reader said they might need to. */
  hardToSell: BondType[];
  /** Fit everything, but leave less after tax than the ones shown (or have no fixed rate to rank by). */
  lower: BondType[];
}

export const fitting = (goal: Goal) => TYPES.filter((b) => b.goals.includes(goal));

/** The second question is only worth asking when more types fit than can be shown. */
export const needsEarly = (goal: Goal) => fitting(goal).length > MAX_MATCHES;

export function matchTypes(goal: Goal, early: boolean, live: Live, slab: number): Matches {
  const fit = fitting(goal);
  const sellable = (b: BondType) => b.sell === 'easy' || b.sell === 'ok';
  const narrow = needsEarly(goal) && early;
  const left = narrow ? fit.filter(sellable) : fit;
  const worth = (b: BondType) => grow(b, live, slab) ?? -Infinity;
  const ranked = [...left].sort((a, b) => (worth(a) === worth(b) ? 0 : worth(b) - worth(a)));
  return {
    shown: ranked.slice(0, MAX_MATCHES),
    hardToSell: narrow ? fit.filter((b) => !sellable(b)) : [],
    lower: ranked.slice(MAX_MATCHES),
  };
}
