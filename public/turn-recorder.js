// Passes the raw sound from the microphone to the app, in pieces of about a twentieth of a second.
registerProcessor('turn-recorder', class extends AudioWorkletProcessor {
  piece = new Float32Array(2048);
  at = 0;
  process([input]) {
    const sound = input?.[0];
    if (sound) {
      this.piece.set(sound, this.at);
      this.at += sound.length;
      if (this.at + sound.length > this.piece.length) { this.port.postMessage(this.piece.slice(0, this.at)); this.at = 0; }
    }
    return true;
  }
});
