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
 * @param {{synth: {speak: Function, cancel: Function} | null, makeUtterance: (text: string) => object, lang?: string, rate?: number}} options
 */
export function createSpeaker({ synth, makeUtterance, lang = 'en-US', rate = 0.85 }) {
  const available = Boolean(synth && makeUtterance);
  let unlocked = false;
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
    speak(text) {
      if (!available || !text) return false;
      try {
        synth.cancel();
        const u = makeUtterance(text);
        u.lang = lang;
        u.rate = rate;
        synth.speak(u);
        return true;
      } catch {
        return false;
      }
    },
    cancel() {
      try {
        synth?.cancel();
      } catch {
        /* ignore */
      }
    },
  };
}
