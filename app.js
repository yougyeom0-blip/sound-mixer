/* ============================================================
   Sonora — ambient sound mixer
   All sound is synthesized live with the Web Audio API.
   No audio files, no samples: pure procedural noise + DSP.
   ============================================================ */
(function () {
  'use strict';

  /* ----------------------------------------------------------
     1. Definitions
     ---------------------------------------------------------- */
  const ORDER = ['rain', 'fire', 'cafe', 'ocean', 'train', 'brown', 'pad'];

  const SOUNDS = {
    rain:  { name: '빗소리',       en: 'Rain',        desc: '창밖의 잔잔한 비',        color: '#7aa8ff', vol: .58, send: .14 },
    fire:  { name: '모닥불',       en: 'Campfire',    desc: '따뜻하게 타오르는 장작',  color: '#ff9a66', vol: .46, send: .10 },
    cafe:  { name: '카페',         en: 'Cafe',        desc: '은은한 실내의 온기',      color: '#dcb48b', vol: .40, send: .24 },
    ocean: { name: '파도',         en: 'Ocean',       desc: '느리게 밀려오는 서핑',    color: '#54d6c9', vol: .50, send: .18 },
    train: { name: '밤기차',       en: 'Night Train', desc: '리듬을 타는 철로 위',     color: '#a892ff', vol: .46, send: .12 },
    brown: { name: '브라운 노이즈', en: 'Brown Noise', desc: '집중을 지키는 깊은 저음', color: '#a3b3cc', vol: .52, send: .04 },
    pad:   { name: '몽환 패드',    en: 'Ambient Pad', desc: '공간을 채우는 따뜻한 화음', color: '#f0a6d6', vol: .30, send: .50 }
  };

  const PRESETS = [
    { id: 'rainy', title: '비 오는 날 집중', icon: '☂', mix: { rain: .60, cafe: .26, brown: .30, pad: .16 } },
    { id: 'night', title: '심야 독서',       icon: '☾', mix: { brown: .50, fire: .22, pad: .28, rain: .16 } },
    { id: 'travel', title: '기차 여행',      icon: '⌁', mix: { train: .52, rain: .30, pad: .20 } },
    { id: 'sleep', title: '깊은 수면',       icon: '✧', mix: { ocean: .44, brown: .46, pad: .26, rain: .18 } }
  ];

  const ICONS = {
    rain:  '<path d="M7.2 15.4a4.1 4.1 0 0 1-.5-8.2 5.2 5.2 0 0 1 9.9-.6 3.6 3.6 0 0 1 .4 7.2"/><path d="M8.5 18.2 7.8 20"/><path d="M12 18.2 11.3 20"/><path d="M15.5 18.2 14.8 20"/>',
    fire:  '<path d="M12 3.2c.5 2.6 2.6 3.8 3.7 5.6a5.4 5.4 0 0 1 .9 3 4.6 4.6 0 1 1-9.2 0c0-1.6.6-2.7 1.4-3.6.2 1.4.8 2.2 1.7 2.5-.3-2.6.6-5.2 1.5-7.5z"/><path d="M12 17.2c1 0 1.8-.9 1.8-1.9 0-1.2-1-1.8-1.8-3-.8 1.2-1.8 1.8-1.8 3 0 1 .8 1.9 1.8 1.9z"/>',
    cafe:  '<path d="M5 9.5h11v4.8a4.2 4.2 0 0 1-4.2 4.2H9.2A4.2 4.2 0 0 1 5 14.3V9.5z"/><path d="M16 10.6h1.4a2.4 2.4 0 0 1 0 4.8H16"/><path d="M8 3.6v2"/><path d="M11.2 2.8v2.8"/><path d="M14.4 3.6v2"/>',
    ocean: '<path d="M3 8.6c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0"/><path d="M3 13.4c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0"/><path d="M3 18.2c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0"/>',
    train: '<rect x="6" y="3.4" width="12" height="11.2" rx="2.6"/><path d="M6 10.6h12"/><path d="M9.4 6.6h5.2"/><circle cx="9.4" cy="17.2" r="1.6"/><circle cx="14.6" cy="17.2" r="1.6"/><path d="M8.6 20.4 7.4 22"/><path d="M15.4 20.4 16.6 22"/>',
    brown: '<path d="M4 10.4v3.2"/><path d="M8 6.6v10.8"/><path d="M12 4.2v15.6"/><path d="M16 7.8v8.4"/><path d="M20 10.6v2.8"/>',
    pad:   '<circle cx="7.6" cy="17" r="2.6"/><path d="M10.2 17V6.4l8-1.8v10"/><circle cx="16" cy="15.2" r="2.4"/>'
  };

  const VOL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3l4-3.4v11.8l-4-3.4H4z"/><path d="M15.5 9.8a3.4 3.4 0 0 1 0 4.4"/></svg>';

  const svgWrap = (inner) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const gainCurve = (v) => Math.pow(clamp(v, 0, 1), 1.7) * 3.0;

  // per-sound loudness trim (measured with a real signal analyser, then balanced by ear)
  const TRIM = { rain: 1.15, fire: 1.43, cafe: 2.24, ocean: 1.14, train: 1.12, brown: 1.11, pad: 1.54 };
  const fmt = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };

  /* ----------------------------------------------------------
     2. Audio engine
     ---------------------------------------------------------- */
  const Engine = {
    ctx: null,
    masterVol: null,
    fadeGain: null,
    pauseGain: null,
    comp: null,
    analyser: null,
    revIn: null,
    buf: {},
    nodes: {},
    vol: 0.8,
    paused: false,
    built: false,

    build() {
      if (this.built) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx({ latencyHint: 'playback' });
      this.ctx = ctx;
      const sr = ctx.sampleRate;

      // master chain: sounds -> masterVol -> fadeGain -> pauseGain -> comp -> analyser -> out
      const masterVol = ctx.createGain();
      masterVol.gain.value = Math.pow(this.vol, 1.3);
      const fadeGain = ctx.createGain();
      fadeGain.gain.value = 1;
      const pauseGain = ctx.createGain();
      pauseGain.gain.value = 1;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 2.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.3;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;

      masterVol.connect(fadeGain);
      fadeGain.connect(pauseGain);
      pauseGain.connect(comp);
      comp.connect(analyser);
      analyser.connect(ctx.destination);

      this.masterVol = masterVol;
      this.fadeGain = fadeGain;
      this.pauseGain = pauseGain;
      this.comp = comp;
      this.analyser = analyser;

      // shared reverb bus (procedural impulse response)
      const revIn = ctx.createGain();
      revIn.gain.value = 1;
      const conv = ctx.createConvolver();
      conv.buffer = this.makeIR(2.8, 3.2);
      const revHp = ctx.createBiquadFilter();
      revHp.type = 'highpass';
      revHp.frequency.value = 160;
      const wet = ctx.createGain();
      wet.gain.value = 0.6;
      revIn.connect(conv);
      conv.connect(revHp);
      revHp.connect(wet);
      wet.connect(masterVol);
      this.revIn = revIn;

      // noise buffers
      this.buf.white = this.makeNoise('white', 4.5);
      this.buf.pink = this.makeNoise('pink', 4.5);
      this.buf.brown = this.makeNoise('brown', 4.5);

      this.built = true;
    },

    makeIR(seconds, decay) {
      const ctx = this.ctx;
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const ir = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let smooth = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const n = Math.random() * 2 - 1;
          smooth = smooth * 0.5 + n * 0.5;               // darker, less hissy tail
          d[i] = smooth * Math.pow(1 - t, decay) * (i < sr * 0.006 ? i / (sr * 0.006) : 1);
        }
      }
      return ir;
    },

    makeNoise(kind, seconds) {
      const ctx = this.ctx;
      const sr = ctx.sampleRate;
      const n = Math.floor(sr * seconds);
      const fade = Math.floor(sr * 0.18);
      const buf = ctx.createBuffer(2, n, sr);

      for (let ch = 0; ch < 2; ch++) {
        const tmp = new Float32Array(n + fade);
        if (kind === 'white') {
          for (let i = 0; i < tmp.length; i++) tmp[i] = Math.random() * 2 - 1;
        } else if (kind === 'pink') {
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (let i = 0; i < tmp.length; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
            b6 = w * 0.115926;
          }
        } else {
          let last = 0;
          for (let i = 0; i < tmp.length; i++) {
            const w = Math.random() * 2 - 1;
            last = (last + 0.021 * w) / 1.021;
            tmp[i] = last * 3.4;
          }
        }

        // seamless loop: crossfade the tail into the head
        for (let i = 0; i < fade; i++) {
          const t = i / fade;
          tmp[i] = tmp[i] * t + tmp[n + i] * (1 - t);
        }

        // normalise to 0.92 peak
        let peak = 0;
        for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(tmp[i]));
        const k = peak > 0 ? 0.92 / peak : 1;
        const out = buf.getChannelData(ch);
        for (let i = 0; i < n; i++) out[i] = tmp[i] * k;
      }
      return buf;
    },

    ensureNode(key) {
      if (this.nodes[key]) return this.nodes[key];
      const ctx = this.ctx;
      const def = SOUNDS[key];
      const level = ctx.createGain();
      level.gain.value = 0;
      level.__live = false;
      const trim = ctx.createGain();
      trim.gain.value = TRIM[key] || 1;
      trim.__live = false;
      trim.connect(level);
      level.connect(this.masterVol);
      const send = ctx.createGain();
      send.gain.value = def.send;
      level.connect(send);
      send.connect(this.revIn);

      const built = BUILDERS[key](trim);
      const node = { level, trim, send, stops: built.stops || [], active: false, vol: def.vol };
      this.nodes[key] = node;
      return node;
    },

    setActive(key, on) {
      if (!on && !this.nodes[key]) return;   // never build a sound just to mute it
      const node = this.ensureNode(key);
      if (node.active === on) return;
      node.active = on;
      node.level.__live = on;
      node.trim.__live = on;
      const now = this.ctx.currentTime;
      const p = node.level.gain;
      p.cancelScheduledValues(now);
      p.setValueAtTime(p.value, now);
      p.setTargetAtTime(on ? gainCurve(node.vol) : 0, now, on ? 0.12 : 0.16);
    },

    setVol(key, v) {
      const def = SOUNDS[key];
      const node = this.nodes[key];
      def.vol = v;
      if (node) {
        node.vol = v;
        if (node.active) {
          const now = this.ctx.currentTime;
          node.level.gain.cancelScheduledValues(now);
          node.level.gain.setValueAtTime(node.level.gain.value, now);
          node.level.gain.setTargetAtTime(gainCurve(v), now, 0.06);
        }
      }
    },

    setMaster(v) {
      this.vol = clamp(v, 0, 1);
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.masterVol.gain.cancelScheduledValues(now);
      this.masterVol.gain.setTargetAtTime(Math.pow(this.vol, 1.3), now, 0.08);
    },

    setPaused(paused) {
      this.paused = paused;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.pauseGain.gain.cancelScheduledValues(now);
      this.pauseGain.gain.setValueAtTime(this.pauseGain.gain.value, now);
      this.pauseGain.gain.setTargetAtTime(paused ? 0 : 1, now, 0.1);
    },

    fadeOut(seconds) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const g = this.fadeGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + Math.max(0.2, seconds));
    },

    restoreFade() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const g = this.fadeGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(1, now + 0.5);
    },

    activeKeys() {
      return ORDER.filter((k) => this.nodes[k] && this.nodes[k].active);
    },

    stopAll() {
      ORDER.forEach((k) => {
        if (this.nodes[k]) setActive(k, false);
      });
    }
  };

  /* ----------------------------------------------------------
     3. DSP helpers
     ---------------------------------------------------------- */
  const ac = () => Engine.ctx;

  function G(v) { const g = ac().createGain(); g.gain.value = v; return g; }

  function F(type, freq, q, db) {
    const f = ac().createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    if (q !== undefined) f.Q.value = q;
    if (db !== undefined) f.gain.value = db;
    return f;
  }

  function noise(kind) {
    const ctx = ac();
    const s = ctx.createBufferSource();
    s.buffer = Engine.buf[kind];
    s.loop = true;
    s.start(0, Math.random() * Math.max(0.1, s.buffer.duration - 0.5));
    return s;
  }

  function lfo(rate, depth, param, type) {
    const ctx = ac();
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = rate;
    const g = G(depth);
    o.connect(g);
    g.connect(param);
    o.start(ctx.currentTime);
    return o;
  }

  function panner(p) {
    if (ac().createStereoPanner) {
      const n = ac().createStereoPanner();
      n.pan.value = p;
      return n;
    }
    return G(1);
  }

  function randomLoop(minS, maxS, fn, guard) {
    let alive = true, timer = null;
    const next = () => {
      if (!alive) return;
      timer = setTimeout(() => {
        if (!alive) return;
        if (!guard || guard.__live) {
          try { fn(); } catch (e) { /* keep the texture alive */ }
        }
        next();
      }, (minS + Math.random() * (maxS - minS)) * 1000);
    };
    next();
    return { stop() { alive = false; clearTimeout(timer); } };
  }

  // short filtered noise transient (droplets, crackles, clacks)
  function burst(time, o) {
    const ctx = ac();
    const s = ctx.createBufferSource();
    s.buffer = Engine.buf.white;
    s.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.value = o.f;
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    const peak = o.peak;
    const dur = o.dur;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(peak, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    const p = panner(o.pan || 0);
    s.connect(f); f.connect(g); g.connect(p); p.connect(o.dest);
    s.start(time, Math.random() * 2);
    s.stop(time + dur + 0.06);
  }

  // low sine thump (train, fire pops)
  function thump(time, o) {
    const ctx = ac();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(o.freq, time);
    osc.frequency.exponentialRampToValueAtTime(o.endFreq, time + o.dur * 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(o.peak, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + o.dur);
    const p = panner(o.pan || 0);
    osc.connect(g); g.connect(p); p.connect(o.dest);
    osc.start(time);
    osc.stop(time + o.dur + 0.05);
  }

  // soft bell-ish tone
  function tone(time, freq, peak, dur, dest) {
    const ctx = ac();
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(peak, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g); g.connect(dest);
    o.start(time); o.stop(time + dur + 0.05);
  }

  /* ----------------------------------------------------------
     4. Sound builders
     ---------------------------------------------------------- */
  const BUILDERS = {
    /* 🌧 rain — filtering noise bodies + scattered droplets */
    rain(out) {
      const stops = [];

      const body = noise('pink');
      const hp = F('highpass', 240, 0.6);
      const lp = F('lowpass', 4200, 0.7);
      const bg = G(0.55);
      body.connect(hp); hp.connect(lp); lp.connect(bg); bg.connect(out);
      lfo(0.055, 1300, lp.frequency);
      lfo(0.037, 0.12, bg.gain);

      const hiss = noise('white');
      const hp2 = F('highpass', 3600, 0.7);
      const lp2 = F('lowpass', 11000, 0.6);
      const hg = G(0.085);
      hiss.connect(hp2); hp2.connect(lp2); lp2.connect(hg); hg.connect(out);
      lfo(0.029, 0.035, hg.gain, 'triangle');

      const low = noise('brown');
      const lp3 = F('lowpass', 170, 0.8);
      const lg = G(0.20);
      low.connect(lp3); lp3.connect(lg); lg.connect(out);

      stops.push(randomLoop(0.055, 0.24, () => {
        const t = ac().currentTime + 0.015 + Math.random() * 0.05;
        burst(t, {
          dur: 0.022 + Math.random() * 0.05,
          f: 2100 + Math.random() * 5200,
          q: 1.5,
          peak: 0.012 + Math.random() * 0.045,
          pan: Math.random() * 1.7 - 0.85,
          dest: out
        });
      }, out));

      // occasional heavy drop close to the window
      stops.push(randomLoop(2.2, 6.5, () => {
        const t = ac().currentTime + 0.02;
        burst(t, { dur: 0.09, f: 900 + Math.random() * 700, q: 1.1, peak: 0.09, pan: Math.random() * 1.4 - 0.7, dest: out });
        tone(t, 520 + Math.random() * 300, 0.035, 0.18, out);
      }, out));

      return { stops };
    },

    /* 🔥 campfire — warm low bed + random crackles and pops */
    fire(out) {
      const stops = [];

      const rumble = noise('brown');
      const lp = F('lowpass', 210, 0.7);
      const rg = G(0.52);
      rumble.connect(lp); lp.connect(rg); rg.connect(out);
      lfo(0.09, 0.10, rg.gain);
      lfo(0.05, 60, lp.frequency);

      const mid = noise('pink');
      const mlp = F('lowpass', 950, 0.6);
      const mhp = F('highpass', 110, 0.6);
      const mg = G(0.13);
      mid.connect(mhp); mhp.connect(mlp); mlp.connect(mg); mg.connect(out);

      const air = noise('white');
      const ahp = F('highpass', 2400, 0.7);
      const alp = F('lowpass', 9000, 0.5);
      const ag = G(0.013);
      air.connect(ahp); ahp.connect(alp); alp.connect(ag); ag.connect(out);

      stops.push(randomLoop(0.045, 0.26, () => {
        const t = ac().currentTime + 0.012 + Math.random() * 0.04;
        burst(t, {
          dur: 0.012 + Math.random() * 0.05,
          f: 800 + Math.random() * 4600,
          q: 2.2,
          peak: 0.035 + Math.random() * 0.16,
          pan: Math.random() * 1.6 - 0.8,
          dest: out
        });
      }, out));

      stops.push(randomLoop(1.6, 5.5, () => {
        const t = ac().currentTime + 0.02;
        burst(t, { dur: 0.07, f: 320 + Math.random() * 260, q: 0.9, peak: 0.16, pan: Math.random() * 1.2 - 0.6, dest: out });
        thump(t, { freq: 130, endFreq: 62, dur: 0.14, peak: 0.10, pan: Math.random() * 1.2 - 0.6, dest: out });
      }, out));

      return { stops };
    },

    /* ☕ cafe — room tone, murmuring voices, rare cup clinks */
    cafe(out) {
      const stops = [];

      const room = noise('brown');
      const rlp = F('lowpass', 380, 0.8);
      const rg = G(0.42);
      room.connect(rlp); rlp.connect(rg); rg.connect(out);
      lfo(0.03, 0.05, rg.gain);

      const air = noise('pink');
      const alp = F('lowpass', 1500, 0.6);
      const ahp = F('highpass', 180, 0.6);
      const ag = G(0.10);
      air.connect(ahp); ahp.connect(alp); alp.connect(ag); ag.connect(out);

      // indistinct conversation: two narrow noise bands, slowly wobbling
      const m1 = noise('pink');
      const b1 = F('bandpass', 340, 1.8);
      const g1 = G(0.075);
      m1.connect(b1); b1.connect(g1); g1.connect(out);
      lfo(3.1, 0.055, g1.gain, 'triangle');

      const m2 = noise('pink');
      const b2 = F('bandpass', 720, 2.4);
      const g2 = G(0.05);
      m2.connect(b2); b2.connect(g2); g2.connect(out);
      lfo(4.6, 0.037, g2.gain, 'triangle');

      const m3 = noise('pink');
      const b3 = F('bandpass', 1050, 3);
      const g3 = G(0.028);
      m3.connect(b3); b3.connect(g3); g3.connect(out);
      lfo(2.3, 0.022, g3.gain);

      stops.push(randomLoop(7, 17, () => {
        const t = ac().currentTime + 0.03;
        const base = 1700 + Math.random() * 900;
        const p = Math.random() * 1.4 - 0.7;
        tone(t, base, 0.018, 0.5, out);
        tone(t + 0.005, base * 1.52, 0.010, 0.35, out);
        burst(t, { dur: 0.05, f: base * 1.4, q: 3, peak: 0.03, pan: p, dest: out });
      }, out));

      return { stops };
    },

    /* 🌊 ocean — slow swells of low noise with foam on top */
    ocean(out) {
      const stops = [];

      const swell = noise('brown');
      const lp = F('lowpass', 620, 0.8);
      const sg = G(0.40);
      swell.connect(lp); lp.connect(sg); sg.connect(out);
      lfo(0.062, 0.34, sg.gain);
      lfo(0.062, 520, lp.frequency);

      const wash = noise('pink');
      const wlp = F('lowpass', 1800, 0.6);
      const wg = G(0.10);
      wash.connect(wlp); wlp.connect(wg); wg.connect(out);
      lfo(0.062, 0.08, wg.gain);

      const foam = noise('white');
      const fhp = F('highpass', 1700, 0.6);
      const flp = F('lowpass', 7500, 0.5);
      const fg = G(0.055);
      foam.connect(fhp); fhp.connect(flp); flp.connect(fg); fg.connect(out);
      lfo(0.049, 0.05, fg.gain, 'triangle');

      return { stops };
    },

    /* 🚆 night train — rolling bed + steady rail rhythm */
    train(out) {
      const stops = [];

      const rumble = noise('brown');
      const lp = F('lowpass', 185, 0.7);
      const rg = G(0.52);
      rumble.connect(lp); lp.connect(rg); rg.connect(out);
      lfo(0.028, 0.07, rg.gain);

      const wind = noise('pink');
      const bp = F('bandpass', 620, 0.6);
      const wg = G(0.16);
      wind.connect(bp); bp.connect(wg); wg.connect(out);
      lfo(0.041, 0.06, wg.gain);

      const hiss = noise('white');
      const hp = F('highpass', 3200, 0.6);
      const hg = G(0.012);
      hiss.connect(hp); hp.connect(hg); hg.connect(out);
      lfo(0.021, 0.008, hg.gain);

      // rail clatter: two bogies, alternating sides
      let alive = true;
      let next = ac().currentTime + 0.15;
      let step = 0;
      const hit = (t, i) => {
        const p = i % 2 === 0 ? -0.33 : 0.33;
        thump(t, { freq: 94, endFreq: 47, dur: 0.17, peak: 0.30, pan: p, dest: out });
        burst(t, { dur: 0.10, f: 430, q: 0.9, peak: 0.11, pan: p, type: 'lowpass', dest: out });
        thump(t + 0.115, { freq: 82, endFreq: 43, dur: 0.15, peak: 0.21, pan: -p, dest: out });
        burst(t + 0.115, { dur: 0.08, f: 380, q: 0.9, peak: 0.08, pan: -p, type: 'lowpass', dest: out });
      };
      const tick = () => {
        if (!alive) return;
        if (!out.__live) { next = ac().currentTime + 0.15; return; }
        const now = ac().currentTime;
        while (next < now + 0.3) {
          hit(next, step);
          step++;
          next += 0.615;
        }
      };
      tick();
      const railTimer = setInterval(tick, 60);
      stops.push({ stop() { alive = false; clearInterval(railTimer); } });

      return { stops };
    },

    /* 🌬 brown noise — deep, steady focus floor */
    brown(out) {
      const stops = [];

      const a = noise('brown');
      const lp = F('lowpass', 260, 0.7);
      const ag = G(0.85);
      a.connect(lp); lp.connect(ag); ag.connect(out);
      lfo(0.017, 45, lp.frequency);

      const b = noise('brown');
      const lp2 = F('lowpass', 85, 0.8);
      const bg = G(0.32);
      b.connect(lp2); lp2.connect(bg); bg.connect(out);

      return { stops };
    },

    /* 🎹 ambient pad — Dm9 drone, slow drifting */
    pad(out) {
      const stops = [];
      const ctx = ac();

      const bus = G(0.9);
      const lp = F('lowpass', 1150, 0.55);
      bus.connect(lp); lp.connect(out);
      lfo(0.031, 360, lp.frequency);
      lfo(0.013, 0.25, bus.gain);

      const notes = [73.42, 110.0, 146.83, 220.0, 261.63, 329.63];
      notes.forEach((f, i) => {
        const env = G(0);
        env.connect(bus);
        const t0 = ctx.currentTime;
        env.gain.setValueAtTime(0, t0);
        env.gain.linearRampToValueAtTime(0.11, t0 + 1.6 + i * 0.22);

        [-7, 7].forEach((cents, j) => {
          const o = ctx.createOscillator();
          o.type = j === 0 ? 'triangle' : 'sine';
          o.frequency.value = f;
          o.detune.value = cents;
          const ng = G(0.5);
          o.connect(ng); ng.connect(env);
          o.start(t0 + i * 0.05);
        });

        lfo(0.047 + i * 0.011, 0.045, env.gain, 'sine');
      });

      return { stops };
    }
  };

  /* ----------------------------------------------------------
     5. UI — build cards & presets
     ---------------------------------------------------------- */
  const grid = document.getElementById('soundGrid');
  const cardEls = {};

  ORDER.forEach((key) => {
    const d = SOUNDS[key];
    const pct = Math.round(d.vol * 100);
    const card = document.createElement('article');
    card.className = 'sound';
    card.dataset.on = 'false';
    card.dataset.key = key;
    card.style.setProperty('--a', d.color);
    card.innerHTML =
      '<div class="sound-head">' +
        '<span class="sound-icon">' + svgWrap(ICONS[key]) + '</span>' +
        '<button class="switch" type="button" role="switch" aria-checked="false" aria-label="' + d.name + ' 켜기"><span></span></button>' +
      '</div>' +
      '<div class="sound-title">' +
        '<h3>' + d.name + '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></h3>' +
        '<p>' + d.en + ' · ' + d.desc + '</p>' +
      '</div>' +
      '<div class="sound-foot">' +
        '<span class="vol-ico">' + VOL_ICON + '</span>' +
        '<input class="vol" type="range" min="0" max="100" value="' + pct + '" aria-label="' + d.name + ' 볼륨" style="--a:' + d.color + ';--p:' + pct + '%">' +
        '<span class="vol-val">' + pct + '</span>' +
      '</div>';
    grid.appendChild(card);
    cardEls[key] = card;
  });

  const presetRow = document.getElementById('presets');
  PRESETS.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'preset';
    b.dataset.id = p.id;
    b.innerHTML = '<span class="p-ico">' + p.icon + '</span>' + p.title;
    b.addEventListener('click', () => applyPreset(p));
    presetRow.appendChild(b);
  });

  /* ----------------------------------------------------------
     6. State & control
     ---------------------------------------------------------- */
  let audioReady = false;

  async function ensureAudio() {
    if (!Engine.built) Engine.build();
    if (Engine.ctx.state === 'suspended') {
      try { await Engine.ctx.resume(); } catch (e) { /* ignore */ }
    }
    if (!audioReady) {
      audioReady = true;
      Engine.setMaster(masterVolValue / 100);
    }
    return audioReady;
  }

  function renderCard(key) {
    const card = cardEls[key];
    const node = Engine.nodes[key];
    const on = !!(node && node.active);
    card.dataset.on = on ? 'true' : 'false';
    const sw = card.querySelector('.switch');
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    sw.setAttribute('aria-label', SOUNDS[key].name + (on ? ' 끄기' : ' 켜기'));
  }

  function setActive(key, on) {
    Engine.setActive(key, on);
    if (on && Engine.paused) Engine.setPaused(false);   // turning a sound on resumes the mix
    renderCard(key);
    renderConsole();
    syncPresetHighlight();
  }

  function updateSlider(el, val) {
    el.value = String(val);
    el.style.setProperty('--p', val + '%');
  }

  // card interactions
  ORDER.forEach((key) => {
    const card = cardEls[key];
    const sw = card.querySelector('.switch');
    const vol = card.querySelector('.vol');
    const valEl = card.querySelector('.vol-val');

    const toggle = async (e) => {
      if (e) e.stopPropagation();
      await ensureAudio();
      const node = Engine.nodes[key];
      setActive(key, !(node && node.active));
    };

    sw.addEventListener('click', toggle);
    card.addEventListener('click', (e) => {
      if (e.target.closest('input, .vol')) return;
      toggle();
    });

    vol.addEventListener('input', () => {
      const v = Number(vol.value);
      valEl.textContent = String(v);
      updateSlider(vol, v);
      if (Engine.built) Engine.setVol(key, v / 100);
      else SOUNDS[key].vol = v / 100;
      syncPresetHighlight();
      saveSettings();
    });
    vol.addEventListener('click', (e) => e.stopPropagation());
  });

  function applyPreset(p) {
    ensureAudio().then(() => {
      ORDER.forEach((key) => {
        const v = p.mix[key];
        const card = cardEls[key];
        const volEl = card.querySelector('.vol');
        const valEl = card.querySelector('.vol-val');
        if (typeof v === 'number') {
          const pct = Math.round(v * 100);
          updateSlider(volEl, pct);
          valEl.textContent = String(pct);
          Engine.setVol(key, v);
          setActive(key, true);
        } else {
          setActive(key, false);
        }
      });
      document.querySelectorAll('.preset').forEach((b) => {
        b.classList.toggle('is-on', b.dataset.id === p.id);
      });
      toast(p.title + ' 프리셋으로 재생합니다');
      saveSettings();
    });
  }

  function syncPresetHighlight() {
    // a preset stays highlighted only while the mix still matches it
    const active = Engine.activeKeys();
    document.querySelectorAll('.preset').forEach((b) => {
      const p = PRESETS.find((x) => x.id === b.dataset.id);
      if (!p) return;
      const want = Object.keys(p.mix).sort().join(',');
      const have = active.slice().sort().join(',');
      let match = want === have;
      if (match) {
        match = Object.keys(p.mix).every((k) => {
          const node = Engine.nodes[k];
          return node && Math.abs(node.vol - p.mix[k]) < 0.015;
        });
      }
      b.classList.toggle('is-on', match);
    });
  }

  /* master transport + volume */
  const masterBtn = document.getElementById('masterBtn');
  const masterVolEl = document.getElementById('masterVolume');
  const masterValue = document.getElementById('masterValue');
  const masterState = document.getElementById('masterState');
  const nowPlaying = document.getElementById('nowPlaying');
  let masterVolValue = 80;

  masterBtn.addEventListener('click', async () => {
    await ensureAudio();
    const active = Engine.activeKeys();
    if (!active.length) {
      toast('사운드를 하나 이상 선택해 주세요');
      document.querySelector('.mixer').animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }],
        { duration: 320, easing: 'ease-in-out' }
      );
      return;
    }
    Engine.setPaused(!Engine.paused);
    renderConsole();
  });

  masterVolEl.addEventListener('input', () => {
    masterVolValue = Number(masterVolEl.value);
    masterValue.textContent = String(masterVolValue);
    masterVolEl.style.setProperty('--p', masterVolValue + '%');
    if (Engine.built) Engine.setMaster(masterVolValue / 100);
    saveSettings();
  });

  function renderConsole() {
    const active = Engine.activeKeys();
    const on = active.length > 0;
    const playing = on && !Engine.paused;
    masterBtn.classList.toggle('is-playing', playing);
    masterBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    masterBtn.setAttribute('aria-label', playing ? '전체 일시정지' : '전체 재생');
    masterState.textContent = !on ? '대기 중' : (Engine.paused ? '일시정지됨' : '재생 중');
    nowPlaying.textContent = on
      ? active.map((k) => SOUNDS[k].name).join(' · ')
      : '아래에서 사운드를 선택하세요';
  }

  /* ----------------------------------------------------------
     7. Timers
     ---------------------------------------------------------- */
  const POMO = { focus: 25 * 60, break: 5 * 60 };
  const pomo = { mode: 'focus', total: POMO.focus, left: POMO.focus, running: false, endAt: 0, timer: 0 };

  const focusTimeEl = document.getElementById('focusTime');
  const focusStateEl = document.getElementById('focusState');
  const focusBadge = document.getElementById('focusBadge');
  const pomoStartBtn = document.getElementById('pomoStart');
  const pomoResetBtn = document.getElementById('pomoReset');
  const ringBar = document.getElementById('ringBar');
  const CIRC = 2 * Math.PI * 52;

  ringBar.style.strokeDasharray = String(CIRC);

  function renderPomo() {
    focusTimeEl.textContent = fmt(pomo.left);
    const ratio = pomo.total > 0 ? pomo.left / pomo.total : 0;
    ringBar.style.strokeDashoffset = String(CIRC * (1 - ratio));
    focusBadge.textContent = pomo.mode === 'focus' ? '25분 집중' : '5분 휴식';
    pomoStartBtn.textContent = pomo.running ? '일시정지' : (pomo.left < pomo.total ? '계속' : '시작');
    pomoStartBtn.classList.toggle('is-running', pomo.running);
    focusStateEl.textContent = pomo.running
      ? (pomo.mode === 'focus' ? '집중하는 중' : '쉬는 중')
      : (pomo.left <= 0 ? '완료' : (pomo.left < pomo.total ? '일시정지됨' : '준비됨'));
    document.querySelectorAll('#pomoModes .chip').forEach((c) => {
      c.classList.toggle('is-on', c.dataset.mode === pomo.mode);
    });
  }

  function pomoTick() {
    if (!pomo.running) return;
    pomo.left = Math.max(0, (pomo.endAt - performance.now()) / 1000);
    renderPomo();
    if (pomo.left <= 0) pomoFinish();
  }

  function pomoFinish() {
    pomo.running = false;
    clearInterval(pomo.timer);
    chime();
    if (pomo.mode === 'focus') {
      pomo.mode = 'break';
      pomo.total = POMO.break;
      pomo.left = POMO.break;
      toast('집중 완료 · 5분 휴식하세요');
    } else {
      pomo.mode = 'focus';
      pomo.total = POMO.focus;
      pomo.left = POMO.focus;
      toast('휴식 완료 · 다시 집중해 볼까요');
    }
    renderPomo();
  }

  pomoStartBtn.addEventListener('click', async () => {
    await ensureAudio();
    if (pomo.running) {
      pomo.left = Math.max(0, (pomo.endAt - performance.now()) / 1000);
      pomo.running = false;
      clearInterval(pomo.timer);
      renderPomo();
      return;
    }
    if (pomo.left <= 0) pomo.left = pomo.total;
    pomo.endAt = performance.now() + pomo.left * 1000;
    pomo.running = true;
    renderPomo();
    clearInterval(pomo.timer);
    pomo.timer = setInterval(pomoTick, 200);
  });

  pomoResetBtn.addEventListener('click', () => {
    pomo.running = false;
    clearInterval(pomo.timer);
    pomo.total = POMO[pomo.mode];
    pomo.left = pomo.total;
    renderPomo();
  });

  document.querySelectorAll('#pomoModes .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      pomo.running = false;
      clearInterval(pomo.timer);
      pomo.mode = chip.dataset.mode;
      pomo.total = POMO[pomo.mode];
      pomo.left = pomo.total;
      renderPomo();
    });
  });

  /* sleep timer */
  const sleep = { total: 30 * 60, left: 30 * 60, running: false, endAt: 0, timer: 0, fading: false, choice: 30 };
  const sleepTimeEl = document.getElementById('sleepTime');
  const sleepStateEl = document.getElementById('sleepState');
  const sleepBadge = document.getElementById('sleepBadge');
  const sleepStartBtn = document.getElementById('sleepStart');
  const sleepCancelBtn = document.getElementById('sleepCancel');

  function renderSleep() {
    sleepTimeEl.textContent = fmt(sleep.left);
    sleepBadge.textContent = sleep.choice + '분';
    sleepStartBtn.textContent = sleep.running ? '일시정지' : (sleep.left <= 0 ? '다시 시작' : (sleep.left < sleep.total ? '계속' : '시작'));
    sleepStartBtn.classList.toggle('is-running', sleep.running);
    sleepStateEl.textContent = sleep.running
      ? (sleep.left <= 5 ? '소리가 서서히 사라집니다…' : '종료 5초 전, 소리가 서서히 사라집니다')
      : (sleep.left <= 0 ? '타이머가 끝났습니다' : '종료 5초 전, 소리가 서서히 사라집니다');
    document.querySelectorAll('#sleepModes .chip').forEach((c) => {
      c.classList.toggle('is-on', Number(c.dataset.min) === sleep.choice);
    });
  }

  function sleepTick() {
    if (!sleep.running) return;
    sleep.left = Math.max(0, (sleep.endAt - performance.now()) / 1000);
    if (sleep.left <= 5 && !sleep.fading) {
      sleep.fading = true;
      Engine.fadeOut(Math.max(0.4, sleep.left));
    }
    renderSleep();
    if (sleep.left <= 0) sleepFinish();
  }

  function sleepFinish() {
    sleep.running = false;
    clearInterval(sleep.timer);
    Engine.stopAll();
    Engine.setPaused(false);
    Engine.restoreFade();
    sleep.fading = false;
    sleep.left = 0;
    renderConsole();
    renderSleep();
    saveSettings();
    toast('수면 타이머가 끝났습니다 · 편안한 밤 되세요');
  }

  sleepStartBtn.addEventListener('click', async () => {
    await ensureAudio();
    if (sleep.running) {
      sleep.left = Math.max(0, (sleep.endAt - performance.now()) / 1000);
      sleep.running = false;
      clearInterval(sleep.timer);
      if (sleep.fading) { Engine.restoreFade(); sleep.fading = false; }
      renderSleep();
      return;
    }
    if (sleep.left <= 0) sleep.left = sleep.total;
    if (!Engine.activeKeys().length) {
      applyPreset(PRESETS.find((p) => p.id === 'sleep'));
    }
    if (Engine.paused) Engine.setPaused(false);
    sleep.endAt = performance.now() + sleep.left * 1000;
    sleep.running = true;
    renderSleep();
    clearInterval(sleep.timer);
    sleep.timer = setInterval(sleepTick, 200);
  });

  sleepCancelBtn.addEventListener('click', () => {
    sleep.running = false;
    clearInterval(sleep.timer);
    if (sleep.fading) { Engine.restoreFade(); sleep.fading = false; }
    sleep.left = sleep.total;
    renderSleep();
  });

  document.querySelectorAll('#sleepModes .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (sleep.running) return;
      sleep.choice = Number(chip.dataset.min);
      sleep.total = sleep.choice * 60;
      sleep.left = sleep.total;
      renderSleep();
    });
  });

  /* ----------------------------------------------------------
     8. Chime
     ---------------------------------------------------------- */
  function chime() {
    if (!Engine.ctx) return;
    const ctx = Engine.ctx;
    const t0 = ctx.currentTime + 0.05;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      const t = t0 + i * 0.14;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.085, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      o.connect(g);
      g.connect(Engine.comp);
      g.connect(Engine.revIn);
      o.start(t);
      o.stop(t + 2.6);
    });
  }

  /* ----------------------------------------------------------
     9. Toast
     ---------------------------------------------------------- */
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  /* ----------------------------------------------------------
     10. Settings persistence
     ---------------------------------------------------------- */
  function saveSettings() {
    try {
      const vols = {};
      ORDER.forEach((k) => { vols[k] = SOUNDS[k].vol; });
      localStorage.setItem('sonora.settings', JSON.stringify({ vols, master: masterVolValue }));
    } catch (e) { /* private mode */ }
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem('sonora.settings');
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s && typeof s.vols === 'object') {
        ORDER.forEach((k) => {
          const v = s.vols[k];
          if (typeof v === 'number') {
            const pct = Math.round(clamp(v, 0, 1) * 100);
            SOUNDS[k].vol = pct / 100;
            const card = cardEls[k];
            updateSlider(card.querySelector('.vol'), pct);
            card.querySelector('.vol-val').textContent = String(pct);
          }
        });
      }
      if (typeof s.master === 'number') {
        masterVolValue = clamp(Math.round(s.master), 0, 100);
        masterVolEl.value = String(masterVolValue);
        masterVolEl.style.setProperty('--p', masterVolValue + '%');
        masterValue.textContent = String(masterVolValue);
      }
    } catch (e) { /* ignore */ }
  }

  /* ----------------------------------------------------------
     11. Clock
     ---------------------------------------------------------- */
  const clockTime = document.getElementById('clockTime');
  const clockDate = document.getElementById('clockDate');
  const dateFmt = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });

  function renderClock() {
    const now = new Date();
    clockTime.textContent = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    clockDate.textContent = dateFmt.format(now);
  }
  renderClock();
  setInterval(renderClock, 15000);

  /* ----------------------------------------------------------
     12. Visualizer — calm aurora ribbons
     ---------------------------------------------------------- */
  const canvas = document.getElementById('viz');
  const vg = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    vg.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const levels = {};
  ORDER.forEach((k) => { levels[k] = 0; });

  const particles = [];
  for (let i = 0; i < 46; i++) {
    particles.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.4,
      v: 0.006 + Math.random() * 0.016,
      a: 0.10 + Math.random() * 0.28
    });
  }

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function ribbon(key, slot, t, level) {
    const d = SOUNDS[key];
    const amp = 10 + level * 74;
    const y0 = H * (0.16 + 0.68 * (slot / (ORDER.length - 1)));
    const speed = 0.28 + slot * 0.045;
    vg.beginPath();
    const step = 12;
    for (let x = 0; x <= W + step; x += step) {
      const wave =
        Math.sin(x * 0.0038 + t * speed + slot * 1.7) * 0.62 +
        Math.sin(x * 0.0102 - t * speed * 0.72 + slot * 2.9) * 0.38;
      const y = y0 + wave * amp;
      if (x === 0) vg.moveTo(x, y); else vg.lineTo(x, y);
    }
    const grad = vg.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, hexA(d.color, 0));
    grad.addColorStop(0.28, hexA(d.color, 0.55));
    grad.addColorStop(0.68, hexA(d.color, 0.55));
    grad.addColorStop(1, hexA(d.color, 0));
    vg.strokeStyle = grad;
    vg.lineWidth = 1.25;
    vg.shadowBlur = 22;
    vg.shadowColor = d.color;
    vg.globalAlpha = 0.20 + level * 0.68;
    vg.stroke();
  }

  let t0 = performance.now();
  let lastFrame = t0;

  function frame(now) {
    requestAnimationFrame(frame);
    const t = reduceMotion ? 6.0 : (now - t0) / 1000;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    vg.clearRect(0, 0, W, H);
    vg.globalCompositeOperation = 'lighter';
    vg.shadowBlur = 0;

    // dust
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y -= p.v * dt * (reduceMotion ? 0 : 1);
      if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      vg.beginPath();
      vg.fillStyle = 'rgba(190,210,255,' + p.a * 0.5 + ')';
      vg.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2);
      vg.fill();
    }

    const active = Engine.activeKeys();
    const anyOn = active.length > 0 && !Engine.paused;

    ORDER.forEach((key, slot) => {
      const node = Engine.nodes[key];
      const target = node && node.active && !Engine.paused ? gainCurve(node.vol) : 0;
      levels[key] += (target - levels[key]) * Math.min(1, dt * 2.2);
      if (levels[key] < 0.003) { levels[key] = 0; return; }
      ribbon(key, slot, t, levels[key]);
    });

    if (!active.length) {
      // idle line
      vg.beginPath();
      for (let x = 0; x <= W + 12; x += 12) {
        const y = H * 0.52 + Math.sin(x * 0.004 + t * 0.15) * 10;
        if (x === 0) vg.moveTo(x, y); else vg.lineTo(x, y);
      }
      vg.strokeStyle = 'rgba(140,170,220,0.16)';
      vg.lineWidth = 1;
      vg.globalAlpha = 1;
      vg.stroke();
    }

    vg.globalAlpha = 1;
    vg.shadowBlur = 0;
  }

  /* ----------------------------------------------------------
     13. Boot
     ---------------------------------------------------------- */
  loadSettings();
  updateSlider(masterVolEl, masterVolValue);
  renderConsole();
  renderPomo();
  renderSleep();
  renderCard('rain');

  requestAnimationFrame(frame);

  // first gesture unlocks audio on mobile browsers
  const unlock = () => {
    ensureAudio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  // expose a tiny hook for automated smoke tests
  window.Sonora = {
    state: () => ({
      built: Engine.built,
      ctxState: Engine.ctx ? Engine.ctx.state : 'none',
      active: Engine.activeKeys(),
      paused: Engine.paused,
      master: masterVolValue,
      pomo: { mode: pomo.mode, left: pomo.left, running: pomo.running },
      sleep: { left: sleep.left, running: sleep.running },
      peaks: peakSnapshot()
    }),
    play: (key) => { ensureAudio().then(() => setActive(key, true)); },
    stopAll: () => { Engine.stopAll(); ORDER.forEach(renderCard); renderConsole(); },
    _test: {
      // smoke-test helpers (not used by the UI)
      spectrum: () => spectrumSnapshot(),
      chime: () => chime(),
      timer: (kind, seconds) => {
        if (kind === 'sleep') {
          sleep.total = seconds;
          sleep.left = seconds;
          sleep.choice = Math.max(1, Math.round(seconds / 60));
          renderSleep();
        } else {
          pomo.mode = 'focus';
          pomo.total = seconds;
          pomo.left = seconds;
          renderPomo();
        }
      }
    }
  };

  function spectrumSnapshot() {
    if (!Engine.analyser) return null;
    const a = Engine.analyser;
    const data = new Float32Array(a.frequencyBinCount);
    a.getFloatFrequencyData(data);
    const binHz = Engine.ctx.sampleRate / a.fftSize;
    let low = 0, mid = 0, high = 0, num = 0, den = 0;
    for (let i = 1; i < data.length; i++) {
      const f = i * binHz;
      if (f > 8000) break;
      const p = Math.pow(10, data[i] / 20);
      if (f < 250) low += p; else if (f < 2000) mid += p; else high += p;
      num += f * p;
      den += p;
    }
    const sum = low + mid + high || 1;
    return {
      low: +(low / sum).toFixed(3),
      mid: +(mid / sum).toFixed(3),
      high: +(high / sum).toFixed(3),
      centroid: Math.round(num / (den || 1))
    };
  }

  function peakSnapshot() {
    if (!Engine.analyser) return null;
    const buf = new Float32Array(Engine.analyser.fftSize);
    Engine.analyser.getFloatTimeDomainData(buf);
    let peak = 0, sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = Math.abs(buf[i]);
      if (v > peak) peak = v;
      sum += buf[i] * buf[i];
    }
    return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / buf.length).toFixed(3) };
  }
})();
