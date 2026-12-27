import { RATE } from '../../audio.ts';
import { MicError } from '../../recorder.ts';
import { Powers, even, speechLevel } from './loudness.ts';
import { Downsampler, wavBlob } from './pcm.ts';

/** One finished recording, as loud as the examiner. It exists in memory only. `silent` goes by the sound as it came in. `cut` says why it ended when nobody pressed Stop. */
export interface Take { blob: Blob; secs: number; silent: boolean; cut?: 'hidden' | 'limit' | 'mic' }
export interface Recording { stop(): void; done: Promise<Take | null> }

/** For a part in which the microphone opens by itself (hands.ts): its own sound context, which stays open for the next turn, who hears how loud each 20 ms is, and how long the browser took to give the microphone, in ms. `audio` makes a new context if the last one was closed while the browser asked for permission. */
export interface Shared { audio(): AudioContext; onSound(power: number): void; onMic(ms: number): void }

/** So long may the processor take to end, in ms. It never needs that, unless the context has stopped already. */
const LAST = 300;
/** A shared context that does not run again within this time, in ms, has been taken away. It was started by a tap long ago, so the browser may keep the page waiting for ever. */
const WAKE = 1500;
/** Gets a shared context to run, for up to `WAKE`. It asks more than once: an iPhone refuses while something else has the sound. False when it stays away. */
export async function runs(audio: AudioContext): Promise<boolean> {
  for (let t = 0; t < WAKE && audio.state !== 'closed'; t += 100) { if (audio.state === 'running') return true; audio.resume().catch(() => {}); await new Promise(r => setTimeout(r, 100)); }
  return audio.state === 'running';
}
/** The contexts that have the processor already. A name can be registered only once in each. */
const known = new WeakSet<AudioContext>();
const QUIET = 0.008; // a peak below this is an empty room, a microphone that is off, or a quiet phone: then it is silent only if nothing in it is like speech

/**
 * Records one turn of up to `most` seconds. The rules are those of src/recorder.ts: it must be called from a tap, and the
 * microphone is off as soon as the turn ends, fails or the page is hidden, and the audio context goes with it, unless it is `shared`. Aborting `signal`
 * closes them too and throws the sound away; then the result is null.
 * Safari's engine keeps a thread with a whole JavaScript engine for every context with a worklet that was closed while its processor
 * still ran, until the page is left. Dozens of them made everything slower. So the processor ends first, within a moment.
 */
export async function recordTurn(most: number, signal: AbortSignal, onLevel: (level: number) => void, shared?: Shared): Promise<Recording | null> {
  if (typeof AudioContext === 'undefined' || !navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported');
  let audio = shared?.audio() ?? new AudioContext();
  const shut = () => { if (!shared && audio.state !== 'closed') void audio.close(); };
  const wake = async () => { if (!shared) return audio.resume(); if (!await runs(audio)) throw new MicError('busy', 'The sound context did not run'); };
  let awake = wake(); // before any await, while the tap still counts
  awake.catch(() => {}); // checked again below
  let mic: MediaStream;
  const from = performance.now();
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch (e) {
    shut();
    const name = (e as Error).name;
    throw new MicError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'busy', String(e));
  }
  shared?.onMic(performance.now() - from);
  let quit = async () => {};
  const release = () => { mic.getTracks().forEach(t => t.stop()); void quit().finally(shut); };
  const gone = () => signal.aborted || document.hidden;
  if (gone()) { release(); return null; }
  // From here on, every way out goes through release().
  const early = () => { if (gone()) release(); };
  document.addEventListener('visibilitychange', early); signal.addEventListener('abort', early);
  const settled = () => { document.removeEventListener('visibilitychange', early); signal.removeEventListener('abort', early); };
  try {
    if (shared && !gone()) { const a = shared.audio(); if (a !== audio) { audio = a; awake = wake(); } }
    if (shared) await awake.catch(() => {}); else await awake;
    if (audio.state !== 'running' && !gone()) await wake();
    let node: AudioNode, listen: (take: (part: Float32Array) => void) => void;
    if (audio.audioWorklet) {
      if (!gone() && !known.has(audio)) { await audio.audioWorklet.addModule(new URL('./turn-recorder.js', document.baseURI).href); known.add(audio); }
      if (gone()) { settled(); release(); return null; }
      const worklet = new AudioWorkletNode(audio, 'turn-recorder', { channelCount: 1, channelCountMode: 'explicit' });
      const { port } = worklet;
      listen = take => { port.onmessage = e => { if (e.data) take(e.data as Float32Array); }; };
      quit = async () => { quit = async () => {}; await new Promise<unknown>(r => { port.onmessage = e => { if (!e.data) r(0); }; port.postMessage(0); setTimeout(r, LAST); }); port.onmessage = null; port.close(); worklet.disconnect(); };
      node = worklet;
    } else { // older browsers
      if (gone()) { settled(); release(); return null; }
      const old = audio.createScriptProcessor(4096, 1, 1);
      listen = take => { old.onaudioprocess = e => take(e.inputBuffer.getChannelData(0).slice()); };
      quit = async () => { old.onaudioprocess = null; old.disconnect(); };
      node = old;
    }
    const source = audio.createMediaStreamSource(mic), parts: Int16Array<ArrayBuffer>[] = [], down = new Downsampler(audio.sampleRate), powers = shared && new Powers(shared.onSound);
    let length = 0, peak = 0, finished = false;
    let finish!: (t: Take | null) => void;
    const done = new Promise<Take | null>(r => { finish = r; });
    const add = (p: Int16Array<ArrayBuffer>) => { if (p.length) { parts.push(p); length += p.length; } };
    const end = (keep: boolean, cut?: Take['cut']) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      ears.abort();
      source.disconnect(); release();
      if (keep) {
        add(down.end());
        const level = speechLevel(parts);
        even(parts, level);
        finish({ blob: wavBlob(parts), secs: length / RATE, silent: peak < QUIET && level === null, ...(cut && { cut }) });
      } else finish(null);
      parts.length = 0;
    };
    const drop = () => end(false), hide = () => { if (document.hidden) end(true, 'hidden'); };
    settled();
    const ears = new AbortController(), on = { signal: ears.signal }; // nothing may hold on to the context afterwards
    signal.addEventListener('abort', drop, on); document.addEventListener('visibilitychange', hide, on); addEventListener('pagehide', drop, on);
    mic.getTracks().forEach(t => t.addEventListener('ended', () => end(true, 'mic'), on)); // unplugged, or permission taken back
    // A phone call, for example. An iPhone may also stop a shared context for a moment when the microphone opens, so that one gets time to come back.
    let waits = false;
    const lost = async () => { if (waits || audio.state === 'running') return; waits = true; const back = !!shared && await runs(audio); waits = false; if (!back) end(true, 'mic'); };
    audio.addEventListener('statechange', () => void lost(), on); if (shared) void lost();
    const timer = setTimeout(end, (most + 1) * 1000, true, 'limit'); // in case no sound arrives at all
    listen(part => {
      if (finished) return;
      let level = 0;
      for (const x of part) level = Math.max(level, Math.abs(x));
      peak = Math.max(peak, level);
      const fresh = down.push(part);
      add(fresh);
      onLevel(level);
      powers?.push(fresh);
      if (length >= most * RATE) end(true, 'limit');
    });
    source.connect(node);
    node.connect(audio.destination); // silent, but some browsers only run connected nodes
    return { stop: () => setTimeout(end, 150, true), done };
  } catch (e) { settled(); release(); if (gone()) return null; throw e instanceof MicError ? e : new MicError('busy', String(e)); }
}
