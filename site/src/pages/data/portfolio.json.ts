import type { APIRoute } from 'astro';
import { bondsData, bondTitle, issuerName } from '../../lib/bonds';
import { byBucket, india } from '../../lib/data';
import type { PortfolioData } from '../../lib/portfolio';

/** What the portfolio page and the alert emails need to know about each bond, and nothing more. Built with the site. */
export const GET: APIRoute = () => {
  const data: PortfolioData = {
    asof: bondsData.asof,
    yield10y: byBucket('9Y')!.ytm,
    gold: india.gold.latest.per_gram,
    bonds: bondsData.bonds.map((b) => ({
      isin: b.isin, symbol: b.symbol, kind: b.kind, en: bondTitle(b, 'en'), hi: bondTitle(b, 'hi'), issuer: b.issuer ? issuerName(b, 'en') : (b.issuer_code ?? ''),
      coupon: b.coupon, maturity: b.maturity, exact: b.maturity_exact, face: b.face, price: b.price, traded: b.last_traded,
    })),
  };
  return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
};
