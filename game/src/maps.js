// Three battlefields, west to east. Letters paint the ground:
//   . open grass    f thornwood (cover, slow)   h high ground
//   w river (no crossing)   b plank bridge      r old ruins (cover)

export const BOARD_W = 12;
export const BOARD_H = 8;

export const TERRAIN = {
  '.': { name: 'Open ground', cost: 1, cover: 0, note: 'No shelter here.' },
  f: { name: 'Thornwood', cost: 2, cover: 22, note: 'Cover: foes hit you 22% less often.' },
  h: { name: 'High ground', cost: 2, cover: 0, note: 'Strike harder and shoot one tile farther.' },
  w: { name: 'River', cost: 99, cover: 0, note: 'Too deep to cross. Use a bridge.' },
  b: { name: 'Plank bridge', cost: 1, cover: 0, note: 'A narrow way over the water.' },
  r: { name: 'Old ruins', cost: 2, cover: 30, note: 'Strong cover: foes hit you 30% less often.' },
};

export const MAPS = [
  {
    name: 'Ember Ford',
    chapter: 'Chapter 1 of 3',
    objective: 'Defeat every ash-born foe. Hold the bridge!',
    rows: [
      '..f..w..f...',
      '.f...w...h..',
      '....fw..f...',
      '..h..b...r..',
      '.....b..f...',
      '.f...w....h.',
      '....fw.f....',
      '..f..w...f..',
    ],
    heroes: [
      ['bladewarden', 1, 3],
      ['thornbow', 0, 2],
      ['embermage', 0, 5],
      ['dawnmender', 1, 4],
    ],
    foes: [
      ['husk', 8, 3],
      ['husk', 9, 5],
      ['spitter', 10, 2],
      ['husk', 7, 6],
      ['spitter', 11, 4],
    ],
  },
  {
    name: 'Thornwood Hollow',
    chapter: 'Chapter 2 of 3',
    objective: 'Clear the hollow. The trees hide more than foes.',
    rows: [
      '.ff...ff..h.',
      '.f..r..f.f..',
      '...ff....f..',
      'h...f..r..f.',
      '..f....ff...',
      '.f..h...f.r.',
      '...ff....f..',
      '.f....r..ff.',
    ],
    heroes: [
      ['bladewarden', 1, 4],
      ['thornbow', 0, 3],
      ['embermage', 0, 6],
      ['dawnmender', 1, 5],
    ],
    foes: [
      ['husk', 7, 2],
      ['husk', 8, 5],
      ['spitter', 10, 3],
      ['hexer', 11, 1],
      ['brute', 9, 4],
      ['husk', 6, 6],
      ['spitter', 11, 6],
    ],
  },
  {
    name: 'The Ashen Throne',
    chapter: 'Chapter 3 of 3',
    objective: 'Break the Warden of Ash and end the burning.',
    rows: [
      '..r...h...r.',
      '.f..r...r.f.',
      '....f.h.....',
      '.h....r...h.',
      '.....rr.....',
      '.f..h...f...',
      '....r...r...',
      '..f...h...f.',
    ],
    heroes: [
      ['bladewarden', 1, 3],
      ['thornbow', 0, 2],
      ['embermage', 0, 5],
      ['dawnmender', 1, 4],
    ],
    foes: [
      ['husk', 7, 1],
      ['husk', 7, 6],
      ['spitter', 10, 0],
      ['hexer', 11, 3],
      ['brute', 8, 4],
      ['husk', 6, 3],
      ['spitter', 10, 7],
      ['warden', 10, 4],
    ],
  },
];
