import { describe, expect, it } from 'vitest';
import { GOALS, grow, type Live } from './bondTypes';
import { fitting, matchTypes, needsEarly } from './typeMatch';

const live: Live = { tbill: 6.73, gsec5: 7.13, gsec10: 7.25, sdl: 7.89, tbillName: '', gsec10Name: '', sdlName: '', asOf: '' };
const ids = (xs: { id: string }[]) => xs.map((b) => b.id);

describe('matching types to a goal', () => {
  it('shows at most three, all marked with the goal, and accounts for the rest', () => {
    for (const { id } of GOALS)
      for (const early of [true, false])
        for (const slab of [0, 20, 30]) {
          const m = matchTypes(id, early, live, slab);
          expect(m.shown.length).toBeGreaterThan(0);
          expect(m.shown.length).toBeLessThanOrEqual(3);
          if (needsEarly(id)) expect(m.shown.length).toBeGreaterThan(1);
          expect(ids([...m.shown, ...m.hardToSell, ...m.lower]).sort()).toEqual(ids(fitting(id)).sort());
        }
  });

  it('drops what is hard to sell when the money may be needed early', () => {
    const m = matchTypes('safest', true, live, 20);
    expect(ids(m.shown)).toEqual(['gsec', 'fd']);
    expect(ids(m.hardToSell)).toEqual(['tbill', 'sdl', 'frsb']);
  });

  it('otherwise keeps the three that leave the most after tax, which depends on the slab', () => {
    expect(ids(matchTypes('income', false, live, 20).shown)).toEqual(['frsb', 'sdl', 'psu']);
    const at30 = matchTypes('income', false, live, 30).shown;
    expect(ids(at30)).toContain('taxfree');
    const worth = at30.map((b) => grow(b, live, 30)!);
    expect(worth).toEqual([...worth].sort((a, b) => b - a));
  });

  it('puts types with no fixed rate last, and asks nothing extra when few fit', () => {
    expect(ids(matchTypes('income', true, live, 20).shown).at(-1)).toBe('fund');
    expect(needsEarly('short')).toBe(false);
    expect(ids(matchTypes('gold', true, live, 20).shown)).toEqual(['sgb']);
  });
});
