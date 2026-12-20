// Fish config schema: allowed values, defaults, and validation. See overview.md section 6.

export const RARITIES = ['common', 'uncommon', 'rare'];
export const SWIM_PATTERNS = ['drift', 'sine', 'dart'];
export const TAILS = ['forked', 'round', 'pointed'];
export const PATTERNS = ['none', 'stripes', 'spots', 'mottled', 'lateral'];
export const DORSALS = ['smooth', 'spiny', 'long', 'none'];
export const FIGHT_KEYS = ['startProgress', 'pullPerCorrect', 'drainPerSecond', 'graceSeconds', 'wrongPenalty', 'lockoutSeconds'];

/** Defaults for the procedural renderer. Any `look` field may be omitted. */
export const LOOK_DEFAULTS = {
  bodyRatio: 2.2, // body length divided by body height
  tail: 'forked',
  tailSize: 1,
  dorsal: 'smooth',
  pattern: 'none',
  whiskers: false,
  gillSpot: false,
  colors: { body: '#56B4E9', accent: '#0072B2', belly: '#F2F7FA', fin: null, outline: '#1b2a35' },
};

const HEX = /^#[0-9a-f]{6}$/i;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Validate one fish config. Returns a list of problems (empty means valid).
 * @param {object} fish
 * @param {object} [tuning] Contents of tuning.json; when given, sizeClass is checked against it.
 * @returns {string[]}
 */
export function validateFish(fish, tuning) {
  const errors = [];
  const id = fish?.id ?? '(no id)';
  const err = (msg) => errors.push(`${id}: ${msg}`);

  if (typeof fish?.id !== 'string' || !/^[a-z0-9-]+$/.test(fish.id)) err('id must be lowercase letters, digits, or dashes');
  if (typeof fish?.name !== 'string' || !fish.name.trim()) err('name is required');
  if (!RARITIES.includes(fish?.rarity)) err(`rarity must be one of ${RARITIES.join(', ')}`);
  if (tuning ? !tuning.sizeClasses[fish?.sizeClass] : typeof fish?.sizeClass !== 'string') err(`unknown sizeClass ${fish?.sizeClass}`);
  if (!isNum(fish?.size) || fish.size <= 0) err('size must be a positive number');
  if (!Array.isArray(fish?.locations) || !fish.locations.length || !fish.locations.every((l) => typeof l === 'string')) {
    err('locations must be a non-empty list of strings');
  }

  const d = fish?.depthRange;
  if (!Array.isArray(d) || d.length !== 2 || !d.every(isNum) || !(d[0] >= 0 && d[0] < d[1] && d[1] <= 1)) {
    err('depthRange must be [low, high] with 0 <= low < high <= 1');
  }

  if (!isNum(fish?.swim?.speed) || fish.swim.speed <= 0) err('swim.speed must be a positive number');
  if (!SWIM_PATTERNS.includes(fish?.swim?.pattern)) err(`swim.pattern must be one of ${SWIM_PATTERNS.join(', ')}`);

  for (const [key, value] of Object.entries(fish?.fight ?? {})) {
    if (!FIGHT_KEYS.includes(key)) err(`unknown fight key ${key}`);
    else if (!isNum(value) || value < 0) err(`fight.${key} must be a non-negative number`);
  }

  const look = fish?.look;
  if (!look || typeof look !== 'object') err('look is required');
  else {
    if (!isNum(look.bodyRatio) || look.bodyRatio < 1.2 || look.bodyRatio > 5) err('look.bodyRatio must be between 1.2 and 5');
    if (!TAILS.includes(look.tail)) err(`look.tail must be one of ${TAILS.join(', ')}`);
    if (!PATTERNS.includes(look.pattern)) err(`look.pattern must be one of ${PATTERNS.join(', ')}`);
    if (!DORSALS.includes(look.dorsal)) err(`look.dorsal must be one of ${DORSALS.join(', ')}`);
    if (look.tailSize !== undefined && (!isNum(look.tailSize) || look.tailSize < 0.6 || look.tailSize > 2)) {
      err('look.tailSize must be between 0.6 and 2');
    }
    for (const key of ['body', 'accent', 'belly']) {
      if (!HEX.test(look.colors?.[key] ?? '')) err(`look.colors.${key} must be a #rrggbb color`);
    }
  }

  if (fish?.sprite !== null && fish?.sprite !== undefined && typeof fish.sprite !== 'string') err('sprite must be null or a string');
  return errors;
}
