import { useEffect, useRef, useState } from 'react';

interface Props {
  amount: number;
  years: number;
  /** % a year */
  rate: number;
  /** How many times interest is paid. */
  payments: number;
}

/** One wavy line (its radius at each angle), and the turn between the copies of it that make up a ring. */
interface Ring { r: number[]; step: number }

const SAMPLES = 360;
const STRANDS = [18, 14, 10];
// How far the copies fan out, as a share of one wave: a full turn blurs into an even ring, part of one leaves petals showing.
const FAN = [0.5, 0.62, 0.62];
const MS = 700;

const wave = (inner: number, outer: number, lobes: number) => {
  // Between two whole numbers of waves, mix both, so the line always closes and every amount draws its own pattern.
  const n = Math.floor(lobes);
  const f = lobes - n;
  return Array.from({ length: SAMPLES }, (_, i) => {
    const a = (2 * Math.PI * i) / SAMPLES;
    return (inner + outer) / 2 + ((outer - inner) / 2) * ((1 - f) * Math.cos(n * a) + f * Math.cos((n + 1) * a));
  });
};

/**
 * Outer ring: the interest. One petal for each payment, deeper the more interest there is.
 * Middle ring: the money lent. More waves for a larger amount. Centre: more waves for a higher rate.
 */
function rings({ amount, years, rate, payments }: Props): Ring[] {
  const share = Math.min(1, Math.pow((rate / 100) * years, 0.4));
  const edge = 98 - 62 * share;
  const money = 6 + 4 * Math.log10(Math.max(1, amount / 1000));
  const lobes = [payments, money, Math.round(rate * 2)];
  const bounds = [[edge, 98], [edge * 0.52, edge - 2], [edge * 0.14, edge * 0.5]];
  return lobes.map((n, i) => ({ r: wave(bounds[i][0], bounds[i][1], n), step: ((n === 1 ? 1 : FAN[i]) * 360) / Math.floor(n) / STRANDS[i] }));
}

const line = (r: number[]) =>
  `M${r.map((x, i) => {
    const a = (2 * Math.PI * i) / SAMPLES - Math.PI / 2;
    return `${(x * Math.cos(a)).toFixed(1)} ${(x * Math.sin(a)).toFixed(1)}`;
  }).join('L')}Z`;
const turn = (step: number, k: number) => `rotate(${(step * k).toFixed(3)})`;
const mix = (a: Ring, b: Ring, t: number): Ring => ({ r: a.r.map((x, i) => x + (b.r[i] - x) * t), step: a.step + (b.step - a.step) * t });

/**
 * The engraved medallion on the home certificate, drawn from the visitor's own loan. Decoration: every figure is in the
 * text beside it. React prints the first drawing (so it is there without JavaScript); later ones are written straight to
 * the SVG, moving only while it is on screen and only if the visitor has not asked for less motion.
 */
export default function Rosette({ amount, years, rate, payments }: Props) {
  const [first] = useState(() => rings({ amount, years, rate, payments }));
  const now = useRef(first);
  const svg = useRef<SVGSVGElement>(null);
  const drawn = useRef(false);

  useEffect(() => {
    if (!drawn.current) { drawn.current = true; return; }
    const el = svg.current!;
    const groups = [...el.querySelectorAll('g')].map((g) => ({ path: g.querySelector('path')!, uses: [...g.querySelectorAll('use')] }));
    const draw = (next: Ring[]) => {
      now.current = next;
      next.forEach((ring, i) => {
        groups[i].path.setAttribute('d', line(ring.r));
        groups[i].uses.forEach((u, k) => u.setAttribute('transform', turn(ring.step, k + 1)));
      });
    };
    const from = now.current;
    const to = rings({ amount, years, rate, payments });
    const onScreen = () => { const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !onScreen()) { draw(to); return; }
    let frame = 0;
    let start = 0;
    const tick = (t: number) => {
      start ||= t;
      const p = Math.min(1, (t - start) / MS);
      if (p >= 1 || !onScreen()) { draw(to); return; }
      draw(from.map((a, i) => mix(a, to[i], 1 - (1 - p) ** 3)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, years, rate, payments]);

  return (
    <svg ref={svg} className="rosette" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
      {first.map((ring, i) => (
        <g key={i}>
          <path id={`rosette-${i}`} d={line(ring.r)} />
          {Array.from({ length: STRANDS[i] - 1 }, (_, k) => <use key={k} href={`#rosette-${i}`} transform={turn(ring.step, k + 1)} />)}
        </g>
      ))}
    </svg>
  );
}
