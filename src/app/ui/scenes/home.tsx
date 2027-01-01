/** @jsxImportSource preact */
import { at, box, cat, curve, disc, line, person, plant, room, shape, table, window_ } from './kit.tsx';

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
