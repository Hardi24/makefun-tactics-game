// Emberbanner Tactics — boot, turn flow, animation, and the glue between
// the rules, the painting, and the player's hands.

import { createCampaign, activeUnit, endTurn, advanceCampaign, describeEvents, pushLog } from './state.js';
import {
  reachableTiles, foesInReach, ringTiles, forecast, abilityAim, abilityReady,
  resolveAttack, resolveAbility, chooseAction, groundAt, unitAt, tileKey,
  blastVictims, manhattan,
} from './rules.js';
import { kindOf } from './units.js';
import { TERRAIN } from './maps.js';
import { drawBoard, tileCenter, tileAtPixel, VIEW_W, VIEW_H } from './draw.js';
import {
  drawBackdrop, drawTurnRibbon, drawSidePanel, drawBottomBar, drawBanner,
  drawTitle, drawEndScreen, drawPause, layoutButtons,
} from './ui.js';
import { attachInput } from './input.js';
import { wakeAudio, toggleMute, isMuted, sfx } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed')) || 20261214;

let state = createCampaign(seed);
const view = {
  mode: 'title',
  active: null,
  inspected: null,
  walk: null,
  rangeTiles: null,
  targets: [],
  cursor: null,
  pathPreview: null,
  blastPreview: null,
  preview: null,
  hintTitle: null,
  hintLines: null,
  armed: false,
  moved: false,
  busy: false,
  paused: false,
  muted: false,
  fx: [],
  floaters: [],
  positions: new Map(),
  banner: null,
  shake: 0,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function banner(text, color) {
  view.banner = { text, color: color || '#ffe27a', t: 0, dur: 1500 };
}

function refreshSelection() {
  const unit = activeUnit(state);
  view.active = unit;
  view.inspected = unit;
  view.armed = false;
  view.preview = null;
  view.blastPreview = null;
  view.pathPreview = null;
  if (!unit || state.phase !== 'play' || unit.side !== 'hero') {
    view.walk = null;
    view.rangeTiles = null;
    view.targets = [];
    return;
  }
  view.walk = view.moved
    ? new Map([[tileKey(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]])
    : reachableTiles(state, unit);
  view.rangeTiles = ringTiles(state, unit, unit.x, unit.y);
  view.targets = foesInReach(state, unit, unit.x, unit.y);
}

function armAbility() {
  const unit = view.active;
  if (!unit || unit.side !== 'hero' || view.busy) return;
  if (!abilityReady(unit)) { sfx.denied(); return; }
  view.armed = true;
  const aim = abilityAim(state, unit, unit.x, unit.y);
  view.rangeTiles = aim.tiles;
  view.targets = aim.targets;
  view.preview = null;
  sfx.select();
}

function disarm() {
  view.armed = false;
  view.blastPreview = null;
  refreshSelectionKeepMoved();
}

function refreshSelectionKeepMoved() {
  const wasMoved = view.moved;
  refreshSelection();
  view.moved = wasMoved;
  if (wasMoved && view.active) {
    view.walk = new Map([[tileKey(view.active.x, view.active.y),
      { x: view.active.x, y: view.active.y, cost: 0, path: [{ x: view.active.x, y: view.active.y }] }]]);
  }
}

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  view.busy = true;
  for (let i = 1; i < path.length; i++) {
    const from = tileCenter(path[i - 1].x, path[i - 1].y);
    const to = tileCenter(path[i].x, path[i].y);
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      view.positions.set(unit.id, {
        x: from.x + (to.x - from.x) * (s / steps),
        y: from.y + (to.y - from.y) * (s / steps) - Math.sin((s / steps) * Math.PI) * 7,
      });
      await sleep(16);
    }
    sfx.step();
  }
  view.positions.delete(unit.id);
  view.busy = false;
}

