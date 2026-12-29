// The ears of listen-exam.mjs and make-voice.mjs: a speech model writes down what it hears in a file.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer, env } from '@huggingface/transformers';

/** A model hears half a minute at most. So a longer clip is cut in the middle of the longest pause in the second half of each stretch. In hundredths of a second. */
function pieces(voiced, most = 2600) {
  const cuts = [0];
  while (voiced.length - cuts.at(-1) > most) {
    const from = cuts.at(-1); let at = from + most, longest = 0, quiet = 0;
    for (let i = from + most / 2; i < from + most; i++) { quiet = voiced[i] ? 0 : quiet + 1; if (quiet > longest) { longest = quiet; at = i - (quiet >> 1); } }
    cuts.push(at);
  }
  return cuts.map((from, i) => [from, cuts[i + 1] ?? voiced.length]);
}

/** `folder` holds the model as on Hugging Face: `<folder>/onnx-community/whisper-small.en/…`. The times are in seconds: the silence `before` and `after`, and the longest `pause`. `top`: how loud the loudest hundredth of a second is, from 0 to 1. */
export async function ears(folder, name, threads = 1) {
  env.localModelPath = resolve(folder) + '/'; env.allowRemoteModels = false;
  const one = { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: threads, interOpNumThreads: 1 } };
  const [processor, tokenizer, model] = [await AutoProcessor.from_pretrained(name), await AutoTokenizer.from_pretrained(name), await AutoModelForSpeechSeq2Seq.from_pretrained(name, one)];
  return async (file) => {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1e8 }), audio = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    const step = 160, level = [];
    for (let i = 0; i + step <= audio.length; i += step) level.push(Math.sqrt(audio.subarray(i, i + step).reduce((s, v) => s + v * v, 0) / step));
    const top = Math.max(0, ...level), voiced = level.map((l) => l > top * 0.03), first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
    let quiet = 0, longest = 0;
    for (let i = first; i <= last; i++) { quiet = voiced[i] ? 0 : quiet + 1; longest = Math.max(longest, quiet); }
    const parts = [];
    if (top > 0) for (const [from, to] of pieces(voiced)) { const cut = audio.slice(from * step, to * step); parts.push(tokenizer.batch_decode(await model.generate({ ...await processor(cut), max_new_tokens: Math.ceil((to - from) / 100 * 6.5) + 12 }), { skip_special_tokens: true })[0].trim()); }
    return { heard: parts.join(' '), secs: audio.length / 16000, top, before: first / 100, after: +((level.length - 1 - last) / 100).toFixed(2), pause: longest / 100 };
  };
}
