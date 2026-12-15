// Everything here is synthesized locally, including the short mechanical transients.
(() => {
  'use strict';

  let audio, unavailable = false;
  let mode = 'surface', music = 0.5, effects = 0.75, muted = false;
  const clamp = v => Math.max(0, Math.min(1, Number(v) || 0));
  const hz = key => 440 * 2 ** ((key - 69) / 12);

  function build(ctx) {
    function gain(out, value) {
      const node = ctx.createGain();
      node.gain.value = value;
      node.connect(out);
      return node;
    }

    function filter(out, type, frequency, q) {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      node.connect(out);
      return node;
    }

    function glide(param, target, time = 0.035) {
      param.setTargetAtTime(target, ctx.currentTime, time);
    }

    function pan(out, position) {
      if (!ctx.createStereoPanner) return out;
      const node = ctx.createStereoPanner();
      node.pan.value = position;
      node.connect(out);
      return node;
    }

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.ratio.value = 4;
    limiter.connect(ctx.destination);
    const output = gain(limiter, 0);
    const score = gain(output, 0);
    const foley = gain(output, 0);
    const pad = filter(score, 'lowpass', 990, 0.55);
    const sides = [pan(pad, -0.62), pan(pad, 0.62)];
    const bells = gain(score, 1);
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.56;
    bells.connect(echo);
    const reflection = filter(echo, 'lowpass', 1550, 0.4);
    reflection.connect(gain(pan(score, 0.36), 0.32));
    reflection.connect(gain(echo, 0.23));

    function envelope(out, at, volume, attack, duration) {
      const env = gain(out, 0);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(volume, at + attack);
      env.gain.exponentialRampToValueAtTime(0.00005, at + duration);
      return env;
    }

    function tone(out, at, freq, volume, duration, attack = 0.008, type = 'sine', end = freq) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, at);
      if (end !== freq) osc.frequency.exponentialRampToValueAtTime(end, at + duration);
      osc.connect(envelope(out, at, volume, attack, duration));
      osc.start(at);
      osc.stop(at + duration + 0.01);
    }

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    function grit(out, at, freq, volume, duration) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.connect(filter(envelope(out, at, volume, 0.004, duration), 'bandpass', freq, 1.1));
      src.start(at, Math.random());
      src.stop(at + duration);
    }

    // Let the two slightly out-of-sync motor harmonics beat against each other.
    const motor = gain(foley, 0);
    const drive = filter(motor, 'lowpass', 395, 0.6);
    const rotors = [1, 2.035].map((multiple, index) => {
      const osc = ctx.createOscillator();
      osc.type = index ? 'triangle' : 'sawtooth';
      osc.frequency.value = multiple * 52;
      osc.connect(gain(drive, index ? 0.48 : 0.64));
      osc.start();
      return osc;
    });
    const rumble = ctx.createBufferSource();
    rumble.buffer = noise;
    rumble.loop = true;
    rumble.connect(filter(gain(motor, 1.8), 'bandpass', 590, 0.6));
    rumble.start();

    // Two bars per harmony at 80 BPM. The bass moves beneath shared upper notes.
    const chords = [
      [33, 52, 56, 59, 61], [37, 52, 56, 59, 64],
      [40, 51, 54, 59, 64], [35, 54, 57, 61, 64],
      [33, 52, 56, 59, 64], [42, 52, 57, 61, 64],
      [37, 52, 56, 59, 63], [35, 51, 54, 61, 64]
    ];
    const phrases = [
      [1,0,3,0,0,0,2,0,4,0,0,1,0,0,0,0],
      [0,0,4,0,0,2,0,1,0,0,3,0,0,0,0,0],
      [0,0,2,0,1,0,0,3,0,0,4,0,0,2,0,0],
      [3,0,0,0,2,0,1,0,0,0,0,0,0,0,0,0]
    ];
    let tick = 0, next = 0, timer;
    function schedule() {
      if (ctx.state !== 'running' || mode === 'off' || !music || muted) return;
      // Discard any elapsed wall time after throttling. Never replay a backlog.
      next = Math.max(next, ctx.currentTime + 0.015);
      while (next < ctx.currentTime + 0.28) {
        const bar = Math.floor(tick / 16);
        const step = tick % 16;
        const chord = chords[bar % chords.length];
        if (step === 0) {
          tone(pad, next, hz(chord[0]), 0.082, 9.5, 1.2, 'triangle');
          for (let i = 1; i < chord.length; i++) {
            const f = hz(chord[i]);
            tone(sides[i % 2], next, f, 0.054, 10.2, 1.4 + i * 0.15, 'triangle');
            tone(sides[(i + 1) % 2], next, f * 1.003, 0.03, 9.5, 1.3);
          }
        }
        const note = phrases[(bar + Math.floor(bar / 8)) % phrases.length][step];
        if (note) {
          const f = hz(chord[note] + (bar % 3 === 1 ? 0 : 12));
          tone(bells, next, f, 0.082, 2.6, 0.037);
          tone(bells, next, f * 2.004, 0.015, 0.88, 0.015);
        }
        if (mode === 'drill' || mode === 'boost') {
          if (step % 4 === 0 || step === 11) tone(score, next, 119, 0.127, 0.39, 0.01, 'sine', 48);
          if (step % 4 === 2 || mode === 'boost') grit(score, next, 2600, 0.046, 0.16);
        }
        tick++;
        next += 0.375;
      }
    }

    function update() {
      const off = mode === 'off';
      const fast = mode === 'boost';
      if (off) {
        output.gain.cancelScheduledValues(ctx.currentTime);
        output.gain.setValueAtTime(0, ctx.currentTime);
      } else {
        glide(output.gain, muted ? 0 : 0.95, 0.012);
      }
      glide(score.gain, music * (mode === 'pause' ? 0.45 : 1));
      glide(foley.gain, effects);
      glide(motor.gain, fast ? 0.085 : mode === 'drill' ? 0.055 : 0, 0.08);
      glide(drive.frequency, fast ? 690 : 395, 0.08);
      glide(rotors[0].frequency, fast ? 82 : 52, 0.11);
      glide(rotors[1].frequency, fast ? 166 : 106, 0.14);
      if (off || !music || muted) {
        clearInterval(timer);
        timer = undefined;
      } else if (timer === undefined) {
        schedule();
        timer = setInterval(schedule, 120);
      }
    }

    function sync() {
      if (ctx.state === 'closed') return;
      if (mode === 'off') ctx.suspend().catch(() => {});
      else if (ctx.state !== 'running') ctx.resume().catch(() => {});
    }

    const cues = {
      buy: [64, 71, 76], goal: [68, 71, 76, 78],
      finish: [71, 68, 64, 59], win: [52, 59, 64, 68, 71, 76, 83, 88]
    };
    const ores = [52, 56, 59, 61, 64, 66, 68, 71, 73, 76];
    let lastOre = -1;
    function play(event, tier) {
      if (mode === 'off' || muted || !effects || ctx.state === 'closed') return;
      const t = ctx.currentTime + 0.005;
      switch (event) {
        case 'ui':
          tone(foley, t, 640, 0.082, 0.072, 0.003, 'triangle', 490);
          grit(foley, t, 2100, 0.1, 0.045);
          break;
        case 'start':
          grit(foley, t, 600, 0.36, 0.4);
          tone(foley, t, 77, 0.25, 0.87, 0.18, 'triangle', 330);
          tone(foley, t + 0.18, 180, 0.24, 0.53, 0.006, 'sine', 41);
          break;
        case 'ore': {
          if (t - lastOre < 0.066) return;
          lastOre = t;
          const f = hz(ores[tier] ?? 52);
          grit(foley, t, 1380, 0.16, 0.11);
          tone(foley, t, f, 0.16, 0.55, 0.007, 'triangle');
          tone(foley, t, f * 2.014, 0.063, 0.3);
          if (tier >= 4) tone(foley, t + 0.07, f * 1.5, 0.064, 0.67);
          break;
        }
        case 'pulse':
          tone(foley, t, 205, 0.27, 0.65, 0.012, 'sine', 39);
          tone(foley, t, 330, 0.14, 0.93, 0.11, 'triangle', 1320);
          grit(foley, t, 980, 0.18, 0.6);
          break;
        default:
          if (!Object.hasOwn(cues, event)) return;
          cues[event].forEach((key, index) => {
            const at = t + index * (event === 'buy' ? 0.074 : 0.145);
            tone(foley, at, hz(key), 0.15, event === 'win' ? 2 : 0.92, 0.014);
            tone(foley, at, hz(key + 12), 0.036, 0.41, 0.006, 'triangle');
          });
      }
    }
    return { update, sync, play };
  }

  window.sound = {
    unlock() {
      if (unavailable) return;
      if (!audio) {
        let ctx;
        try {
          const Context = window.AudioContext || window.webkitAudioContext;
          ctx = new Context();
          audio = build(ctx);
          audio.update();
        } catch {
          unavailable = true;
          ctx?.close()?.catch(() => {});
          return;
        }
      }
      audio.sync();
    },
    mix(m, e, mute) {
      if (music === clamp(m) && effects === clamp(e) && muted === Boolean(mute)) return;
      music = clamp(m);
      effects = clamp(e);
      muted = Boolean(mute);
      audio?.update();
    },
    scene(value) {
      if (mode === value) return;
      const wasOff = mode === 'off';
      mode = value;
      audio?.update();
      if (wasOff || mode === 'off') audio?.sync();
    },
    play(event, tier = 0) {
      audio?.play(event, tier);
    }
  };
})();
