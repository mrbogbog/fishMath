import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_NAMES, MAX_NOTE_GAIN, soundPlan, planDuration, volumeToGain, createAudio } from '../src/audio.js';
import { questionSpeech, createSpeaker, choicesSpeech, fullQuestionSpeech } from '../src/speech.js';
import { createGenerator, OPERATIONS } from '../src/questions.js';
import { createRng } from '../src/rng.js';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../src/settings.js';

// --- sound plans ---

test('every named sound has a plan, and unknown names have none', () => {
  for (const name of SOUND_NAMES) assert.ok(soundPlan(name).length > 0, name);
  assert.deepEqual(soundPlan('explosion'), []);
});

test('every note is gentle, audible and well-formed', () => {
  for (const name of SOUND_NAMES) {
    for (const e of soundPlan(name)) {
      assert.ok(['tone', 'noise'].includes(e.kind), `${name} kind`);
      assert.ok(e.start >= 0 && e.dur > 0 && e.dur <= 1, `${name} timing`);
      assert.ok(e.gain > 0 && e.gain <= MAX_NOTE_GAIN, `${name} gain ${e.gain}`);
      if (e.kind === 'tone') {
        assert.ok(['sine', 'triangle'].includes(e.wave), `${name}: only soft waveforms, got ${e.wave}`);
        assert.ok(e.freq >= 200 && e.freq <= 2500, `${name}: ${e.freq} Hz is out of the comfortable range`);
        if (e.freqEnd) assert.ok(e.freqEnd >= 150 && e.freqEnd <= 2500, `${name} freqEnd`);
      } else {
        assert.ok(e.lowpass <= 2000, `${name}: noise is filtered so it is never hissy`);
      }
    }
    assert.ok(planDuration(soundPlan(name)) <= 1.2, `${name} is short`);
  }
});

test('the wrong-answer sound is softer than the correct-answer sound, and falls instead of rising', () => {
  const peak = (name) => Math.max(...soundPlan(name).map((e) => e.gain));
  assert.ok(peak('wrong') < peak('correct'));
  const wrong = soundPlan('wrong')[0];
  assert.ok(wrong.freqEnd < wrong.freq);
});

test('plans are copies: changing one cannot change the next', () => {
  const a = soundPlan('click');
  a[0].gain = 99;
  assert.notEqual(soundPlan('click')[0].gain, 99);
});

test('volume curve is monotonic, clamped, and quiet at the bottom', () => {
  assert.equal(volumeToGain(0), 0);
  assert.equal(volumeToGain(1), 1);
  assert.equal(volumeToGain(5), 1);
  assert.equal(volumeToGain(-1), 0);
  assert.ok(volumeToGain(0.5) < 0.5);
  let prev = -1;
  for (let v = 0; v <= 1; v += 0.1) {
    assert.ok(volumeToGain(v) >= prev);
    prev = volumeToGain(v);
  }
});

// --- playback with a fake AudioContext ---

function fakeContext() {
  const log = { created: 0, oscillators: 0, sources: 0, started: 0, resumed: 0, master: null };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (extra = {}) => ({ connect() {}, ...extra });
  const ctx = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    resume() { log.resumed++; ctx.state = 'running'; },
    createGain() { const n = node({ gain: param() }); log.master ??= n; return n; },
    createOscillator() { log.oscillators++; return node({ frequency: param(), type: '', start() { log.started++; }, stop() {} }); },
    createBuffer(_c, length) { return { getChannelData: () => new Float32Array(length) }; },
    createBufferSource() { log.sources++; return node({ start() { log.started++; } }); },
    createBiquadFilter() { return node({ frequency: {}, type: '' }); },
  };
  log.ctx = ctx;
  return { ctx, log, factory: () => { log.created++; return ctx; } };
}

test('no audio context is created until the first sound, and it is resumed for the browser', () => {
  const { factory, log } = fakeContext();
  const audio = createAudio({ createContext: factory });
  assert.equal(log.created, 0);
  assert.equal(audio.play('correct'), true);
  assert.equal(log.created, 1);
  assert.equal(log.resumed, 1);
  audio.play('wrong');
  assert.equal(log.created, 1, 'reused');
});

test('a sound schedules one oscillator per tone and one source per noise burst', () => {
  const { factory, log } = fakeContext();
  const audio = createAudio({ createContext: factory });
  audio.play('catch');
  assert.equal(log.oscillators, soundPlan('catch').length);
  audio.play('cast');
  assert.equal(log.sources, 1);
  assert.equal(log.oscillators, soundPlan('catch').length + 1);
});

test('disabled, silent, or unknown sounds do nothing and never create a context', () => {
  const { factory, log } = fakeContext();
  const audio = createAudio({ createContext: factory, enabled: false });
  assert.equal(audio.play('correct'), false);
  audio.setEnabled(true);
  audio.setVolume(0);
  assert.equal(audio.play('correct'), false);
  audio.setVolume(0.5);
  assert.equal(audio.play('nope'), false);
  assert.equal(log.created, 0);
  assert.equal(audio.play('correct'), true);
});

