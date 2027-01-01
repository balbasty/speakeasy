/** @jsxImportSource preact */
import { at, box, cat, curve, disc, line, person, plant, room, shape, table, turned, window_ } from './kit.tsx';

export const kitchen = () => <>
  {room()}{window_(26, 34)}{disc('light', 98, 56, 8)}{plant(46, 110)}
  {box('metal', 262, 40, 126, 7)}{box('cool', 270, 16, 14, 24, 2)}{box('light', 289, 22, 17, 18, 2)}{box('hot', 312, 12, 11, 28, 2)}{shape('cream', 'M330 40Q328 24 341 24T352 40Z')}{box('sweet', 360, 20, 18, 20, 2)}
  {box('line', 232, 146, 168, 8)}{box('cool', 238, 154, 162, 80)}{box('line', 244, 160, 72, 66, 4)}{box('light', 252, 178, 56, 38, 3)}{box('cream', 252, 166, 56, 4, 2)}{box('cool2', 324, 160, 34, 66, 3)}{box('cool2', 362, 160, 34, 66, 3)}{disc('cream', 352, 190, 2.5)}{disc('cream', 368, 190, 2.5)}
  {box('metal2', 253, 120, 54, 26, 5)}{box('line', 245, 126, 70, 5, 2)}{curve('cloud', 3.5, 'M268 110q-7 -9 0 -17t0 -17M284 106q-7 -9 0 -17t0 -17')}{box('metal', 336, 137, 46, 8, 2)}{disc('hot', 347, 131, 7)}{disc('hot', 361, 131, 7)}{shape('leaf', 'M370 137q-3 -13 8 -17q5 9 -1 17Z')}
  {at(208, 262, 1.08, person({ skin: 2, hair: 'line', cut: 'short', top: 'cool', low: 'navy', apron: 'cream', far: [-22, -84, -12, -70], near: [27, -84, 44, -106] }))}{line('metal', 4, [258, 146], [276, 112])}
  {at(90, 290, 1, person({ skin: 1, hair: 'brown', cut: 'pony', top: 'hot', low: 'navy', near: [24, -86, 30, -91], far: [-24, -86, -8, -88] }))}{table(20, 196, 150, 276)}
  {disc('cream', 48, 190, 22, 6)}{shape('cool2', 'M28 184Q30 196 48 196T68 184Z')}{disc('leaf', 40, 180, 6)}{disc('hot', 50, 178, 7)}{disc('leaf', 58, 182, 5)}{box('wood', 104, 191, 44, 5, 2)}{shape('hot', 'M138 191a8 8 0 0 1 16 0Z')}{disc('hot', 158, 188, 3.5)}{line('steel', 4.5, [130, 196], [152, 189])}{line('line', 5, [127, 197], [118, 200])}{disc('skin1', 119, 199, 5)}
  {at(330, 280, 1.15, cat())}{disc('hot', 302, 279, 17, 5)}
</>;

