/** @jsxImportSource preact */
import { at, books, box, cat, curve, disc, dog, line, person, plant, room, shape, sky, sun, table, tree, turned, window_ } from './kit.tsx';

/** Drawings that an easy conversation points at, with things in, on, under and next to others: see `show` in lib/types.ts. */

/** A house without its front wall: two rooms above, two below, and a garden. */
export const home = () => <>
  {sky(276)}{sun(372, 34)}{box('grass', 0, 274, 400, 26)}{tree(362, 276, 0.72)}
  {shape('hot2', 'M8 76L168 10L328 76Z')}{box('hot', 250, 18, 22, 34)}{box('cream', 20, 74, 296, 206)}
  {box('wall', 28, 80, 138, 92)}{box('floor', 28, 162, 138, 12)}{box('cool2', 172, 80, 136, 92)}{box('glass', 172, 162, 136, 12)}
  {box('house2', 28, 180, 138, 94)}{box('floor', 28, 264, 138, 12)}{box('far', 172, 180, 136, 94)}{box('floor', 172, 264, 136, 12)}
  {/* the bedroom: somebody is asleep */}{box('wood', 36, 116, 6, 46)}{box('wood', 36, 142, 96, 14, 2)}{box('wood', 126, 134, 6, 28)}{box('paper', 42, 134, 88, 10, 3)}{box('cream', 43, 127, 26, 10, 4)}{disc('skin1', 58, 125, 7)}{shape('brown', 'M50 125Q50 115 59 116Q66 117 65 122Q57 119 53 128Z')}{shape('hot', 'M68 144V130Q92 120 127 131V144Z')}{box('sky', 92, 88, 30, 26, 2)}{box('cream', 106, 88, 2, 26)}{box('wood', 142, 142, 18, 20, 1)}{line('line', 2, [151, 142], [151, 130])}{shape('light', 'M143 131L147 120H155L159 131Z')}
  {/* the bathroom: a boy brushes his teeth */}{shape('cream', 'M180 140H240Q240 160 226 162H194Q180 160 180 140Z')}{curve('steel', 3, 'M186 140V126h9')}{disc('cloud', 204, 139, 7, 5)}{disc('cloud', 216, 138, 8, 6)}{disc('cloud', 228, 140, 6, 4)}{box('cream', 284, 134, 20, 7, 2)}{box('cream', 291, 140, 7, 22)}{box('sky', 286, 96, 18, 26, 3)}{at(264, 162, 0.5, person({ skin: 2, hair: 'line', cut: 'short', top: 'light', low: 'navy', near: [20, -98, 16, -122] }))}{line('hot', 2, [268, 101], [277, 99])}
  {/* the living room: a cat on the sofa, a television */}{box('hot', 38, 226, 70, 30, 7)}{box('hot2', 34, 238, 12, 26, 4)}{box('hot2', 100, 238, 12, 26, 4)}{box('sweet', 44, 242, 58, 14, 3)}{at(60, 243, 0.62, cat())}{box('metal', 52, 190, 34, 22, 1)}{box('sky', 55, 193, 28, 16)}{shape('leaf', 'M55 209L66 198L74 205L79 201L83 209Z')}{box('wood', 128, 246, 34, 18, 2)}{box('line', 127, 220, 36, 24, 2)}{box('cool', 130, 223, 30, 18)}
  {/* the kitchen: a woman cooks */}{box('cream', 178, 232, 34, 32, 2)}{box('line', 182, 240, 26, 18, 2)}{box('line', 178, 229, 34, 4)}{box('metal2', 184, 217, 22, 12, 3)}{curve('cloud', 2, 'M191 212q-4 -5 0 -10M199 212q-4 -5 0 -10')}{at(234, 264, 0.52, person({ skin: 3, hair: 'line', cut: 'bun', top: 'sweet', low: 'navy', apron: 'cream', near: [24, -88, 40, -92] }), true)}{table(258, 236, 44, 264)}{disc('hot', 274, 231, 5)}{disc('leaf2', 284, 231, 5)}{box('wood', 254, 198, 48, 4)}{books(258, 198, [['light', 6, 10], ['hot', 6, 12], ['sweet', 6, 9]])}{box('cool', 284, 187, 10, 11, 2)}
  {at(352, 290, 0.66, dog())}
</>;

