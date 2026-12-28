import { useState, type InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChange: (value: number) => void;
}

/** Whole rupees, shown with Indian commas (1,00,000). The commas step aside while typing. Use inside <Field prefix="₹">. */
export default function MoneyInput({ value, onChange, onFocus, onBlur, ...rest }: Props) {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={typing ?? (value ? value.toLocaleString('en-IN') : '')}
      onFocus={(e) => { setTyping(value ? String(value) : ''); onFocus?.(e); }}
      onBlur={(e) => { setTyping(null); onBlur?.(e); }}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
        setTyping(digits);
        onChange(Number(digits));
      }}
    />
  );
}
