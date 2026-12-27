/** The panel that early.js draws before the app is there. The app takes it away, and until then the panel lies over everything. */
const panel = () => document.getElementById('early');
/** Whether somebody tapped on the panel: they want to go straight in. */
export const tapped = () => panel()?.dataset.tapped !== undefined;
/** Takes it away. `slowly`: it fades, because what lies behind it is another picture. */
export function dropPanel(slowly = false): void {
  const p = panel();
  if (!p) return;
  if (!slowly) return p.remove();
  p.dataset.step = 'fade';
  setTimeout(() => p.remove(), 200);
}
let done: () => void;
/** When the app is open: nothing moves any more, or it waits for a tap. What is not needed for that starts only then. */
export const opened = new Promise<void>(r => { done = r; });
export function isOpen(): void { done(); dispatchEvent(new Event('speakeasy:open')); }
/** The panel says so, and offers to try again. */
export function couldNotStart(e: unknown): void { dispatchEvent(new Event('speakeasy:lost')); console.error(e); }