function spawnEventFx(events) {
  for (const ev of events) {
    if (ev.type === 'hit') {
      const c = tileCenter(ev.to.x, ev.to.y);
      view.floaters.push({
        x: c.x, y: c.y - 54, text: '-' + ev.amount,
        color: ev.label === 'counter' ? '#ffb3a0' : '#ffdf6b',
        t: 0, dur: 1250, size: 29,
      });
      sfx.hurt();
    } else if (ev.type === 'miss') {
      const c = tileCenter(ev.to.x, ev.to.y);
      view.floaters.push({
        x: c.x, y: c.y - 54, text: 'MISS', color: '#cfd8e6',
        t: 0, dur: 1250, size: 23,
      });
      view.floaters.push({
        x: c.x, y: c.y - 28, text: ev.reason, color: '#a8c8e8',
        t: 0, dur: 1250, size: 15,
      });
      sfx.miss();
    } else if (ev.type === 'fall') {
      const c = tileCenter(ev.unit.x, ev.unit.y);
      view.fx.push({ kind: 'puff', x: c.x, y: c.y, t: 0, dur: 900 });
      view.floaters.push({
        x: c.x, y: c.y - 86, text: 'FELLED!', color: '#ff8a5c',
        t: 0, dur: 1400, size: 25,
      });
      sfx.fall();
    } else if (ev.type === 'heal') {
      const c = tileCenter(ev.to.x, ev.to.y);
      view.fx.push({ kind: 'heal', x: c.x, y: c.y, t: 0, dur: 950 });
      view.floaters.push({
        x: c.x, y: c.y - 54, text: '+' + ev.amount, color: '#8cffaa',
        t: 0, dur: 1250, size: 28,
      });
      sfx.heal();
    } else if (ev.type === 'blast') {
      const c = tileCenter(ev.x, ev.y);
      view.fx.push({ kind: 'blast', x: c.x, y: c.y, t: 0, dur: 750 });
      view.shake = 1;
      sfx.blast();
    }
  }
}

async function animateAttack(unit, target, events, abilityName) {
  view.busy = true;
  const from = tileCenter(unit.x, unit.y);
  const to = target && target.x !== undefined ? tileCenter(target.x, target.y) : from;
  const ability = kindOf(unit).ability;
  if (abilityName && ability && ability.kind === 'spin') {
    view.fx.push({ kind: 'spin', x: from.x, y: from.y, t: 0, dur: 620 });
    sfx.slash();
    await sleep(300);
  } else if (abilityName && ability && ability.kind === 'mend') {
    sfx.heal();
    await sleep(160);
  } else if (unit.maxRange > 1 || (abilityName && ability && ability.kind === 'pierce')) {
    view.fx.push({
      kind: 'projectile', x: from.x, y: from.y - 22, x2: to.x, y2: to.y - 22,
      t: 0, dur: 340,
      color: unit.kind === 'embermage' || unit.kind === 'hexer' ? '#ff8c42'
        : unit.kind === 'dawnmender' ? '#ffe9a8' : '#ffe27a',
      r: abilityName ? 8 : 6,
    });
    if (unit.kind === 'thornbow') sfx.bow(); else sfx.spell();
    await sleep(330);
  } else {
    // a lunge toward the foe and back
    const dx = Math.sign(to.x - from.x) * 20;
    const dy = Math.sign(to.y - from.y) * 14;
    view.positions.set(unit.id, { x: from.x + dx, y: from.y + dy });
    view.fx.push({ kind: 'slash', x: to.x, y: to.y - 10, t: 0, dur: 420 });
    sfx.slash();
    await sleep(240);
    view.positions.delete(unit.id);
  }
  spawnEventFx(events);
  await sleep(520);
  view.busy = false;
}

async function finishTurn() {
  view.armed = false;
  view.moved = false;
  view.walk = null;
  view.rangeTiles = null;
  view.targets = [];
  view.preview = null;
  const result = endTurn(state);
  if (result === 'over' || state.phase !== 'play') {
    view.mode = state.phase;
    view.active = null;
    if (state.phase === 'victory' || state.phase === 'mapclear') sfx.victory();
    else sfx.defeat();
    return;
  }
  if (result === 'round') banner('Round ' + state.round, '#cbbf9f');
  await runEnemyTurns();
  const unit = activeUnit(state);
  if (unit && unit.side === 'hero' && state.phase === 'play') {
    banner(unit.name + "'s turn", '#ffe27a');
    sfx.turn();
  }
  refreshSelection();
}

