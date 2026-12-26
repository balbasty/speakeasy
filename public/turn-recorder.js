// Passes the raw sound from the microphone to the app, in pieces of about a twentieth of a second. When the app says that it is over, it ends and answers with null.
registerProcessor('turn-recorder', class extends AudioWorkletProcessor {
  piece = new Float32Array(2048);
  at = 0;
  over = false;
  constructor() { super(); this.port.onmessage = () => { this.over = true; }; }
  process([input]) {
    if (this.over) { this.port.postMessage(null); return false; }
    const sound = input?.[0];
    if (sound) {
      this.piece.set(sound, this.at);
      this.at += sound.length;
      if (this.at + sound.length > this.piece.length) { this.port.postMessage(this.piece.slice(0, this.at)); this.at = 0; }
    }
    return true;
  }
});
