// Read-aloud for pre-readers. See overview.md section 7.
// Uses the browser's built-in speech synthesis (nothing is sent anywhere by this code).
// The synthesizer is injected, so this is testable and quietly does nothing where speech is unavailable.

/** What is spoken for a question, e.g. "What is 7 plus 5?" */
export function questionSpeech(question) {
  return `What is ${question.spokenText}?`;
}

/**
 * @param {{synth: {speak: Function, cancel: Function} | null, makeUtterance: (text: string) => object, lang?: string, rate?: number}} options
 */
export function createSpeaker({ synth, makeUtterance, lang = 'en-US', rate = 0.85 }) {
  const available = Boolean(synth && makeUtterance);
  return {
    available,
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
