import { useId } from 'react';

interface Props<T extends string | number> {
  /** Shown above the group and read out as its name, unless `hideLabel` is set. */
  label: string;
  hideLabel?: boolean;
  options: { value: T; label: string; /** A second, smaller line, e.g. the rate for that period. */ note?: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of two to four short options. Radio buttons underneath, so the arrow keys work. */
export default function Segmented<T extends string | number>({ label, hideLabel, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className={hideLabel ? 'visually-hidden' : undefined}>{label}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}{o.note && <small>{o.note}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
