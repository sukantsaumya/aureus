import { useEffect, useId, useMemo, useRef, useState } from 'react';

/**
 * One chart component for every plot on the site: lines (with a crosshair that
 * snaps to the nearest x) and dots (each with its own 24px hit area). One y-axis,
 * hairline grid, end labels, a legend for 2+ series, and a table view, so no value
 * is reachable only by hovering.
 */

export interface Series {
  id: string;
  name: string;
  color: string; // a CSS variable, e.g. var(--series-1)
  kind?: 'line' | 'dots';
  points: { x: number; y: number; label?: string }[];
  endLabel?: boolean;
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
}

const PAD = { top: 12, right: 64, bottom: 30, left: 52 };

function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

function timeTicks(min: number, max: number): number[] {
  const years = (max - min) / (365.25 * 86_400_000);
  const startY = new Date(min).getUTCFullYear();
  const endY = new Date(max).getUTCFullYear();
  if (years > 2) {
    const every = years > 20 ? 5 : years > 8 ? 2 : 1;
    const out = [];
    for (let y = Math.ceil(startY / every) * every; y <= endY; y += every) {
      const t = Date.UTC(y, 0, 1);
      if (t >= min && t <= max) out.push(t);
    }
    return out;
  }
  const out = [];
  const months = years > 0.6 ? 3 : 1;
  const d = new Date(min);
  for (let m = d.getUTCMonth() + 1; ; m += months) {
    const t = Date.UTC(d.getUTCFullYear(), m, 1);
    if (t > max) break;
    if (new Date(t).getUTCMonth() % months === 0) out.push(t);
  }
  return out;
}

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
}: Props) {
  const hi = lang === 'hi';
  const xLabel = tableXLabel ?? (hi ? 'तारीख़' : 'Date');
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [hoverDot, setHoverDot] = useState<{ s: Series; i: number } | null>(null);
  const [showTable, setShowTable] = useState(false);
  const id = useId();

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const compact = width < 480;
  const pad = { ...PAD, right: compact ? 12 : PAD.right, left: compact ? 44 : PAD.left };
  const all = series.flatMap((s) => s.points);
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  if (yZero) y0 = Math.min(0, y0);
  const yPad = (y1 - y0 || 1) * 0.08;
  const yTicks = niceTicks(y0 - (yZero ? 0 : yPad), y1 + yPad, compact ? 4 : 5);
  y0 = Math.min(y0, yTicks[0]);
  y1 = Math.max(y1, yTicks[yTicks.length - 1]);
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const sx = (x: number) => pad.left + ((x - x0) / (x1 - x0 || 1)) * innerW;
  const sy = (y: number) => pad.top + (1 - (y - y0) / (y1 - y0 || 1)) * innerH;
  const xTicks = ticksX ?? (xType === 'time' ? timeTicks(x0, x1) : niceTicks(x0, x1, compact ? 4 : 6));

  const lines = series.filter((s) => s.kind !== 'dots');
  const dots = series.filter((s) => s.kind === 'dots');
  const xGrid = useMemo(
    () => [...new Set(lines.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b),
    [series],
  );

  const nearest = (x: number) => {
    let best = xGrid[0];
    for (const g of xGrid) if (Math.abs(g - x) < Math.abs(best - x)) best = g;
    return best;
  };
  const valueAt = (s: Series, x: number) => {
    let best = s.points[0];
    for (const p of s.points) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    return best;
  };

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!lines.length) return;
    const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const x = x0 + ((e.clientX - r.left - pad.left) / innerW) * (x1 - x0);
    setHoverX(nearest(x));
    setHoverDot(null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!xGrid.length) return;
    const i = hoverX === null ? xGrid.length - 1 : xGrid.indexOf(hoverX);
    const step = e.shiftKey ? Math.max(1, Math.round(xGrid.length / 20)) : 1;
    if (e.key === 'ArrowLeft') setHoverX(xGrid[Math.max(0, i - step)]);
    else if (e.key === 'ArrowRight') setHoverX(xGrid[Math.min(xGrid.length - 1, i + step)]);
    else if (e.key === 'Escape') setHoverX(null);
    else return;
    e.preventDefault();
  };

  const path = (s: Series) =>
    s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');

  // Tooltip content and position.
  let tip: { x: number; y: number; title: string; rows: { color: string; name: string; value: string }[] } | null =
    null;
  if (hoverDot) {
    const p = hoverDot.s.points[hoverDot.i];
    tip = {
      x: sx(p.x),
      y: sy(p.y),
      title: p.label ?? formatX(p.x),
      rows: [{ color: hoverDot.s.color, name: hoverDot.s.name, value: formatY(p.y) }],
    };
  } else if (hoverX !== null) {
    tip = {
      x: sx(hoverX),
      y: pad.top,
      title: formatX(hoverX),
      rows: lines.map((s) => ({ color: s.color, name: s.name, value: formatY(valueAt(s, hoverX).y) })),
    };
  }

  const legend = series.length > 1;
  const tableRows = useMemo(() => {
    const keys = [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b);
    const sample = keys.length > 60 ? keys.filter((_, i) => i % Math.ceil(keys.length / 60) === 0 || i === keys.length - 1) : keys;
    return sample.map((k) => ({
      x: k,
      vals: series.map((s) => s.points.find((p) => p.x === k)),
    }));
  }, [series]);

  return (
    <div className="chart" ref={wrap}>
      {legend && (
        <ul className="legend" aria-label={hi ? 'संकेत' : 'Legend'}>
          {series.map((s) => (
            <li key={s.id}>
              {s.kind === 'dots' ? (
                <svg width="12" height="12" aria-hidden="true">
                  <circle cx="6" cy="6" r="4.5" fill={s.color} />
                </svg>
              ) : (
                <svg width="18" height="12" aria-hidden="true">
                  <line x1="1" x2="17" y1="6" y2="6" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              )}
              {s.name}
            </li>
          ))}
        </ul>
      )}

      {!showTable && (
        <div className="plot" style={{ height }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width="100%"
            role="img"
            aria-label={ariaLabel}
            tabIndex={lines.length ? 0 : -1}
            onKeyDown={onKey}
            onBlur={() => setHoverX(null)}
          >
            {yTicks.map((t) => (
              <g key={t}>
                <line className="grid" x1={pad.left} x2={width - pad.right} y1={sy(t)} y2={sy(t)} />
                <text className="tick" x={pad.left - 8} y={sy(t)} dy="0.32em" textAnchor="end">
                  {formatY(t)}
                </text>
              </g>
            ))}
            <line className="axis" x1={pad.left} x2={width - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} />
            {xTicks.map((t) => (
              <text key={t} className="tick" x={sx(t)} y={height - 8} textAnchor="middle">
                {formatX(t)}
              </text>
            ))}

            {lines.map((s) => (
              <path key={s.id} d={path(s)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            ))}

            <rect
              x={pad.left}
              y={pad.top}
              width={innerW}
              height={innerH}
              fill="transparent"
              onPointerMove={onMove}
              onPointerLeave={() => setHoverX(null)}
            />

            {hoverX !== null && !hoverDot && (
              <g pointerEvents="none">
                <line className="crosshair" x1={sx(hoverX)} x2={sx(hoverX)} y1={pad.top} y2={pad.top + innerH} />
                {lines.map((s) => {
                  const p = valueAt(s, hoverX);
                  return <circle key={s.id} cx={sx(p.x)} cy={sy(p.y)} r="4.5" fill={s.color} className="ring" />;
                })}
              </g>
            )}

            {lines
              .filter((s) => s.endLabel && !compact)
              .map((s) => {
                const p = s.points[s.points.length - 1];
                return (
                  <g key={s.id} pointerEvents="none">
                    <circle cx={sx(p.x)} cy={sy(p.y)} r="4" fill={s.color} className="ring" />
                    <text className="end-label" x={sx(p.x) + 9} y={sy(p.y)} dy="0.32em">
                      {formatY(p.y)}
                    </text>
                  </g>
                );
              })}

            {dots.map((s) =>
              s.points.map((p, i) => (
                <g
                  key={`${s.id}-${i}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${s.name}, ${p.label ?? formatX(p.x)}: ${formatY(p.y)}`}
                  onPointerEnter={() => setHoverDot({ s, i })}
                  onPointerLeave={() => setHoverDot(null)}
                  onFocus={() => setHoverDot({ s, i })}
                  onBlur={() => setHoverDot(null)}
                  className="dot"
                >
                  <circle cx={sx(p.x)} cy={sy(p.y)} r="12" fill="transparent" />
                  <circle cx={sx(p.x)} cy={sy(p.y)} r={hoverDot?.s === s && hoverDot.i === i ? 6 : 4.5} fill={s.color} className="ring" />
                </g>
              )),
            )}
          </svg>

          {tip && (
            <div
              className="tooltip"
              role="status"
              style={{
                left: Math.min(Math.max(tip.x, 90), width - 90),
                top: tip.y,
                transform: `translate(-50%, ${hoverDot ? 'calc(-100% - 14px)' : '0'})`,
              }}
            >
              <div className="tooltip-title">{tip.title}</div>
              {tip.rows.map((row) => (
                <div className="tooltip-row" key={row.name}>
                  <span className="tooltip-key" style={{ background: row.color }} />
                  <strong>{row.value}</strong>
                  <span className="tooltip-name">{row.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showTable && (
        <div className="table-wrap" style={{ maxHeight: height + 40 }}>
          <table>
            <thead>
              <tr>
                <th scope="col">{xLabel}</th>
                {series.map((s) => (
                  <th scope="col" key={s.id}>
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => (
                <tr key={row.x}>
                  <th scope="row">{row.vals.find((v) => v?.label)?.label ?? formatX(row.x)}</th>
                  {row.vals.map((v, i) => (
                    <td key={i}>{v ? formatY(v.y) : '–'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button className="link-button" type="button" aria-controls={id} onClick={() => setShowTable((t) => !t)}>
        {showTable ? (hi ? 'चार्ट के रूप में देखें' : 'Show as chart') : (hi ? 'तालिका के रूप में देखें' : 'Show as table')}
      </button>
    </div>
  );
}
