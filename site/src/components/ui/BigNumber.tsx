import type { ReactNode } from 'react';

interface Props {
  /** What the number is, in plain words. */
  label: ReactNode;
  value: ReactNode;
  /** Small text on the same line, e.g. "a year". */
  unit?: ReactNode;
  /** One sentence explaining the number. */
  note?: ReactNode;
  /** 'page': the one answer a page opens with. 'section': a smaller answer further down. */
  size?: 'page' | 'section';
  /** Centred, as on a certificate face. */
  center?: boolean;
  /** Gold prices only. */
  gold?: boolean;
}

export default function BigNumber({ label, value, unit, note, size = 'page', center = false, gold = false }: Props) {
  return (
    <p className={`bignum${size === 'section' ? ' section-size' : ''}${center ? ' center' : ''}${gold ? ' gold' : ''}`}>
      <span className="bignum-label">{label}</span>
      <span className="bignum-value">{typeof value === 'string' && value.length <= 10 ? <span className="bignum-short">{value}</span> : value}{unit && <small>{unit}</small>}</span>
      {note && <span className="bignum-note">{note}</span>}
    </p>
  );
}
