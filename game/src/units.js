// The cast of Emberbanner Tactics: four banner heroes and the ash-born
// foes they face. Every number that shapes a fight lives here.

export const HERO_KINDS = {
  bladewarden: {
    title: 'Bladewarden',
    heroName: 'Renna',
    hp: 36, move: 4, atk: 12, def: 3, spd: 7,
    minRange: 1, maxRange: 1,
    cloak: '#2e6fd8', trim: '#ffd166', skin: '#f2c49b',
    ability: {
      name: 'Whirlwind', key: 'Q', cooldown: 3, kind: 'spin',
      blurb: 'Strike every foe beside Renna at once.',
    },
  },
  thornbow: {
    title: 'Thornbow',
    heroName: 'Lior',
    hp: 25, move: 5, atk: 10, def: 1, spd: 9,
    minRange: 2, maxRange: 4,
    cloak: '#2f9e5f', trim: '#e8f7c9', skin: '#c98d5e',
    ability: {
      name: 'Piercing Shot', key: 'Q', cooldown: 3, kind: 'pierce',
      blurb: 'A long shot that ignores cover and bites deeper.',
    },
  },
  embermage: {
    title: 'Embermage',
    heroName: 'Mira',
    hp: 23, move: 4, atk: 13, def: 0, spd: 6,
    minRange: 2, maxRange: 3,
    cloak: '#c33d2e', trim: '#ffb347', skin: '#8a5a3b',
    ability: {
      name: 'Fireball', key: 'Q', cooldown: 3, kind: 'blast',
      blurb: 'Hurl fire that bursts over a 3x3 patch of ground.',
    },
  },
  dawnmender: {
    title: 'Dawnmender',
    heroName: 'Odette',
    hp: 27, move: 4, atk: 8, def: 2, spd: 8,
    minRange: 2, maxRange: 3,
    cloak: '#e8e3d5', trim: '#e0a81c', skin: '#f2c49b',
    ability: {
      name: 'Mend', key: 'Q', cooldown: 2, kind: 'mend',
      blurb: 'Restore 14 health to a wounded ally nearby.',
    },
  },
};

export const FOE_KINDS = {
  husk: {
    title: 'Ash Husk',
    hp: 19, move: 4, atk: 9, def: 1, spd: 5,
    minRange: 1, maxRange: 1,
    cloak: '#5b4a68', trim: '#b8a6c9', skin: '#9a8fa8',
    ability: null,
  },
  spitter: {
    title: 'Cinder Spitter',
    hp: 17, move: 4, atk: 9, def: 0, spd: 6,
    minRange: 2, maxRange: 3,
    cloak: '#7a5c2e', trim: '#d8b25c', skin: '#a8895a',
    ability: null,
  },
  brute: {
    title: 'Slag Brute',
    hp: 36, move: 3, atk: 13, def: 3, spd: 4,
    minRange: 1, maxRange: 1,
    cloak: '#6e3b2a', trim: '#ff8c42', skin: '#8a6a55',
    ability: {
      name: 'Slam', key: '', cooldown: 3, kind: 'spin',
      blurb: 'Smash every hero standing beside it.',
    },
  },
  hexer: {
    title: 'Gloom Hexer',
    hp: 21, move: 4, atk: 12, def: 1, spd: 7,
    minRange: 2, maxRange: 4,
    cloak: '#3d2b5c', trim: '#c77dff', skin: '#b8a6c9',
    ability: null,
  },
  warden: {
    title: 'Warden of Ash',
    hp: 60, move: 3, atk: 15, def: 4, spd: 5,
    minRange: 1, maxRange: 1,
    cloak: '#2b2b33', trim: '#ff5d3b', skin: '#7a7a88',
    ability: {
      name: 'Ashen Slam', key: '', cooldown: 3, kind: 'spin',
      blurb: 'A burning slam that hits everyone adjacent.',
    },
  },
};

export function kindOf(unit) {
  return unit.side === 'hero' ? HERO_KINDS[unit.kind] : FOE_KINDS[unit.kind];
}

let serial = 0;

export function spawnUnit(kind, side, x, y, bonus) {
  const base = side === 'hero' ? HERO_KINDS[kind] : FOE_KINDS[kind];
  const extra = bonus || { hp: 0, atk: 0 };
  serial += 1;
  return {
    id: side + '-' + kind + '-' + serial,
    kind,
    side,
    name: side === 'hero' ? base.heroName : base.title,
    title: base.title,
    x, y,
    maxHp: base.hp + extra.hp,
    hp: base.hp + extra.hp,
    move: base.move,
    atk: base.atk + extra.atk,
    def: base.def,
    spd: base.spd,
    minRange: base.minRange,
    maxRange: base.maxRange,
    cooldown: 0,
    acted: false,
    alive: true,
  };
}
