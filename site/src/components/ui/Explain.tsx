import { useId, type ReactNode } from 'react';

/** A difficult word that explains itself when tapped. Works without JavaScript, by keyboard, and closes on Esc. */
export default function Explain({ meaning, children }: { meaning: string; children?: ReactNode }) {
  const id = `explain-${useId()}`;
  return (
    <>
      <button type="button" className="jargon" popoverTarget={id}>{children}</button>
      <span id={id} popover="auto" className="jargon-note" role="note">{meaning}</span>
    </>
  );
}
