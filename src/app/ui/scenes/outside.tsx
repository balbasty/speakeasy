/** @jsxImportSource preact */
import { at, box, cloud, curve, disc, house, line, person, shape, sky, sun, tree, turned, type Colour } from './kit.tsx';

const gull = (x: number, y: number) => curve('line', 2, `M${x} ${y}q6 -7 11 0q6 -7 11 0`);
export const beach = () => <>
  {sky()}{sun(348, 40)}{cloud(150, 46)}{gull(244, 50)}{gull(276, 66)}
  {box('water', 0, 118, 400, 80)}{curve('cloud', 2.5, 'M196 146h26M120 136h20M330 162h28M224 178h22')}{shape('sand', 'M0 184Q110 172 210 186T400 180V300H0Z')}{curve('cloud', 4, 'M0 183Q110 171 210 185T400 179')}
  {shape('wood', 'M286 118H342L332 132H296Z')}{line('wood', 3, [312, 118], [312, 62])}{shape('cream', 'M316 66L342 110H316Z')}{shape('hot', 'M308 72L290 110H308Z')}
  {at(206, 158, 0.85, <>{line('skin3', 8, [-14, 2], [-24, -18], [-8, -32])}{disc('skin3', -6, -33, 5)}{disc('skin3', 6, -6, 13)}{shape('hot', 'M-8 -6Q-9 -21 6 -21Q20 -21 19 -8Q6 -14 -8 -6Z')}{disc('line', 10, -5, 1.6)}{disc('line', 16, -5, 1.6)}{curve('line', 1.6, 'M10 2q4 2 6 -1')}{curve('cloud', 4, 'M-32 6Q-20 0 -10 6T14 6T36 6')}</>)}
  {line('metal2', 5, [84, 280], [68, 126])}{shape('hot', 'M4 142Q10 92 64 90Q124 88 138 128Q70 116 4 142Z')}{shape('cream', 'M26 134Q34 96 64 90Q48 104 48 128Z')}{shape('cream', 'M70 123Q72 100 64 90Q92 96 94 121Z')}{shape('cream', 'M116 123Q104 98 64 90Q126 84 138 128Z')}
  {shape('cool', 'M8 276H128L140 290H0Z')}
  {at(44, 284, 0.95, person({ pose: 'floor', skirt: true, skin: 1, hair: 'steel', cut: 'sunhat', hat: 'light', top: 'plum', low: 'sweet', glasses: true, near: [14, -76, 30, -78], holds: <>{shape('cool2', 'M24 -98L40 -94L54 -100V-74L40 -68L24 -72Z')}{curve('cream', 2, 'M40 -93V-69')}</> }))}
  {at(200, 284, 0.95, person({ pose: 'kneel', bare: true, skin: 2, hair: 'line', cut: 'short', beard: true, top: 'light', low: 'cool2', near: [26, -78, 40, -62], far: [-4, -76, 34, -50] }))}
  {shape('metal', 'M238 286L246 236H300L310 286Z')}{box('metal', 242, 218, 18, 30)}{box('metal', 288, 218, 18, 30)}{box('metal', 264, 206, 20, 40)}{[242, 251, 288, 297].map(x => <g key={x}>{box('metal', x, 212, 6, 8)}</g>)}{shape('wood', 'M266 286V264Q274 252 283 264V286Z')}{line('line', 2, [274, 206], [274, 184])}{shape('hot', 'M275 184L291 190L275 196Z')}
  {at(354, 286, 0.72, person({ pose: 'kneel', bare: true, skin: 2, hair: 'line', cut: 'pony', top: 'hot', low: 'hot', near: [26, -84, 52, -90] }), true)}{at(372, 290, 1, <>{shape('cool', 'M-2 -26H24L20 0H2Z')}{curve('cream', 2.5, 'M0 -26Q11 -46 22 -26')}</>)}
</>;

