// Sound effects, synthesized with the Web Audio API (no audio files to download or license).
// See overview.md section 11: soft sounds, adjustable volume, never harsh.
//
// soundPlan() is pure data (what to play); createAudio() plays it using an injected
// AudioContext factory, so it can be tested with a fake and is silent where audio is unavailable.

export const SOUND_NAMES = ['click', 'cast', 'bite', 'correct', 'wrong', 'catch', 'newFish', 'escape', 'chime'];

/** Loudest any single note may be. Keeps every sound gentle. */
export const MAX_NOTE_GAIN = 0.2;

const tone = (freq, start, dur, gain, wave = 'sine', freqEnd) => ({ kind: 'tone', wave, freq, freqEnd, start, dur, gain });
const noise = (start, dur, gain, lowpass) => ({ kind: 'noise', start, dur, gain, lowpass });

const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5;
const PLANS = {
  click: [tone(660, 0, 0.05, 0.08)],
  cast: [noise(0, 0.28, 0.1, 900), tone(520, 0.04, 0.22, 0.1, 'sine', 180)],
  bite: [tone(420, 0, 0.12, 0.14, 'triangle', 640), tone(640, 0.1, 0.16, 0.14, 'triangle', 900)],
  correct: [tone(E5, 0, 0.14, 0.16, 'triangle'), tone(A5, 0.1, 0.26, 0.16, 'triangle')],
  wrong: [tone(330, 0, 0.2, 0.1, 'sine', 240)], // a soft low "bloop", never a buzz
  catch: [C5, E5, G5, C6].map((f, i) => tone(f, i * 0.12, 0.32, 0.15, 'triangle')),
  newFish: [1318.5, 1568, 2093].map((f, i) => tone(f, i * 0.08, 0.18, 0.08)),
  escape: [392, 329.63, 261.63].map((f, i) => tone(f, i * 0.18, 0.28, 0.12, 'triangle')),
  chime: [tone(C5, 0, 0.6, 0.1), tone(G5, 0.25, 0.8, 0.1)],
};

/** @returns {object[]} A copy of the note list for a sound, or [] for an unknown name. */
export function soundPlan(name) {
  return (PLANS[name] ?? []).map((e) => ({ ...e }));
}

/** Seconds until the last note of a plan has finished. */
export function planDuration(plan) {
  return plan.reduce((end, e) => Math.max(end, e.start + e.dur), 0);
}

/** Perceptual volume curve: the slider feels even instead of loud at the top. */
export const volumeToGain = (volume) => Math.min(1, Math.max(0, volume)) ** 2;

/**
 * @param {{createContext: () => object, enabled?: boolean, volume?: number}} options
 *   createContext returns an AudioContext (or a stand-in). It is only called on the first sound.
 */
export function createAudio({ createContext, enabled = true, volume = 0.6 }) {
  let ctx = null;
  let master = null;
  let broken = false;
  const state = { enabled, volume };

  function ensure() {
    if (ctx || broken) return ctx;
    try {
      ctx = createContext();
      master = ctx.createGain();
      master.connect(ctx.destination);
    } catch {
      broken = true;
      ctx = null;
    }
    return ctx;
  }

  function schedule(event, t0) {
    const t = t0 + event.start;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.min(event.gain, MAX_NOTE_GAIN), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + event.dur);
    g.connect(master);
    if (event.kind === 'tone') {
      const osc = ctx.createOscillator();
      osc.type = event.wave;
      osc.frequency.setValueAtTime(event.freq, t);
      if (event.freqEnd) osc.frequency.exponentialRampToValueAtTime(event.freqEnd, t + event.dur);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + event.dur + 0.02);
    } else {
      const length = Math.max(1, Math.floor(ctx.sampleRate * event.dur));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = event.lowpass;
      src.connect(filter);
      filter.connect(g);
      src.start(t);
    }
  }

  return {
    setEnabled(value) {
      state.enabled = Boolean(value);
    },
    setVolume(value) {
      state.volume = Math.min(1, Math.max(0, Number(value) || 0));
      if (master) master.gain.value = volumeToGain(state.volume);
    },
    /** Call from a user gesture (browsers keep audio locked until then). Safe to call repeatedly. */
    unlock() {
      if (!state.enabled || !ensure()) return;
      master.gain.value = volumeToGain(state.volume);
      if (ctx.state === 'suspended') ctx.resume?.();
    },
    /** @returns {boolean} true if the sound was scheduled */
    play(name) {
      const plan = soundPlan(name);
      if (!plan.length || !state.enabled || state.volume <= 0) return false;
      try {
        if (!ensure()) return false;
        master.gain.value = volumeToGain(state.volume);
        if (ctx.state === 'suspended') ctx.resume?.();
        const t0 = ctx.currentTime + 0.01;
        for (const event of plan) schedule(event, t0);
        return true;
      } catch {
        return false;
      }
    },
  };
}