/** A bedroom with many things lying about. */
export const bedroom = () => <>
  {room(222)}{window_(150, 26, 88, 74)}{disc('metal', 286, 58, 21)}{disc('paper', 286, 58, 17)}{line('line', 3, [286, 58], [286, 46])}{line('line', 3, [286, 58], [295, 63])}
  {/* the bed, with a cat on it, and shoes under it */}{box('wood', 12, 120, 9, 148, 3)}{box('wood', 12, 196, 170, 20, 3)}{box('wood', 175, 176, 9, 92, 3)}{box('paper', 20, 180, 156, 20, 5)}{box('cream', 24, 166, 46, 20, 8)}{shape('cool', 'M70 212V182Q120 168 177 184V212Z')}{at(108, 183, 1.05, cat())}
  {at(74, 268, 1, <>{shape('hot', 'M0 0V-14H11L14 -8Q28 -8 29 0Z')}{box('cream', 0, -3, 29, 4, 1)}</>)}{at(108, 270, 1, <>{shape('hot', 'M0 0V-14H11L14 -8Q28 -8 29 0Z')}{box('cream', 0, -3, 29, 4, 1)}</>)}
  {/* a guitar between the bed and the table */}{turned(8, 212, 200, <>{box('brown', 208, 146, 7, 62)}{box('line', 206, 136, 11, 14, 2)}{disc('metal', 211, 214, 15)}{disc('metal', 211, 238, 20)}{disc('line', 211, 218, 6)}{box('brown', 204, 242, 14, 4)}</>)}
  {/* the table, with a computer and a lamp on it, and a ball under it */}{table(252, 176, 140, 268)}{box('line', 292, 138, 50, 34, 3)}{box('sky', 296, 142, 42, 26)}{box('steel', 284, 171, 66, 5, 2)}{line('line', 4, [372, 176], [372, 146])}{shape('light', 'M356 148L364 126H380L388 148Z')}{box('sweet', 258, 160, 18, 16, 2)}{line('leaf', 2.5, [264, 160], [262, 146])}{line('hot', 2.5, [270, 160], [274, 147])}
  {disc('line', 320, 250, 18.5)}{disc('cream', 320, 250, 16.5)}{shape('line', 'M320 241L329 247L325 257H315L311 247Z')}{curve('line', 2, 'M320 241V233M329 247L337 244M325 257L330 264M315 257L310 264M311 247L303 244')}
  {/* a box on the floor, with a teddy bear in it */}{disc('metal2', 360, 232, 4.5)}{disc('metal2', 378, 232, 4.5)}{disc('metal2', 369, 240, 12)}{disc('line', 365, 238, 1.5)}{disc('line', 373, 238, 1.5)}{disc('cream', 369, 244, 4, 3)}{box('hot2', 346, 250, 46, 30, 2)}{box('hot', 343, 247, 52, 7, 2)}
</>;

/** Animals that people have, each in a place of its own. */
export const pets = () => <>
  {sky(150)}{sun(40, 34)}{box('far', 0, 128, 400, 30)}{box('grass', 0, 150, 400, 150)}
  {/* a dog in its house */}{box('wood', 18, 168, 96, 74)}{shape('hot2', 'M8 172L66 126L124 172Z')}{shape('line', 'M38 242V204Q38 180 66 180T94 204V242Z')}{disc('brown', 66, 212, 17, 16)}{shape('brown', 'M50 204Q40 204 44 224Q52 222 54 208ZM82 204Q92 204 88 224Q80 222 78 208Z')}{disc('cream', 66, 220, 9, 7)}{disc('line', 60, 208, 2)}{disc('line', 72, 208, 2)}{disc('line', 66, 217, 3, 2.3)}{disc('brown', 54, 238, 8, 5)}{disc('brown', 78, 238, 8, 5)}
  {/* a bird in the tree */}{tree(206, 216, 1.15)}{at(232, 118, 1, <>{shape('light', 'M-16 2Q-14 -16 2 -15Q10 -24 18 -16Q20 -2 6 4Q-6 8 -16 2Z')}{shape('hot', 'M17 -15L26 -12L17 -9Z')}{disc('line', 11, -14, 1.8)}{shape('metal', 'M-12 0L-26 8L-8 5Z')}{line('line', 2, [-2, 5], [-3, 12])}{line('line', 2, [4, 5], [4, 12])}</>)}{line('wood', 6, [212, 142], [252, 130])}
  {/* a table with a fish on it, and a rabbit under it */}{table(278, 178, 112, 268)}{shape('sky', 'M312 178Q296 160 312 142H350Q366 160 350 178Z')}{shape('water', 'M308 152H354Q361 164 350 178H312Q301 164 308 152Z')}{shape('hot', 'M322 165Q332 155 343 165Q332 175 322 165ZM324 165L315 159V171Z')}{disc('line', 338, 163, 1.5)}
  {at(338, 270, 1, <>{disc('paper', -8, -15, 20, 15)}{disc('paper', 12, -25, 11, 10)}{disc('paper', 4, -46, 4.5, 14)}{disc('paper', 14, -47, 4.5, 14)}{disc('sweet', 14, -46, 2, 9)}{disc('line', 15, -27, 1.8)}{disc('sweet', 22, -23, 2.4)}{disc('cloud', -28, -14, 6)}{disc('paper', 8, -3, 9, 4)}</>)}
  {/* a cat in front, next to a basket */}{at(150, 290, 1.25, cat())}{at(226, 292, 1, <>{shape('metal', 'M-26 -24H26L20 0H-20Z')}{curve('metal2', 4, 'M-22 -24Q0 -56 22 -24')}{disc('hot', -10, -25, 8)}{disc('light', 6, -26, 8)}{box('metal2', -28, -26, 56, 5, 2)}</>)}{plant(20, 292, 0.9)}
</>;
