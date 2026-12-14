// One campaign: three maps, a banner of four heroes carried between them,
// and a turn order dealt fresh each round by speed.

import { MAPS } from './maps.js';
import { spawnUnit } from './units.js';
import { makeRng } from './rng.js';
import { living } from './rules.js';

export function createCampaign(seed) {
  const state = {
    rng: makeRng(seed || 20261214),
    mapIndex: 0,
    rows: [],
    units: [],
    order: [],
    turnIndex: 0,
    round: 1,
    phase: 'title', // title | play | mapclear | victory | defeat
    log: [],
    foesFelled: 0,
    heroesFallen: 0,
    blessing: { hp: 0, atk: 0 },
    carried: null,
  };
  loadMap(state, 0, null);
  return state;
}

export function loadMap(state, index, carriedHeroes) {
  const map = MAPS[index];
  state.mapIndex = index;
  state.rows = map.rows;
  state.round = 1;
  state.units = [];
  for (const [kind, x, y] of map.heroes) {
    const hero = spawnUnit(kind, 'hero', x, y, state.blessing);
    if (carriedHeroes) {
      const before = carriedHeroes.find((h) => h.kind === kind);
      if (before) {
        const mended = Math.ceil(before.maxHp * 0.55);
        hero.hp = Math.min(hero.maxHp, before.hp + mended);
      }
    }
    state.units.push(hero);
  }
  for (const [kind, x, y] of map.foes) {
    state.units.push(spawnUnit(kind, 'foe', x, y, null));
  }
  dealOrder(state);
  state.log = [map.name + ' — ' + map.objective];
}

export function currentMap(state) {
  return MAPS[state.mapIndex];
}

// Fastest first; heroes win ties so the player usually opens the round.
export function dealOrder(state) {
  state.order = state.units
    .filter((u) => u.alive)
    .sort((a, b) => (b.spd - a.spd) || (a.side === b.side ? 0 : a.side === 'hero' ? -1 : 1));
  for (const u of state.units) u.acted = false;
  state.turnIndex = 0;
}

export function activeUnit(state) {
  while (state.turnIndex < state.order.length) {
    const unit = state.order[state.turnIndex];
    if (unit.alive && !unit.acted) return unit;
    state.turnIndex += 1;
  }
  return null;
}

// Close the active unit's turn and hand over to whoever is next. Returns
// 'round' when a fresh round was dealt, 'over' when the map has ended.
export function endTurn(state) {
  const unit = state.order[state.turnIndex];
  if (unit) {
    unit.acted = true;
    if (unit.cooldown > 0) unit.cooldown -= 1;
  }
  state.turnIndex += 1;
  const verdict = judgeMap(state);
  if (verdict) return verdict;
  if (!activeUnit(state)) {
    state.round += 1;
    dealOrder(state);
    pushLog(state, 'Round ' + state.round + ' begins.');
    return 'round';
  }
  return 'next';
}

export function judgeMap(state) {
  if (state.phase === 'victory' || state.phase === 'defeat') return 'over';
  if (living(state, 'hero').length === 0) {
    state.phase = 'defeat';
    return 'over';
  }
  if (living(state, 'foe').length === 0) {
    if (state.mapIndex >= MAPS.length - 1) {
      state.phase = 'victory';
    } else {
      state.phase = 'mapclear';
    }
    return 'over';
  }
  return null;
}

// Walk to the next battlefield, heroes mended and a little stronger.
export function advanceCampaign(state) {
  const carried = living(state, 'hero').map((h) => ({
    kind: h.kind, hp: h.hp, maxHp: h.maxHp,
  }));
  state.blessing = { hp: state.blessing.hp + 4, atk: state.blessing.atk + 1 };
  state.phase = 'play';
  loadMap(state, state.mapIndex + 1, carried);
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function describeEvents(state, events) {
  for (const ev of events) {
    if (ev.type === 'hit') {
      pushLog(state, ev.from.name + ' hits ' + ev.to.name + ' for ' + ev.amount + '.');
    } else if (ev.type === 'miss') {
      pushLog(state, ev.from.name + ' misses ' + ev.to.name + ' — ' + ev.reason);
    } else if (ev.type === 'fall') {
      if (ev.unit.side === 'foe') state.foesFelled += 1;
      else state.heroesFallen += 1;
      pushLog(state, ev.unit.name + ' has fallen!');
    } else if (ev.type === 'heal') {
      pushLog(state, ev.from.name + ' mends ' + ev.to.name + ' for ' + ev.amount + '.');
    } else if (ev.type === 'ability') {
      pushLog(state, ev.unit.name + ' uses ' + ev.name + '!');
    }
  }
}
