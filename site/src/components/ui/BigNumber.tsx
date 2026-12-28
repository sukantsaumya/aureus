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
  /** Gold prices only. */
  gold?: boolean;
}

export default function BigNumber({ label, value, unit, note, size = 'page', gold = false }: Props) {
  return (
    <p className={`bignum${size === 'section' ? ' section-size' : ''}${gold ? ' gold' : ''}`}>
      <span className="bignum-label">{label}</span>
      <span className="bignum-value">{value}{unit && <small>{unit}</small>}</span>
      {note && <span className="bignum-note">{note}</span>}
    </p>
  );
}
