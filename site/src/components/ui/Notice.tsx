import type { ReactNode } from 'react';

/** A short aside. 'info' for good-to-know, 'warn' for something that could cost the reader money. */
export default function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn'; title?: string; children?: ReactNode }) {
  return <div className={`callout ${tone}`} role="note">{title && <strong>{title} </strong>}{children}</div>;
}
