// Read-aloud for pre-readers. See overview.md section 7.
// Uses the browser's built-in speech synthesis (nothing is sent anywhere by this code).
// The synthesizer is injected, so this is testable and quietly does nothing where speech is unavailable.

/** What is spoken for a question, e.g. "What is 7 plus 5?" */
export function questionSpeech(question) {
  return `What is ${question.spokenText}?`;
}

/** The answer choices read out, e.g. "Is it 12, 13, or 14?" */
export function choicesSpeech(question) {
  const c = question.choices.map(String);
  if (c.length < 2) return `Is it ${c[0]}?`;
  if (c.length === 2) return `Is it ${c[0]} or ${c[1]}?`;
  return `Is it ${c.slice(0, -1).join(', ')}, or ${c[c.length - 1]}?`;
}

/** The whole thing: the question, then the choices. */
export function fullQuestionSpeech(question) {
  return `${questionSpeech(question)} ${choicesSpeech(question)}`;
}

/**
 * The whole thing again, but with the character range of every piece, so the screen can highlight what is being said.
 * ids: 'q0', 'q1', 'q2' for the number, operation and number; 'c0', 'c1', ... for the answer choices.
 * @returns {{text: string, ranges: {id: string, start: number, end: number}[]}}
 */
export function questionSpeechPlan(question) {
  const ranges = [];
  let text = 'What is ';
  const add = (id, spoken) => {
    ranges.push({ id, start: text.length, end: text.length + spoken.length });
    text += spoken;
  };
  const parts = question.parts ?? [{ spoken: question.spokenText }];
  parts.forEach((part, i) => {
    if (i) text += ' ';
    add(`q${i}`, part.spoken);
  });
  text += '?';
  const c = question.choices.map(String);
  if (c.length < 2) {
    text += ' Is it ';
    add('c0', c[0]);
  } else {
    text += ' Is it ';
    c.forEach((value, i) => {
      if (i) text += i === c.length - 1 ? (c.length === 2 ? ' or ' : ', or ') : ', ';
      add(`c${i}`, value);
    });
  }
  text += '?';
  return { text, ranges };
}

/**
 * Rank the installed voices: natural-sounding ones first (names such as Natural, Premium, Enhanced, Neural, or known good
 * voices), English only, and installed on the device ahead of online ones for reliability. Pure, so it can be tested.
 * @param {{name: string, lang: string, localService?: boolean, default?: boolean}[]} voices
 */
export function rankVoices(voices, lang = 'en') {
  const prefix = lang.toLowerCase().slice(0, 2);
  const GOOD = /(natural|premium|enhanced|neural|siri|samantha|ava|allison|aria|jenny|zira|google us english|google uk english female|karen|moira|serena)/i;
  const score = (v) => {
    let n = 0;
    if (/natural|neural/i.test(v.name)) n += 50;
    if (/premium|enhanced/i.test(v.name)) n += 40;
    if (GOOD.test(v.name)) n += 20;
    if (v.lang?.toLowerCase().replace('_', '-').startsWith('en-us')) n += 6;
    if (v.localService) n += 3;
    if (v.default) n += 1;
    if (/compact|espeak|robot|whisper|bad news|bells|boing|bubbles|cellos|deranged|good news|hysterical|organ|trinoids|zarvox|albert|fred|junior|kathy|ralph/i.test(v.name)) n -= 60;
    return n;
  };
  return voices
    .filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith(prefix))
    .map((v) => ({ v, s: score(v) }))
    .sort((a, b) => b.s - a.s || a.v.name.localeCompare(b.v.name))
    .map((x) => x.v);
}

/**
 * @param {{synth: {speak: Function, cancel: Function} | null, makeUtterance: (text: string) => object, lang?: string, rate?: number}} options
 */
export function createSpeaker({ synth, makeUtterance, lang = 'en-US', rate = 0.85, schedule = setTimeout, unschedule = clearTimeout }) {
  const available = Boolean(synth && makeUtterance);
  let unlocked = false;
  let voiceName = ''; // '' means choose the best one automatically
  let timers = [];
  let clearHighlight = null; // clears the highlight when speech is cut off
  const clearTimers = () => { timers.forEach(unschedule); timers = []; };
  const voices = () => {
    try {
      return rankVoices(synth?.getVoices?.() ?? [], lang);
    } catch {
      return [];
    }
  };
  return {
    available,
    /**
     * iPhones only allow speech after it has been started from a tap. Call this from a tap handler: it says
     * nothing, but lets later speech (which starts from a timer) through. Safe to call any number of times.
     */
    unlock() {
      if (!available || unlocked) return;
      try {
        const u = makeUtterance(' ');
        u.volume = 0;
        synth.speak(u);
        unlocked = true;
      } catch {
        /* ignore */
      }
    },
    /** Speak text, replacing anything still being spoken. Returns true if it was handed to the synthesizer. */
    speak(text, { ranges = null, onRange = null } = {}) {
      if (!available || !text) return false;
      try {
        synth.cancel();
        clearTimers();
        clearHighlight?.();
        clearHighlight = null;
        const u = makeUtterance(text);
        u.lang = lang;
        u.rate = rate;
        const list = voices();
        const voice = list.find((v) => v.name === voiceName) ?? list[0];
        if (voice) { u.voice = voice; u.lang = voice.lang; }
        if (ranges && onRange) {
          // Words are highlighted from the voice's own word events. Some voices send none, so after a moment
          // we fall back to estimating when each piece is said.
          let gotBoundary = false;
          let current = null;
          const show = (id) => { if (id !== current) { current = id; onRange(id); } };
          clearHighlight = () => show(null);
          u.onboundary = (e) => {
            gotBoundary = true;
            clearTimers();
            const r = ranges.find((x) => e.charIndex >= x.start && e.charIndex < x.end);
            show(r ? r.id : null);
          };
          u.onstart = () => {
            timers.push(schedule(() => {
              if (gotBoundary) return;
              const msPerChar = 75 / rate;
              ranges.forEach((r) => {
                timers.push(schedule(() => show(r.id), r.start * msPerChar));
                timers.push(schedule(() => show(null), r.end * msPerChar));
              });
            }, 400));
          };
          u.onend = u.onerror = () => { clearTimers(); show(null); };
        }
        synth.speak(u);
        return true;
      } catch {
        return false;
      }
    },
    /** The English voices on this device, best first (used by the Voice setting). */
    voices,
    /** Choose a voice by name ('' picks the best one automatically). */
    setVoice(name) {
      voiceName = typeof name === 'string' ? name : '';
    },
    cancel() {
      clearTimers();
      clearHighlight?.();
      clearHighlight = null;
      try {
        synth?.cancel();
      } catch {
        /* ignore */
      }
    },
  };
}
