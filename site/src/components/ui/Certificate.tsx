import type { ReactNode } from 'react';

interface Props {
  /** Printed in the top band. A few words. */
  title?: ReactNode;
  /** Printed in the bottom band, e.g. what comes next on the page. */
  foot?: ReactNode;
  children?: ReactNode;
}

const Wave = () => <span className="band" aria-hidden="true" />;

/** The double-ruled sheet a page opens with. One per page. */
export default function Certificate({ title, foot, children }: Props) {
  return (
    <div className="certificate">
      <div className="cert-sheet">
        {title && <div className="cert-band"><Wave /><p className="band-title">{title}</p><Wave /></div>}
        <div className="cert-body">{children}</div>
        {foot && <div className="cert-band"><p className="band-title">{foot}</p><Wave /></div>}
      </div>
    </div>
  );
}
