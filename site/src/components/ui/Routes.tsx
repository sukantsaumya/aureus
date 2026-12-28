import type { ReactNode } from 'react';

export interface RouteProps {
  title: ReactNode;
  note?: ReactNode;
  href: string;
  /** This is the page being viewed. */
  current?: boolean;
}

/** "Where next": one boxed link per destination. The box fills with ink when pressed. */
export default function Routes({ items, layout = 'stack', label }: { items: RouteProps[]; layout?: 'row' | 'stack'; label?: string }) {
  return (
    <ul className={`routes ${layout}`} aria-label={label} role="list">
      {items.map((r) => (
        <li key={r.href}>
          <a className="route" href={r.href} aria-current={r.current ? 'page' : undefined}>
            <span className="route-title">{r.title}</span>
            {r.note && <span className="route-note">{r.note}</span>}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
