import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './Chart.css';

/**
 * One chart component for every plot on the site: ink lines and marks on paper, one y-axis, names and values
 * printed where the lines end. A readout above the plot shows the latest figures, then whatever point is touched,
 * hovered or reached with the arrow keys, so a finger never hides it. A table view holds every value.
 */

export interface Series {
  id: string;
  name: string;
  color: string; // a CSS variable, e.g. var(--series-1)
  kind?: 'line' | 'dots';
  /** `tag` prints a short label beside that point. Use it on two or three points at most. */
  points: { x: number; y: number; label?: string; tag?: string; tagAt?: 'above' | 'below' | 'right' }[];
  endLabel?: boolean;
  /** Printed above the value at the line's end. */
  shortName?: string;
  /** Follows the value in the readout. Defaults to name. */
  unit?: string;
  /** Tells two lines apart without colour. */
  dashed?: boolean;
  /** Tells two sets of dots apart without colour. */
  shape?: 'circle' | 'diamond';
}

interface Props {
  series: Series[];
  xType: 'time' | 'number';
  formatY: (y: number) => string;
  formatX: (x: number) => string;
  ariaLabel: string;
  height?: number;
  yZero?: boolean;
  tableXLabel?: string;
  lang?: 'en' | 'hi';
  ticksX?: number[];
  /** Shorter figures for the y-axis. Defaults to formatY. */
  formatTick?: (y: number) => string;
  /** The full date for the readout and the table. Defaults to formatX. */
  formatPoint?: (x: number) => string;
  /** Shades the space between the first two lines and reads out the difference. */
  gapName?: string;
  /** With dots: heads the table column that holds their values. */
  valueLabel?: string;
  /** A few words under the x-axis, when the numbers need them. */
  xTitle?: string;
}

function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

function timeTicks(min: number, max: number, room: number): number[] {
  const years = (max - min) / (365.25 * 86_400_000);
  const out: number[] = [];
  if (years > 2) {
    const every = [1, 2, 5, 10].find((n) => years / n <= room) ?? 20;
    const endY = new Date(max).getUTCFullYear();
    for (let y = Math.ceil(new Date(min).getUTCFullYear() / every) * every; y <= endY; y += every) {
      const t = Date.UTC(y, 0, 1);
      if (t >= min && t <= max) out.push(t);
    }
  } else {
    const months = years > 0.6 ? 3 : 1;
    const d = new Date(min);
    for (let m = d.getUTCMonth() + 1; ; m++) {
      const t = Date.UTC(d.getUTCFullYear(), m, 1);
      if (t > max) break;
      if (new Date(t).getUTCMonth() % months === 0) out.push(t);
    }
  }
  // a few days or weeks of data: the first and last day say more than one lonely month
  return out.length < 2 && max > min ? [min, max] : out;
}

/** Rough width of a figure at the chart's 13px type, to size the margins without measuring. */
const textW = (s: string) => [...s].reduce((w, c) => w + (/[ऀ-ॿ]/.test(c) ? 6.5 : /[.,:]/.test(c) ? 5 : 8), 0);

const Key = ({ s }: { s: Series }) =>
  s.kind === 'dots' ? (
    <svg className="ch-key" width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><Mark s={s} x={0} y={0} /></svg>
  ) : (
    <svg className="ch-key" width="22" height="10" aria-hidden="true">
      <line className={`ch-line${s.dashed ? ' dashed' : ''}`} x1="0" x2="22" y1="5" y2="5" style={{ stroke: s.color }} />
    </svg>
  );

const Mark = ({ s, x, y }: { s: Series; x: number; y: number }) =>
  s.shape === 'diamond' ? (
    <path className="ch-diamond" d={`M${x},${y - 5.5}l5.5,5.5l-5.5,5.5l-5.5,-5.5z`} style={{ fill: 'var(--ch-bg)', stroke: s.color, strokeWidth: 2 }} />
  ) : (
    <circle className="ch-ring" cx={x} cy={y} r="5.5" style={{ fill: s.color }} />
  );