const flower = (c: Colour, x: number, y: number) => <g key={x}>{line('leaf', 3, [x, y], [x, y - 20])}{shape('leaf', `M${x} ${y - 4}q9 -2 10 -10q-9 0 -10 10Z`)}{[[-5, 0], [5, 0], [0, -5], [0, 5]].map(([a, b]) => <g key={`${a} ${b}`}>{disc(c, x + a!, y - 22 + b!, 4.500)}</g>)}{disc('cream', x, y - 22, 3)}</g>;
const ladder = (x: number, y: number, h: number) => <>{line('metal', 5, [x, y], [x, y - h])}{line('metal', 5, [x + 30, y], [x + 30, y - h])}{Array.from({ length: Math.floor(h / 22) }, (_, k) => <g key={k}>{line('metal', 4, [x, y - 16 - k * 22], [x + 30, y - 16 - k * 22])}</g>)}</>;
export const garden = () => <>
  {sky()}{cloud(214, 40)}{cloud(110, 64, 0.7)}{box('grass', 0, 176, 400, 124)}
  {Array.from({ length: 15 }, (_, k) => <g key={k}>{shape('cream', `M${104 + k * 20} 192V146l7 -8 7 8V192Z`)}</g>)}{box('cream', 100, 156, 300, 6)}{box('cream', 100, 178, 300, 6)}
  {house('house', 0, 56, 102, 212)}{shape('hot2', 'M-10 60L40 18L116 60Z')}{box('wood', 36, 142, 32, 70, 3)}{disc('light', 61, 180, 3)}{shape('path', 'M32 212H72L104 300H10Z')}
  {at(326, 236, 1.5, <>{box('wood', -8, -80, 16, 84)}{line('wood', 7, [0, -56], [-22, -84])}{disc('leaf', -24, -98, 27)}{disc('leaf', 24, -98, 30)}{disc('leaf', 0, -122, 30)}{disc('leaf2', 26, -108, 12)}</>)}
  {([[272, 78], [300, 44], [330, 84], [352, 50], [376, 84], [364, 112], [304, 82]] as const).map(([x, y]) => <g key={x + y}>{disc('hot', x, y, 7)}{line('leaf2', 2.5, [x, y - 7], [x + 3, y - 12])}</g>)}
  {ladder(262, 262, 168)}{at(277, 218, 0.84, person({ skin: 3, hair: 'line', cut: 'curly', top: 'sweet', low: 'navy', bare: true, near: [28, -116, 26, -146], far: [-22, -84, -6, -80] }))}
  {at(338, 268, 1, <>{shape('hot', 'M-16 -22a7 7 0 0 1 14 0ZM-4 -22a7 7 0 0 1 14 0ZM6 -22a7 7 0 0 1 14 0Z')}{shape('metal', 'M-20 -22H24L18 0H-14Z')}{curve('metal2', 2, 'M-18 -14H22M-16 -7H20')}</>)}
  {shape('wood', 'M140 282Q190 270 244 282L240 296H142Z')}{flower('hot', 154, 284)}{flower('light', 176, 282)}{flower('sweet', 198, 282)}
  {at(108, 292, 1, person({ pose: 'kneel', skin: 1, hair: 'steel', cut: 'bald', beard: true, top: 'cool', low: 'navy', near: [20, -76, 32, -56], far: [-10, -76, 24, -58], holds: null }))}
  {at(230, 272, 0.78, person({ skin: 2, hair: 'brown', cut: 'pony', top: 'light', low: 'hot', skirt: true, shoe: 'cool', near: [22, -84, 38, -78] }), true)}{at(200, 212, 0.9, <>{shape('steel', 'M-12 -12H12V12H-12Z')}{curve('steel', 3, 'M12 -8Q24 -6 12 8')}{line('steel', 4, [-12, 6], [-26, -8])}{line('steel', 6, [-23, -10], [-29, -6])}</>)}{curve('water', 2, 'M174 210q-6 16 -5 28M178 212q-4 14 -2 26M170 208q-9 14 -10 26')}
</>;

export const playground = () => <>
  {sky()}{sun(54, 42)}{cloud(120, 50)}{cloud(290, 36, 1.1)}{shape('far', 'M0 168Q80 140 170 162T400 156V200H0Z')}{box('grass', 0, 186, 400, 114)}{shape('sand', 'M0 246Q200 222 400 246V300H0Z')}{tree(22, 206, 0.9)}{tree(246, 200, 0.7)}
  {line('hot', 7, [62, 262], [88, 96])}{line('hot', 7, [114, 262], [88, 96])}{line('hot', 7, [196, 262], [214, 96])}{line('hot', 7, [236, 262], [214, 96])}{line('hot', 7, [84, 98], [218, 98])}
  {line('steel', 2.5, [124, 100], [157, 212])}{line('steel', 2.5, [138, 100], [171, 206])}{turned(-16, 164, 212, box('wood', 148, 210, 32, 6, 2))}
  {at(162, 240, 0.72, turned(-10, 0, -50, person({ pose: 'sit', skin: 1, hair: 'hot2', cut: 'long', top: 'light', low: 'navy', shoe: 'hot', near: [20, -92, 20, -108] })))}
  {at(104, 290, 1, person({ pose: 'walk', skin: 4, hair: 'line', cut: 'cap', hat: 'hot', top: 'cool', low: 'navy', near: [22, -94, 38, -98], far: [-4, -84, 32, -88] }))}
  {ladder(262, 268, 104)}{box('cool2', 254, 160, 50, 8, 3)}{line('cool2', 5, [256, 162], [256, 136], [300, 136])}{line('cool2', 5, [300, 162], [300, 268])}{curve('light', 13, 'M302 167L366 248Q374 260 394 260')}
  {at(340, 234, 0.72, turned(26, 0, -50, person({ pose: 'sit', skin: 3, hair: 'line', cut: 'curly', top: 'sweet', low: 'cool2', shoe: 'hot', near: [20, -116, 30, -138], far: [-20, -116, -28, -138] })))}
  {disc('hot', 226, 282, 12)}{curve('cream', 2.5, 'M215 278q11 7 22 1M224 270q-5 12 3 24')}
