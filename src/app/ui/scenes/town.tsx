/** @jsxImportSource preact */
import { at, box, cloud, curve, disc, dog, house, line, person, shape, sky, sun, tree } from './kit.tsx';

const kite = <>{curve('hot', 3, 'M236 104q-10 8 -3 17t-4 17')}{shape('hot', 'M232 50L252 72L236 104L214 78Z')}{shape('light', 'M232 50L252 72L233 77Z')}{shape('sweet', 'M214 78L233 77L236 104Z')}{shape('light', 'M226 116l10 3 -9 5ZM225 133l10 2 -8 6Z')}</>;
const duck = <>{shape('cream', 'M0 0Q-2 -12 14 -11Q18 -24 27 -20Q33 -16 27 -10Q27 2 12 3Q2 3 0 0Z')}{shape('hot', 'M30 -17l8 3 -9 2Z')}{disc('line', 25, -16, 1.3)}</>;
const paper = <>{shape('paper', 'M18 -112L38 -106L58 -112V-76L38 -70L18 -76Z')}{curve('steel', 1.5, 'M38 -104V-72')}{[-102, -94, -86].map(y => <g key={y}>{curve('steel', 2, `M22 ${y}l12 3.500M42 ${y + 3.5}l12 -3.500`)}</g>)}</>;

export const park = () => <>
  {sky()}{sun(346, 42)}{cloud(40, 48)}{cloud(206, 34, 0.75)}
  {shape('far', 'M0 150Q60 122 130 146T270 138T400 148V200H0Z')}{shape('grass', 'M0 176Q200 160 400 176V300H0Z')}{shape('path', 'M0 262Q150 226 400 250V282Q170 262 0 300Z')}
  {tree(40, 214, 1.15)}{disc('water', 290, 200, 72, 16)}{curve('cloud', 2, 'M250 203h20M322 197h22M282 210h18')}{at(262, 199, 0.8, duck)}{at(300, 203, 0.62, duck)}
  {box('wood', 74, 196, 94, 6)}{box('wood', 74, 182, 94, 7)}{box('line', 80, 196, 5, 46)}{box('line', 156, 196, 5, 46)}{box('wood', 70, 212, 102, 8)}
  {at(106, 246, 1, person({ pose: 'sit', skin: 1, hair: 'steel', cut: 'bald', top: 'hot', low: 'navy', holds: paper, near: [12, -82, 24, -86] }))}
  {curve('cloud', 1.6, 'M341.500 162Q310 96 236 82')}{kite}
  {at(354, 268, 0.78, person({ pose: 'wide', skin: 3, hair: 'line', cut: 'curly', top: 'light', low: 'cool', shoe: 'hot', near: [22, -116, 16, -136], far: [-24, -112, -34, -126] }), true)}
  {curve('line', 2, 'M252 211Q268 240 281 262')}
  {at(216, 290, 0.9, <>{line('navy', 12, [-4, -62], [-16, -34], [-40, -26])}{shape('hot', 'M-38 -20L-46 -34L-40 -38L-32 -24Z')}{line('navy', 12, [4, -62], [24, -42], [18, -8])}{shape('hot', 'M12 0V-8H23Q32 -7 32 0Z')}{person({ pose: 'none', skin: 2, hair: 'brown', cut: 'pony', top: 'sweet', low: 'navy', near: [20, -80, 40, -88], far: [-28, -90, -24, -72] })}</>)}
  {at(269, 296, 0.9, dog())}
</>;

const pile = (c: 'hot' | 'leaf' | 'light', x: number, y = 200, n = 4) => <>{[0, 1, 2].flatMap(j => Array.from({ length: n - j }, (_, i) => <g key={`${i} ${j}`}>{disc(c, x + i * 12.25 + (j % 2) * 6.3, y - j * 9.45, 7)}</g>))}</>;
const bike = <>{[0, 66].map(x => <g key={x}>{curve('line', 4, `M${x - 23} 0a23 23 0 0 1 46 0a23 23 0 0 1 -46 0`)}{disc('line', x, 0, 3)}</g>)}{line('hot', 4, [0, 0], [22, -32], [54, -32], [30, 0], [0, 0])}{line('hot', 4, [22, -32], [30, 0])}{line('hot', 4, [66, 0], [50, -44], [60, -48])}{line('hot', 4, [22, -32], [19, -41])}{line('line', 6, [11, -42], [27, -42])}</>;
export const market = () => <>
  {sky()}{house('house', 0, 40, 92, 210)}{house('house2', 92, 30, 104, 210, 'hot2')}{house('house3', 196, 48, 104, 210, 'cool2')}{house('house', 300, 34, 100, 210)}{box('road', 0, 206, 400, 94)}{box('path', 0, 206, 400, 6)}
  {box('metal2', 150, 110, 7, 150)}{box('metal2', 366, 110, 7, 150)}{Array.from({ length: 8 }, (_, i) => <g key={i}>{shape(i % 2 ? 'cream' : 'hot', `M${140 + i * 30.5} 84h30.500V116q-15.250 14 -30.500 0Z`)}</g>)}{shape('hot2', 'M146 76H378L384 86H140Z')}
  {at(262, 284, 1, person({ pose: 'none', skin: 3, hair: 'line', cut: 'short', top: 'leaf', low: 'navy', apron: 'cream', near: [26, -86, 16, -76], far: [-26, -84, -50, -88] }))}
  {shape('wood', 'M206 192H376L384 212H198Z')}{box('cool', 202, 212, 178, 52)}{curve('cool2', 2, 'M232 214V262M262 214V262M292 214V262M322 214V262M352 214V262')}
  {pile('hot', 216)}{pile('leaf', 330)}{[0, 1, 2].map(i => <g key={i}>{curve('light', 7, `M${276 + i * 13} 186q0 14 14 16`)}</g>)}{line('brown', 4, [276, 186], [304, 184])}
  {at(18, 262, 0.82, bike)}
  {at(150, 286, 1.06, person({ skirt: true, skin: 1, hair: 'brown', cut: 'bun', top: 'sweet', low: 'navy', near: [28, -86, 46, -92], far: [-22, -80, -18, -60] }))}
  {shape('paper', 'M193 188L190 214H216L213 188Z')}{curve('metal', 2.5, 'M197 188q6 -13 12 0')}{disc('hot', 199, 186, 5)}{disc('leaf', 207, 185, 5)}
  {at(130, 226, 0.95, <>{curve('metal2', 4, 'M-15 0Q0 -34 15 0')}{shape('leaf', 'M-10 0q-4 -12 4 -16q6 8 2 16Z')}{disc('hot', 7, -2, 6)}{shape('metal', 'M-19 0H19L14 24H-14Z')}{curve('metal2', 2, 'M-16 8H16M-15 16H15')}</>)}
</>;
