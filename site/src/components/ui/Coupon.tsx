import type { ReactNode } from 'react';

export interface CouponProps {
  /** What the figure is for, e.g. "1-year T-bill". */
  name: ReactNode;
  /** A small serial above the name. Decoration, so keep meaning out of it. */
  serial?: string;
  note?: ReactNode;
  value: ReactNode;
  /** Under the figure: "a year", "per gram". */
  unit?: ReactNode;
  /** Gold prices only. */
  gold?: boolean;
}

interface StripProps {
  items: CouponProps[];
  /** 'row': side by side on wide screens, stacked on phones. 'stack': always stacked. */
  layout?: 'row' | 'stack';
  /** Names the list for screen readers. */
  label?: string;
}

/** Tear-off coupons: a rate or a result on each. Two to four fit in a row. */
export default function CouponStrip({ items, layout = 'row', label }: StripProps) {
  return (
    <ul className={`coupon-strip ${layout}`} aria-label={label} role="list">
      {items.map((c, i) => (
        <li key={i}>
          <div className={`coupon${c.gold ? ' gold' : ''}`}>
            <span className="coupon-name">
              {c.serial && <span className="coupon-serial" aria-hidden="true">{c.serial}</span>}
              {c.name}
            </span>
            {c.note && <span className="coupon-note">{c.note}</span>}
            <span className="coupon-figure">
              <span className="coupon-value">{c.value}</span>
              {c.unit && <span className="coupon-unit">{c.unit}</span>}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