</>;

const flakes = [[18, 40], [66, 100], [108, 20], [150, 70], [196, 30], [236, 90], [214, 140], [284, 24], [340, 60], [380, 120], [376, 20], [306, 104], [128, 130], [20, 170], [180, 176], [352, 180], [80, 216], [230, 210]] as const;
export const snow = () => <>
  {sky()}{house('house', 0, 52, 112, 214)}{shape('snow', 'M-8 54L50 14Q56 10 62 14L122 54Q118 64 106 60Q92 66 78 60Q62 66 46 60Q30 66 14 60Q0 64 -8 54Z')}{box('wood', 40, 142, 32, 72, 3)}{disc('light', 65, 180, 3)}
  {house('house3', 284, 66, 116, 210)}{shape('snow', 'M276 68L338 30Q344 26 350 30L410 68Q396 74 382 70Q366 76 350 70Q332 76 314 70Q296 76 276 68Z')}{at(361, 113, 0.46, <>{shape('line', 'M-10 0Q-14 -20 0 -22L-2 -32L5 -28H12L18 -32V-20Q22 -10 18 0Z')}{disc('light', 5, -21, 1.8)}{disc('light', 13, -21, 1.8)}</>)}
  {shape('snow', 'M0 212Q110 200 210 210T400 206V300H0Z')}{box('wood', 190, 130, 11, 82)}{line('wood', 6, [195, 160], [172, 136])}{line('wood', 6, [195, 150], [220, 122])}{line('wood', 5, [195, 140], [192, 100])}{curve('snow', 4, 'M170 133L182 144M222 119L208 134')}
  {shape('path', 'M36 212H78L96 300H6Z')}{shape('snow', 'M88 262Q106 232 128 246Q146 250 150 272Z')}
  {at(52, 284, 1, person({ skin: 4, hair: 'line', cut: 'hat', hat: 'cool', top: 'plum', low: 'navy', shoe: 'hot2', lean: 8, near: [28, -82, 44, -68], far: [-4, -80, 22, -78] }))}{line('wood', 5, [72, 204], [126, 250])}{shape('steel', 'M118 240L132 234L148 256Q140 268 128 264Z')}{shape('snow', 'M122 240Q132 224 144 238L146 254Z')}
  {([[258, 34, 32], [212, 24, 23], [178, 17, 17]] as const).map(([y, a, b]) => <g key={y}>{disc('steel', 262, y, a + 1.5, b + 1.5)}{disc('snow', 262, y, a, b)}</g>)}{shape('metal', 'M268 178L288 183L268 186Z')}{disc('line', 262, 173, 2.2)}{disc('line', 272, 173, 2.2)}{[204, 214, 224].map(y => <g key={y}>{disc('line', 265, y, 2.5)}</g>)}{box('hot', 245, 190, 35, 8, 4)}{box('hot', 250, 194, 9, 24, 3)}{line('wood', 4, [240, 208], [220, 190], [214, 192])}{line('wood', 4, [220, 190], [219, 180])}
  {at(196, 292, 0.72, person({ skin: 3, hair: 'line', cut: 'hat', hat: 'hot', top: 'light', low: 'navy', shoe: 'hot2', near: [26, -98, 46, -104], far: [-10, -84, 36, -84] }))}
  {at(336, 292, 0.78, person({ skin: 1, hair: 'brown', cut: 'long', top: 'leaf', low: 'navy', shoe: 'hot2', near: [22, -112, 50, -142], far: [-20, -88, -28, -70], holds: shape('hot', 'M-15 -113H16V-103H-15ZM-14 -104H-4V-78H-14Z') }), true)}{shape('line', 'M248 166H278V161H272V142H254V161H248Z')}{box('hot', 254, 155, 18, 5)}
  {flakes.map(([x, y]) => <g key={x + y}>{disc('snow', x, y, 2.8)}</g>)}
</>;
