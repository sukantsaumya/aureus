import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { rupeeDigits } from '../../lib/format';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChange: (value: number) => void;
}

/** Whole rupees, shown with Indian commas (1,00,000). The commas step aside while typing. Use inside <Field prefix="₹">. */
export default function MoneyInput({ value, onChange, onFocus, onBlur, ...rest }: Props) {
  const [typing, setTyping] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const editing = typing !== null;
  // Swapping the text drops the selection the Tab key made, so typing would add to the old amount. Select it again.
  // The first click selects it all too; the next one places the caret.
  useLayoutEffect(() => { if (editing) box.current?.select(); }, [editing]);
  return (
    <input
      {...rest}
      ref={box}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={typing ?? (value ? value.toLocaleString('en-IN') : '')}
      onFocus={(e) => { setTyping(value ? String(value) : ''); onFocus?.(e); }}
      onBlur={(e) => { setTyping(null); onBlur?.(e); }}
      onChange={(e) => {
        const digits = rupeeDigits(e.target.value);
        setTyping(digits);
        onChange(Number(digits));
      }}
    />
  );
}
