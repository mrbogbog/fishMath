// The "How to play" guide: the whole tutorial in order, for kids and for parents.
// Pure: returns HTML. game.js wires the Back, Next and Done buttons.

/** @type {{icon: string, title: string, body: string[]}[]} */
export const PAGES = [
  {
    icon: 'i-play',
    title: 'Cast your line',
    body: ['Click the water, tap it, or press Space to drop your hook in.', 'If the hook touches the bottom or the sides, it comes back. Just cast again!'],
  },
  {
    icon: 'i-fish',
    title: 'Steer to a fish',
    body: ['Move the mouse, drag your finger, or use the arrow keys to steer the hook.', 'Touch a fish with the hook and it bites!'],
  },
  {
    icon: 'i-hint',
    title: 'Reel it in',
    body: [
      'Answer the math question to pull the fish closer. Click or tap the right answer, or press the number keys 1, 2, 3 or 4.',
      'A wrong answer is okay: the right one shows for a moment, and the question comes back a little later.',
      'Press "Hear it" to listen to the question, or "Let it go" to let the fish swim away.',
    ],
  },
  {
    icon: 'i-star',
    title: 'Stars and Dress up',
    body: [
      'Every fish gives experience: 1 for a small fish, 2 for a medium one and 3 for a large one. Fill the bar next to your stars to level up.',
      'Each new star unlocks hats, hair, coats, boots and rods. Tap your angler, or open the menu and choose Dress up. Try the dice for a surprise outfit!',
      'Caught fish can live in your Aquarium. Every three stars adds a fish slot and unlocks tank decorations. Click the tank to feed them!',
    ],
  },
  {
    icon: 'i-sliders',
    title: 'For parents',
    body: [
      'Settings (behind a short grown-up question) has the math level, operations, sound, breaks and each player\'s progress.',
      'If you would rather skip the unlocking, turn on "Unlock all cosmetics" in Settings.',
      'Up to three players can share this device, each with their own fish, stars and look.',
    ],
  },
];

/** One page of the guide, with its step dots. */
export function howToHtml(index) {
  const i = Math.min(PAGES.length - 1, Math.max(0, index));
  const page = PAGES[i];
  const dots = PAGES.map((p, k) => `<span class="dot${k === i ? ' on' : ''}" aria-hidden="true"></span>`).join('');
  return `<div class="howto-step"><svg class="howto-ico" aria-hidden="true"><use href="#${page.icon}"/></svg>`
    + `<div class="howto-n">Step ${i + 1} of ${PAGES.length}</div><h3>${page.title}</h3>${page.body.map((t) => `<p>${t}</p>`).join('')}</div>`
    + `<div class="howto-dots" role="img" aria-label="Step ${i + 1} of ${PAGES.length}">${dots}</div>`;
}
