import type { ReactNode } from 'react';

interface Props {
  /** Says what the table shows. Required: it also names the scrolling area. */
  caption: string;
  hideCaption?: boolean;
  columns: ReactNode[];
  /** The first cell of each row is its heading. */
  rows: ReactNode[][];
}

/** A ruled table. If it is too wide for the screen, it scrolls inside its own box. */
export default function Table({ caption, hideCaption, columns, rows }: Props) {
  return (
    <div className="table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption className={hideCaption ? 'visually-hidden' : undefined}>{caption}</caption>
        <thead><tr>{columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
