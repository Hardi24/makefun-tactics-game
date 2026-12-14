// The frame around the fight: turn-order ribbon, unit card, damage
// forecast, battle log, buttons, and the title and victory screens.

import { VIEW_W, VIEW_H, panel, drawFigure } from './draw.js';
import { kindOf, HERO_KINDS } from './units.js';
import { currentMap } from './state.js';
import { living, groundAt } from './rules.js';
import { TERRAIN } from './maps.js';
import { tileHash } from './rng.js';

export const PANEL_X = 848;
export const PANEL_W = 404;

export function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#241a33');
  sky.addColorStop(0.55, '#3a2440');
  sky.addColorStop(1, '#1c1426');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const ex = tileHash(i, 1, 21) * VIEW_W;
    const speed = 12 + tileHash(i, 2, 21) * 26;
    const ey = VIEW_H - ((time / 1000 * speed + tileHash(i, 3, 21) * VIEW_H) % VIEW_H);
    ctx.fillStyle = 'rgba(255,' + (150 + Math.floor(tileHash(i, 4, 21) * 80)) + ',60,0.55)';
    ctx.beginPath();
    ctx.arc(ex + Math.sin(time / 900 + i) * 9, ey, 1.6 + tileHash(i, 5, 21) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // distant burning hills
  ctx.fillStyle = 'rgba(20,12,26,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  for (let x = 0; x <= VIEW_W; x += 80) {
    ctx.lineTo(x, 668 - Math.sin(x / 190) * 26 - tileHash(x, 8, 4) * 18);
  }
  ctx.lineTo(VIEW_W, 720);
  ctx.closePath();
  ctx.fill();
}

function text(ctx, str, x, y, font, color, align) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.fillText(str, x, y);
}

// The ribbon across the top: who acts next, and who already has.
export function drawTurnRibbon(ctx, state, view, time) {
  panel(ctx, 16, 10, VIEW_W - 32, 76, 'rgba(22,17,34,0.94)');
  text(ctx, 'EMBERBANNER', 32, 40, 'bold 17px Georgia, serif', '#ffd166');
  text(ctx, 'T A C T I C S', 32, 63, 'bold 13px Georgia, serif', '#ff9d5c');
  const map = currentMap(state);
  text(ctx, map.chapter + ' · ' + map.name, 196, 38, 'bold 16px Georgia, serif', '#f4ead2');
  text(ctx, 'Round ' + state.round + '   ·   Foes left: ' + living(state, 'foe').length +
    '   ·   Heroes standing: ' + living(state, 'hero').length + '/4',
    196, 62, '14px Verdana, sans-serif', '#cbbf9f');
  text(ctx, 'TURN ORDER →', 560, 30, 'bold 11px Verdana, sans-serif', '#9d8fb8');
  const alive = state.order.filter((u) => u.alive);
  const slotW = Math.min(58, 660 / Math.max(1, alive.length));
  alive.forEach((unit, i) => {
    const cx = 585 + i * slotW + slotW / 2;
    const isActive = view.active === unit && view.mode === 'play';
    const cy = isActive ? 50 : 54;
    ctx.fillStyle = isActive ? 'rgba(255,209,102,0.28)'
      : unit.side === 'hero' ? 'rgba(60,130,220,0.30)' : 'rgba(220,70,60,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, isActive ? 25 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isActive ? '#ffe27a' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = isActive ? 3 : 1.5;
    ctx.stroke();
    drawFigure(ctx, unit, cx, cy + 8, 0.52, time, { dim: unit.acted, still: true });
    const frac = unit.hp / unit.maxHp;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(cx - 16, cy + 22, 32, 4);
    ctx.fillStyle = frac > 0.5 ? '#57d95d' : frac > 0.25 ? '#ffb347' : '#ff5040';
    ctx.fillRect(cx - 16, cy + 22, 32 * frac, 4);
    if (isActive) {
      text(ctx, '▼', cx, 24, 'bold 13px Verdana, sans-serif', '#ffe27a', 'center');
    }
  });
}

