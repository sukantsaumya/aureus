import type { ReactNode } from 'react';
import './tool.css';

/** Shows one of several texts in a space sized for the longest, so changing it never moves what's below. */
export function Steady({ options, show }: { options: ReactNode[]; show: number }) {
  return (
    <div className="tl-steady">
      {options.map((o, i) => <div key={i} aria-hidden={i !== show || undefined} inert={i !== show} data-on={i === show || undefined}>{o}</div>)}
    </div>
  );
}

/** A figure that shrinks to stay on one line, in a box whose height never changes. */
export function Fit({ children }: { children: string }) {
  return <span className="tl-fit"><span style={{ '--len': children.length } as React.CSSProperties}>{children}</span></span>;
}
