import type { ReactNode } from 'react';

/** The framed sheet a page opens with. One per page. */
export default function Certificate({ children, rosette = true, className = '' }: { children?: ReactNode; rosette?: boolean; className?: string }) {
  return <div className={`certificate${rosette ? ' has-rosette' : ''} ${className}`.trim()}>{children}</div>;
}
