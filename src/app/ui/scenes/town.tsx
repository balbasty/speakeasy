/** @jsxImportSource preact */
import { at, box, cloud, curve, disc, dog, house, line, person, shape, sky, sun, tree, turned } from './kit.tsx';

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
export const bike = <>{[0, 66].map(x => <g key={x}>{curve('line', 4, `M${x - 23} 0a23 23 0 0 1 46 0a23 23 0 0 1 -46 0`)}{disc('line', x, 0, 3)}</g>)}{line('hot', 4, [0, 0], [22, -32], [54, -32], [30, 0], [0, 0])}{line('hot', 4, [22, -32], [30, 0])}{line('hot', 4, [66, 0], [50, -44], [60, -48])}{line('hot', 4, [22, -32], [19, -41])}{line('line', 6, [11, -42], [27, -42])}</>;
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

/* It has big wheels and looks to the right. Whoever sits in it has the pose “sit”. */
const wheelchair = <>{line('line', 5, [-18, -84], [-16, -40], [16, -40], [26, -8], [36, -6])}{line('line', 5, [-18, -84], [-28, -86])}{curve('line', 4, 'M-26 -22a22 22 0 0 1 44 0a22 22 0 0 1 -44 0')}{disc('steel', -4, -22, 4)}{curve('steel', 1.5, 'M-26 -22H18M-4 -44V0')}{disc('line', 24, -5, 6)}</>;
const rain = (x: number, y: number) => <g key={`${x} ${y}`}>{line('cloud', 1.8, [x, y], [x - 4, y + 13])}</g>;
export const busStop = () => <>
  {sky()}{house('house', 0, 30, 110, 210)}{house('house3', 110, 52, 96, 210, 'cool2')}{house('house2', 206, 40, 100, 210)}{house('house', 306, 56, 94, 210, 'hot2')}
  {at(18, 40, 1.6, shape('steel', 'M0 0q4 -14 19 -11q10 -13 24 -2q16 -2 16 13Z'))}{at(166, 38, 1.5, shape('steel', 'M0 0q4 -14 19 -11q10 -13 24 -2q16 -2 16 13Z'))}{at(304, 42, 1.5, shape('steel', 'M0 0q4 -14 19 -11q10 -13 24 -2q16 -2 16 13Z'))}
  {box('road', 0, 204, 400, 96)}{box('path', 0, 250, 400, 50)}{box('wall2', 0, 248, 400, 5)}
  {at(30, 0, 1, <>
    {box('hot', 262, 92, 150, 140, 12)}{box('glass', 270, 104, 42, 62, 4)}{box('glass', 322, 104, 40, 50, 4)}{box('glass', 370, 104, 40, 50, 4)}{at(291, 136, 0.9, <>{shape('line', 'M-16 -2Q-18 -19 0 -19Q17 -19 16 -2L16 10H-17Z')}{disc('skin4', 0, 0, 14)}{shape('line', 'M-15 2Q-18 -18 0 -18Q17 -18 15 0Q11 -8 3 -9Q-9 -8 -10 3Z')}{disc('line', 3, 0, 1.7)}{disc('line', 10, 0, 1.7)}{curve('line', 1.6, 'M3 7Q7 10 10 6.500')}{shape('navy', 'M-18 33Q-18 14 0 14T18 33Z')}</>, true)}{line('line', 4, [276, 168], [282, 150])}{box('hot', 262, 166, 150, 30)}{box('cream', 262, 176, 150, 7)}{at(342, 148, 0.8, <>{disc('skin3', 0, -6, 13)}{shape('line', 'M-14 -6Q-15 -22 0 -22T14 -6Q0 -14 -14 -6Z')}{shape('leaf', 'M-16 8Q0 4 16 8Z')}</>)}
    {box('light', 264, 200, 14, 10, 3)}{disc('line', 300, 230, 19)}{disc('steel', 300, 230, 8)}{disc('line', 386, 230, 19)}{disc('steel', 386, 230, 8)}
  </>)}
  {box('glass', 24, 108, 136, 134)}{box('metal2', 20, 104, 6, 160)}{box('metal2', 158, 104, 6, 160)}{shape('cool2', 'M8 92H178L172 106H14Z')}
  {at(62, 276, 0.86, <>{box('hot', -28, -106, 20, 42, 6)}{person({ skin: 3, hair: 'line', cut: 'pony', top: 'light', low: 'navy', near: [24, -82, 20, -106], holds: null })}{box('line', 16, -118, 10, 17, 2)}</>)}
  {at(122, 280, 0.94, <>{wheelchair}{person({ pose: 'sit', skin: 1, hair: 'brown', cut: 'short', beard: true, top: 'cool', low: 'navy', near: [14, -78, 26, -68] })}</>)}
  {at(214, 288, 1, person({ skin: 2, hair: 'brown', cut: 'long', top: 'plum', low: 'navy', shoe: 'hot2', near: [26, -84, 22, -108], far: [-22, -80, -16, -62] }))}{line('line', 3, [236, 186], [233, 112])}{at(232, 92, 0.84, <>{shape('light', 'M-62 46Q-54 4 0 0Q54 4 64 46Q50 38 34 46Q18 38 1 46Q-16 38 -32 46Q-48 38 -62 46Z')}{curve('metal', 1.8, 'M0 0Q-32 16 -32 46M0 0Q34 16 34 46')}</>)}
  {disc('water', 330, 276, 46, 8)}{([[14, 60], [200, 70], [190, 180], [320, 66], [384, 76], [246, 70], [226, 48], [330, 246], [186, 226], [374, 250], [300, 258], [270, 256], [12, 150], [6, 220], [14, 262], [286, 176]] as const).map(([x, y]) => rain(x, y))}
