// Deterministic screenshot scenes. Each one is reached by actually playing
// the game with the autopilot under a fixed seed, then freezing the frame,
// so every picture shows a real position the rules produced.

import { activeUnit, endTurn, describeEvents, currentMap } from './state.js';
import {
  chooseAction, performAction, reachableTiles, foesInReach, ringTiles,
  forecast, abilityAim, abilityReady, blastVictims, resolveAbility,
  resolveAttack, manhattan, living,
} from './rules.js';
import { tileCenter } from './draw.js';
import { kindOf } from './units.js';

function playOneTurn(state) {
  const unit = activeUnit(state);
  if (!unit) { endTurn(state); return null; }
  const plan = chooseAction(state, unit);
  const events = performAction(state, unit, plan);
  describeEvents(state, events);
  endTurn(state);
  return unit;
}

function showSelection(state, view, unit) {
  view.active = unit;
  view.inspected = unit;
  view.walk = reachableTiles(state, unit);
  view.rangeTiles = ringTiles(state, unit, unit.x, unit.y);
  view.targets = foesInReach(state, unit, unit.x, unit.y);
  view.moved = false;
  view.armed = false;
  const foe = view.targets[0];
  if (foe) {
    view.cursor = { x: foe.x, y: foe.y };
    const odds = forecast(state, unit, foe, {});
    view.preview = {
      title: '⚔ ' + unit.name + ' → ' + foe.name,
      line1: odds.hit + '% to hit · damage ' + odds.low + '–' + odds.high +
        (odds.cover ? ' (cover −' + odds.cover + '%)' : ''),
      line2: odds.counter
        ? '⚠ Counter: ' + odds.counter.hit + '% for ' + odds.counter.damage + ' damage'
        : '✓ No counterattack — safe shot',
      warn: !!odds.counter,
    };
  }
}

function floatersFrom(events, view) {
  for (const ev of events) {
    if (ev.type === 'hit') {
      const c = tileCenter(ev.to.x, ev.to.y);
      view.floaters.push({
        x: c.x, y: c.y - 52, text: '-' + ev.amount, color: '#ffdf6b',
        t: 260, dur: 1300, size: 30,
      });
    } else if (ev.type === 'miss') {
      const c = tileCenter(ev.to.x, ev.to.y);
      view.floaters.push({
        x: c.x, y: c.y - 52, text: 'MISS', color: '#cfd8e6',
        t: 260, dur: 1300, size: 24,
      });
    } else if (ev.type === 'fall') {
      const c = tileCenter(ev.unit.x, ev.unit.y);
      view.floaters.push({
        x: c.x, y: c.y - 84, text: 'FELLED!', color: '#ff8a5c',
        t: 260, dur: 1400, size: 26,
      });
      view.fx.push({ kind: 'puff', x: c.x, y: c.y, t: 200, dur: 900 });
    } else if (ev.type === 'heal') {
      const c = tileCenter(ev.to.x, ev.to.y);
      view.floaters.push({
        x: c.x, y: c.y - 52, text: '+' + ev.amount, color: '#8cffaa',
        t: 260, dur: 1300, size: 28,
      });
      view.fx.push({ kind: 'heal', x: c.x, y: c.y, t: 220, dur: 900 });
    }
  }
}

