/** What a loan to the government pays at a given yield, before tax: the sums behind the home page calculator. */
export interface Term {
  label: string; // "1 year"
  years: number; // nominal length shown to the reader
  ytm: number; // today's yield, % a year
  bill: boolean; // T-bill (paid at the end) or bond (interest every six months)
}

export const MIN_LEND = 1000;
export const MAX_LEND = 1e9;

export function lend(amount: number, term: Pick<Term, 'years' | 'ytm' | 'bill'>) {
  const interest = amount * (term.ytm / 100) * term.years; // simple interest; T-bills pay it at the end, bonds every six months
  return {
    interest,
    total: amount + interest,
    perHalf: (amount * term.ytm) / 200,
    payments: term.bill ? 1 : Math.round(term.years * 2),
  };
}
