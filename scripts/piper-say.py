# Speaks for make-audio.mjs with the voices of Piper. It reads one line of JSON for each sound, and writes the sound to a file as 32-bit floats.
#   {"text": …, "voice": "en_GB-vctk-medium#p252", "speed": 0.83, "file": …}   answers   {"rate": 22050, "phonemes": …}
# With "seed" the same words are the same sound each time, on the same kind of machine: the voice draws its chance from there.
# Usage: python piper-say.py <folder with the voices as .onnx and .onnx.json>
import json, sys
from pathlib import Path

import numpy as np
import onnxruntime
from piper_tts import PiperVoice, SynthesisConfig

folder, voices = Path(sys.argv[1]), {}
REST = 0.2  # seconds between two sentences, beside what the voice leaves there itself


def open_voice(name, seed):
    new = name not in voices
    if new:
        voices[name] = PiperVoice.load(folder / f"{name}.onnx"), json.loads((folder / f"{name}.onnx.json").read_text())["speaker_id_map"]
    if new or seed is not None:  # chance begins when a session is opened, and goes on from there with each sound. So each seed needs a session of its own: a third of a second
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = options.inter_op_num_threads = 1
        if seed is not None:
            onnxruntime.set_seed(seed)
        voices[name][0].session = onnxruntime.InferenceSession(str(folder / f"{name}.onnx"), sess_options=options, providers=["CPUExecutionProvider"])
    return voices[name]


for line in sys.stdin:
    ask = json.loads(line)
    name, _, speaker = ask["voice"].partition("#")
    voice, ids = open_voice(name, ask.get("seed"))
    config = SynthesisConfig(speaker_id=ids[speaker] if speaker else None, length_scale=1 / ask["speed"], normalize_audio=False)
    sentences, sounds = voice.phonemize(ask["text"]), []
    # The signs stay in the lists that Piper made. The vowels of “my” and “town” are one sign each for these voices: taken apart, “I” sounds like “he”, and “I've” loses its v.
    for sentence in filter(None, sentences):
        if sounds:
            sounds.append(np.zeros(int(REST * voice.config.sample_rate), dtype=np.float32))
        sounds.append(voice.phoneme_ids_to_audio(voice.phonemes_to_ids(sentence), config).astype(np.float32))
    np.concatenate(sounds).astype("<f4").tofile(ask["file"])
    print(json.dumps({"rate": voice.config.sample_rate, "phonemes": " ".join("".join(s) for s in sentences)}, ensure_ascii=False), flush=True)