export function layoutButtons(state, view) {
  const buttons = [];
  const x = PANEL_X + 18;
  const w = PANEL_W - 36;
  if (view.mode === 'title') {
    buttons.push({ id: 'start', label: '⚔  Begin the campaign  (Enter)', x: 440, y: 592, w: 400, h: 52, big: true });
    return buttons;
  }
  if (view.mode === 'mapclear') {
    buttons.push({ id: 'next', label: 'March to the next map  →', x: 440, y: 540, w: 400, h: 52, big: true });
    buttons.push({ id: 'restart', label: 'Restart campaign (R)', x: 490, y: 604, w: 300, h: 40 });
    return buttons;
  }
  if (view.mode === 'victory' || view.mode === 'defeat') {
    buttons.push({ id: 'restart', label: '↻  Play again  (R)', x: 440, y: 556, w: 400, h: 52, big: true });
    return buttons;
  }
  const active = view.active;
  const heroTurn = active && active.side === 'hero' && !view.busy && !view.paused;
  const ability = active ? kindOf(active).ability : null;
  const ready = heroTurn && ability && active.cooldown <= 0;
  buttons.push({
    id: 'ability',
    label: ability
      ? (view.armed ? '✦ ' + ability.name + ' — pick a target!' :
        '✦ ' + ability.name + (active.cooldown > 0 ? '  (ready in ' + active.cooldown + ')' : '  (Q)'))
      : '✦ No ability',
    x, y: 452, w, h: 44,
    enabled: !!ready, armed: !!view.armed,
  });
  buttons.push({
    id: 'wait', label: view.moved ? '⏭  End turn without attacking  (Space)' : '⏭  Wait here  (Space)',
    x, y: 504, w, h: 40, enabled: !!heroTurn,
  });
  const third = (w - 16) / 3;
  buttons.push({ id: 'pause', label: view.paused ? '▶ Resume' : '⏸ Pause (P)', x, y: 552, w: third, h: 38, enabled: true });
  buttons.push({ id: 'mute', label: view.muted ? '🔇 Muted (M)' : '🔊 Sound (M)', x: x + third + 8, y: 552, w: third, h: 38, enabled: true });
  buttons.push({ id: 'restart', label: '↻ Restart (R)', x: x + (third + 8) * 2, y: 552, w: third, h: 38, enabled: true });
  return buttons;
}

function drawButtons(ctx, state, view) {
  for (const b of layoutButtons(state, view)) {
    const enabled = b.enabled !== false;
    ctx.save();
    if (!enabled) ctx.globalAlpha = 0.45;
    const grad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    if (b.armed) { grad.addColorStop(0, '#b45a12'); grad.addColorStop(1, '#8a3d08'); }
    else if (b.big) { grad.addColorStop(0, '#c94f2a'); grad.addColorStop(1, '#93331a'); }
    else { grad.addColorStop(0, '#3d3358'); grad.addColorStop(1, '#2a2142'); }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = b.armed ? '#ffd166' : 'rgba(255,209,102,0.55)';
    ctx.lineWidth = b.armed ? 2.5 : 1.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + (b.big ? 7 : 5),
      (b.big ? 'bold 20px' : 'bold 14.5px') + ' Georgia, serif', '#fff3d6', 'center');
    ctx.restore();
  }
}

function statLine(ctx, label, value, x, y) {
  text(ctx, label, x, y, '13px Verdana, sans-serif', '#9d8fb8');
  text(ctx, String(value), x + 62, y, 'bold 13.5px Verdana, sans-serif', '#f4ead2');
}

