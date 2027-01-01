/** @jsxImportSource preact */
import { at, books, box, curve, disc, line, person, plant, room, shape, table, turned, window_, type Colour } from './kit.tsx';
import { bike } from './town.tsx';

const chair = (x: number, y: number, c: Colour = 'hot2') => <>{line(c, 5, [x - 16, y - 78], [x - 14, y - 38], [x + 14, y - 38])}{line(c, 5, [x - 14, y - 38], [x - 16, y])}{line(c, 5, [x + 14, y - 38], [x + 16, y])}</>;
export const classroom = () => <>
  {room(222)}{window_(16, 30, 92, 84)}{box('wood', 152, 24, 190, 108, 4)}{box('cool2', 160, 32, 174, 92)}
  {curve('cream', 3, 'M200 102V74L224 54L248 74V102ZM216 102V86H230V102')}{curve('light', 3, 'M282 62a11 11 0 0 1 22 0a11 11 0 0 1 -22 0M293 42V36M293 82V88M273 62H267M313 62H319M279 48l-4 -4M307 48l4 -4')}{curve('leaf2', 3, 'M176 104H320')}{box('cream', 250, 128, 16, 4, 1)}
  {box('cool', 348, 160, 52, 64)}{box('cool2', 354, 166, 40, 24, 2)}{box('cool2', 354, 194, 40, 24, 2)}{curve('metal2', 3, 'M376 112Q400 130 378 150M376 150V160M364 160H388')}{disc('water', 374, 132, 16)}{shape('leaf', 'M364 124q8 -8 14 -2q-2 8 -8 8q2 8 -4 8q-4 -6 -2 -14ZM378 134q8 -4 10 2q-4 8 -10 8Z')}
  {at(302, 272, 1, person({ skin: 2, hair: 'line', cut: 'short', beard: true, glasses: true, top: 'light', low: 'navy', near: [26, -106, 44, -132], far: [-22, -84, -12, -66] }), true)}
  {chair(44, 290)}{at(46, 290, 0.84, person({ pose: 'sit', skin: 3, hair: 'line', cut: 'bun', top: 'hot', low: 'navy', shoe: 'cool', near: [22, -118, 20, -150], far: [0, -80, 30, -78] }))}{table(72, 228, 64, 290)}{box('paper', 90, 224, 26, 4)}
  {chair(168, 296)}{at(170, 296, 0.84, person({ pose: 'sit', skin: 1, hair: 'brown', cut: 'short', top: 'leaf', low: 'navy', shoe: 'hot', near: [18, -84, 38, -94] }))}{table(194, 234, 66, 296)}{box('paper', 206, 230, 28, 4)}{line('hot', 3, [203, 231], [207, 213])}{disc('hot', 246, 228, 6)}{line('leaf', 2.5, [246, 222], [249, 217])}
</>;

