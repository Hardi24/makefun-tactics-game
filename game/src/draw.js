// Painting the battlefield: ground, overlays, little banner-bearers with
// distinct silhouettes, and the sparks and numbers that fly off them.
// Everything is drawn with paths; there are no image files in this game.

import { BOARD_W, BOARD_H } from './maps.js';
import { kindOf } from './units.js';
import { tileHash } from './rng.js';
import { groundAt, tileKey } from './rules.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BOARD_X = 28;
export const BOARD_Y = 98;
export const TILE = 66;

export function tileCenter(x, y) {
  return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
}

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill || 'rgba(24,20,32,0.92)';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 12);
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

const GRASS = ['#7fae4c', '#74a244', '#86b554', '#6f9c40'];

function drawGroundTile(ctx, state, x, y, time) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const ground = groundAt(state, x, y);
  const shade = GRASS[Math.floor(tileHash(x, y, 1) * GRASS.length)];
  ctx.fillStyle = ground === 'w' ? '#2e6f9e' : shade;
  ctx.fillRect(px, py, TILE, TILE);
  if (ground !== 'w') {
    ctx.fillStyle = 'rgba(255,255,240,0.10)';
    for (let i = 0; i < 5; i++) {
      const gx = px + 6 + tileHash(x, y, 10 + i) * (TILE - 12);
      const gy = py + 6 + tileHash(x, y, 30 + i) * (TILE - 12);
      ctx.fillRect(gx, gy, 2, 5);
    }
  }
  if (ground === 'w') {
    ctx.strokeStyle = 'rgba(190,230,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 20;
      const drift = Math.sin(time / 700 + x * 1.7 + i * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + drift, wy);
      ctx.quadraticCurveTo(px + TILE / 2 + drift, wy - 5, px + TILE - 8 + drift, wy);
      ctx.stroke();
    }
  } else if (ground === 'b') {
    ctx.fillStyle = '#9a6b3f';
    ctx.fillRect(px + 3, py, TILE - 6, TILE);
    ctx.fillStyle = '#b07f4a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 5, py + 4 + i * 16, TILE - 10, 11);
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(px + 3, py, 5, TILE);
    ctx.fillRect(px + TILE - 8, py, 5, TILE);
  } else if (ground === 'h') {
    ctx.fillStyle = 'rgba(214,178,106,0.85)';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE - 8);
    ctx.lineTo(px + TILE / 2, py + 12);
    ctx.lineTo(px + TILE - 6, py + TILE - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 9, py + 26);
    ctx.lineTo(px + TILE / 2, py + 12);
    ctx.lineTo(px + TILE / 2 + 9, py + 26);
    ctx.lineTo(px + TILE / 2, py + 21);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a5a1e';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲', px + TILE / 2, py + TILE - 12);
  } else if (ground === 'r') {
    ctx.fillStyle = 'rgba(160,152,140,0.5)';
    ctx.fillRect(px + 4, py + TILE - 16, TILE - 8, 10);
    const pillars = [[12, 34], [30, 46], [48, 28]];
    for (const [ox, tall] of pillars) {
      ctx.fillStyle = '#cfc8b8';
      ctx.fillRect(px + ox, py + TILE - 12 - tall, 9, tall);
      ctx.fillStyle = '#a89f8c';
      ctx.fillRect(px + ox - 2, py + TILE - 16 - tall, 13, 5);
      ctx.fillStyle = 'rgba(90,84,70,0.6)';
      ctx.fillRect(px + ox + 6, py + TILE - 12 - tall, 3, tall);
    }
  } else if (ground === 'f') {
    const trees = [[20, 44, 30], [44, 50, 36], [33, 30, 24]];
    for (const [ox, base, tall] of trees) {
      ctx.fillStyle = '#6e4a26';
      ctx.fillRect(px + ox - 2, py + base - 6, 5, 10);
      ctx.fillStyle = '#2e6b34';
      ctx.beginPath();
      ctx.moveTo(px + ox - tall / 2, py + base - 4);
      ctx.lineTo(px + ox, py + base - tall);
      ctx.lineTo(px + ox + tall / 2, py + base - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3c8a44';
      ctx.beginPath();
      ctx.moveTo(px + ox - tall / 3, py + base - tall * 0.45);
      ctx.lineTo(px + ox, py + base - tall);
      ctx.lineTo(px + ox + tall / 3, py + base - tall * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,40,20,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawOverlays(ctx, state, view, time) {
  if (view.walk) {
    for (const tile of view.walk.values()) {
      if (view.active && tile.x === view.active.x && tile.y === view.active.y) continue;
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = 'rgba(46,170,255,0.46)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(220,245,255,0.85)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,240,255,0.95)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.rangeTiles) {
    for (const tile of view.rangeTiles) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = view.armed ? 'rgba(255,150,40,0.28)' : 'rgba(255,70,60,0.13)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = view.armed ? 'rgba(255,180,80,0.85)' : 'rgba(255,110,95,0.75)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      ctx.setLineDash([]);
    }
  }
  if (view.blastPreview) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const px = BOARD_X + (view.blastPreview.x + dx) * TILE;
        const py = BOARD_Y + (view.blastPreview.y + dy) * TILE;
        ctx.fillStyle = 'rgba(255,110,30,0.45)';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
    }
  }
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.fillStyle = '#ffffff';
    for (const step of view.pathPreview.slice(1)) {
      const c = tileCenter(step.x, step.y);
      ctx.beginPath();
      ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,60,90,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const pulse = 0.6 + 0.4 * Math.sin(time / 180);
  if (view.targets) {
    for (const foe of view.targets) {
      const c = tileCenter(foe.x, foe.y);
      ctx.strokeStyle = 'rgba(255,60,50,' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y + 4, 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff5040';
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚔', c.x, c.y - 30);
    }
  }
  if (view.cursor) {
    const px = BOARD_X + view.cursor.x * TILE;
    const py = BOARD_Y + view.cursor.y * TILE;
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    const arm = 14;
    const corners = [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * arm);
      ctx.stroke();
    }
  }
}

// One little figure. `s` scales the drawing (1 = one board tile).
export function drawFigure(ctx, unit, cx, cy, s, time, opts) {
  const look = kindOf(unit);
  const o = opts || {};
  const bob = o.still ? 0 : Math.sin(time / 420 + unit.x * 1.3 + unit.y) * 1.6 * s;
  const big = unit.kind === 'warden' ? 1.28 : unit.kind === 'brute' ? 1.16 : 1;
  const u = s * big;
  ctx.save();
  ctx.translate(cx, cy + bob);
  if (o.dim) ctx.globalAlpha = 0.55;
  // ground shadow and team ring
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 24 * s, 20 * u, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#57c8ff' : '#ff5d4d';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.ellipse(0, 24 * s, 21 * u, 7 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  // cloak
  ctx.fillStyle = look.cloak;
  ctx.beginPath();
  ctx.moveTo(-15 * u, 24 * s);
  ctx.quadraticCurveTo(-17 * u, -6 * s, -8 * u, -14 * s);
  ctx.lineTo(8 * u, -14 * s);
  ctx.quadraticCurveTo(17 * u, -6 * s, 15 * u, 24 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = look.trim;
  ctx.fillRect(-15 * u, 19 * s, 30 * u, 4 * s);
  ctx.fillRect(-2.5 * u, -14 * s, 5 * u, 33 * s);
  // head
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(0, -21 * s, 9.5 * u, 0, Math.PI * 2);
  ctx.fill();
  drawHeadgear(ctx, unit, u, s, look);
  drawWeapon(ctx, unit, u, s, look, time);
  ctx.restore();
}

function drawHeadgear(ctx, unit, u, s, look) {
  ctx.fillStyle = look.trim;
  if (unit.kind === 'bladewarden') {
    ctx.fillRect(-10 * u, -30 * s, 20 * u, 6 * s);
    ctx.fillStyle = '#c33d2e';
    ctx.beginPath();
    ctx.moveTo(0, -30 * s);
    ctx.quadraticCurveTo(14 * u, -38 * s, 16 * u, -26 * s);
    ctx.quadraticCurveTo(8 * u, -30 * s, 0, -26 * s);
    ctx.fill();
  } else if (unit.kind === 'thornbow') {
    ctx.fillStyle = '#245c38';
    ctx.beginPath();
    ctx.arc(0, -23 * s, 11 * u, Math.PI, 0);
    ctx.lineTo(13 * u, -18 * s);
    ctx.lineTo(-13 * u, -18 * s);
    ctx.closePath();
    ctx.fill();
  } else if (unit.kind === 'embermage') {
    ctx.fillStyle = '#8f2a1e';
    ctx.beginPath();
    ctx.moveTo(-12 * u, -26 * s);
    ctx.lineTo(2 * u, -46 * s);
    ctx.lineTo(12 * u, -26 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-14 * u, -28 * s, 28 * u, 4 * s);
  } else if (unit.kind === 'dawnmender') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.ellipse(0, -34 * s, 10 * u, 4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (unit.kind === 'brute' || unit.kind === 'warden') {
    ctx.strokeStyle = '#e8ddc8';
    ctx.lineWidth = 4 * s;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8 * u, -28 * s);
      ctx.quadraticCurveTo(side * 20 * u, -36 * s, side * 19 * u, -22 * s);
      ctx.stroke();
    }
    if (unit.kind === 'warden') {
      ctx.fillStyle = '#ff5d3b';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 8 * u - 3 * u, -30 * s);
        ctx.lineTo(i * 8 * u, -44 * s);
        ctx.lineTo(i * 8 * u + 3 * u, -30 * s);
        ctx.fill();
      }
    }
  } else if (unit.kind === 'hexer') {
    ctx.fillStyle = '#2a1d45';
    ctx.beginPath();
    ctx.moveTo(-12 * u, -16 * s);
    ctx.quadraticCurveTo(0, -44 * s, 12 * u, -16 * s);
    ctx.lineTo(8 * u, -14 * s);
    ctx.lineTo(-8 * u, -14 * s);
    ctx.closePath();
    ctx.fill();
  } else if (unit.kind === 'spitter') {
    ctx.fillStyle = '#d8b25c';
    ctx.beginPath();
    ctx.arc(0, -32 * s, 6 * u, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#4a3d58';
    ctx.beginPath();
    ctx.arc(0, -26 * s, 10 * u, Math.PI, 0);
    ctx.fill();
  }
  // eyes
  ctx.fillStyle = unit.side === 'hero' ? '#223' : '#ffcf5c';
  ctx.fillRect(-5 * u, -22 * s, 3 * u, 3 * s);
  ctx.fillRect(2.5 * u, -22 * s, 3 * u, 3 * s);
}

function drawWeapon(ctx, unit, u, s, look, time) {
  ctx.save();
  ctx.translate(15 * u, -2 * s);
  if (unit.kind === 'bladewarden' || unit.kind === 'husk') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#dfe6ee';
    ctx.fillRect(-2 * u, -30 * s, 4.5 * u, 30 * s);
    ctx.beginPath();
    ctx.moveTo(-2 * u, -30 * s);
    ctx.lineTo(0.2 * u, -38 * s);
    ctx.lineTo(2.5 * u, -30 * s);
    ctx.fill();
    ctx.fillStyle = '#8a6a2e';
    ctx.fillRect(-6 * u, -2 * s, 12 * u, 4 * s);
    ctx.fillRect(-2 * u, 2 * s, 4 * u, 8 * s);
  } else if (unit.kind === 'thornbow') {
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.arc(0, -8 * s, 17 * u, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4 * s;
    const bx = Math.cos(1.25) * 17 * u;
    const by = Math.sin(1.25) * 17 * u;
    ctx.beginPath();
    ctx.moveTo(bx, -8 * s - by);
    ctx.lineTo(bx - 6 * u, -8 * s);
    ctx.lineTo(bx, -8 * s + by);
    ctx.stroke();
  } else if (unit.kind === 'embermage' || unit.kind === 'hexer') {
    ctx.strokeStyle = '#5c3a1e';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 20 * s);
    ctx.lineTo(3 * u, -30 * s);
    ctx.stroke();
    const glow = 0.75 + 0.25 * Math.sin(time / 160 + unit.x);
    ctx.fillStyle = unit.kind === 'embermage' ? '#ff8c42' : '#c77dff';
    ctx.beginPath();
    ctx.arc(3 * u, -35 * s, 7 * u * glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.beginPath();
    ctx.arc(3 * u, -35 * s, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.kind === 'dawnmender') {
    ctx.strokeStyle = '#8a6a2e';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 18 * s);
    ctx.lineTo(2 * u, -24 * s);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(2 * u - 2.5 * u, -36 * s, 5 * u, 16 * s);
    ctx.fillRect(2 * u - 7 * u, -31 * s, 14 * u, 5 * s);
  } else if (unit.kind === 'spitter') {
    ctx.fillStyle = '#a8c256';
    ctx.beginPath();
    ctx.arc(2 * u, -6 * s, 9 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d9440';
    ctx.beginPath();
    ctx.arc(5 * u, -10 * s, 4 * u, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // brute and warden swing a slab of slag
    ctx.rotate(0.35);
    ctx.fillStyle = '#4a4a55';
    ctx.fillRect(-6 * u, -34 * s, 13 * u, 26 * s);
    ctx.fillStyle = '#ff8c42';
    ctx.fillRect(-6 * u, -20 * s, 13 * u, 3 * s);
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(-2 * u, -8 * s, 5 * u, 16 * s);
  }
  ctx.restore();
  if (unit.kind === 'bladewarden') {
    ctx.fillStyle = '#2e6fd8';
    ctx.beginPath();
    ctx.moveTo(-16 * u, -12 * s);
    ctx.lineTo(-6 * u, -12 * s);
    ctx.lineTo(-6 * u, 8 * s);
    ctx.lineTo(-11 * u, 15 * s);
    ctx.lineTo(-16 * u, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2 * s;
    ctx.stroke();
  }
}

function drawHealth(ctx, unit, cx, cy) {
  const w = 46;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,10,16,0.75)';
  ctx.fillRect(cx - w / 2 - 1, cy - 1, w + 2, 9);
  ctx.fillStyle = frac > 0.5 ? '#57d95d' : frac > 0.25 ? '#ffb347' : '#ff5040';
  ctx.fillRect(cx - w / 2, cy, w * frac, 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, cy + 7.5);
}

export function drawBoard(ctx, state, view, time) {
  ctx.save();
  if (view.shake > 0) {
    const mag = view.shake * 7;
    ctx.translate(Math.sin(time / 24) * mag, Math.cos(time / 31) * mag);
  }
  // wooden frame
  ctx.fillStyle = '#3d2b1c';
  roundRect(ctx, BOARD_X - 10, BOARD_Y - 10, BOARD_W * TILE + 20, BOARD_H * TILE + 20, 10);
  ctx.fill();
  ctx.strokeStyle = '#8a6a2e';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) drawGroundTile(ctx, state, x, y, time);
  }
  drawOverlays(ctx, state, view, time);
  const sorted = state.units.filter((u) => u.alive)
    .sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const pos = view.positions && view.positions.get(unit.id);
    const c = pos || tileCenter(unit.x, unit.y);
    const isActive = view.active === unit;
    if (isActive && view.mode === 'play') {
      const bounce = Math.sin(time / 200) * 4;
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.moveTo(c.x - 11, c.y - 58 + bounce);
      ctx.lineTo(c.x + 11, c.y - 58 + bounce);
      ctx.lineTo(c.x, c.y - 44 + bounce);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,226,122,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 25, 26, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawFigure(ctx, unit, c.x, c.y, 1, time, { dim: unit.acted && view.mode === 'play' && !isActive });
    drawHealth(ctx, unit, c.x, c.y - 44);
    if (unit.side === 'hero' && kindOf(unit).ability) {
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      if (unit.cooldown <= 0) {
        ctx.fillStyle = '#ffe27a';
        ctx.fillText('★', c.x + 24, c.y - 34);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText('⏳' + unit.cooldown, c.x + 24, c.y - 34);
      }
    }
  }
  drawEffects(ctx, view, time);
  ctx.restore();
}

function drawEffects(ctx, view, time) {
  for (const fx of view.fx || []) {
    const t = Math.min(1, fx.t / fx.dur);
    if (fx.kind === 'projectile') {
      const x = fx.x + (fx.x2 - fx.x) * t;
      const y = fx.y + (fx.y2 - fx.y) * t - Math.sin(t * Math.PI) * 46;
      ctx.fillStyle = fx.color;
      ctx.beginPath();
      ctx.arc(x, y, fx.r || 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - (fx.x2 - fx.x) * 0.08, y + 8);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'blast') {
      const r = 20 + t * 105;
      const grad = ctx.createRadialGradient(fx.x, fx.y, 4, fx.x, fx.y, r);
      grad.addColorStop(0, 'rgba(255,240,190,' + (0.95 - t * 0.5) + ')');
      grad.addColorStop(0.55, 'rgba(255,130,40,' + (0.85 - t * 0.45) + ')');
      grad.addColorStop(1, 'rgba(200,50,20,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 14; i++) {
        const ang = tileHash(i, 7, 3) * Math.PI * 2;
        const dist = r * (0.4 + tileHash(i, 9, 5) * 0.7);
        ctx.fillRect(fx.x + Math.cos(ang) * dist - 2, fx.y + Math.sin(ang) * dist - 2, 4, 4);
      }
    } else if (fx.kind === 'slash') {
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.rotate(-0.7 + t * 1.5);
      ctx.strokeStyle = 'rgba(255,255,255,' + (1 - t) + ')';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -0.5, 0.9);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'spin') {
      ctx.strokeStyle = 'rgba(255,226,122,' + (1 - t * 0.7) + ')';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 30 + t * 42, t * 9, t * 9 + 4.2);
      ctx.stroke();
    } else if (fx.kind === 'heal') {
      ctx.fillStyle = 'rgba(140,255,170,' + (1 - t) + ')';
      for (let i = 0; i < 8; i++) {
        const ox = (tileHash(i, 3, 8) - 0.5) * 44;
        const oy = 18 - t * 52 - tileHash(i, 4, 8) * 14;
        ctx.fillRect(fx.x + ox - 2, fx.y + oy - 6, 4, 12);
        ctx.fillRect(fx.x + ox - 6, fx.y + oy - 2, 12, 4);
      }
    } else if (fx.kind === 'puff') {
      ctx.fillStyle = 'rgba(60,50,70,' + (0.7 - t * 0.6) + ')';
      for (let i = 0; i < 7; i++) {
        const ox = (tileHash(i, 5, 2) - 0.5) * 40;
        ctx.beginPath();
        ctx.arc(fx.x + ox, fx.y + 14 - t * 30, 6 + t * 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  for (const fl of view.floaters || []) {
    const t = Math.min(1, fl.t / fl.dur);
    ctx.globalAlpha = 1 - t * t;
    ctx.font = 'bold ' + (fl.size || 24) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,14,10,0.85)';
    const y = fl.y - t * 46;
    ctx.strokeText(fl.text, fl.x, y);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, y);
    ctx.globalAlpha = 1;
  }
}

export { tileKey };
