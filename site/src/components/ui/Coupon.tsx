import type { ReactNode } from 'react';

export interface CouponProps {
  label?: ReactNode;
  /** The figure, or a few words when `words` is set. */
  value: ReactNode;
  note?: ReactNode;
  /** Makes the whole coupon a link. */
  href?: string;
  /** What the link does, e.g. "Compare after tax". Shown at the foot of the coupon. */
  action?: ReactNode;
  /** The value is words, not a figure: use the smaller size. */
  words?: boolean;
  /** Gold prices only. */
  gold?: boolean;
  current?: boolean;
}

/** One tear-off coupon: a rate, a result or a next step. */
export function Coupon({ label, value, note, href, action, words, gold, current }: CouponProps) {
  const inner = (
    <>
      {label && <span className="coupon-label">{label}</span>}
      <span className={`coupon-value${gold ? ' gold' : ''}`}>{value}</span>
      {note && <span className="coupon-note">{note}</span>}
      {action && <span className="coupon-go">{action}</span>}
    </>
  );
  const cls = `coupon${words ? ' words' : ''}`;
  return href ? <a className={cls} href={href} aria-current={current ? 'page' : undefined}>{inner}</a> : <div className={cls}>{inner}</div>;
}

interface StripProps {
  items: CouponProps[];
  /** 'row': side by side on wide screens, stacked on phones. 'stack': always stacked. */
  layout?: 'row' | 'stack';
  /** Names the list for screen readers. */
  label?: string;
}

/** Coupons joined at their tear lines. Two to four fit in a row. */
export default function CouponStrip({ items, layout = 'row', label }: StripProps) {
  return (
    <ul className={`coupon-strip ${layout}`} aria-label={label} role="list">
      {items.map((c, i) => <li key={i}><Coupon {...c} /></li>)}
    </ul>
  );
}