test('volume sets the master gain', () => {
  const { factory, log } = fakeContext();
  const audio = createAudio({ createContext: factory, volume: 0.5 });
  audio.play('click');
  assert.equal(log.master.gain.value, volumeToGain(0.5));
  audio.setVolume(1);
  assert.equal(log.master.gain.value, 1);
  audio.setVolume(7);
  assert.equal(log.master.gain.value, 1, 'clamped');
});

test('a browser without audio never throws', () => {
  const audio = createAudio({ createContext: () => { throw new Error('no audio here'); } });
  assert.doesNotThrow(() => audio.unlock());
  assert.equal(audio.play('correct'), false);
  assert.equal(audio.play('correct'), false);
});

test('unlock creates the context early, only when sound is on', () => {
  const on = fakeContext();
  createAudio({ createContext: on.factory }).unlock();
  assert.equal(on.log.created, 1);
  const off = fakeContext();
  createAudio({ createContext: off.factory, enabled: false }).unlock();
  assert.equal(off.log.created, 0);
});

// --- read-aloud ---

test('the spoken form of every kind of question is natural', () => {
  for (const op of OPERATIONS) {
    const q = createGenerator({ level: 'hard', operations: [op] }, createRng(3)).next();
    const said = questionSpeech(q);
    assert.match(said, /^What is \d+ (plus|minus|times|divided by) \d+\?$/, said);
  }
});

function fakeSynth() {
  const spoken = [];
  return { spoken, cancelled: 0, speak(u) { spoken.push(u); }, cancel() { this.cancelled++; } };
}

test('speaking cancels what was being said, and uses a slow, clear voice', () => {
  const synth = fakeSynth();
  const speaker = createSpeaker({ synth, makeUtterance: (text) => ({ text }) });
  assert.equal(speaker.available, true);
  assert.equal(speaker.speak('What is 2 plus 2?'), true);
  assert.equal(synth.cancelled, 1);
  assert.equal(synth.spoken[0].text, 'What is 2 plus 2?');
  assert.ok(synth.spoken[0].rate < 1);
  assert.equal(synth.spoken[0].lang, 'en-US');
  speaker.cancel();
  assert.equal(synth.cancelled, 2);
});

test('without speech support, the speaker is unavailable and quiet', () => {
  const speaker = createSpeaker({ synth: null, makeUtterance: null });
  assert.equal(speaker.available, false);
  assert.equal(speaker.speak('hello'), false);
  assert.doesNotThrow(() => speaker.cancel());
});

test('empty text and a failing synthesizer never throw', () => {
  const broken = { speak() { throw new Error('boom'); }, cancel() { throw new Error('boom'); } };
  const speaker = createSpeaker({ synth: broken, makeUtterance: (t) => ({ t }) });
  assert.equal(speaker.speak(''), false);
  assert.equal(speaker.speak('hi'), false);
  assert.doesNotThrow(() => speaker.cancel());
});

// --- settings for sound and speech ---

test('sound and reading settings default sensibly and are repaired when invalid', () => {
  assert.equal(DEFAULT_SETTINGS.sound, true);
  assert.equal(DEFAULT_SETTINGS.readAloud, false);
  assert.ok(DEFAULT_SETTINGS.volume > 0 && DEFAULT_SETTINGS.volume < 1);
  const bad = sanitizeSettings({ sound: 'yes', volume: 'loud', readAloud: 1 });
  assert.equal(bad.sound, true);
  assert.equal(bad.volume, DEFAULT_SETTINGS.volume);
  assert.equal(bad.readAloud, false);
  assert.equal(sanitizeSettings({ volume: 7 }).volume, 1);
  assert.equal(sanitizeSettings({ volume: -3 }).volume, 0);
  assert.equal(sanitizeSettings({ volume: 0.34 }).volume, 0.3);
  assert.equal(sanitizeSettings({ volume: NaN }).volume, DEFAULT_SETTINGS.volume);
  assert.equal(sanitizeSettings({ sound: false, readAloud: true }).sound, false);
});

test('the answer choices are read out naturally after the question', () => {
  assert.equal(choicesSpeech({ choices: [3, 12, 13, 14] }), 'Is it 3, 12, 13, or 14?');
  assert.equal(choicesSpeech({ choices: [12, 13, 14] }), 'Is it 12, 13, or 14?');
  assert.equal(choicesSpeech({ choices: [5, 6] }), 'Is it 5 or 6?');
  const q = createGenerator({ level: 'easy', operations: ['add'], choices: 3 }, createRng(4)).next();
  assert.equal(fullQuestionSpeech(q), `${questionSpeech(q)} ${choicesSpeech(q)}`);
});

test('speech unlock says nothing audible, happens once, and is harmless without speech', () => {
  const synth = fakeSynth();
  const speaker = createSpeaker({ synth, makeUtterance: (text) => ({ text }) });
  speaker.unlock();
  speaker.unlock();
  assert.equal(synth.spoken.length, 1);
  assert.equal(synth.spoken[0].volume, 0);
  assert.doesNotThrow(() => createSpeaker({ synth: null, makeUtterance: null }).unlock());
});
