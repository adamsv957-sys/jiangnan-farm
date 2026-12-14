// Cozy Jiangnan Pentatonic Guzheng / Bamboo-Flute / Kalimba Web Audio Engine
// Zero external audio dependencies — pure synthesized serene Chinese pastoral soundscape!

class JiangnanAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.rainNode = null;
    this.rainGain = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startBGM();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.setRain(false);
    }
    return this.enabled;
  }

  // Pluck a soft guzheng/kalimba-like note
  pluck(freq, duration = 0.7, vol = 0.06, type = 'triangle', delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.4), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.28;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.04);
    osc2.stop(now + duration + 0.04);
  }

  // Gentle Chinese pentatonic (宫商角徵羽: D E F# A B) Jiangnan melody loop
  startBGM() {
    if (this.bgmTimer) return;
    // D major pentatonic across 2 octaves
    const notes = {
      D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440.00, B4: 493.88,
      D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880.00,
      D3: 146.83, A3: 220.00, B3: 246.94, Fs3: 185.00,
    };
    const melody = [
      ['A4', 'D3'], [null, null], ['B4', null], ['D5', 'A3'],
      ['E5', null], ['D5', null], ['B4', 'B3'], ['A4', null],
      ['Fs4', 'Fs3'], [null, null], ['A4', null], ['B4', 'A3'],
      ['A4', null], ['Fs4', null], ['E4', 'D3'], [null, null],
      ['D5', 'D3'], ['E5', null], ['Fs5', null], ['E5', 'A3'],
      ['D5', null], ['B4', null], ['A4', 'B3'], ['Fs4', null],
      ['E4', 'Fs3'], ['Fs4', null], ['A4', null], ['Fs4', 'A3'],
      ['E4', null], ['D4', null], ['D4', 'D3'], [null, null],
    ];

    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const [lead, bass] = melody[this.bgmStep % melody.length];
      if (lead && notes[lead]) {
        this.pluck(notes[lead], 1.15, 0.032, 'triangle', 0);
      }
      if (bass && notes[bass]) {
        this.pluck(notes[bass], 1.6, 0.028, 'sine', 0.02);
      }
      this.bgmStep++;
    }, 520);
  }

  setRain(active) {
    if (!this.ctx) return;
    if (active && this.enabled) {
      if (this.rainNode) return;
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.7;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.018;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    } else if (this.rainNode) {
      try { this.rainNode.stop(); } catch (_) {}
      this.rainNode = null;
      this.rainGain = null;
    }
  }

  sfxHoe() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  sfxWater() {
    if (!this.ctx || !this.enabled) return;
    // Soft babbling water droplets
    [520, 660, 790, 620].forEach((f, i) => {
      this.pluck(f + Math.random() * 60, 0.14, 0.05, 'sine', i * 0.045);
    });
  }

  sfxPlant() {
    this.pluck(380, 0.12, 0.07, 'sine', 0);
    this.pluck(510, 0.14, 0.06, 'triangle', 0.05);
  }

  sfxHarvest(goldStar = false) {
    const chord = goldStar ? [587.33, 739.99, 880, 1174.66] : [587.33, 739.99, 880];
    chord.forEach((f, i) => this.pluck(f, 0.42, 0.07, 'triangle', i * 0.055));
  }

  sfxCoin() {
    this.pluck(987.77, 0.22, 0.065, 'sine', 0);
    this.pluck(1318.51, 0.38, 0.07, 'triangle', 0.07);
  }

  sfxMeow() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.linearRampToValueAtTime(760, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.32);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  sfxCluck() {
    this.pluck(620, 0.08, 0.06, 'square', 0);
    this.pluck(740, 0.09, 0.055, 'square', 0.07);
    this.pluck(540, 0.1, 0.05, 'triangle', 0.14);
  }

  sfxCook() {
    [440, 554, 659, 880].forEach((f, i) => this.pluck(f, 0.35, 0.065, 'triangle', i * 0.08));
  }

  sfxFishCast() {
    this.pluck(310, 0.18, 0.06, 'sine', 0);
    this.pluck(240, 0.24, 0.05, 'sine', 0.09);
  }

  sfxFishBite() {
    this.pluck(880, 0.14, 0.09, 'sine', 0);
    this.pluck(1174, 0.22, 0.09, 'triangle', 0.08);
  }

  sfxMorning() {
    [440, 587.33, 659.25, 880, 1174.66].forEach((f, i) => this.pluck(f, 0.75, 0.06, 'triangle', i * 0.11));
  }

  sfxUI() {
    this.pluck(660, 0.08, 0.04, 'sine', 0);
  }
}

export const audio = new JiangnanAudio();
