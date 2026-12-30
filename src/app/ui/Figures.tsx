import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { sayAs, ticksFor, type Figure } from '../lib/figures.ts';
import { upper } from './bits.tsx';

/**
 * The drawings of a writing task: lines, bars, a pie, a table and the steps of a process, made from the figures in the content.
 * Nothing depends on a colour alone. Each line has its own dashes and marks, each area its own pattern, and the same figures stand below in a table.
 * Words are never inside a picture that is made smaller, so they stay as large as the learner wants them.
 */
const Dots = ({ slot }: { slot: number }) => [
  <circle cx="7" cy="7" r="4.500" />, <path d="M2.500 2.500h9v9h-9Z" />, <path d="M7 1.500 13 12.500H1Z" />, <path d="M7 1 13 7 7 13 1 7Z" />][slot]!;
const DASH = ['', '7 5', '1.500 5', '12 4 2 4'];
const Mark = ({ slot }: { slot: number }) => <svg class={`slot-${slot} mark`} viewBox="0 0 14 14" width="14" height="14"><Dots slot={slot} /></svg>;
/** A pattern for each area after the first. The gaps have the colour of the page. */
const PATTERN: ComponentChildren[] = [null, <path d="M-2 2 2-2M0 8 8 0M6 10 10 6" />, <path d="M2 2h.01M6 6h.01" stroke-width="2.600" stroke-linecap="round" />, <path d="M-2 6 2 10M0 0 8 8M6-2 10 2" />, <path d="M0 4H8" />, <path d="M0 4H8M4 0V8" />];
const Pattern = ({ id, slot }: { id: string; slot: number }) => <pattern id={id} class={`slot-${slot}`} width="8" height="8" patternUnits="userSpaceOnUse"><path class="fill" d="M0 0H8V8H0Z" /><g class="lines">{PATTERN[slot]}</g></pattern>;
const Area = ({ slot, cls = '' }: { slot: number; cls?: string }) => { const id = useId(); return <svg class={`area ${cls}`}><defs><Pattern id={id} slot={slot} /></defs><rect width="100%" height="100%" rx="2" fill={`url(#${id})`} /></svg>; };
const Swatch = ({ slot }: { slot: number }) => <Area slot={slot} cls="swatch" />;
const Key = ({ slot }: { slot: number }) => <span class="line-key"><svg class={`slot-${slot}`} viewBox="0 0 40 14" width="40" height="14"><path class="line" d="M0 7H40" stroke-dasharray={DASH[slot]} /><g transform="translate(13)"><Dots slot={slot} /></g></svg></span>;

