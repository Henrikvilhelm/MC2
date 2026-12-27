// audio.js — alle lyde syntetiseres med WebAudio (ingen lydfiler)

export class Sfx {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.lastDig = 0;
    this.lastStep = 0;
    this.enabled = true;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    this.ctx = new AC();
    // 1 sekund hvid støj
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  noise({ dur = 0.09, freq = 800, q = 1, gain = 0.25, type = 'bandpass', when = 0 }) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.ctx.destination);
    src.start(t); src.stop(t + dur + 0.02);
  }

  tone({ freq = 440, dur = 0.12, gain = 0.15, type = 'sine', slideTo = null, when = 0 }) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // Materialelyde til at grave
  dig(material) {
    const now = performance.now();
    if (now - this.lastDig < 160) return;
    this.lastDig = now;
    switch (material) {
      case 'grass': case 'dirt': case 'sand': case 'gravel': case 'snow':
        this.noise({ dur: 0.08, freq: 500, q: 0.7, gain: 0.18, type: 'lowpass' }); break;
      case 'wood':
        this.noise({ dur: 0.07, freq: 900, q: 2, gain: 0.22 }); break;
      case 'stone': case 'ore':
        this.noise({ dur: 0.05, freq: 1800, q: 3, gain: 0.20 });
        this.tone({ freq: 160, dur: 0.05, gain: 0.08, type: 'square' }); break;
      case 'glass':
        this.noise({ dur: 0.06, freq: 4200, q: 5, gain: 0.12 }); break;
      case 'leaves':
        this.noise({ dur: 0.09, freq: 2600, q: 0.8, gain: 0.10, type: 'highpass' }); break;
      default:
        this.noise({ dur: 0.08, freq: 800, gain: 0.15 });
    }
  }

  breakBlock(material) {
    this.dig(material);
    this.noise({ dur: 0.14, freq: material === 'stone' || material === 'ore' ? 1400 : 600, gain: 0.25, when: 0.02 });
  }

  place() {
    this.noise({ dur: 0.07, freq: 700, q: 1.2, gain: 0.28, type: 'lowpass' });
    this.tone({ freq: 180, dur: 0.06, gain: 0.10, type: 'triangle', slideTo: 120 });
  }

  step(material) {
    const now = performance.now();
    if (now - this.lastStep < 240) return;
    this.lastStep = now;
    this.noise({ dur: 0.05, freq: material === 'stone' ? 1200 : 480, q: 0.8, gain: 0.07, type: 'lowpass' });
  }

  hurt() {
    this.tone({ freq: 300, dur: 0.25, gain: 0.2, type: 'sawtooth', slideTo: 90 });
  }

  pickup() {
    this.tone({ freq: 660, dur: 0.07, gain: 0.10, slideTo: 990 });
  }

  click() {
    this.tone({ freq: 520, dur: 0.05, gain: 0.08, type: 'square' });
  }

  splash() {
    this.noise({ dur: 0.25, freq: 900, q: 0.6, gain: 0.2, type: 'lowpass' });
  }

  eat() {
    // Tre korte "hap”-lyde
    for (let i = 0; i < 3; i++) {
      this.noise({ dur: 0.07, freq: 500 + i * 120, q: 1.2, gain: 0.18, when: i * 0.12 });
    }
  }

  furnace() {
    this.noise({ dur: 0.4, freq: 300, q: 0.5, gain: 0.12, type: 'lowpass' });
  }

  door(open) {
    // Knirkende hængsel: tone der glider op (åbn) eller ned (luk)
    this.tone({ freq: open ? 180 : 320, dur: 0.3, gain: 0.08, type: 'sawtooth', slideTo: open ? 320 : 160 });
    this.noise({ dur: 0.08, freq: 400, q: 1, gain: 0.1, when: 0.28 });
  }

  thunder() {
    this.noise({ dur: 1.4, freq: 70, q: 0.4, gain: 0.35, type: 'lowpass' });
    this.noise({ dur: 0.5, freq: 200, q: 0.5, gain: 0.15, type: 'lowpass', when: 0.15 });
  }

  hiss() {
    this.noise({ dur: 2.5, freq: 3000, q: 0.8, gain: 0.08, type: 'highpass' });
  }

  explosion() {
    this.noise({ dur: 1.1, freq: 90, q: 0.3, gain: 0.5, type: 'lowpass' });
    this.noise({ dur: 0.35, freq: 500, q: 0.4, gain: 0.3, type: 'lowpass' });
    this.tone({ freq: 120, dur: 0.8, gain: 0.3, type: 'sawtooth', slideTo: 30 });
  }

  // Mob-lyde: idle/hurt/death med type-specifik grundfrekvens
  mobSound(kind, type) {
    const F = {
      pig: 320, sheep: 420, cow: 180, chicken: 900, zombie: 140, enderman: 90,
      magma: 160, creeper: 200, spider: 500, wolf: 380, rabbit: 700, bat: 1200,
      slime: 220, skeleton: 260, blaze: 300, ghast: 110, zombified: 150, zombified_piglin: 150, dragon: 70,
    };
    const f = F[type] || 300;
    if (!this.ctx) return;
    if (kind === 'idle') this.tone({ freq: f, dur: 0.18, gain: 0.045, type: 'sawtooth', slideTo: f * 1.3 });
    else if (kind === 'hurt') this.tone({ freq: f * 1.4, dur: 0.2, gain: 0.11, type: 'sawtooth', slideTo: f * 0.6 });
    else this.tone({ freq: f, dur: 0.35, gain: 0.11, type: 'sawtooth', slideTo: f * 0.4 });
  }
}

// Map blok-id til lyd-materiale
export function materialOf(blockId, BLOCKS) {
  const name = BLOCKS[blockId] ? BLOCKS[blockId].name : '';
  const tiles = BLOCKS[blockId] ? BLOCKS[blockId].tiles.top : '';
  if (blockId === 1 || blockId === 15) return 'grass';
  if (blockId === 2) return 'dirt';
  if (blockId === 5 || blockId === 20) return 'sand';
  if (blockId === 21) return 'gravel';
  if (blockId === 16) return 'snow';
  if (blockId === 6 || blockId === 9) return 'wood';
  if (blockId === 7) return 'leaves';
  if (blockId === 18) return 'glass';
  if (blockId >= 10 && blockId <= 13) return 'ore';
  if (blockId === 3 || blockId === 4 || blockId === 14 || blockId === 19) return 'stone';
  return 'stone';
}
