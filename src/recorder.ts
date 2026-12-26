import { join, RATE, resample } from './audio.ts';

export const MAX_SECONDS = 5;
export type MicProblem = 'unsupported' | 'denied' | 'missing' | 'busy';
export class MicError extends Error { constructor(readonly problem: MicProblem, detail = '') { super(detail || problem); } }

/** What to tell the reader. */
export const MIC: Record<MicProblem, string> = {
  denied: 'The microphone is blocked. Allow it for this page in your browser settings, then try again.',
  unsupported: 'This browser cannot record sound on this page. Try a recent version of Safari, Chrome, Edge or Firefox.',
  missing: 'No microphone was found. Connect one, then try again.',
  busy: 'The microphone could not start. Close other apps that use it, then try again.',
};

/** `cancel` turns the microphone off at once and throws the sound away. */
export interface Recording { stop(): void; cancel(): void; done: Promise<Float32Array | null> }

/** Starts recording. Must be called from a tap: iPhones only allow sound to start that way. */
export async function record(onLevel: (level: number) => void, most = MAX_SECONDS): Promise<Recording> {
  if (typeof AudioContext === 'undefined' || !navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported');
  const audio = new AudioContext();
  const awake = audio.resume(); // before any await, while the tap still counts
  let mic: MediaStream;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch (e) {
    void audio.close();
    const name = (e as Error).name;
    throw new MicError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'busy', String(e));
  }
  // The microphone is on only while recording: the page keeps nothing open afterwards.
  const release = () => { mic.getTracks().forEach(t => t.stop()); if (audio.state !== 'closed') void audio.close(); };
  try {
    await awake;
    if (audio.state !== 'running') await audio.resume();
    const source = audio.createMediaStreamSource(mic);
    const parts: Float32Array[] = [];
    let length = 0, finished = false;
    let node: AudioNode;
    let finish!: (a: Float32Array | null) => void;
    const done = new Promise<Float32Array | null>(r => { finish = r; });
    const end = (keep: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      source.disconnect(); node.disconnect(); release();
      finish(keep ? resample(join(parts), audio.sampleRate, RATE) : null);
      parts.length = 0;
    };
    const take = (part: Float32Array) => {
      if (finished) return;
      parts.push(part);
      length += part.length;
      onLevel(Math.max(...part.map(Math.abs)));
      if (length >= most * audio.sampleRate) end(true);
    };
    if (audio.audioWorklet) {
      await audio.audioWorklet.addModule(new URL('./recorder-worklet.js', document.baseURI).href);
      const worklet = new AudioWorkletNode(audio, 'recorder', { channelCount: 1, channelCountMode: 'explicit' });
      worklet.port.onmessage = e => take(e.data as Float32Array);
      node = worklet;
    } else { // older browsers
      const old = audio.createScriptProcessor(4096, 1, 1);
      old.onaudioprocess = e => take(e.inputBuffer.getChannelData(0).slice());
      node = old;
    }
    const timer = setTimeout(end, (most + 1) * 1000, true); // in case no sound arrives at all
    source.connect(node);
    node.connect(audio.destination); // silent, but some browsers only run connected nodes
    return { stop: () => setTimeout(end, 150, true), cancel: () => end(false), done };
  } catch (e) { release(); throw e; }
}
