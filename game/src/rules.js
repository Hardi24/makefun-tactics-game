// The laws of the battlefield: where a unit may walk, whom it may strike,
// how hard the blow lands, and what the ash-born choose to do on their turn.
// Nothing here touches the screen, so a whole battle can run headless.

import { BOARD_W, BOARD_H, TERRAIN } from './maps.js';
import { kindOf } from './units.js';
import { nextInt, chance } from './rng.js';

export function inside(x, y) {
  return x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;
}

export function tileKey(x, y) {
  return x + ',' + y;
}

export function groundAt(state, x, y) {
  return state.rows[y][x];
}

export function unitAt(state, x, y) {
  for (const u of state.units) {
    if (u.alive && u.x === x && u.y === y) return u;
  }
  return null;
}

export function living(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// Dijkstra over the grid: thornwood and ruins slow a unit down, the river
// stops it cold, and nobody may end a move on an occupied tile (though a
// unit may slip past its own allies).
export function reachableTiles(state, unit) {
  const best = new Map();
  const start = tileKey(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    let pick = 0;
    for (let i = 1; i < frontier.length; i++) {
      if (frontier[i].cost < frontier[pick].cost) pick = i;
    }
    const here = frontier.splice(pick, 1)[0];
    const known = best.get(tileKey(here.x, here.y));
    if (!known || here.cost > known.cost) continue;
    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of steps) {
      const nx = here.x + dx;
      const ny = here.y + dy;
      if (!inside(nx, ny)) continue;
      const ground = TERRAIN[groundAt(state, nx, ny)];
      if (ground.cost > 50) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = here.cost + ground.cost;
      if (cost > unit.move) continue;
      const key = tileKey(nx, ny);
      const old = best.get(key);
      if (!old || cost < old.cost) {
        best.set(key, {
          x: nx, y: ny, cost,
          path: known.path.concat([{ x: nx, y: ny }]),
        });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  for (const [key, tile] of best) {
    const occupant = unitAt(state, tile.x, tile.y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

// Standing on high ground stretches a bow or a spell by one tile.
export function reachOf(state, unit, fromX, fromY) {
  const high = groundAt(state, fromX, fromY) === 'h';
  const bonus = high && unit.maxRange > 1 ? 1 : 0;
  return { min: unit.minRange, max: unit.maxRange + bonus };
}

export function ringTiles(state, unit, fromX, fromY) {
  const reach = reachOf(state, unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= reach.min && d <= reach.max) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function foesInReach(state, unit, fromX, fromY) {
  const reach = reachOf(state, unit, fromX, fromY);
  return state.units.filter((u) => {
    if (!u.alive || u.side === unit.side) return false;
    const d = manhattan(fromX, fromY, u.x, u.y);
    return d >= reach.min && d <= reach.max;
  });
}

export function alliesInReach(state, unit, fromX, fromY, range) {
  return state.units.filter((u) => {
    if (!u.alive || u.side !== unit.side) return false;
    return manhattan(fromX, fromY, u.x, u.y) <= range;
  });
}

// The honest odds, shown to the player before they commit to a blow.
export function forecast(state, attacker, defender, opts) {
  const options = opts || {};
  const cover = options.ignoreCover ? 0 : TERRAIN[groundAt(state, defender.x, defender.y)].cover;
  const highBonus = groundAt(state, attacker.x, attacker.y) === 'h' ? 2 : 0;
  let hit = 92 - cover + (highBonus ? 6 : 0);
  if (options.counter) hit -= 12;
  hit = Math.max(35, Math.min(100, hit));
  const raw = attacker.atk + highBonus + (options.extra || 0) - defender.def;
  const damage = Math.max(1, raw);
  const reach = reachOf(state, defender, defender.x, defender.y);
  const gap = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const canCounter = !options.counter && defender.alive &&
    gap >= reach.min && gap <= reach.max && damage < defender.hp;
  let counter = null;
  if (canCounter) {
    const back = forecast(state, defender, attacker, { counter: true });
    counter = {
      hit: back.hit,
      damage: Math.max(1, Math.round(back.damage * 0.6)),
    };
  }
  return { hit, damage, low: Math.max(1, damage - 1), high: damage + 2, cover, counter };
}

function strike(state, attacker, defender, opts, events, label) {
  const odds = forecast(state, attacker, defender, opts);
  const landed = chance(state.rng, odds.hit);
  if (!landed) {
    events.push({
      type: 'miss', from: attacker, to: defender,
      reason: odds.cover > 0 ? 'Cover saved them!' : 'It went wide!',
      label,
    });
    return 0;
  }
  const dealt = Math.max(1, odds.damage + nextInt(state.rng, -1, 2));
  defender.hp -= dealt;
  events.push({ type: 'hit', from: attacker, to: defender, amount: dealt, label });
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    events.push({ type: 'fall', unit: defender, by: attacker });
  }
  return dealt;
}

// A plain attack, plus the defender's answering blow when they can reach.
export function resolveAttack(state, attacker, defender, opts) {
  const options = opts || {};
  const events = [];
  strike(state, attacker, defender, options, events, options.label || 'attack');
  const odds = forecast(state, attacker, defender, options);
  if (defender.alive && odds.counter && attacker.alive) {
    const back = forecast(state, defender, attacker, { counter: true });
    const landed = chance(state.rng, back.hit);
    if (landed) {
      const dealt = Math.max(1, Math.round(back.damage * 0.6) + nextInt(state.rng, -1, 1));
      attacker.hp -= dealt;
      events.push({ type: 'hit', from: defender, to: attacker, amount: dealt, label: 'counter' });
      if (attacker.hp <= 0) {
        attacker.hp = 0;
        attacker.alive = false;
        events.push({ type: 'fall', unit: attacker, by: defender });
      }
    } else {
      events.push({ type: 'miss', from: defender, to: attacker, reason: 'Counter missed!', label: 'counter' });
    }
  }
  return events;
}

export function abilityReady(unit) {
  const ability = kindOf(unit).ability;
  return !!ability && unit.cooldown <= 0;
}

// Where an ability may be aimed from a given tile.
export function abilityAim(state, unit, fromX, fromY) {
  const ability = kindOf(unit).ability;
  if (!ability) return { tiles: [], targets: [] };
  if (ability.kind === 'spin') {
    const targets = state.units.filter((u) =>
      u.alive && u.side !== unit.side && manhattan(fromX, fromY, u.x, u.y) === 1);
    return { tiles: ringTiles(state, { minRange: 1, maxRange: 1 }, fromX, fromY), targets };
  }
  if (ability.kind === 'pierce') {
    const reach = { min: 2, max: 6 };
    const targets = state.units.filter((u) => {
      if (!u.alive || u.side === unit.side) return false;
      const d = manhattan(fromX, fromY, u.x, u.y);
      return d >= reach.min && d <= reach.max;
    });
    const tiles = [];
    for (let y = 0; y < BOARD_H; y++) {
      for (let x = 0; x < BOARD_W; x++) {
        const d = manhattan(fromX, fromY, x, y);
        if (d >= reach.min && d <= reach.max) tiles.push({ x, y });
      }
    }
    return { tiles, targets };
  }
  if (ability.kind === 'blast') {
    const tiles = [];
    for (let y = 0; y < BOARD_H; y++) {
      for (let x = 0; x < BOARD_W; x++) {
        const d = manhattan(fromX, fromY, x, y);
        if (d >= 2 && d <= 4) tiles.push({ x, y });
      }
    }
    return { tiles, targets: [] };
  }
  if (ability.kind === 'mend') {
    const targets = alliesInReach(state, unit, fromX, fromY, 3)
      .filter((u) => u.hp < u.maxHp);
    return { tiles: ringTiles(state, { minRange: 0, maxRange: 3 }, fromX, fromY), targets };
  }
  return { tiles: [], targets: [] };
}

export function blastVictims(state, caster, cx, cy) {
  return state.units.filter((u) =>
    u.alive && u.side !== caster.side &&
    Math.abs(u.x - cx) <= 1 && Math.abs(u.y - cy) <= 1);
}

// Fire an ability. `aim` is a unit for spin/pierce/mend, a tile for blast.
export function resolveAbility(state, unit, aim) {
  const ability = kindOf(unit).ability;
  const events = [{ type: 'ability', unit, name: ability.name, aim }];
  unit.cooldown = ability.cooldown;
  if (ability.kind === 'spin') {
    const near = state.units.filter((u) =>
      u.alive && u.side !== unit.side && manhattan(unit.x, unit.y, u.x, u.y) === 1);
    for (const foe of near) strike(state, unit, foe, { extra: -2 }, events, ability.name);
  } else if (ability.kind === 'pierce') {
    strike(state, unit, aim, { ignoreCover: true, extra: 5 }, events, ability.name);
  } else if (ability.kind === 'blast') {
    events.push({ type: 'blast', x: aim.x, y: aim.y, from: unit });
    for (const foe of blastVictims(state, unit, aim.x, aim.y)) {
      strike(state, unit, foe, { extra: 1 }, events, ability.name);
    }
  } else if (ability.kind === 'mend') {
    const healed = Math.min(14, aim.maxHp - aim.hp);
    aim.hp += healed;
    events.push({ type: 'heal', from: unit, to: aim, amount: healed });
  }
  return events;
}

// ---- The mind of the ash-born (and of the autopilot that playtests) ----

function scoreAttack(state, unit, fromX, fromY, target, opts) {
  const ghost = Object.assign({}, unit, { x: fromX, y: fromY });
  const odds = forecast(state, ghost, target, opts);
  let score = (odds.hit / 100) * Math.min(odds.damage, target.hp) * 3;
  if (odds.damage >= target.hp) score += 40;               // finish them
  score += (1 - target.hp / target.maxHp) * 8;              // press the wounded
  if (target.kind === 'dawnmender') score += 10;           // silence the healer
  if (odds.counter) score -= (odds.counter.hit / 100) * odds.counter.damage * 1.6;
  const ground = groundAt(state, fromX, fromY);
  if (ground === 'f' || ground === 'r') score += 4;         // stand in cover
  if (ground === 'h') score += 3;                           // hold the heights
  return score;
}

// Pick a whole turn: a tile to walk to, then an attack, an ability, a mend,
// or simply a better place to stand. Deterministic for a given state.
export function chooseAction(state, unit) {
  const walk = reachableTiles(state, unit);
  const ability = kindOf(unit).ability;
  let best = null;

  const consider = (plan) => {
    if (!best || plan.score > best.score) best = plan;
  };

  for (const tile of walk.values()) {
    // Mend a bleeding ally before anything else.
    if (ability && ability.kind === 'mend' && abilityReady(unit)) {
      for (const ally of alliesInReach(state, unit, tile.x, tile.y, 3)) {
        const missing = ally.maxHp - ally.hp;
        if (missing >= 6) {
          consider({
            kind: 'ability', tile, aim: ally,
            score: 30 + missing * 2.2 - tile.cost,
          });
        }
      }
    }
    // A bursting fireball over a cluster.
    if (ability && ability.kind === 'blast' && abilityReady(unit)) {
      for (let cy = 0; cy < BOARD_H; cy++) {
        for (let cx = 0; cx < BOARD_W; cx++) {
          const d = manhattan(tile.x, tile.y, cx, cy);
          if (d < 2 || d > 4) continue;
          const victims = blastVictims(state, unit, cx, cy);
          if (!victims.length) continue;
          let score = -tile.cost;
          for (const v of victims) {
            score += scoreAttack(state, unit, tile.x, tile.y, v, { extra: 1 }) + 6;
          }
          consider({ kind: 'ability', tile, aim: { x: cx, y: cy }, score });
        }
      }
    }
    // Whirlwind or slam when ringed by foes.
    if (ability && ability.kind === 'spin' && abilityReady(unit)) {
      const near = state.units.filter((u) =>
        u.alive && u.side !== unit.side && manhattan(tile.x, tile.y, u.x, u.y) === 1);
      if (near.length >= 2) {
        let score = -tile.cost;
        for (const foe of near) {
          score += scoreAttack(state, unit, tile.x, tile.y, foe, { extra: -2 }) + 5;
        }
        consider({ kind: 'ability', tile, aim: near[0], score });
      }
    }
    // Piercing shot through the trees.
    if (ability && ability.kind === 'pierce' && abilityReady(unit)) {
      for (const foe of state.units) {
        if (!foe.alive || foe.side === unit.side) continue;
        const d = manhattan(tile.x, tile.y, foe.x, foe.y);
        if (d < 2 || d > 6) continue;
        const score = scoreAttack(state, unit, tile.x, tile.y, foe,
          { ignoreCover: true, extra: 5 }) + 7 - tile.cost;
        consider({ kind: 'ability', tile, aim: foe, score });
      }
    }
    // An ordinary blow.
    for (const foe of foesInReach(state, unit, tile.x, tile.y)) {
      const score = scoreAttack(state, unit, tile.x, tile.y, foe, {}) - tile.cost * 0.4;
      consider({ kind: 'attack', tile, aim: foe, score });
    }
    // Or just advance toward the nearest enemy, favouring shelter.
    const foes = living(state, unit.side === 'hero' ? 'foe' : 'hero');
    if (foes.length) {
      let nearest = 99;
      for (const foe of foes) {
        nearest = Math.min(nearest, manhattan(tile.x, tile.y, foe.x, foe.y));
      }
      const ground = groundAt(state, tile.x, tile.y);
      let score = -nearest * 2.4 - tile.cost * 0.2;
      if (ground === 'f' || ground === 'r') score += 3;
      if (ground === 'h') score += 2;
      // Ranged units keep a respectful distance.
      if (unit.minRange > 1 && nearest < 2) score -= 14;
      consider({ kind: 'wait', tile, aim: null, score });
    }
  }
  return best;
}

// Carry out a chosen plan against the live state; returns its events.
export function performAction(state, unit, plan) {
  const events = [];
  if (plan.tile && (plan.tile.x !== unit.x || plan.tile.y !== unit.y)) {
    events.push({ type: 'move', unit, path: plan.tile.path });
    unit.x = plan.tile.x;
    unit.y = plan.tile.y;
  }
  if (plan.kind === 'attack' && plan.aim && plan.aim.alive) {
    events.push(...resolveAttack(state, unit, plan.aim, {}));
  } else if (plan.kind === 'ability' && plan.aim) {
    events.push(...resolveAbility(state, unit, plan.aim));
  } else {
    events.push({ type: 'wait', unit });
  }
  return events;
}