export const livingRoom = () => <>
  {room(222)}{window_(286, 30, 92, 78)}{box('metal', 128, 26, 70, 50, 2)}{box('sky', 134, 32, 58, 38)}{shape('leaf', 'M134 70L154 44L168 60L178 50L192 70Z')}{disc('light', 180, 42, 5)}
  {line('line', 4, [30, 264], [30, 96])}{shape('light', 'M10 98L20 60H42L54 98Z')}{box('line', 14, 262, 32, 6, 3)}
  {box('cool2', 58, 148, 156, 70, 14)}{box('cool', 50, 182, 30, 66, 12)}{box('cool', 192, 182, 30, 66, 12)}{box('cool', 74, 200, 124, 44, 6)}{box('hot', 160, 166, 32, 32, 7)}{box('line', 60, 246, 8, 12)}{box('line', 204, 246, 8, 12)}
  {shape('sweet', 'M40 284Q200 252 372 284Q200 318 40 284Z')}
  {at(112, 262, 1, person({ pose: 'sit', skin: 1, hair: 'brown', cut: 'short', beard: true, top: 'light', low: 'navy', shoe: 'hot', far: [0, -82, 34, -86], near: [22, -78, 34, -70], holds: <>{shape('cream', 'M8 -72Q6 -92 24 -94Q44 -92 42 -72Q24 -62 8 -72Z')}{disc('skin1', 34, -99, 10)}{curve('brown', 3, 'M28 -106q5 -6 10 -1')}{disc('line', 35, -99, 1.3)}{disc('line', 40, -99, 1.3)}{curve('line', 1.3, 'M35 -95q3 2 4 0')}</> }))}
  {line('wood', 6, [306, 190], [302, 274])}{line('wood', 6, [356, 222], [360, 274])}{box('wood', 304, 218, 56, 8, 3)}{line('wood', 6, [358, 222], [362, 150])}
  {at(340, 276, 1, person({ pose: 'sit', skin: 3, hair: 'steel', cut: 'bun', glasses: true, top: 'plum', low: 'navy', shoe: 'hot2', far: [-16, -78, 48, -104], near: [22, -78, 12, -66], holds: <>{line('wood', 6, [10, -68], [56, -106])}{disc('metal', 10, -68, 17, 15)}{disc('metal', 24, -78, 12)}{disc('line', 16, -72, 5)}{line('line', 7, [52, -102], [59, -108])}</> }), true)}
  {at(204, 292, 0.72, person({ pose: 'floor', skin: 2, hair: 'line', cut: 'pony', top: 'hot', low: 'cool2', shoe: 'light', near: [26, -104, 46, -136] }))}{box('hot', 244, 276, 15, 15, 2)}{box('light', 262, 276, 15, 15, 2)}{box('cool', 252, 260, 15, 15, 2)}{box('leaf', 253, 244, 15, 15, 2)}{box('sweet', 250, 228, 15, 15, 2)}{box('navy', 234, 212, 14, 14, 2)}
  {at(80, 292, 0.9, <>{shape('brown', 'M-34 0Q-38 -20 -10 -20H14Q32 -18 30 0Z')}{disc('brown', 28, -9, 12, 9)}{shape('line', 'M18 -18Q28 -18 24 -4Q16 -6 18 -18Z')}{curve('line', 1.6, 'M29 -10q3 2 5 0')}{disc('line', 39, -8, 2.4)}{curve('brown', 5, 'M-32 -4Q-46 -4 -44 -14')}</>)}
</>;

const carton = (x: number, y: number, w: number, h: number) => <>{box('metal', x, y, w, h, 2)}{box('metal2', x, y, w, 7, 2)}{box('cream', x + w / 2 - 5, y, 10, h * 0.45)}</>;
export const painting = () => <>
  {room(226)}{shape('light', 'M120 0H400V222H258Q250 190 226 196Q206 198 200 176Q178 170 176 130Q160 110 150 70Q128 50 120 0Z')}{window_(292, 34, 88, 84)}
  {line('steel', 6, [226, 284], [256, 130])}{line('steel', 6, [292, 284], [262, 130])}{box('steel', 248, 126, 22, 6, 2)}{[154, 182, 210, 238, 264].map((y, k) => <g key={y}>{line('steel', 5, [251 - k * 5.3, y], [267 + k * 5.3, y])}</g>)}
  {at(260, 212, 0.9, person({ skin: 3, hair: 'hot', cut: 'scarf', top: 'cool', low: 'navy', bare: true, near: [28, -114, 34, -142], far: [-22, -84, -6, -76] }), true)}{turned(-18, 228, 76, <>{box('wood', 225, 66, 6, 24, 2)}{box('steel', 221, 58, 14, 9)}{box('light', 220, 46, 16, 13, 3)}</>)}{at(282, 156, 1, <>{shape('steel', 'M-10 0H12L10 20H-8Z')}{box('light', -11, -3, 24, 7, 3)}</>)}
  {at(112, 288, 1.04, person({ skin: 1, hair: 'line', cut: 'cap', hat: 'paper', top: 'paper', low: 'cool2', near: [26, -96, 42, -112], far: [-4, -84, 30, -94] }))}{line('wood', 4, [142, 190], [166, 158])}{line('steel', 3, [166, 158], [162, 146], [176, 140])}{turned(-64, 178, 138, box('light', 160, 131, 36, 14, 6))}
  {carton(12, 216, 62, 62)}{carton(20, 170, 46, 46)}{plant(42, 172, 0.9)}
  {at(324, 292, 0.76, person({ pose: 'floor', skin: 2, hair: 'line', cut: 'bob', top: 'hot', low: 'navy', shoe: 'light', near: [18, -86, 22, -106], holds: <>{shape('metal', 'M18 -114L40 -112L26 -96Z')}{disc('hot', 27, -109, 2.6)}</> }))}{box('cream', 358, 278, 42, 14, 2)}{at(176, 290, 1, <>{shape('steel', 'M-14 -22H14L12 0H-12Z')}{box('light', -15, -25, 30, 7, 3)}{curve('line', 2, 'M-13 -24Q0 -42 13 -24')}</>)}
</>;