async function runEnemyTurns() {
  let unit = activeUnit(state);
  while (unit && unit.side === 'foe' && state.phase === 'play') {
    view.active = unit;
    view.inspected = unit;
    view.walk = null;
    view.rangeTiles = ringTiles(state, unit, unit.x, unit.y);
    view.targets = [];
    await sleep(420);
    const plan = chooseAction(state, unit);
    if (plan.tile && (plan.tile.x !== unit.x || plan.tile.y !== unit.y)) {
      await animateMove(unit, plan.tile.path);
      unit.x = plan.tile.x;
      unit.y = plan.tile.y;
    }
    if (plan.kind === 'attack' && plan.aim && plan.aim.alive) {
      const events = resolveAttack(state, unit, plan.aim, {});
      describeEvents(state, events);
      await animateAttack(unit, plan.aim, events, null);
    } else if (plan.kind === 'ability' && plan.aim) {
      const events = resolveAbility(state, unit, plan.aim);
      describeEvents(state, events);
      banner(unit.name + ' uses ' + kindOf(unit).ability.name + '!', '#ff9d8a');
      await animateAttack(unit, plan.aim, events, kindOf(unit).ability.name);
    } else {
      pushLog(state, unit.name + ' prowls closer.');
      await sleep(260);
    }
    const result = endTurn(state);
    if (result === 'over' || state.phase !== 'play') {
      view.mode = state.phase;
      if (state.phase === 'victory' || state.phase === 'mapclear') sfx.victory();
      else sfx.defeat();
      return;
    }
    if (result === 'round') banner('Round ' + state.round, '#cbbf9f');
    unit = activeUnit(state);
  }
}

async function playerMoveTo(tile) {
  const unit = view.active;
  const entry = view.walk && view.walk.get(tileKey(tile.x, tile.y));
  if (!entry || view.moved) return false;
  view.walk = null;
  view.rangeTiles = null;
  view.targets = [];
  await animateMove(unit, entry.path);
  unit.x = tile.x;
  unit.y = tile.y;
  view.moved = true;
  refreshSelectionKeepMoved();
  return true;
}

async function playerAttack(foe) {
  const unit = view.active;
  view.walk = null;
  view.rangeTiles = null;
  view.targets = [];
  const events = resolveAttack(state, unit, foe, {});
  describeEvents(state, events);
  await animateAttack(unit, foe, events, null);
  await finishTurn();
}

async function playerAbility(aim) {
  const unit = view.active;
  const ability = kindOf(unit).ability;
  view.armed = false;
  view.walk = null;
  view.rangeTiles = null;
  view.targets = [];
  view.blastPreview = null;
  const events = resolveAbility(state, unit, aim);
  describeEvents(state, events);
  banner(unit.name + ' uses ' + ability.name + '!', '#ffd166');
  await animateAttack(unit, aim, events, ability.name);
  await finishTurn();
}

function startCampaign() {
  state.phase = 'play';
  view.mode = 'play';
  view.moved = false;
  banner(state.log[0].split(' — ')[0] + ' — Round 1', '#ffd166');
  refreshSelection();
  if (view.active && view.active.side === 'foe') {
    runEnemyTurns().then(() => refreshSelection());
  }
}

function restartCampaign() {
  state = createCampaign(seed + Math.floor(Math.random() * 100000));
  view.mode = 'title';
  view.fx = [];
  view.floaters = [];
  view.moved = false;
  view.armed = false;
  view.paused = false;
  view.banner = null;
  refreshSelection();
}

function nextMap() {
  advanceCampaign(state);
  view.mode = 'play';
  view.moved = false;
  banner(state.log[0].split(' — ')[0] + ' — Round 1', '#ffd166');
  refreshSelection();
  if (view.active && view.active.side === 'foe') {
    runEnemyTurns().then(() => refreshSelection());
  }
}

function buttonAt(px, py) {
  for (const b of layoutButtons(state, view)) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
  }
  return null;
}

async function handleButton(id) {
  wakeAudio();
  if (id === 'start') { sfx.select(); startCampaign(); }
  else if (id === 'next') { sfx.select(); nextMap(); }
  else if (id === 'restart') { sfx.select(); restartCampaign(); }
  else if (id === 'pause') { view.paused = !view.paused; sfx.select(); }
  else if (id === 'mute') { view.muted = toggleMute(); }
  else if (id === 'ability') {
    if (view.armed) disarm(); else armAbility();
  } else if (id === 'wait') {
    if (view.active && view.active.side === 'hero' && !view.busy && !view.paused) {
      pushLog(state, view.active.name + ' waits.');
      await finishTurn();
    }
  }
}