export default function Chart({
  series,
  xType,
  formatY,
  formatX,
  ariaLabel,
  height = 280,
  yZero = false,
  tableXLabel,
  ticksX,
  lang = 'en',
  formatTick = formatY,
  formatPoint = formatX,
  gapName,
  xTitle,
  valueLabel,
}: Props) {
  const hi = lang === 'hi';
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [picked, setPicked] = useState<{ x: number } | { s: Series; i: number } | null>(null);
  const [showTable, setShowTable] = useState(false);
  const uid = useId().replace(/[^\w-]/g, '');

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);
  // a new range or data set: go back to the latest figures
  useEffect(() => setPicked(null), [series.map((s) => `${s.id}${s.points.length}`).join()]);

  const lines = series.filter((s) => s.kind !== 'dots');
  const dots = series.filter((s) => s.kind === 'dots');
  const compact = width < 480;

  /* ---- scales ---- */
  const all = series.flatMap((s) => s.points);
  const ys = all.map((p) => p.y);
  const xs = all.map((p) => p.x);
  const [x0, x1] = [Math.min(...xs, ...(ticksX ?? [])), Math.max(...xs, ...(ticksX ?? []))];
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  if (yZero) y0 = Math.min(0, y0);
  const yPad = (y1 - y0 || 1) * 0.08;
  const yTicks = niceTicks(y0 - (yZero ? 0 : yPad), y1 + yPad, compact ? 4 : 5);
  y0 = Math.min(y0 - (yZero ? 0 : yPad / 2), yTicks[0]);
  y1 = Math.max(y1 + yPad / 2, yTicks[yTicks.length - 1]);

  const at = (s: Series, x: number) => s.points.find((p) => p.x === x);
  const xGrid = useMemo(() => [...new Set(lines.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b), [series]);
  // At rest a line chart shows the latest date that every line has reached, both in the readout and beside the lines.
  const latest = [...xGrid].reverse().find((x) => lines.every((s) => at(s, x))) ?? xGrid[xGrid.length - 1];

  const ends = lines
    .filter((s) => s.endLabel && s.points.length)
    .map((s) => ({ s, p: at(s, latest) ?? s.points[s.points.length - 1] }))
    .sort((a, b) => b.p.y - a.p.y);
  const pad = {
    top: 14,
    bottom: xTitle ? 46 : 28,
    left: Math.max(...yTicks.map((t) => textW(formatTick(t)))) + 10,
    right: ends.length ? Math.max(...ends.map(({ s, p }) => Math.max(textW(formatY(p.y)), textW(s.shortName ?? '')))) + 14 : 14,
  };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const sx = (x: number) => pad.left + ((x - x0) / (x1 - x0 || 1)) * innerW;
  const sy = (y: number) => pad.top + (1 - (y - y0) / (y1 - y0 || 1)) * innerH;
  // drop any label that would run into the one before it
  let used = -Infinity;
  const xTicks = (ticksX ?? (xType === 'time' ? timeTicks(x0, x1, innerW / 48) : niceTicks(x0, x1, compact ? 4 : 6))).filter((v) => {
    const half = textW(formatX(v)) / 2;
    if (sx(v) - half < used + 8) return false;
    used = sx(v) + half;
    return true;
  });

  // labels at the line ends, moved apart if they would touch
  let floor = -Infinity;
  const endLabels = ends.map(({ s, p }) => {
    const tall = s.shortName ? 34 : 18;
    const y = Math.max(sy(p.y), floor + tall / 2);
    floor = y + tall / 2;
    return { s, p, y };
  });

  /* ---- picking a point ---- */
  const stops = useMemo(() => dots.flatMap((s) => s.points.map((p, i) => ({ s, i, p }))).sort((a, b) => a.p.x - b.p.x), [series]);

  const onPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [px, py] = [e.clientX - r.left, e.clientY - r.top];
    if (stops.length) {
      const dist = (d: (typeof stops)[number]) => Math.hypot(sx(d.p.x) - px, sy(d.p.y) - py);
      const near = stops.reduce((a, b) => (dist(b) < dist(a) ? b : a));
      if (dist(near) <= 28 || !xGrid.length) return setPicked({ s: near.s, i: near.i });
    }
    const x = x0 + ((px - pad.left) / innerW) * (x1 - x0);
    setPicked({ x: xGrid.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)) });
  };
  const count = stops.length || xGrid.length;
  const index = !picked
    ? stops.length ? -1 : xGrid.indexOf(latest)
    : 's' in picked ? stops.findIndex((d) => d.s.id === picked.s.id && d.i === picked.i)
    : stops.length ? stops.reduce((n, d, i) => (d.p.x <= picked.x ? i : n), 0) : xGrid.indexOf(picked.x);
  const go = (i: number) => {
    const n = Math.min(count - 1, Math.max(0, i));
    setPicked(stops.length ? { s: stops[n].s, i: stops[n].i } : { x: xGrid[n] });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? Math.max(1, Math.round(count / 20)) : 1;
    const to: Record<string, () => void> = {
      ArrowLeft: () => go(index - step), ArrowDown: () => go(index - step),
      ArrowRight: () => go(index + step), ArrowUp: () => go(index + step),
      PageDown: () => go(index - Math.ceil(count / 10)), PageUp: () => go(index + Math.ceil(count / 10)),
      Home: () => go(0), End: () => go(count - 1), Escape: () => setPicked(null),
    };
    if (!to[e.key]) return;
    to[e.key]();
    e.preventDefault();
  };

  /* ---- the readout ---- */
  const dot = picked && 's' in picked ? picked.s.points[picked.i] : null;
  const readX = picked && 'x' in picked ? picked.x : dot || stops.length ? null : latest;
  const [a, b] = lines;
  const gapAt = (x: number) => {
    const [pa, pb] = gapName && b ? [at(a, x), at(b, x)] : [];
    return pa && pb ? formatY(pa.y - pb.y) : null;
  };
  const read: { title: string; rows: { s?: Series; name: string; unit?: string; value: string }[] } = dot
    ? { title: dot.label ?? formatPoint(dot.x), rows: [{ s: (picked as { s: Series }).s, name: (picked as { s: Series }).s.name, value: formatY(dot.y) }] }
    : readX !== null
      ? {
          title: formatPoint(readX),
          rows: [
            ...lines.map((s) => { const p = at(s, readX); return { s, name: s.name, unit: s.unit, value: p ? formatY(p.y) : '–' }; }),
            ...(gapAt(readX) ? [{ name: gapName!, value: gapAt(readX)! }] : []),
          ],
        }
      : { title: hi ? 'पढ़ने के लिए किसी निशान को छुएँ' : 'Touch a mark to read it', rows: [] };
  const spoken = `${read.title}${read.rows.length ? ': ' : ''}${read.rows.map((r) => `${r.name} ${r.value}`).join(', ')}`;

  const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  const shared = gapName && b ? a.points.filter((p) => at(b, p.x)) : [];

  // Table: one row per dot where there are dots (with the line's value beside it), otherwise one per date, newest first.
  const nearest = (s: Series, x: number) => s.points.reduce((m, p) => (Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m));
  const tableRows = () =>
    stops.length
      ? stops.map(({ s, p }) => ({
          key: `${s.id}${p.x}`,
          head: p.label ?? formatPoint(p.x),
          vals: [formatY(p.y), ...lines.map((c) => formatY(nearest(c, p.x).y))],
        }))
      : [...xGrid].reverse().map((x) => ({
          key: String(x),
          head: at(lines[0], x)?.label ?? formatPoint(x),
          vals: [...lines.map((s) => { const p = at(s, x); return p ? formatY(p.y) : '–'; }), ...(gapName ? [gapAt(x) ?? '–'] : [])],
        }));
  const columns = [...(stops.length ? [valueLabel ?? (hi ? 'दर' : 'Value')] : []), ...lines.map((s) => s.name), ...(gapName && !stops.length ? [gapName] : [])];

  return (
    <div className="ch" ref={wrap}>
      {dots.length > 0 && !showTable && (
        <ul className="ch-names" role="list" aria-label={hi ? 'संकेत' : 'Legend'}>
          {series.map((s) => <li key={s.id}><Key s={s} />{s.name}</li>)}
        </ul>
      )}

      {!showTable && (
        <>
          <div className="ch-read" aria-hidden="true">
            <span className="ch-when">{read.title}</span>
            {read.rows.map((r) => (
              <span className="ch-val" key={r.name}>
                {r.s && (lines.length > 1 || dots.length > 0) && <Key s={r.s} />}
                <strong>{r.value}</strong> {r.unit ?? r.name}
              </span>
            ))}
          </div>

          <div className="ch-plot" style={{ height }}>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              width="100%"
              height={height}
              role="slider"
              aria-label={ariaLabel}
              aria-valuemin={1}
              aria-valuemax={count}
              aria-valuenow={Math.max(1, index + 1)}
              aria-valuetext={spoken}
              tabIndex={0}
              onKeyDown={onKey}
              onBlur={() => setPicked(null)}
              onPointerDown={onPointer}
              onPointerMove={onPointer}
              // a finger lifting off keeps its reading; a mouse leaving goes back to the latest
              onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(null)}
            >
              <rect width={width} height={height} fill="transparent" />
              {yTicks.map((t) => (
                <g key={t}>
                  <line className="ch-grid" x1={pad.left} x2={width - pad.right} y1={sy(t)} y2={sy(t)} />
                  <text x={pad.left - 8} y={sy(t)} dy="0.34em" textAnchor="end">{formatTick(t)}</text>
                </g>
              ))}
              <line className="ch-axis" x1={pad.left} x2={width - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} />
              {xTicks.map((t) => (
                <g key={t}>
                  <line className="ch-axis" x1={sx(t)} x2={sx(t)} y1={pad.top + innerH} y2={pad.top + innerH + 5} />
                  <text x={sx(t)} y={pad.top + innerH + 21} textAnchor="middle">{formatX(t)}</text>
                </g>
              ))}
              {xTitle && <text x={pad.left + innerW / 2} y={height - 5} textAnchor="middle">{xTitle}</text>}

              {shared.length > 1 && (
                <>
                  <defs>
                    <pattern id={`h${uid}`} className="ch-hatch" width="8" height="4" patternUnits="userSpaceOnUse"><line x2="8" y1="2" y2="2" /></pattern>
                  </defs>
                  <path d={`${path(shared)}${path(shared.map((p) => at(b, p.x)!).reverse()).replace('M', 'L')}Z`} fill={`url(#h${uid})`} />
                </>
              )}

              {lines.map((s) => <path key={s.id} className={`ch-line${s.dashed ? ' dashed' : ''}`} d={path(s.points)} style={{ stroke: s.color }} />)}

              {readX !== null && picked && (
                <>
                  <line className="ch-cross" x1={sx(readX)} x2={sx(readX)} y1={pad.top} y2={pad.top + innerH} />
                  {lines.map((s) => { const p = at(s, readX); return p && <circle key={s.id} className="ch-ring" cx={sx(p.x)} cy={sy(p.y)} r="5.5" style={{ fill: s.color }} />; })}
                </>
              )}

              {endLabels.map(({ s, p, y }) => (
                <g key={s.id}>
                  <circle className="ch-ring" cx={sx(p.x)} cy={sy(p.y)} r="5" style={{ fill: s.color }} />
                  <text className="ch-end" x={sx(p.x) + 10} y={y} dy={s.shortName ? '-0.25em' : '0.34em'}>
                    {s.shortName && <tspan className="ch-sub">{s.shortName}</tspan>}
                    <tspan x={sx(p.x) + 10} dy={s.shortName ? '1.2em' : undefined}>{formatY(p.y)}</tspan>
                  </text>
                </g>
              ))}

              {stops.map(({ s, p, i }) => <Mark key={`${s.id}${i}`} s={s} x={sx(p.x)} y={sy(p.y)} />)}
              {stops.filter(({ p }) => p.tag).map(({ s, p, i }) => (
                <text key={`${s.id}${i}`} className="ch-tag" x={p.tagAt === 'right' ? sx(p.x) + 11 : Math.min(sx(p.x), width - textW(p.tag!) / 2 - 2)} y={sy(p.y) + (p.tagAt === 'right' ? 4 : p.tagAt === 'below' ? 23 : -13)} textAnchor={p.tagAt === 'right' ? 'start' : 'middle'}>
                  {p.tag}
                </text>
              ))}
              {dot && <circle className="ch-pick" cx={sx(dot.x)} cy={sy(dot.y)} r="10" />}
            </svg>
          </div>
        </>
      )}

      {showTable && (
        <div className="ch-table" style={{ maxHeight: height + 90 }} role="region" aria-label={ariaLabel} tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{tableXLabel ?? (hi ? 'तारीख़' : 'Date')}</th>
                {columns.map((c) => <th scope="col" key={c}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {tableRows().map((r) => (
                <tr key={r.key}><th scope="row">{r.head}</th>{r.vals.map((v, i) => <td key={i}>{v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="ch-foot">
        <button type="button" onClick={() => setShowTable((t) => !t)}>
          {showTable ? (hi ? 'चार्ट के रूप में देखें' : 'Show as chart') : hi ? 'तालिका के रूप में देखें' : 'Show as table'}
        </button>
        {!showTable && !dots.length && <p>{hi ? 'उँगली फिराकर तारीख़ चुनें' : 'Slide to read any date'}</p>}
      </div>
    </div>
  );
}