</>;

const windowOf = (x: number) => <g key={x}>{box('glass', x, 104, 52, 44, 5)}</g>;
export const station = () => <>
  {box('wall', 0, 0, 400, 300)}{box('wall2', 0, 0, 400, 16)}{[30, 200, 370].map(x => <g key={x}>{box('wall2', x - 5, 16, 10, 80)}{line('wall2', 5, [x - 26, 18], [x, 44], [x + 26, 18])}</g>)}
  {shape('cool', 'M-10 88H330Q388 92 396 168V206H-10Z')}{box('cool2', -10, 166, 405, 40)}{[10, 76, 214].map(windowOf)}{box('cream', 144, 100, 52, 104, 4)}{box('glass', 149, 108, 19, 56, 2)}{box('glass', 173, 108, 19, 56, 2)}{shape('glass', 'M334 104Q362 108 374 148H334Z')}{box('light', 380, 176, 12, 9, 3)}
  {at(244, 142, 0.72, <>{shape('hot', 'M-18 16Q-16 2 0 2T18 16Z')}{at(0, -14, 1, <>{shape('brown', 'M-16 -2Q-18 -19 0 -19Q17 -19 16 -2L17 20H-17Z')}{disc('skin1', 0, 0, 14)}{shape('brown', 'M-15 2Q-18 -18 0 -18Q17 -18 15 0Q11 -8 3 -9Q-9 -8 -10 3Z')}{disc('line', -6, 0, 1.7)}{disc('line', 4, 0, 1.7)}{curve('line', 1.6, 'M-5 7Q0 11 4 7')}</>)}{line('hot', 9, [16, 12], [26, -2])}{line('skin1', 8, [26, -2], [25, -20])}{disc('skin1', 25, -23, 6)}</>)}
  {box('line', 0, 206, 400, 14)}{box('floor', 0, 220, 400, 80)}{box('light', 0, 226, 400, 5)}
  {disc('line', 300, 50, 25)}{disc('cream', 300, 50, 21)}{line('line', 3, [300, 50], [300, 35])}{line('line', 3, [300, 50], [311, 56])}{box('line', 297, 14, 6, 12)}
  {box('wood', 12, 240, 104, 7)}{box('wood', 12, 222, 104, 7)}{box('line', 20, 246, 5, 32)}{box('line', 102, 246, 5, 32)}
  {at(52, 282, 0.94, person({ pose: 'sit', skin: 4, hair: 'hot2', cut: 'bob', top: 'sweet', low: 'navy', near: [14, -86, 22, -106], holds: <>{shape('light', 'M14 -112L34 -116L30 -100Z')}{shape('leaf', 'M15 -110L32 -113L31 -109L16 -106Z')}</> }))}
  {at(196, 282, 1, person({ skin: 3, hair: 'line', cut: 'short', beard: true, top: 'light', low: 'cool2', near: [32, -114, 34, -142], far: [-24, -84, -18, -64] }))}
  {at(330, 290, 1, <>{line('line', 4, [-44, -52], [-40, -76], [-28, -76])}{turned(-10, -50, -20, <>{box('hot', -74, -50, 44, 44, 5)}{curve('hot2', 3, 'M-62 -50V-6M-42 -50V-6')}</>)}{disc('line', -64, -2, 4)}{disc('line', -36, -6, 4)}{line('navy', 13, [-4, -62], [-16, -34], [-30, -12])}{line('navy', 13, [4, -62], [24, -42], [22, -8])}{shape('line', 'M-36 -8l10 -4 3 10 -12 3Z')}{shape('line', 'M16 0V-8H27Q36 -7 36 0Z')}{person({ pose: 'none', lean: 6, skin: 1, hair: 'brown', cut: 'short', top: 'leaf', low: 'navy', near: [24, -84, 36, -100], far: [-22, -88, -34, -78] })}</>)}
</>;