async function onClick(px, py) {
  wakeAudio();
  const button = buttonAt(px, py);
  if (button) { await handleButton(button.id); return; }
  if (view.mode !== 'play' || view.busy || view.paused) return;
  const tile = tileAtPixel(px, py);
  if (!tile) return;
  view.cursor = tile;
  const unit = view.active;
  if (!unit || unit.side !== 'hero') return;
  const occupant = unitAt(state, tile.x, tile.y);

  if (view.armed) {
    const ability = kindOf(unit).ability;
    if (ability.kind === 'blast') {
      const d = manhattan(unit.x, unit.y, tile.x, tile.y);
      if (d >= 2 && d <= 4) { await playerAbility(tile); return; }
      sfx.denied();
      return;
    }
    if (occupant && view.targets.includes(occupant)) {
      await playerAbility(occupant);
      return;
    }
    if (ability.kind === 'spin' && occupant === unit) {
      await playerAbility(unit);
      return;
    }
    sfx.denied();
    return;
  }

  if (occupant && occupant.side === 'foe' && view.targets.includes(occupant)) {
    await playerAttack(occupant);
    return;
  }
  if (!view.moved && view.walk && view.walk.has(tileKey(tile.x, tile.y)) &&
      !(tile.x === unit.x && tile.y === unit.y)) {
    sfx.select();
    await playerMoveTo(tile);
    return;
  }
  if (occupant) {
    view.inspected = occupant;
    sfx.select();
  }
}

function onHover(px, py) {
  if (px < 0) {
    view.cursor = null;
    view.pathPreview = null;
    view.blastPreview = null;
    return;
  }
  const tile = tileAtPixel(px, py);
  view.cursor = tile;
  view.pathPreview = null;
  view.blastPreview = null;
  if (!tile || view.mode !== 'play') return;
  const occupant = unitAt(state, tile.x, tile.y);
  const unit = view.active;
  if (occupant && !view.busy) view.inspected = occupant;
  else if (unit) view.inspected = unit;

  if (view.armed && unit) {
    const ability = kindOf(unit).ability;
    if (ability.kind === 'blast') {
      const d = manhattan(unit.x, unit.y, tile.x, tile.y);
      if (d >= 2 && d <= 4) {
        view.blastPreview = tile;
        const victims = blastVictims(state, unit, tile.x, tile.y);
        view.preview = {
          title: '🔥 Fireball here?',
          line1: victims.length
            ? 'Catches ' + victims.map((v) => v.name).join(', ') + '.'
            : 'No foe in the burst — wasted fire.',
          line2: 'Click to cast · Q or Esc to cancel.',
          warn: victims.length === 0,
        };
        return;
      }
    } else if (occupant && view.targets.includes(occupant)) {
      if (ability.kind === 'mend') {
        view.preview = {
          title: '✦ Mend ' + occupant.name,
          line1: 'Restores ' + Math.min(14, occupant.maxHp - occupant.hp) + ' HP.',
          line2: 'Click to mend.',
          warn: false,
        };
      } else {
        const odds = forecast(state, unit, occupant,
          ability.kind === 'pierce' ? { ignoreCover: true, extra: 5 } : { extra: -2 });
        view.preview = {
          title: '✦ ' + ability.name + ' → ' + occupant.name,
          line1: odds.hit + '% to hit · damage ' + odds.low + '–' + odds.high,
          line2: 'Click to unleash it.',
          warn: false,
        };
      }
      return;
    }
  }

  if (occupant && occupant.side === 'foe' && unit && unit.side === 'hero' &&
      view.targets.includes(occupant) && !view.armed) {
    const odds = forecast(state, unit, occupant, {});
    view.preview = {
      title: '⚔ ' + unit.name + ' → ' + occupant.name,
      line1: odds.hit + '% to hit · damage ' + odds.low + '–' + odds.high +
        (odds.cover ? ' (cover −' + odds.cover + '%)' : ''),
      line2: odds.counter
        ? '⚠ Counter: ' + odds.counter.hit + '% for ' + odds.counter.damage + ' damage'
        : '✓ No counterattack — safe shot',
      warn: !!odds.counter,
    };
    return;
  }

  if (!view.moved && view.walk && view.walk.has(tileKey(tile.x, tile.y))) {
    const entry = view.walk.get(tileKey(tile.x, tile.y));
    view.pathPreview = entry.path;
    const ground = TERRAIN[groundAt(state, tile.x, tile.y)];
    const fromHere = foesInReach(state, unit, tile.x, tile.y);
    view.preview = {
      title: '👣 Move to ' + ground.name,
      line1: ground.note,
      line2: fromHere.length
        ? '⚔ From here you can strike ' + fromHere.map((f) => f.name).join(', ') + '.'
        : 'No foe in reach from there.',
      warn: false,
    };
    return;
  }

  const ground = TERRAIN[groundAt(state, tile.x, tile.y)];
  view.preview = {
    title: ground.name,
    line1: ground.note,
    line2: occupant ? occupant.name + ' stands here.' : 'Empty ground.',
    warn: false,
  };
}

