export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let droneNodes = [];
  let volume = 0.55;
  let ringTimer = 0;
  let ringing = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
      const len = ctx.sampleRate;
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function burst(freq, dur, type, peak, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseHit(dur, peak, freq) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    setVolume(v) {
      volume = v;
      if (master) master.gain.value = v;
    },
    ui() {
      burst(520, 0.07, 'square', 0.04, 760);
    },
    deploy() {
      burst(180, 0.22, 'sawtooth', 0.05, 90);
      burst(420, 0.18, 'triangle', 0.04, 640);
    },
    shot(kind) {
      const map = {
        carbine: [190, 0.13, 900],
        smg: [240, 0.08, 1400],
        dmr: [110, 0.2, 500],
        lmg: [150, 0.12, 700],
        pistol: [210, 0.09, 1100],
      };
      const [f, d, n] = map[kind] || map.carbine;
      noiseHit(d, 0.22, n);
      burst(f, d, 'square', 0.06, 60);
    },
    dry() {
      burst(140, 0.04, 'square', 0.03, 80);
    },
    hit() {
      burst(880, 0.05, 'square', 0.035, 500);
    },
    elim() {
      burst(220, 0.12, 'sawtooth', 0.05, 70);
      noiseHit(0.15, 0.12, 400);
    },
    reload() {
      burst(300, 0.06, 'triangle', 0.03, 180);
    },
    explode() {
      noiseHit(0.45, 0.28, 180);
      burst(70, 0.4, 'sawtooth', 0.08, 40);
    },
    uav() {
      burst(660, 0.14, 'sine', 0.04, 880);
      burst(990, 0.18, 'sine', 0.03, 990);
    },
    ringPulse() {
      burst(880, 0.09, 'sine', 0.05, 1180);
      burst(660, 0.12, 'triangle', 0.035, 880);
      burst(440, 0.08, 'square', 0.02, 520);
    },
    ringStart() {
      if (!ensure()) return;
      ringing = true;
      this.ringPulse();
    },
    ringStop() {
      ringing = false;
      ringTimer = 0;
    },
    /** Call from the main loop while a phone call is ringing. */
    updateRing(dt) {
      if (!ringing) return;
      ringTimer -= dt;
      if (ringTimer <= 0) {
        ringTimer = 0.85;
        this.ringPulse();
      }
    },
    step() {
      noiseHit(0.05, 0.035, 220);
    },
    pain() {
      noiseHit(0.12, 0.1, 140);
      burst(96, 0.12, 'sawtooth', 0.045, 48);
    },
    drone(on) {
      if (!ensure()) return;
      droneNodes.forEach((n) => {
        try { n.stop(); } catch { /* already stopped */ }
      });
      droneNodes = [];
      if (!on) return;
      const t = ctx.currentTime;
      [55, 82].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'sine';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 240;
        gain.gain.value = i === 0 ? 0.03 : 0.015;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(t);
        droneNodes.push(osc);
      });
    },
  };
}
