import type { ReactNode } from 'react';

interface Props {
  /** Printed in the top band. A few words. Leave it out when it would only repeat the page heading. */
  title?: ReactNode;
  /** Names the panel for screen readers when it has no title. */
  label?: string;
  /** Printed in the bottom band, e.g. what comes next on the page. */
  foot?: ReactNode;
  children?: ReactNode;
}

/** The double-ruled sheet a page opens with. One per page. */
export default function Certificate({ title, label, foot, children }: Props) {
  return (
    <div className="certificate" role={label ? 'group' : undefined} aria-label={label}>
      <div className="cert-sheet">
        {title && <div className="cert-band"><p className="band-title">{title}</p></div>}
        <div className="cert-body">{children}</div>
        {foot && <div className="cert-band"><p className="band-title">{foot}</p></div>}
      </div>
    </div>
  );
}
