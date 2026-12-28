interface Props {
  years: number;
  /** % a year */
  rate: number;
  /** The most interest any period on offer pays, as a % of the money lent. Sets the scale. */
  max: number;
  /** Label under the last column. */
  end: string;
  labels: { today: string; interest: string; money: string };
}

/**
 * The money lent and the simple interest paid on it so far: one column for today and one for each year, all to one scale
 * that starts at zero. Every figure is in the text beside it, so it is hidden from screen readers.
 */
export default function GrowthChart({ years, rate, max, end, labels }: Props) {
  const steps = years <= 1 ? [0, years] : Array.from({ length: years + 1 }, (_, k) => k);
  const full = (100 + max) * 1.03; // leaves room for the gap between the two parts
  return (
    <div className="lc-chart" aria-hidden="true">
      <div className="lc-cols">
        {steps.map((y, k) => (
          <span key={k} className="lc-col">
            {y > 0 && <span className="lc-int" style={{ height: `${((rate * y) / full) * 100}%` }} />}
            <span className="lc-own" style={{ height: `${(100 / full) * 100}%` }} />
          </span>
        ))}
      </div>
      <p className="lc-ends"><span>{labels.today}</span><span>{end}</span></p>
      <p className="lc-key"><span className="is-int">{labels.interest}</span><span className="is-own">{labels.money}</span></p>
    </div>
  );
}
