import { cloneElement, useId, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes } from 'react';

type Control = InputHTMLAttributes<HTMLInputElement> & SelectHTMLAttributes<HTMLSelectElement>;

interface Props {
  label: ReactNode;
  hint?: ReactNode;
  /** Replaces the hint. Say what to do, e.g. "Enter ₹1,000 or more." */
  error?: ReactNode;
  /** Printed inside the box, e.g. "₹" before or "%" after. */
  prefix?: string;
  suffix?: string;
  /** One <input> or <select>. It gets its id and error wiring from here. */
  children: ReactElement<Control>;
}

/** A labelled input. Use it inside React components; in an .astro file write the same classes by hand. */
export default function Field({ label, hint, error, prefix, suffix, children }: Props) {
  const auto = useId();
  const id = children.props.id ?? auto;
  const note = error ?? hint;
  const control = cloneElement(children, {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': note ? `${id}-note` : undefined,
  });
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {prefix || suffix ? (
        <div className="input-affix">
          {prefix && <span aria-hidden="true">{prefix}</span>}
          {control}
          {suffix && <span aria-hidden="true">{suffix}</span>}
        </div>
      ) : control}
      {note && <span id={`${id}-note`} className={error ? 'error small' : 'hint'} role={error ? 'alert' : undefined}>{note}</span>}
    </div>
  );
}