export function setupShot(state, view, name) {
  view.fx = [];
  view.floaters = [];
  view.positions = new Map();
  view.banner = null;
  view.preview = null;
  view.busy = false;
  view.paused = false;

  if (name === '1-start') {
    state.phase = 'title';
    view.mode = 'title';
    const first = activeUnit(state);
    showSelection(state, view, first);
    view.hintTitle = 'The banner awaits';
    view.hintLines = ['Four heroes against the ash-born.', 'Three maps. One banner.', 'Click Begin to march.'];
    return;
  }

  state.phase = 'play';
  view.mode = 'play';

  if (name === '2-move') {
    // Play forward until a hero opens a turn already able to strike,
    // with blue move tiles and red range both on show.
    for (let step = 0; step < 80; step++) {
      const unit = activeUnit(state);
      if (!unit) { endTurn(state); continue; }
      if (unit.side === 'hero' && state.round >= 2 &&
          foesInReach(state, unit, unit.x, unit.y).length > 0 &&
          living(state, 'foe').length >= 3) {
        showSelection(state, view, unit);
        view.hintTitle = 'Blue = move · red = attack range';
        view.hintLines = [
          'Click a blue tile to move ' + unit.name + '.',
          'The forecast shows hit, damage, counter.',
          'Turn order runs across the top.',
        ];
        return;
      }
      playOneTurn(state);
      if (state.phase !== 'play') break;
    }
    const unit = activeUnit(state) || living(state, 'hero')[0];
    showSelection(state, view, unit);
    return;
  }

  if (name === '3-combat') {
    // Hunt for the most dramatic legal blow: a fireball over a cluster
    // first, then any ability, then a plain attack.
    for (let step = 0; step < 120; step++) {
      const unit = activeUnit(state);
      if (!unit) { endTurn(state); continue; }
      if (unit.side === 'hero') {
        const ability = kindOf(unit).ability;
        const walk = reachableTiles(state, unit);
        if (ability && ability.kind === 'blast' && abilityReady(unit)) {
          for (const tile of walk.values()) {
            const aim = abilityAim(state, unit, tile.x, tile.y);
            for (const spot of aim.tiles) {
              if (blastVictims(state, unit, spot.x, spot.y).length >= 2) {
                unit.x = tile.x; unit.y = tile.y;
                const events = resolveAbility(state, unit, spot);
                describeEvents(state, events);
                const c = tileCenter(spot.x, spot.y);
                view.fx.push({ kind: 'blast', x: c.x, y: c.y, t: 300, dur: 750 });
                floatersFrom(events, view);
                view.shake = 0.7;
                showSelection(state, view, unit);
                view.walk = null;
                view.banner = { text: '🔥 ' + unit.name + ' casts Fireball!', t: 300, dur: 1600, color: '#ffb347' };
                view.preview = {
                  title: '🔥 Fireball',
                  line1: 'Bursts over a 3×3 patch — every foe inside burns.',
                  line2: 'Cooldown 3 turns. Positioning is everything.',
                  warn: false,
                };
                return;
              }
            }
          }
        }
        // Or walk into striking distance and loose a plain attack.
        let strikeTile = null;
        let strikeFoe = null;
        if (step > 8 && living(state, 'foe').length >= 3 &&
            (unit.kind !== 'dawnmender' || step > 22)) {
          for (const tile of walk.values()) {
            const inReach = foesInReach(state, unit, tile.x, tile.y);
            if (inReach.length) { strikeTile = tile; strikeFoe = inReach[0]; break; }
          }
        }
        if (strikeFoe) {
          unit.x = strikeTile.x;
          unit.y = strikeTile.y;
          const foe = strikeFoe;
          const events = resolveAttack(state, unit, foe, {});
          describeEvents(state, events);
          const from = tileCenter(unit.x, unit.y);
          const to = tileCenter(foe.x, foe.y);
          if (unit.maxRange > 1) {
            view.fx.push({
              kind: 'projectile', x: from.x, y: from.y - 20,
              x2: to.x, y2: to.y - 20, t: 190, dur: 380,
              color: unit.kind === 'embermage' ? '#ff8c42' : '#ffe27a', r: 7,
            });
          } else {
            view.fx.push({ kind: 'slash', x: to.x, y: to.y - 10, t: 160, dur: 420 });
          }
          floatersFrom(events, view);
          showSelection(state, view, unit);
          view.walk = null;
          view.banner = { text: '⚔ ' + unit.name + ' strikes ' + foe.name + '!', t: 300, dur: 1600, color: '#ffe27a' };
          return;
        }
      }
      playOneTurn(state);
      if (state.phase !== 'play') break;
    }
    return;
  }

  if (name === '4-victory') {
    // The autopilot fights the whole first map out to its real ending.
    for (let step = 0; step < 300 && state.phase === 'play'; step++) {
      playOneTurn(state);
    }
    view.mode = state.phase === 'defeat' ? 'defeat' : 'mapclear';
    view.active = living(state, 'hero')[0] || null;
    view.inspected = view.active;
    view.walk = null;
    view.rangeTiles = null;
    view.targets = [];
    view.cursor = null;
    view.hintTitle = currentMap(state).name;
    view.hintLines = ['The map is clear.', 'Heroes mend between maps.', 'Two maps remain.'];
    return;
  }
}

export { manhattan };
