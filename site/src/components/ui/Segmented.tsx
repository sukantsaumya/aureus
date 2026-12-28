interface Props<T extends string | number> {
  /** Read out as the name of the group; also shown above it unless `hideLabel` is set. */
  label: string;
  hideLabel?: boolean;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of two to four short options. For more, use a <select> in a Field. */
export default function Segmented<T extends string | number>({ label, hideLabel, options, value, onChange }: Props<T>) {
  return (
    <fieldset className="field">
      <legend className={hideLabel ? 'visually-hidden' : undefined}>{label}</legend>
      <div className="segmented">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}