type Of<T extends Figure['type']> = Extract<Figure, { type: T }>;
function Lines({ of }: { of: Of<'line'> }) {
  const ticks = ticksFor(Math.max(...of.series.flatMap(s => s.values))), top = ticks.at(-1)!, n = of.across.length, long = Math.max(...of.across.map(a => a.length)), x = (i: number) => (n > 1 ? 100 * i / (n - 1) : 50), y = (v: number) => 100 - 100 * v / top;
  return <div class="chart" aria-hidden="true"><ul class="keys">{of.series.map((s, i) => <li key={s.name}><Key slot={i} /> {s.name}</li>)}</ul>
    <div class={`plot ${n * long > 50 ? 'most' : n * long > 26 ? 'many' : n * long > 20 ? 'some' : ''}`} style={{ '--long': long }}><div class="ticks">{ticks.map(t => <span key={t} style={{ top: `${y(t)}%` }}>{sayAs(t)}</span>)}{/* the widest one keeps the room */}<span class="room">{sayAs(top)}</span></div>
      <div class="field-of"><svg viewBox="0 0 100 100" preserveAspectRatio="none">{ticks.map(t => <path key={t} class="grid" d={`M0 ${y(t)}H100`} />)}{of.series.map((s, i) => <path key={s.name} class={`line slot-${i}`} stroke-dasharray={DASH[i]} d={`M${s.values.map((v, k) => `${x(k)} ${y(v)}`).join('L')}`} />)}</svg>
        {of.series.map((s, i) => s.values.map((v, k) => <span key={`${i} ${k}`} class="dot" style={{ left: `${x(k)}%`, top: `${y(v)}%` }}><Mark slot={i} /></span>))}</div>
      <div class="along">{of.across.map((a, i) => <span key={a} style={{ left: `${x(i)}%` }}>{a}</span>)}</div></div></div>;
}
function Bars({ of }: { of: Of<'bar'> }) {
  const top = Math.max(...of.series.flatMap(s => s.values)) || 1, several = of.series.length > 1;
  return <div class="chart" aria-hidden="true">{several && <ul class="keys">{of.series.map((s, i) => <li key={s.name}><Swatch slot={i} /> {s.name}</li>)}</ul>}
    <ul class="bars">{of.across.map((a, k) => <li key={a}><b>{a}</b><div>{of.series.map((s, i) => <span key={s.name} class="bar" style={{ '--share': s.values[k]! / top }}><i><Area slot={i} /></i><span>{sayAs(s.values[k]!)}</span></span>)}</div></li>)}</ul></div>;
}
function Pie({ of }: { of: Of<'pie'> }) {
  const id = useId(), at = (share: number) => { const a = 2 * Math.PI * share / 100; return `${(50 + 48 * Math.sin(a)).toFixed(3)} ${(50 - 48 * Math.cos(a)).toFixed(3)}`; }; let from = 0;
  return <div class="chart pie" aria-hidden="true"><svg class="round" viewBox="0 0 100 100"><defs>{of.parts.map((p, i) => <Pattern key={p.name} id={`${id}-${i}`} slot={i} />)}</defs>{of.parts.map((p, i) => { const a = from; from += p.value; return p.value > 0 && <path key={p.name} class="slice" fill={`url(#${id}-${i})`} d={`M50 50L${at(a)}A48 48 0 ${p.value > 50 ? 1 : 0} 1 ${at(from)}Z`} />; })}</svg>
    <ul class="keys">{of.parts.map((p, i) => <li key={p.name}><Swatch slot={i} /> <span>{p.name}: <b>{sayAs(p.value, of.unit)}</b></span></li>)}</ul></div>;
}
/** A table that becomes a list where it has no room, like those of the reading. */
function Grid({ name, head, rows }: { name: string; head: readonly string[]; rows: readonly (readonly string[])[] }) {
  return <div class="gap-table figures-in" role="table" aria-label={name}><div class="heads" role="row" style={{ '--cols': head.length }}>{head.map((h, i) => <span key={i} role="columnheader">{h}</span>)}</div>
    {rows.map((r, k) => <div key={k} role="row" style={{ '--cols': head.length }}>{r.map((c, i) => i ? <div key={i} role="cell"><small aria-hidden="true">{head[i]}</small><span>{c}</span></div> : <span key={i} role="rowheader">{c}</span>)}</div>)}</div>;
}
const Steps = ({ of }: { of: Of<'steps'> }) => <><ol class="flow">{of.steps.map((s, i) => <li key={s.name}><span class="number" aria-hidden="true">{i + 1}</span><div><b>{s.name}</b><p>{s.text}</p></div></li>)}</ol>{of.round && <p class="round-again"><svg viewBox="0 0 36 28" width="36" height="28" aria-hidden="true"><path d="M8 4v8q0 8 8 8h6q8 0 8 -8V6M24 11l6 -6 6 6" /></svg><span>Then it begins again with step 1.</span></p>}</>;

const KIND = { line: 'Line graph', bar: 'Bar chart', pie: 'Pie chart', table: 'Table', steps: 'Process' } as const;
/** The same figures as a table: the first column has the times or the things, and each line or bar a column. */
export const asTable = (f: Of<'line'> | Of<'bar'> | Of<'pie'>): { head: string[]; rows: string[][] } => f.type === 'pie'
  ? { head: ['Part', f.unit === '%' ? 'Share' : f.unit], rows: f.parts.map(p => [p.name, sayAs(p.value, f.unit)]) }
  : { head: [f.type === 'line' ? 'When' : 'What', ...f.series.map(s => s.name)], rows: f.across.map((a, k) => [a, ...f.series.map(s => sayAs(s.values[k]!, f.unit))]) };

const One = ({ of: f }: { of: Figure }) => <figure class="figure"><figcaption><small>{KIND[f.type]}</small><b>{f.title}</b>{(f.type === 'line' || f.type === 'bar') && <small>{f.unit === '%' ? 'Per cent' : upper(f.unit)}</small>}</figcaption>
  {f.type === 'line' ? <Lines of={f} /> : f.type === 'bar' ? <Bars of={f} /> : f.type === 'pie' ? <Pie of={f} /> : f.type === 'table' ? <Grid name={f.title} head={f.head} rows={f.rows} /> : <Steps of={f} />}
  {f.type !== 'table' && f.type !== 'steps' && <details><summary>The same in a table</summary><Grid name={f.title} {...asTable(f)} /></details>}</figure>;
export const Figures = ({ of }: { of: readonly Figure[] }) => <section class="card figures">{of.map(f => <One key={f.title} of={f} />)}<p class="soft">Invented for this app.</p></section>;