// Right-hand column: whose turn, what the hovered blow would do, the log.
export function drawSidePanel(ctx, state, view, time) {
  panel(ctx, PANEL_X, 98, PANEL_W, 528);
  const shown = view.inspected || view.active;
  const x = PANEL_X + 20;
  if (shown) {
    const look = kindOf(shown);
    ctx.fillStyle = shown.side === 'hero' ? 'rgba(60,130,220,0.25)' : 'rgba(220,70,60,0.25)';
    ctx.beginPath();
    ctx.arc(x + 42, 158, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shown.side === 'hero' ? '#57c8ff' : '#ff5d4d';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawFigure(ctx, shown, x + 42, 166, 1.25, time, {});
    const isActive = view.active === shown;
    text(ctx, shown.name, x + 102, 138, 'bold 26px Georgia, serif', '#fff3d6');
    text(ctx, shown.title + (shown.side === 'hero' ? ' · your banner' : ' · ash-born'),
      x + 102, 161, '14px Verdana, sans-serif', '#cbbf9f');
    text(ctx, isActive && view.mode === 'play'
      ? (shown.side === 'hero' ? '★ YOUR TURN — click a blue tile to move' : '☠ Enemy turn…')
      : shown.acted ? 'Already acted this round' : 'Waiting in the turn order',
      x + 102, 184, 'bold 13.5px Verdana, sans-serif',
      isActive ? '#ffe27a' : '#9d8fb8');
    // health bar
    const bw = PANEL_W - 40;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, 216, bw, 20);
    const frac = shown.hp / shown.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#57d95d' : frac > 0.25 ? '#ffb347' : '#ff5040';
    ctx.fillRect(x + 2, 218, (bw - 4) * frac, 16);
    text(ctx, 'HP ' + shown.hp + ' / ' + shown.maxHp, x + bw / 2, 231,
      'bold 13px Verdana, sans-serif', '#ffffff', 'center');
    statLine(ctx, 'Attack', shown.atk, x, 262);
    statLine(ctx, 'Defence', shown.def, x + 112, 262);
    statLine(ctx, 'Move', shown.move, x + 224, 262);
    statLine(ctx, 'Range', shown.minRange === shown.maxRange
      ? shown.minRange : shown.minRange + '–' + shown.maxRange, x, 286);
    statLine(ctx, 'Speed', shown.spd, x + 112, 286);
    const ground = TERRAIN[groundAt(state, shown.x, shown.y)];
    statLine(ctx, 'Ground', ground.name, x + 224, 286);
    if (look.ability) {
      text(ctx, '✦ ' + look.ability.name +
        (shown.cooldown > 0 ? '  — ready in ' + shown.cooldown + ' turn(s)' : '  — READY'),
        x, 316, 'bold 15px Georgia, serif', shown.cooldown > 0 ? '#9d8fb8' : '#ffd166');
      text(ctx, look.ability.blurb, x, 336, '13px Verdana, sans-serif', '#cbbf9f');
    }
  }

  // forecast / hint box
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(x - 4, 348, PANEL_W - 32, 92, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.30)';
  ctx.stroke();
  if (view.preview) {
    const p = view.preview;
    text(ctx, p.title, x + 8, 374, 'bold 16px Georgia, serif', '#ffe27a');
    text(ctx, p.line1, x + 8, 398, '14.5px Verdana, sans-serif', '#f4ead2');
    text(ctx, p.line2, x + 8, 422, '14.5px Verdana, sans-serif', p.warn ? '#ff9d8a' : '#b8e6b0');
  } else {
    text(ctx, view.hintTitle || 'How a turn works', x + 8, 374, 'bold 16px Georgia, serif', '#ffe27a');
    const lines = view.hintLines || [
      '1. Click a blue tile to move (or stay).',
      '2. Click a red-ringed foe to attack it.',
      'Blue = move · red dashes = attack range',
    ];
    lines.slice(0, 3).forEach((line, i) => {
      text(ctx, line, x + 8, 398 + i * 21, '13.5px Verdana, sans-serif', '#e6dcc2');
    });
  }
  drawButtons(ctx, state, view);
}

export function drawBottomBar(ctx, state, view) {
  panel(ctx, 16, 640, VIEW_W - 32, 68, 'rgba(22,17,34,0.94)');
  const map = currentMap(state);
  text(ctx, '🎯 ' + map.objective, 34, 666, 'bold 15px Georgia, serif', '#ffd166');
  const lastLine = state.log[state.log.length - 1];
  if (lastLine) {
    text(ctx, '· ' + lastLine, 34, 690, '13.5px Verdana, sans-serif', '#e6dcc2');
  }
  text(ctx, 'Click: move / attack · Q: ability · Space: wait · Arrows+Enter: cursor · P: pause · M: mute · R: restart',
    VIEW_W - 34, 688, '12.5px Verdana, sans-serif', '#9d8fb8', 'right');
}

export function drawBanner(ctx, view) {
  if (!view.banner) return;
  const t = view.banner.t / view.banner.dur;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = 'rgba(18,12,26,0.80)';
  ctx.fillRect(0, 104, 848, 62);
  ctx.fillStyle = view.banner.color || '#ffd166';
  ctx.fillRect(0, 104, 848, 3);
  ctx.fillRect(0, 163, 848, 3);
  text(ctx, view.banner.text, 424, 146, 'bold 34px Georgia, serif',
    view.banner.color || '#ffd166', 'center');
  ctx.restore();
}

