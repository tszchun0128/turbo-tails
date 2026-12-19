// Turbo Tails • Original score and sound design. Everything is synthesized locally.
(() => {
  'use strict';

  const tau = Math.PI * 2;
  const { sin, exp } = Math;
  const noise = () => 2 * Math.random() - 1;
  const clamp = n => Math.max(0, Math.min(1, n));
  const pitch = semitones => 2 ** (semitones / 12);
  const hz = note => 440 * pitch(note - 69);

  // A tiny sampler. Render each instrument just once, then play back at
  // different pitches. The short, bright attack gives the pan its steel ring.
  function instruments(ctx) {
    function sample(length, note, synthesis) {
      const rate = 24000;
      const wave = ctx.createBuffer(1, Math.ceil(length * rate), rate);
      const data = wave.getChannelData(0);
      const w = hz(note) * tau;
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        data[i] = synthesis(t, w * t) * clamp((length - t) * 65);
      }
      return { wave, note };
    }

    let lastHat = 0;
    return {
      pan: sample(1.25, 72, (t, p) =>
        clamp(t * 750) * exp(-3.5 * t) * (
          0.75 * sin(p + 1.2 * sin(2.01 * p) * exp(-25 * t)) +
          0.2 * sin(2.003 * p) + 0.25 * sin(3.98 * p) * exp(-16 * t))),
      reed: sample(1.35, 72, (t, p) => {
        const v = p + 0.45 * sin(35 * t) * clamp(t * 5) - 0.85 * exp(-100 * t);
        return clamp(t * 58) * exp(-1.65 * t) * (
          0.58 * sin(v) + 0.22 * sin(v * 1.006) + 0.16 * sin(2 * v) + 0.08 * sin(3 * v));
      }),
      chop: sample(0.65, 62, (t, p) =>
        clamp(t * 450) * exp(-8 * t) * (
          0.5 * sin(p) + 0.24 * sin(2 * p) +
          (0.29 * sin(3.01 * p) + 0.16 * sin(4 * p) + 0.12 * noise()) * exp(-22 * t))),
      bass: sample(1.2, 38, (t, p) =>
        clamp(t * 245) * exp(-2 * t) * (
          0.66 * sin(p - 1.1 * exp(-85 * t)) + 0.31 * sin(2 * p) +
          (0.2 * sin(3 * p) + 0.1 * sin(5 * p)) * exp(-9 * t))),
      kick: sample(0.36, 0, t =>
        sin(tau * (53 * t - 2.6 * exp(-39 * t))) * exp(-11 * t) + 0.22 * noise() * exp(-310 * t)),
      clap: sample(0.27, 0, t =>
        0.52 * sin(tau * (191 * t - 0.23 * exp(-110 * t))) * exp(-37 * t) +
        0.8 * noise() * exp(-18 * t) * (t < 0.026 ? 0.63 + 0.37 * sin(590 * t) : 1)),
      hat: sample(0.23, 0, t => {
        const n = noise(), hp = n - lastHat;
        lastHat = n;
        return hp * 0.42 * exp(-22 * t);
      }),
      block: sample(0.12, 0, t =>
        exp(-51 * t) * (0.64 * sin(tau * 761 * t) + 0.28 * sin(tau * 1433 * t))),
      air: sample(1.65, 0, noise)
    };
  }

  // 'High Tide' in D major. Each line is a bar of [sixteenth, MIDI note, length].
  const theme = [
    [[0,66,2],[3,69,2],[6,71,3],[10,69,2],[12,66,2],[14,64,2]],
    [[0,61,4],[6,64,2],[8,69,4],[14,73,2]],
    [[0,74,3],[4,73,2],[6,71,3],[10,66,2],[12,69,2],[14,71,2]],
    [[0,67,4],[6,66,2],[8,64,4],[12,61,2],[14,64,2]],
    [[0,66,2],[3,69,2],[6,71,3],[10,74,2],[12,73,2],[14,71,2]],
    [[0,69,4],[6,64,2],[8,66,4],[14,69,2]],
    [[0,71,2],[3,69,2],[6,67,3],[10,69,2],[12,71,3]],
    [[0,73,3],[4,71,2],[6,69,3],[10,64,2],[12,66,2],[14,64,2]]
  ];
  const bridge = [
    [[0,67,4],[6,71,2],[8,74,4],[13,71,2]],
    [[0,69,3],[4,64,2],[6,69,4],[12,73,3]],
    [[0,71,2],[2,69,2],[4,66,4],[10,64,2],[12,62,4]],
    [[0,66,6],[8,69,2],[11,71,2],[14,74,2]],
    [[0,76,4],[6,74,2],[8,71,4],[14,69,2]],
    [[0,67,3],[4,66,2],[6,62,4],[12,67,3]],
    [[0,69,3],[4,71,2],[6,74,4],[12,76,3]],
    [[0,73,4],[6,71,2],[8,69,3],[12,64,2],[14,69,2]]
  ];
  // First note is the bass, followed by four strings of muted rhythm guitar.
  const D = [38,57,62,66,71], A = [33,57,61,64,69], Bm = [35,57,62,66,71];
  const G = [31,59,62,66,69], Em = [40,59,62,67,71], FsharpMinor = [30,57,61,64,69];
  const verse = [D,A,Bm,G,D,FsharpMinor,G,A], lift = [G,A,FsharpMinor,Bm,Em,G,A,A];
  const bassline = [[0,0,3],[3,12,1],[6,7,2],[8,0,3],[11,12,2],[14,7,2]];

  class KartAudio {
    constructor() {
      this._mode = 'menu';
      this._masterLevel = 0.8;
      this._musicLevel = 0.7;
      this._lastCue = {};
      this._step = 0;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
        return;
      }
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        this.ctx = new Audio();
      } catch (_) {
        return;
      }
      const ctx = this.ctx;
      ctx.resume().catch(() => {});
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 8;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;
      limiter.connect(ctx.destination);
      this.master = this._gain(limiter, this._masterLevel);
      this.music = this._gain(this.master, this._musicLevel);
      this.samples = instruments(ctx);
      this._buildEngine();
      this._transition();
      // Keep scheduling off the render loop. The audio clock also stops when
      // the tab is hidden, so a long background pause can't queue a rush of notes.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) ctx.suspend().catch(() => {});
        else ctx.resume().catch(() => {});
      });
    }

    _gain(bus, amount) {
      const node = this.ctx.createGain();
      node.gain.value = amount;
      node.connect(bus);
      return node;
    }

    _pan(bus, position) {
      if (!this.ctx.createStereoPanner) return this._gain(bus, 1);
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = position;
      pan.connect(bus);
      return pan;
    }

    setVolume(master = this._masterLevel, music = this._musicLevel) {
      this._masterLevel = clamp(master);
      this._musicLevel = clamp(music);
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this._masterLevel, now, 0.02);
      this.music.gain.setTargetAtTime(this._musicLevel, now, 0.02);
    }

    mode(next) {
      if (this._mode === next) return;
      if (next === 'countdown' || next === 'menu') this._lastLap = false;
      if (next !== 'paused' && this._mode !== 'paused') this._step = 0;
      this._mode = next;
      if (this.ctx) this._transition();
    }

    _transition() {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const countdown = this._mode === 'countdown';
      const racing = this._mode === 'race';
      this.engine.gain.setTargetAtTime(countdown ? 0.52 : racing ? 1 : 0, now, 0.045);
      if (countdown) this._rev(0, 0, false);
      clearInterval(this._timer);
      if (this.band) {
        const old = this.band;
        old.gain.setTargetAtTime(0, now, 0.038);
        setTimeout(() => old.disconnect(), 240);
        this.band = null;
      }
      if (countdown || this._mode === 'paused') return;
      this.band = this._gain(this.music, racing ? 1 : 0.82);
      this.guitar = this._pan(this.band, -0.33);
      this.shaker = this._pan(this.band, 0.37);
      this.solo = this._pan(this.band, 0.1);
      const echo = ctx.createDelay(0.6);
      echo.delayTime.value = this._beat() * 0.75;
      this.solo.connect(echo);
      echo.connect(this._gain(this._pan(this.band, -0.45), 0.155));
      this._next = now + (this._mode === 'finish' ? 1.5 : 0.025);
      this._schedule();
      this._timer = setInterval(() => this._schedule(), 40);
    }

    _beat() {
      return 60 / (this._mode === 'race' ? this._lastLap ? 164 : 148 : 113);
    }

    _schedule() {
      const now = this.ctx.currentTime;
      if (this.ctx.state !== 'running' || !this.band) return;
      if (this._next < now) this._next = now + 0.008;
      const step = this._beat() / 4;
      while (this._next < now + 0.18) {
        const swing = this._step % 2 ? step * 0.085 : 0;
        this._arrange(this._step++, this._next + swing, step);
        this._next += step;
      }
    }

    _play(name, bus, when, amplitude, note = 0, length = 1) {
      const patch = this.samples[name];
      const source = this.ctx.createBufferSource();
      source.buffer = patch.wave;
      source.playbackRate.value = pitch(note - patch.note);
      const output = this._gain(bus, amplitude);
      source.connect(output);
      output.gain.setValueAtTime(amplitude, when + length * 0.7);
      output.gain.linearRampToValueAtTime(0, when + length);
      source.start(when);
      source.stop(when + length + 0.01);
    }

    _arrange(step, t, unit) {
      const race = this._mode === 'race';
      const bar = (step >> 4) % 8;
      const section = Math.floor(step / 128) % 4;
      const i = step % 16;
      const rising = section === 1 || (!race && section === 3);
      const breakDown = section === 2 && bar < 4;
      const chord = (rising ? lift : verse)[bar];
      const fill = bar === 7 && i >= 12;
      const play = (name, gain, note, duration, bus = this.band, delay = 0) =>
        this._play(name, bus, t + delay, gain, note, duration * unit);

      if (i === 0 || i === 8 || (race && !breakDown && i % 4 === 0) || (bar % 2 && i === 11))
        play('kick', 0.224, 0, 3);
      if (!breakDown && (i === 4 || i === 12 || (fill && i >= 14)))
        play('clap', i % 4 ? 0.09 : 0.147, i % 4 ? 2 : 0, 2.5);
      if (i % 4 === 2 || (race && i % 2 === 0) || (this._lastLap && race && i % 4 === 3))
        play('hat', i % 4 === 2 ? 0.077 : 0.038, i % 4 === 2 ? 0 : 3, i === 14 ? 2 : 0.78, this.shaker);
      if ([3, 10, 13].includes(i) && bar % 2 === 0)
        play('block', 0.071, i === 10 ? -6 : 0, 1, this.shaker);

      for (const [beat, interval, length] of bassline) {
        if (beat !== i || (!race && i === 3)) continue;
        const next = (rising ? lift : verse)[(bar + 1) % 8];
        play('bass', interval === 12 ? 0.142 : 0.213,
          i === 14 && bar % 2 ? next[0] - 1 : chord[0] + interval, length);
      }
      if ((bar % 2 ? [2,6,9,14] : [2,6,11,14]).includes(i)) {
        for (let j = 1; j < chord.length; j++)
          play('chop', i === 6 ? 0.076 : 0.061, chord[j], 1.9, this.guitar, j * 0.004);
      }
      if (breakDown) {
        if (i % 4 === 0) play('pan', 0.13, chord[[1,3,2,4][i >> 2]] + 12, 4, this.solo);
        return;
      }
      const voice = rising || section === 3 && bar % 2 ? 'reed' : 'pan';
      for (const [beat, note, length] of (rising ? bridge : theme)[bar]) {
        if (beat !== i) continue;
        play(voice, voice === 'pan' ? 0.202 : 0.154, note, length * 1.13, this.solo);
        if (race && (section === 3 || this._lastLap) && length >= 3) {
          play('pan', 0.074, note + 12, length, this.guitar, 0.016);
        }
      }
    }

    _buildEngine() {
      const ctx = this.ctx;
      this.engine = this._gain(this.master, 0);
      this.motor = this._gain(this.engine, 0.042);
      this.pistons = ctx.createOscillator();
      this.pistons.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(12),
        Float32Array.of(0,0.54,0.79,0.31,0.56,0.18,0.13,0.14,0.1,0.09,0.065,0.04)));
      this.pistons.frequency.value = 38;
      this.pistons.connect(this.motor);
      this.pistons.start();
      const flutter = ctx.createOscillator();
      flutter.frequency.value = 13;
      flutter.connect(this._gain(this.pistons.detune, 18));
      flutter.start();
      const air = ctx.createBufferSource();
      air.buffer = this.samples.air.wave;
      air.loop = true;
      const filtered = (type, freq, q) => {
        const output = this._gain(this.engine, 0);
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = freq;
        filter.Q.value = q;
        air.connect(filter);
        filter.connect(output);
        return { output: output.gain, freq: filter.frequency };
      };
      this.wind = filtered('lowpass', 500, -3);
      this.skid = filtered('bandpass', 1100, 3.5);
      air.start();
    }

    update(speedMps = 0, driftAmount = 0, boost = false) {
      if (this.ctx && this._mode === 'race') this._rev(speedMps, driftAmount, boost);
    }

    _rev(speedMps, driftAmount, boost) {
      const now = this.ctx.currentTime;
      const speed = clamp(Math.abs(speedMps) / 38);
      const skid = clamp(driftAmount) * clamp(speed * 3);
      const rev = 38 + 75 * speed + 20 * ((speed * 3.4) % 1) + 12 * skid + (boost ? 17 : 0);
      this.pistons.frequency.setTargetAtTime(rev, now, 0.084);
      this.motor.gain.setTargetAtTime(0.045 + 0.045 * speed, now, 0.12);
      this.wind.freq.setTargetAtTime(280 + speed * 640 + (boost ? 600 : 0), now, 0.12);
      this.wind.output.setTargetAtTime(speed * 0.062 + (boost ? 0.072 : 0), now, 0.1);
      this.skid.freq.setTargetAtTime(970 + sin(now * 21) * 95 + skid * 470, now, 0.045);
      this.skid.output.setTargetAtTime(skid * 0.158, now, 0.05);
    }

    sfx(name) {
      if (name === 'finalLap') this._lastLap = true;
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now - this._lastCue[name] < 0.04) return;
      this._lastCue[name] = now;
      const envelope = (t, duration, volume) => {
        const amp = this._gain(this.master, 0);
        amp.gain.setValueAtTime(0, t);
        amp.gain.linearRampToValueAtTime(volume, t + 0.007);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        return amp;
      };
      const glide = (from, to, duration, gain, type = 'sine', delay = 0) => {
        const t = now + delay;
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from, t);
        osc.frequency.exponentialRampToValueAtTime(to, t + duration);
        osc.connect(envelope(t, duration, gain));
        osc.start(t);
        osc.stop(t + duration);
      };
      const rush = (from, to, duration, gain) => {
        const air = ctx.createBufferSource();
        air.buffer = this.samples.air.wave;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(from, now);
        filter.frequency.exponentialRampToValueAtTime(to, now + duration);
        air.connect(filter);
        filter.connect(envelope(now, duration, gain));
        air.start(now);
        air.stop(now + duration);
      };
      const chime = (notes, gap, length = 0.38, volume = 0.19) =>
        notes.forEach((note, i) => {
          const f = hz(note);
          glide(f, f, length, volume, 'triangle', i * gap);
          glide(f * 2.007, f * 2, length * 0.55, volume * 0.26, 'sine', i * gap);
        });
      switch (name) {
        case 'quack': glide(610,244,.14,.126,'sawtooth');glide(510,303,.11,.1,'square',.06);break;
        case 'horn': glide(417,390,.2,.11,'square');glide(510,485,.2,.13,'triangle');break;
        case 'foghorn': glide(93,82,.65,.18,'sawtooth');glide(142,123,.68,.18,'triangle');break;
        case 'scream': glide(495,1396,.1,.098,'sawtooth');glide(1396,357,.32,.089,'sawtooth',.1);glide(710,250,.3,.09,'triangle',.1);break;
        case 'violin':
          // One descending, bowed minor third with a wobbling tail.
          for(const [n,delay] of [[71,0],[68,.28]]){
            const t=now+delay, a=this._gain(this.master,0)
            const osc=ctx.createOscillator(), vibrato=ctx.createOscillator(), depth=ctx.createGain()
            osc.type='sawtooth';osc.frequency.setValueAtTime(hz(n)*1.045,t)
            osc.frequency.exponentialRampToValueAtTime(hz(n),t+.12)
            vibrato.frequency.value=6.1;depth.gain.value=6
            vibrato.connect(depth);depth.connect(osc.frequency)
            const filter=ctx.createBiquadFilter();filter.frequency.value=1720
            osc.connect(filter);filter.connect(a)
            a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.128,t+.055)
            a.gain.exponentialRampToValueAtTime(.001,t+(delay?.64:.42))
            for(const node of [osc,vibrato]){node.start(t);node.stop(t+.66)}
          }
          break;
        case 'thunder': rush(310,65,.68,.49);break;
        case 'chaos':case 'skill': chime([68,72,75,80],.058);break;
        case 'select': chime([76,81], 0.037, 0.15, 0.135); break;
        case 'start': chime([62,69,74,78,81], 0.071); break;
        case 'tick': chime([69], 0, 0.36, 0.275); break;
        case 'go': chime([76,81,88], 0.029, 0.72, 0.21); break;
        case 'pickup': chime([69,73,81,85], 0.049, 0.34, 0.165); break;
        case 'coin': chime([83,88], 0.061, 0.31, 0.16); break;
        case 'boost':
          rush(720, 260, 1.18, 0.67);
          glide(140, 48, 0.53, 0.24);
          glide(280, 1140, 0.68, 0.119, 'triangle');
          break;
        case 'tap':
          glide(168, 58, .11, .22, 'triangle');
          rush(1260, 340, .095, .32);
          break;
        case 'hit':
          rush(1950, 310, 0.48, 0.67);
          glide(168, 37, 0.42, 0.31, 'triangle');
          break;
        case 'shoot':
          rush(2650, 770, 0.26, 0.36);
          glide(990, 97, 0.33, 0.19, 'triangle');
          break;
        case 'shield': chime([64,71,76,78,83,88], 0.046, 0.65, 0.123); break;
        case 'lap': chime([74,78,81,86], 0.088, 0.57); break;
        case 'finalLap': chime([74,78,81,86,81,86], 0.094, 0.52); break;
        case 'finish': chime([69,74,73,69,66,62], 0.133, 0.65); break;
        case 'win':
          chime([62,66,69,74,78,81,81,86], 0.115, 0.79);
          chime([50,57,62,66], 0.23, 0.92, 0.13);
          break;
        case 'driftReady': chime([78,81,90], 0.04, 0.29, 0.15); break;
        case 'jump': glide(330, 1320, 0.38, 0.183, 'triangle'); break;
        case 'pause': chime([76,71], 0.086, 0.32, 0.14); break;
        case 'resume': chime([71,76], 0.086, 0.32, 0.14); break;
      }
    }
  }

  window.KartAudio = KartAudio;
})();
