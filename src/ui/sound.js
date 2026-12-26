// Bell and chime sounds, synthesised with Web Audio.

// Partials of a small bell: [frequency ratio, loudness, seconds to fade].
const BELL = [[0.5, 0.35, 3], [1, 1, 2.4], [1.19, 0.5, 1.8], [2, 0.45, 1.2], [2.74, 0.3, 0.8], [4.1, 0.15, 0.4]];
const CHIME = [[1, 1, 1.6], [2.76, 0.45, 0.8], [5.4, 0.2, 0.3]];
const CHIME_NOTES = [1046.5, 1174.7, 1318.5, 1568, 1760]; // C major pentatonic

export class Sound {
  constructor() {
    this.muted = false;
    this.context = null;
  }

  /** Browsers only allow audio after a click or key press, so call it from one. */
  unlock() {
    if (!this.context) {
      const Context = window.AudioContext;
      if (!Context) return;
      this.context = new Context();
      this.output = this.context.createGain();
      this.output.gain.value = this.muted ? 0 : 1;
      this.output.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    // Applies at once, even to a bell that is still ringing.
    if (this.context) this.output.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.01);
  }

  play(event) {
    if (this.muted || !this.context) return;
    if (event.type === 'ring') this.strike(740, BELL, 0.16);
    if (event.type === 'chime') this.strike(CHIME_NOTES[event.note % CHIME_NOTES.length], CHIME, 0.08);
  }

  strike(frequency, partials, volume) {
    const now = this.context.currentTime;
    for (const [ratio, loudness, fade] of partials) {
      const tone = this.context.createOscillator();
      const gain = this.context.createGain();
      tone.frequency.value = frequency * ratio;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume * loudness, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      tone.connect(gain).connect(this.output);
      tone.start(now);
      tone.stop(now + fade);
    }
  }
}