function overlayShade(ctx, alpha) {
  ctx.fillStyle = 'rgba(14,9,22,' + alpha + ')';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, state, view, time) {
  overlayShade(ctx, 0.45);
  panel(ctx, 290, 118, 700, 540, 'rgba(24,17,38,0.96)');
  text(ctx, '🔥 EMBERBANNER TACTICS 🔥', 640, 186, 'bold 44px Georgia, serif', '#ffd166', 'center');
  text(ctx, 'Four heroes. Three burning maps. One banner to keep standing.',
    640, 220, 'italic 17px Georgia, serif', '#f4ead2', 'center');
  text(ctx, '🎯 GOAL — Defeat every ash-born foe on each map. If all four heroes fall, the banner falls.',
    640, 256, 'bold 14.5px Verdana, sans-serif', '#ffe27a', 'center');
  // hero roster
  const kinds = Object.keys(HERO_KINDS);
  kinds.forEach((kind, i) => {
    const cx = 395 + i * 165;
    const fake = { kind, side: 'hero', x: i, y: 0, hp: 1, maxHp: 1 };
    ctx.fillStyle = 'rgba(60,130,220,0.20)';
    ctx.beginPath();
    ctx.arc(cx, 322, 40, 0, Math.PI * 2);
    ctx.fill();
    drawFigure(ctx, fake, cx, 330, 1.15, time, {});
    const info = HERO_KINDS[kind];
    text(ctx, info.heroName, cx, 382, 'bold 16px Georgia, serif', '#fff3d6', 'center');
    text(ctx, info.title, cx, 401, '12.5px Verdana, sans-serif', '#cbbf9f', 'center');
    text(ctx, '✦ ' + info.ability.name, cx, 419, '12px Verdana, sans-serif', '#ffd166', 'center');
  });
  const lines = [
    '🖱  Click a blue tile to move, then click a red-ringed foe to attack.',
    '⌨  Q ability · Space wait · Arrows + Enter cursor · P pause · M mute · R restart',
    '🌲 Thornwood & ruins give cover · ▲ high ground hits harder and shoots farther',
    '🛡  A defender who survives strikes back — check the forecast before you commit!',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 640, 458 + i * 27, '14.5px Verdana, sans-serif', '#e6dcc2', 'center');
  });
  drawButtons(ctx, state, view);
}

export function drawEndScreen(ctx, state, view, time) {
  const won = view.mode === 'victory' || view.mode === 'mapclear';
  overlayShade(ctx, 0.5);
  panel(ctx, 340, 150, 600, 500, 'rgba(24,17,38,0.96)');
  const title = view.mode === 'victory' ? '🏆 VICTORY!' :
    view.mode === 'mapclear' ? '⚔ VICTORY — MAP CLEARED!' : '💀 THE BANNER FALLS';
  text(ctx, title, 640, 228, 'bold 35px Georgia, serif', won ? '#ffd166' : '#ff8a7a', 'center');
  const map = currentMap(state);
  const sub = view.mode === 'victory'
    ? 'The Warden of Ash is broken. The burning ends.'
    : view.mode === 'mapclear'
      ? map.name + ' is clear. Your heroes mend and grow stronger (+4 HP, +1 attack).'
      : 'The ash-born overrun ' + map.name + '. Raise the banner and try again.';
  text(ctx, sub, 640, 264, 'italic 16px Georgia, serif', '#f4ead2', 'center');
  // surviving heroes on parade
  const heroes = state.units.filter((u) => u.side === 'hero');
  heroes.forEach((hero, i) => {
    const cx = 460 + i * 122;
    ctx.fillStyle = hero.alive ? 'rgba(87,217,93,0.18)' : 'rgba(120,120,130,0.18)';
    ctx.beginPath();
    ctx.arc(cx, 336, 38, 0, Math.PI * 2);
    ctx.fill();
    drawFigure(ctx, hero, cx, 344, 1.1, time, { dim: !hero.alive });
    text(ctx, hero.name, cx, 392, 'bold 15px Georgia, serif', '#fff3d6', 'center');
    text(ctx, hero.alive ? 'HP ' + hero.hp + '/' + hero.maxHp : 'fallen',
      cx, 411, '12.5px Verdana, sans-serif', hero.alive ? '#b8e6b0' : '#ff9d8a', 'center');
  });
  const stats = [
    'Maps cleared: ' + (state.mapIndex + (won ? 1 : 0)) + ' of 3',
    'Rounds fought on this map: ' + state.round,
    'Foes felled in the campaign: ' + state.foesFelled,
    'Heroes fallen: ' + state.heroesFallen,
  ];
  stats.forEach((line, i) => {
    text(ctx, line, 640, 448 + i * 24, '15px Verdana, sans-serif', '#e6dcc2', 'center');
  });
  drawButtons(ctx, state, view);
}

export function drawPause(ctx) {
  overlayShade(ctx, 0.55);
  panel(ctx, 490, 280, 300, 160, 'rgba(24,17,38,0.97)');
  text(ctx, '⏸ PAUSED', 640, 345, 'bold 36px Georgia, serif', '#ffd166', 'center');
  text(ctx, 'Press P or click Resume to continue.', 640, 385,
    '14px Verdana, sans-serif', '#e6dcc2', 'center');
}