const cup = (x: number, y: number, c: Colour = 'cream') => <>{shape(c, `M${x} ${y - 13}h15v8q0 5 -5 5h-5q-5 0 -5 -5Z`)}{curve(c, 2.5, `M${x + 15} ${y - 10}q7 0 0 7`)}</>;
export const cafe = () => <>
  {room(218)}{window_(18, 28, 118, 92)}{[170, 232].map(x => <g key={x}>{line('line', 2, [x, 0], [x, 40])}{shape('hot', `M${x - 16} 54Q${x - 14} 38 ${x} 38T${x + 16} 54Z`)}{disc('light', x, 56, 5)}</g>)}
  {box('metal', 284, 56, 116, 6)}{[292, 312, 332].map(x => <g key={x}>{cup(x, 56, x === 312 ? 'cool' : 'cream')}</g>)}{box('hot', 356, 30, 14, 26, 3)}{box('light', 374, 36, 16, 20, 3)}
  {box('wood', 274, 150, 126, 8)}{box('cool', 280, 158, 120, 92)}{curve('cool2', 2, 'M310 160V248M340 160V248M370 160V248')}{box('steel', 344, 106, 50, 44, 4)}{box('line', 350, 114, 38, 10, 2)}{box('line', 356, 132, 26, 18)}{cup(360, 150)}
  {box('cream', 306, 126, 6, 22)}{box('cream', 294, 146, 30, 4, 2)}{box('sweet', 292, 110, 34, 16, 4)}{shape('hot', 'M292 116Q300 124 309 116T326 116V112Q326 108 321 108H297Q292 108 292 112Z')}{disc('hot2', 309, 105, 4)}
  {at(246, 276, 1, person({ pose: 'walk', skin: 1, hair: 'hot2', cut: 'short', top: 'navy', low: 'line', apron: 'hot', near: [28, -92, 50, -112], far: [-24, -84, -18, -64] }), true)}{box('metal2', 166, 158, 52, 5, 2)}{cup(172, 158)}{cup(192, 158, 'light')}
  {chair(36, 290)}{at(38, 290, 0.96, person({ pose: 'sit', skin: 3, hair: 'line', cut: 'bald', beard: true, top: 'leaf', low: 'navy', near: [22, -90, 34, -104] }))}{cup(74, 206)}
  {at(0, 0, 1, <g transform="translate(400 0) scale(-1 1)">{chair(246, 290)}</g>)}{at(152, 290, 0.96, person({ pose: 'sit', skin: 4, hair: 'line', cut: 'scarf', top: 'sweet', low: 'plum', near: [22, -84, 28, -66], far: [6, -80, 26, -92] }), true)}{box('metal2', 92, 222, 8, 66)}{box('metal2', 76, 284, 40, 6, 3)}{box('metal', 58, 216, 76, 8, 3)}{shape('sweet', 'M98 216V204L120 208V216Z')}{box('hot', 98, 209, 22, 3)}
  {chair(318, 292)}{at(320, 292, 0.96, person({ pose: 'sit', skin: 2, hair: 'brown', cut: 'pony', glasses: true, top: 'light', low: 'navy', near: [18, -80, 38, -78], far: [0, -80, 32, -76] }))}{box('metal2', 376, 224, 8, 66)}{box('metal', 340, 218, 60, 8, 3)}{shape('steel', 'M358 216H386L394 190H390L382 212H358Z')}
</>;

const row = (x: number, y: number, k: number) => books(x, y, ([['hot', 9, 34], ['cream', 7, 30], ['cool', 11, 36], ['light', 8, 28], ['plum', 9, 34], ['sweet', 7, 31], ['leaf', 10, 35], ['hot2', 8, 29], ['navy', 9, 36], ['metal', 8, 32], ['cool2', 10, 30]] as const).map((_, i, all) => all[(i * 3 + k) % all.length]!));
export const library = () => <>
  {room(224)}{[0, 1].map(s => <g key={s}>{box('wood', 14 + s * 136, 20, 128, 206, 3)}{[0, 1, 2, 3].map(r => <g key={r}>{box('brown', 20 + s * 136, 28 + r * 49, 116, 43)}{row(22 + s * 136, 71 + r * 49, s * 4 + r * 2)}</g>)}</g>)}
  {box('brown', 229, 77, 37, 43)}{window_(300, 28, 84, 76)}
  {line('metal', 5, [192, 274], [204, 214])}{line('metal', 5, [246, 274], [234, 214])}{box('metal', 198, 210, 42, 7, 2)}{line('metal', 4, [197, 246], [241, 246])}
  {at(218, 210, 0.86, person({ skin: 4, hair: 'hot', cut: 'scarf', top: 'light', low: 'navy', near: [22, -112, 28, -130], far: [-22, -84, -12, -68], holds: null }))}{turned(8, 242, 92, box('cool', 236, 78, 9, 30, 1))}
  {at(92, 290, 0.84, person({ pose: 'walk', skin: 2, hair: 'line', cut: 'curly', top: 'hot', low: 'cool2', shoe: 'light', near: [18, -74, 40, -74], far: [-2, -76, 34, -72], holds: <>{([['cool', 0], ['light', 1], ['cream', 2], ['plum', 3], ['leaf', 4], ['hot2', 5]] as const).map(([c, k]) => <g key={k}>{box(c, 20 + (k % 2) * 3, -84 - k * 9, 30, 8, 1)}</g>)}</> }))}
  {shape('cool2', 'M294 176Q294 164 306 164H312Q322 164 322 176V236H294Z')}{at(330, 282, 1, person({ pose: 'sit', skin: 1, hair: 'brown', cut: 'long', top: 'leaf', low: 'navy', shoe: 'hot2', near: [14, -84, 28, -86], holds: <>{shape('cream', 'M22 -106L38 -100L54 -106V-80L38 -74L22 -80Z')}{curve('steel', 1.5, 'M38 -99V-75')}</> }))}{box('cool', 300, 238, 62, 26, 8)}{box('line', 306, 262, 6, 20)}{box('line', 350, 262, 6, 20)}{box('cool', 300, 214, 44, 10, 5)}
  {plant(384, 282, 1.1)}
