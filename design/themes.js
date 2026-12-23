// Four proposed UI themes (menus, panels, buttons) with their color schemes.
// Data only. The proposals page renders mock screens from this, and a test checks
// that every text/background pair meets WCAG AA contrast.

export const THEMES = [
  {
    id: 'storybook',
    letter: 'A',
    name: 'Storybook Dock',
    blurb: 'Warm paper panels and ink-brown text, friendly rounded shapes. The gentlest, most "kids book" option.',
    font: "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif",
    head: "Georgia, 'Times New Roman', serif",
    headStyle: 'normal',
    headTransform: 'none',
    radius: '18px',
    bw: '3px',
    shadow: '0 4px 0 rgba(59, 42, 26, 0.35)',
    colors: {
      bg: '#2f6f8f', panel: '#fff4dc', panelText: '#3b2a1a', muted: '#6b5238',
      accent: '#e07a3f', buttonBg: '#1f6f8b', buttonText: '#ffffff',
      choiceBg: '#ffffff', choiceText: '#3b2a1a', hintBg: '#ffe08a',
      lockedBg: '#b9ae9b', lockedText: '#3f3427', meterTrack: '#e6d5b0', meterFill: '#2f9e7a', outline: '#3b2a1a',
    },
  },
  {
    id: 'deepblue',
    letter: 'B',
    name: 'Deep Blue Glass',
    blurb: 'Dark, calm and atmospheric, with soft teal glow and amber highlights. Closest to the Dave the Diver mood.',
    font: "system-ui, 'Segoe UI', Roboto, sans-serif",
    head: "system-ui, 'Segoe UI', Roboto, sans-serif",
    headStyle: 'normal',
    headTransform: 'none',
    radius: '12px',
    bw: '1px',
    shadow: '0 0 22px rgba(59, 201, 176, 0.28)',
    colors: {
      bg: '#06141f', panel: '#0f2a3a', panelText: '#e6f4f8', muted: '#9cc0cf',
      accent: '#f2b544', buttonBg: '#14788c', buttonText: '#ffffff',
      choiceBg: '#e6f4f8', choiceText: '#0b2230', hintBg: '#f7db8a',
      lockedBg: '#40596a', lockedText: '#d3e2e9', meterTrack: '#173b4f', meterFill: '#3bc9b0', outline: '#2b6a85',
    },
  },
  {
    id: 'pixelpier',
    letter: 'C',
    name: 'Pixel Pier',
    blurb: 'Chunky square borders, hard shadows, a monospace font and a tight palette. Pairs with pixel-art fish.',
    font: "ui-monospace, 'SF Mono', 'Courier New', monospace",
    head: "ui-monospace, 'SF Mono', 'Courier New', monospace",
    headStyle: 'normal',
    headTransform: 'uppercase',
    radius: '0px',
    bw: '4px',
    shadow: '4px 4px 0 #0e0f1a',
    colors: {
      bg: '#1a1c2c', panel: '#29366f', panelText: '#f4f4f4', muted: '#b8c4ff',
      accent: '#ffcd75', buttonBg: '#3b5dc9', buttonText: '#ffffff',
      choiceBg: '#f4f4f4', choiceText: '#1a1c2c', hintBg: '#ffcd75',
      lockedBg: '#566c86', lockedText: '#ffffff', meterTrack: '#1a1c2c', meterFill: '#38b764', outline: '#f4f4f4',
    },
  },
  {
    id: 'arcadepop',
    letter: 'D',
    name: 'Arcade Pop',
    blurb: 'Loud, saturated and playful, with thick white outlines and bold italic headings. Carnival arcade energy.',
    font: "'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif",
    head: "'Arial Black', Impact, system-ui, sans-serif",
    headStyle: 'italic',
    headTransform: 'uppercase',
    radius: '14px',
    bw: '4px',
    shadow: '0 6px 0 #0d0520',
    colors: {
      bg: '#1b0b3a', panel: '#2d1463', panelText: '#ffffff', muted: '#d7c6ff',
      accent: '#ffe14d', buttonBg: '#ff3d81', buttonText: '#1b0b3a',
      choiceBg: '#ffffff', choiceText: '#1b0b3a', hintBg: '#ffe14d',
      lockedBg: '#6b5a9e', lockedText: '#ffffff', meterTrack: '#1b0b3a', meterFill: '#2ee6c5', outline: '#ffffff',
    },
  },
];

/** Every text-on-background pair that must be readable. */
export function themePairs(theme) {
  const c = theme.colors;
  return [
    { label: 'Panel text', fg: c.panelText, bg: c.panel, min: 4.5 },
    { label: 'Secondary text', fg: c.muted, bg: c.panel, min: 4.5 },
    { label: 'Button text', fg: c.buttonText, bg: c.buttonBg, min: 4.5 },
    { label: 'Answer text', fg: c.choiceText, bg: c.choiceBg, min: 4.5 },
    { label: 'Highlighted answer', fg: c.choiceText, bg: c.hintBg, min: 4.5 },
    { label: 'Locked answer', fg: c.lockedText, bg: c.lockedBg, min: 4.5 },
    { label: 'Panel against backdrop', fg: c.panel, bg: c.bg, min: 1.2 },
  ];
}