async function onKey(key) {
  wakeAudio();
  const k = key.toLowerCase();
  if (k === 'm') { view.muted = toggleMute(); return; }
  if (k === 'r' && view.mode !== 'title') { restartCampaign(); return; }
  if (view.mode === 'title' && (key === 'Enter' || key === ' ')) { startCampaign(); return; }
  if (view.mode === 'mapclear' && key === 'Enter') { nextMap(); return; }
  if ((view.mode === 'victory' || view.mode === 'defeat') && key === 'Enter') {
    restartCampaign();
    return;
  }
  if (k === 'p' || key === 'Escape') {
    if (view.armed && key === 'Escape') { disarm(); return; }
    if (view.mode === 'play') view.paused = !view.paused;
    return;
  }
  if (view.mode !== 'play' || view.busy || view.paused) return;
  if (!view.cursor) view.cursor = view.active ? { x: view.active.x, y: view.active.y } : { x: 0, y: 0 };
  const moves = {
    arrowup: [0, -1], w: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0],
    arrowright: [1, 0], d: [1, 0],
  };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    view.cursor = {
      x: Math.max(0, Math.min(11, view.cursor.x + dx)),
      y: Math.max(0, Math.min(7, view.cursor.y + dy)),
    };
    const c = tileCenter(view.cursor.x, view.cursor.y);
    onHover(c.x, c.y);
    return;
  }
  if (key === 'Enter' && view.cursor) {
    const c = tileCenter(view.cursor.x, view.cursor.y);
    await onClick(c.x, c.y);
    return;
  }
  if (k === 'q') {
    if (view.armed) disarm(); else armAbility();
    return;
  }
  if (key === ' ' && view.active && view.active.side === 'hero') {
    pushLog(state, view.active.name + ' waits.');
    await finishTurn();
  }
}

attachInput(canvas, { onClick, onHover, onKey });

if (shotName) {
  setupShot(state, view, shotName);
} else {
  refreshSelection();
}

let last = performance.now();
function frame(now) {
  const dt = shotName ? 0 : Math.min(50, now - last);
  last = now;
  const time = shotName ? 1200 : now;
  if (!view.paused) {
    for (const fx of view.fx) fx.t += dt;
    view.fx = view.fx.filter((fx) => fx.t < fx.dur);
    for (const fl of view.floaters) fl.t += dt;
    view.floaters = view.floaters.filter((fl) => fl.t < fl.dur);
    if (view.banner) {
      view.banner.t += dt;
      if (view.banner.t >= view.banner.dur) view.banner = null;
    }
    view.shake = Math.max(0, view.shake - dt / 420);
  }
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawBackdrop(ctx, time);
  drawBoard(ctx, state, view, time);
  drawTurnRibbon(ctx, state, view, time);
  drawSidePanel(ctx, state, view, time);
  drawBottomBar(ctx, state, view);
  drawBanner(ctx, view);
  if (view.mode === 'title') drawTitle(ctx, state, view, time);
  if (view.mode === 'mapclear' || view.mode === 'victory' || view.mode === 'defeat') {
    drawEndScreen(ctx, state, view, time);
  }
  if (view.paused) drawPause(ctx);
  if (shotName) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated playtests; harmless in normal play.
window.__emberbanner = {
  get state() { return state; },
  view,
  start: startCampaign,
  clickTile(x, y) {
    const c = tileCenter(x, y);
    return onClick(c.x, c.y);
  },
  clickButton(id) { return handleButton(id); },
  key: onKey,
  active: () => activeUnit(state),
};