</>;

const spanner = (x: number, y: number, size = 1) => at(x, y, size, <>{line('steel', 5, [0, 8], [0, 34])}{curve('steel', 5, 'M-6 -4Q-8 6 0 7Q8 6 6 -4')}</>);
export const workshop = () => <>
  {room(226)}{window_(290, 28, 92, 74)}{box('metal', 22, 26, 150, 76, 3)}{spanner(42, 44)}{spanner(62, 44, 0.8)}{at(92, 46, 1, <>{box('wood', -3, 0, 6, 42, 2)}{box('steel', -12, -8, 24, 13, 2)}</>)}{at(122, 42, 1, <>{box('hot', -5, 0, 10, 20, 3)}{box('steel', -2, 20, 4, 24)}</>)}{at(150, 58, 1, curve('line', 5, 'M-13 0a13 13 0 0 1 26 0a13 13 0 0 1 -26 0'))}
  {at(216, 64, 1, <>{curve('line', 4, 'M-24 0a24 24 0 0 1 48 0a24 24 0 0 1 -48 0')}{curve('steel', 1.5, 'M-22 0H22M0 -22V22M-15 -15L15 15M15 -15L-15 15')}</>)}
  {line('steel', 7, [196, 276], [196, 186])}{line('steel', 7, [172, 278], [222, 278])}{at(158, 212, 1.12, bike)}
  {at(112, 284, 1, person({ skin: 1, hair: 'hot', cut: 'bun', top: 'navy', low: 'cool2', apron: 'metal', near: [26, -80, 44, -70], far: [-10, -84, 30, -92] }))}{turned(64, 156, 214, spanner(156, 200, 0.8))}
  {box('cool', 8, 218, 52, 52, 3)}{box('cool2', 14, 224, 40, 12, 2)}{box('cool2', 14, 240, 40, 12, 2)}{box('light', 18, 200, 30, 18, 3)}{disc('line', 27, 209, 5)}{line('line', 2, [44, 200], [52, 184])}
  {at(360, 286, 1, person({ skin: 3, hair: 'steel', cut: 'bald', beard: true, glasses: true, top: 'leaf', low: 'navy', near: [26, -84, 34, -100], far: [-22, -82, -16, -62] }), true)}{cup(314, 192, 'hot')}
  {at(256, 294, 0.68, person({ pose: 'kneel', skin: 3, hair: 'line', cut: 'curly', top: 'light', low: 'navy', shoe: 'hot', near: [22, -84, 38, -88] }))}{at(296, 276, 0.8, curve('line', 5, 'M-24 0a24 24 0 0 1 48 0a24 24 0 0 1 -48 0M-22 0H22M0 -22V22'))}
</>;
