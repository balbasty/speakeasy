/** Ways to break the engine's script, for the tests. The script runs in the worker of the models and again in each helper thread, which is called “em-pthread”. */
const HELPER = "globalThis.name?.startsWith('em-pthread')";
const WAYS = {
  fails: `if (${HELPER}) throw new Error('This helper is broken.');\n`,
  hangs: `if (${HELPER}) await new Promise(() => {});\n`,
  never: "throw new Error('This engine is broken.');\n",
  // Another page says when. The engine then hears that a helper has died, just before it writes down the next recording.
  dies: `if (!${HELPER}) { const Real = Worker, made = [], post = globalThis.postMessage.bind(globalThis); globalThis.Worker = class extends Real { constructor(...a) { super(...a); made.push(this); } }; let now = false; new BroadcastChannel('break').onmessage = () => { now = true; }; globalThis.postMessage = (m, ...a) => { post(m, ...a); if (now && m.type === 'stage' && m.stage === 'run' && m.model === 'hear') { now = false; made[0]?.dispatchEvent(new ErrorEvent('error', { message: 'This helper died.' })); } }; }\n`,
};
export const breaks = way => (file, body) => (/\/engine\/.*\.mjs$/.test(file) ? WAYS[way] + body : body);
