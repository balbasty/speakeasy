import { along } from '../lib/along.ts';
import type { Plan } from '../lib/types.ts';

/** A plan with letters, drawn from the content. The words for each letter are those of the questions, so the picture needs only its title. `taken`: letters that were chosen. */
export const PlanMap = ({ of: { title, h, north, areas, ways, spots, start }, taken = [] }: { of: Plan; taken?: readonly string[] }) => <svg class="map" viewBox={`0 0 100 ${h}`} role="img" aria-label={`Map: ${title}`}>
  {areas.map((a, i) => <rect key={i} class={`map-${a.kind}`} x={a.at[0]} y={a.at[1]} width={a.at[2]} height={a.at[3]} rx={a.kind === 'building' ? 0.6 : 2.5} />)}
  {ways.map((w, i) => <polyline key={i} class={`map-${w.kind}`} points={w.points.map(p => p.join()).join(' ')} />)}
  {areas.map((a, i) => a.name && <text key={i} x={a.at[0] + a.at[2] / 2} y={a.at[1] + a.at[3] / 2}>{a.name}</text>)}
  {ways.map((w, i) => { if (!w.name) return null; const { x, y, turn } = along(w.points); return <text key={i} x={x} y={y} transform={`rotate(${turn.toFixed(1)} ${x} ${y})`}>{w.name}</text>; })}
  {start && <g class="map-start" text-anchor={start.x > 60 ? 'end' : 'start'}><circle cx={start.x} cy={start.y} r="1.6" /><text x={start.x + (start.x > 60 ? -3 : 3)} y={start.y}>{start.name}</text></g>}
  {spots.map(s => <g key={s.letter} class={taken.includes(s.letter) ? 'map-spot taken' : 'map-spot'}><circle cx={s.x} cy={s.y} r="4" /><text x={s.x} y={s.y}>{s.letter}</text></g>)}
  {north && <text class="map-north" x="96" y="5">N ↑</text>}
</svg>;
