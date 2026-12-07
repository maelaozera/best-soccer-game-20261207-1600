// Sunset Derby — every sound is synthesised with WebAudio, so the game
// ships no audio files: a whistle, a kick thump, a crowd swell and a click.
// The context is created on the first user gesture, never before.

export function createSoundBoard() {
  const board = {
    context: null,
    master: null,
    muted: false,

    // Create the context lazily; safe to call before any gesture.
    ensure() {
      if (this.context) {
        if (this.context.state === 'suspended') this.context.resume();
        return true;
      }
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return false;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.context.destination);
        return true;
      } catch (error) {
        return false;
      }
    },

    setMuted(muted) {
      this.muted = muted;
      if (this.master) this.master.gain.value = muted ? 0 : 0.5;
    },

    // A short low thump, louder for a harder kick.
    kick(power) {
      if (!this.ensure() || this.muted) return;
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
      gain.gain.setValueAtTime(0.35 + power * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);
    },

    // A referee whistle: two sharp blasts, or three at full time.
    whistle(blasts) {
      if (!this.ensure() || this.muted) return;
      const now = this.context.currentTime;
      for (let i = 0; i < blasts; i += 1) {
        const start = now + i * 0.35;
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, start);
        osc.frequency.setValueAtTime(2150, start + 0.08);
        osc.frequency.setValueAtTime(2350, start + 0.16);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
        gain.gain.setValueAtTime(0.12, start + 0.22);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(start + 0.3);
      }
    },

    // The crowd: filtered noise that swells, holds, then fades.
    cheer() {
      if (!this.ensure() || this.muted) return;
      const now = this.context.currentTime;
      const duration = 2.4;
      const buffer = this.context.createBuffer(1, this.context.sampleRate * duration, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 0.6;
      }
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.5, now + 0.25);
      gain.gain.setValueAtTime(0.5, now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
    },

    // A soft UI click for menus.
    click() {
      if (!this.ensure() || this.muted) return;
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.08);
    },
  };
  return board;
}
