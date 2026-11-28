// SPROUTSPIRE's isometric renderer: pure Canvas 2D, no images, no external assets.
// The world is drawn column by column from the back (x + y small) to the front, each column a stack
// of isometric cubes, with living growth drawn as glowing crowns, blighted ground as ashen mounds and
// the heartroot as the teal light at the centre of everything.

import {
  B,
  BLOCK_DEFS,
  BLOCK_H,
  CENTER,
  ORIGIN_X,
  ORIGIN_Y,
  TILE_H,
  TILE_W,
  WIN_HEIGHT,
  isLiving,
} from './config.js';

/** The screen point of a tile's block-height z (z = 0 is the ground plane). */
export function project(x, y, z = 0) {
  return {
    sx: ORIGIN_X + (x - y) * (TILE_W / 2),
    sy: ORIGIN_Y + (x + y) * (TILE_H / 2) - z * BLOCK_H,
  };
}

/** The four points of an isometric diamond around a centre. */
function diamond(sx, sy, w = TILE_W, h = TILE_H) {
  return [
    [sx, sy - h / 2],
    [sx + w / 2, sy],
    [sx, sy + h / 2],
    [sx - w / 2, sy],
  ];
}

/** Trace a diamond path at a centre. */
function diamondPath(ctx, sx, sy, w = TILE_W, h = TILE_H) {
  const p = diamond(sx, sy, w, h);
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(p[i][0], p[i][1]);
  ctx.closePath();
}

/** A small fixed star field for the night sky behind the world. */
function makeStars() {
  const stars = [];
  let seed = 7;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 120; i++) {
    stars.push({ x: rnd() * 1280, y: rnd() * 470, r: rnd() * 1.4 + 0.3, a: 0.25 + rnd() * 0.55 });
  }
  return stars;
}

/** Lighten (t > 0) or darken (t < 0) a #rrggbb colour by a fraction. */
function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const target = t < 0 ? 0 : 255;
  const k = Math.abs(t);
  const channel = (v) => Math.round(v + (target - v) * k);
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

/** A soft glow behind some screen point. */
function glow(ctx, sx, sy, radius, color, alpha) {
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Drifting motes and debris: the game's smallest feedback. */
export class Particles {
  constructor() {
    this.items = [];
  }

  /** A burst of diamonds and dots from a screen point. kind: 'mine' | 'grow' | 'crystal' | 'petal' | 'blight' | 'win'. */
  burst(kind, sx, sy, color) {
    const specs = {
      mine: { n: 10, speed: 60, life: 0.55, size: 3, gravity: 150 },
      grow: { n: 12, speed: 40, life: 1.0, size: 3.4, gravity: -30 },
      crystal: { n: 20, speed: 100, life: 0.9, size: 3.6, gravity: 60 },
      petal: { n: 18, speed: 70, life: 1.2, size: 3.4, gravity: -45 },
      blight: { n: 8, speed: 25, life: 1.4, size: 3, gravity: -18 },
      win: { n: 46, speed: 150, life: 1.6, size: 4, gravity: 70 },
    };
    const spec = specs[kind] ?? specs.mine;
    for (let i = 0; i < spec.n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = spec.speed * (0.3 + Math.random() * 0.9);
      this.items.push({
        type: 'dot',
        x: sx,
        y: sy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        gravity: spec.gravity,
        life: spec.life * (0.6 + Math.random() * 0.6),
        maxLife: spec.life,
        size: spec.size * (0.6 + Math.random() * 0.8),
        color,
      });
    }
  }

  /** A rising label such as "+5 SEEDS". */
  label(sx, sy, text, color) {
    this.items.push({ type: 'label', x: sx, y: sy, vx: 0, vy: -34, gravity: 0, life: 1.5, maxLife: 1.5, size: 17, color, text });
  }

  update(dt) {
    for (const p of this.items) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.items = this.items.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.items) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = a;
      if (p.type === 'label') {
        ctx.font = '700 17px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(4, 10, 14, 0.65)';
        ctx.fillText(p.text, p.x + 1.5, p.y + 1.5);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        const s = p.size * (0.5 + a * 0.8);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x + s, p.y);
        ctx.lineTo(p.x, p.y + s);
        ctx.lineTo(p.x - s, p.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1280;
    this.height = 720;
    this.particles = new Particles();
    this.stars = makeStars();
    this.shake = 0;
    this.time = 0;
  }

  /** The column whose top face is under a canvas point, front to back; null when the point is sky. */
  columnAt(world, px, py) {
    const order = this.drawOrder(world);
    for (let i = order.length - 1; i >= 0; i--) {
      const col = order[i];
      const z = Math.max(1, col.blocks.length);
      const p = project(col.x, col.y, z);
      const dx = Math.abs(px - p.sx) / (TILE_W / 2);
      const dy = Math.abs(py - p.sy) / (TILE_H / 2);
      if (dx + dy <= 1) return col;
    }
    return null;
  }

  /** Columns back to front, so nearer tiles paint over farther ones. */
  drawOrder(world) {
    if (this.cachedWorld !== world) {
      this.cachedWorld = world;
      const order = [];
      for (const row of world.columns) for (const col of row) order.push(col);
      order.sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
      this.order = order;
    }
    return this.order;
  }

  /** Draw one frame. view: { world, player, hover, selected, beacon, flash, showHint }. */
  draw(view) {
    const ctx = this.ctx;
    const { world, player } = view;
    this.time = view.time ?? 0;
    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawSky(ctx);
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    this.drawGroundShadow(ctx);
    // The beacon's beam belongs to the sky: paint it first so towers in front of the heartroot
    // cover it, then the heartroot's own orb is drawn with its column in depth order.
    this.drawBeaconBeam(ctx, world, view.beacon);
    for (const col of this.drawOrder(world)) this.drawColumn(ctx, world, col);
    if (player) this.drawSproutling(ctx, world, player, view.time ?? 0);
    if (view.hover) this.drawHover(ctx, world, view.hover, view.hoverOk, view.selected);
    this.particles.draw(ctx);
    this.drawVignette(ctx);
    if (view.flash > 0) {
      ctx.globalAlpha = Math.min(0.55, view.flash);
      ctx.fillStyle = '#eaffff';
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, this.height);
    g.addColorStop(0, '#070b17');
    g.addColorStop(0.55, '#0d1726');
    g.addColorStop(1, '#12202b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);
    // Stars.
    for (const s of this.stars) {
      ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(this.time * 0.0013 + s.x));
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // A cold aurora over the heartroot's garden.
    glow(ctx, project(CENTER, CENTER).sx, project(CENTER, CENTER).sy - 150, 420, 'rgba(64, 190, 170, 0.20)', 1);
    glow(ctx, 640, 640, 520, 'rgba(120, 60, 190, 0.10)', 1);
  }

  /** A soft dark ellipse under the whole island. */
  drawGroundShadow(ctx) {
    const centre = project(CENTER, CENTER);
    ctx.save();
    ctx.translate(centre.sx, centre.sy + 34);
    ctx.scale(1, 0.42);
    const g = ctx.createRadialGradient(0, 0, 40, 0, 0, 430);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 430, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** One column: a pit, a stack of blocks, and the decorations of what lives on top. */
  drawColumn(ctx, world, col) {
    const base = project(col.x, col.y, 0);
    const topHeight = col.blocks.length;
    if (topHeight === 0) {
      diamondPath(ctx, base.sx, base.sy);
      ctx.fillStyle = '#0a0d13';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      return;
    }
    if (topHeight > 1 || col.blighted) {
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#000';
      diamondPath(ctx, base.sx, base.sy + 1, TILE_W * 0.98, TILE_H * 0.9);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const living = world.livingCount(col);
    // Draw every block bottom-up; only the top block's top face survives the overdraw.
    for (let i = 0; i < topHeight; i++) {
      const kind = col.blocks[i];
      const def = BLOCK_DEFS[kind];
      const p = project(col.x, col.y, i + 1);
      this.drawCube(ctx, p.sx, p.sy, def, kind, i, col);
    }
    const topKind = col.blocks[topHeight - 1];
    const top = project(col.x, col.y, topHeight);
    // A living crown glows brighter the taller the tower.
    if (living > 0) {
      const warmth = Math.min(1, living / WIN_HEIGHT);
      glow(ctx, top.sx, top.sy - 8, 26 + living * 5, 'rgba(120, 255, 210, 0.5)', 0.25 + warmth * 0.35);
    }
    if (isLiving(topKind)) this.drawCrown(ctx, top.sx, top.sy, topKind, col, this.time);
    if (topKind === B.CRYSTAL) this.drawCrystalSpikes(ctx, top, this.time);
    if (topKind === B.SUNPETAL) this.drawSunpetal(ctx, top, this.time);
    if (topKind === B.HEARTROOT) this.drawHeartOrb(ctx, top, this.time);
    if (col.blighted) this.drawBlightMist(ctx, top, this.time, col);
  }

  /** The isometric cube: two side faces and a top face, with a dark seam between blocks. */
  drawCube(ctx, sx, sy, def, kind, index, col) {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    // left face
    ctx.beginPath();
    ctx.moveTo(sx - hw, sy);
    ctx.lineTo(sx, sy + hh);
    ctx.lineTo(sx, sy + hh + BLOCK_H);
    ctx.lineTo(sx - hw, sy + BLOCK_H);
    ctx.closePath();
    ctx.fillStyle = def.left;
    ctx.fill();
    // right face
    ctx.beginPath();
    ctx.moveTo(sx + hw, sy);
    ctx.lineTo(sx, sy + hh);
    ctx.lineTo(sx, sy + hh + BLOCK_H);
    ctx.lineTo(sx + hw, sy + BLOCK_H);
    ctx.closePath();
    ctx.fillStyle = def.right;
    ctx.fill();
    // top face (loam and blight get a per-tile tint so the field does not read as a pattern)
    diamondPath(ctx, sx, sy);
    let top = def.top;
    if (kind === B.BLIGHT) top = shade(def.top, (((col.x * 13 + col.y * 7) % 10) / 10 - 0.45) * 0.55);
    else if (kind === B.LOAM) top = shade(def.top, (((col.x * 5 + col.y * 11) % 7) / 7 - 0.4) * 0.2);
    ctx.fillStyle = top;
    ctx.fill();
    // seams and block grain
    ctx.strokeStyle = def.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - hw, sy + BLOCK_H);
    ctx.lineTo(sx, sy + hh + BLOCK_H);
    ctx.lineTo(sx + hw, sy + BLOCK_H);
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Glowing block types get a faint inner diamond so the face reads as faceted, not flat.
    if (def.glow !== undefined) {
      ctx.globalAlpha = 0.35;
      diamondPath(ctx, sx, sy, TILE_W * 0.5, TILE_H * 0.5);
      ctx.strokeStyle = def.glow;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (index === 0 && kind === B.LOAM) {
      // a few darker soil specks, deterministic per tile
      const seed = (col.x * 7 + col.y * 13) % 5;
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#2a1a0e';
      ctx.fillRect(sx - 14 + seed * 4, sy - 2, 3, 2);
      ctx.fillRect(sx + 5 - seed * 3, sy + 5, 2, 2);
      ctx.globalAlpha = 1;
    }
    if (kind === B.BLIGHT) {
      // Each dead tile gets its own hairline crack, so the rot reads as ground, not a carpet.
      const seed = (col.x * 37 + col.y * 19) % 9;
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#b34bff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 12 + seed, sy - 1);
      ctx.lineTo(sx - 2 + seed * 0.6, sy + 3);
      ctx.lineTo(sx + 6, sy + 1);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** Living stages read as plants: a bud, leaves, a fan, then a glowing spire crown. */
  drawCrown(ctx, sx, sy, kind, col, time) {
    const sway = Math.sin(time * 0.002 + col.x * 1.7 + col.y * 0.9) * 1.6;
    ctx.save();
    ctx.translate(sx + sway, sy);
    if (kind === B.SEED) {
      ctx.fillStyle = '#d8ffa0';
      ctx.beginPath();
      ctx.ellipse(0, -5, 4.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4f8a2f';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (kind === B.SPROUT) {
      ctx.strokeStyle = '#bfe8a0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(0, -10, 6, -15);
      ctx.quadraticCurveTo(1, -14, 0, -8);
      ctx.stroke();
      ctx.fillStyle = '#8ff08e';
      ctx.beginPath();
      ctx.ellipse(5.5, -14, 4, 2.6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-4.5, -11, 3.6, 2.4, 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === B.SAPLING) {
      ctx.strokeStyle = '#a8ffe0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -17);
      ctx.stroke();
      for (const [dx, dy, ang] of [[-6, -16, 0.8], [6, -15, -0.8], [0, -21, 0]]) {
        ctx.fillStyle = '#7cf0c8';
        ctx.beginPath();
        ctx.ellipse(dx, dy, 5.2, 2.8, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e6fff5';
      ctx.beginPath();
      ctx.arc(0, -22, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === B.SPIRE) {
      // A tall luminous spire, the tree's final form.
      const h = 22;
      const g = ctx.createLinearGradient(0, -h, 0, 4);
      g.addColorStop(0, '#f2fffa');
      g.addColorStop(0.45, '#9dffdd');
      g.addColorStop(1, '#3ec3a4');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -h - 5);
      ctx.lineTo(5.4, -6);
      ctx.lineTo(3.4, 3);
      ctx.lineTo(-3.4, 3);
      ctx.lineTo(-5.4, -6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,255,244,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // two fronds
      ctx.fillStyle = 'rgba(140,255,220,0.85)';
      ctx.beginPath();
      ctx.ellipse(-8, -9, 6, 2.4, 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(8, -7, 6, 2.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
      glow(ctx, 0, -14, 26, 'rgba(140, 255, 220, 0.7)', 0.5);
    }
    ctx.restore();
  }

  drawCrystalSpikes(ctx, top, time) {
    const pulse = 0.7 + 0.3 * Math.sin(time * 0.004 + top.sx);
    ctx.save();
    ctx.translate(top.sx, top.sy - 2);
    for (const [dx, h, w, a] of [[-7, 20, 5, -0.25], [0, 28, 6, 0], [7, 16, 4.5, 0.3], [12, 10, 3, 0.5]]) {
      ctx.save();
      ctx.translate(dx, 0);
      ctx.rotate(a);
      const g = ctx.createLinearGradient(0, -h, 0, 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#e6b3ff');
      g.addColorStop(1, '#8a3dbb');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(w, -3);
      ctx.lineTo(0, 3);
      ctx.lineTo(-w, -3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    glow(ctx, top.sx, top.sy - 14, 30, 'rgba(220, 130, 255, 0.75)', 0.5 * pulse);
  }

  drawSunpetal(ctx, top, time) {
    const sway = Math.sin(time * 0.003) * 1.2;
    ctx.save();
    ctx.translate(top.sx + sway, top.sy - 3);
    ctx.strokeStyle = '#8a6a1f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -14);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.0006;
      ctx.fillStyle = i % 2 === 0 ? '#ffe08a' : '#ffc94d';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 5, -14 + Math.sin(a) * 3.4, 3.6, 2.2, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(0, -14, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    glow(ctx, top.sx, top.sy - 14, 26, 'rgba(255, 226, 130, 0.85)', 0.45);
  }

  drawBlightMist(ctx, top, time, col) {
    const phase = (time - col.blightedAt) * 0.001;
    for (let i = 0; i < 3; i++) {
      const a = time * 0.0007 + i * 2.1 + col.x * 0.7;
      const px = top.sx + Math.cos(a) * (8 + i * 5);
      const py = top.sy - 6 - ((phase * 9 + i * 7) % 22);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#c46bff';
      ctx.beginPath();
      ctx.arc(px, py, 1.6 + i * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(ctx, top.sx, top.sy - 4, 14, 'rgba(150, 60, 220, 0.5)', 0.12);
  }

  /** The sky-beacon's beam: a teal pillar of light rising from the heartroot, brighter as the tower grows. */
  drawBeaconBeam(ctx, world, beacon) {
    const heart = world.get(CENTER, CENTER);
    if (heart === null) return;
    const p = project(CENTER, CENTER, heart.blocks.length + 1);
    const tower = world.towerHeight();
    const charge = Math.min(1, tower / WIN_HEIGHT);
    const beamHeight = 40 + charge * 190 + (beacon ? 320 : 0);
    const width = 10 + charge * 16 + (beacon ? 26 : 0);
    const time = this.time;
    const pulse = 0.75 + 0.25 * Math.sin(time * 0.004);
    const g = ctx.createLinearGradient(0, p.sy - beamHeight, 0, p.sy + 10);
    g.addColorStop(0, 'rgba(160, 255, 235, 0)');
    g.addColorStop(0.25, `rgba(140, 255, 225, ${0.20 + charge * 0.35 + (beacon ? 0.2 : 0)})`);
    g.addColorStop(1, `rgba(120, 255, 215, ${0.4 + charge * 0.4 + (beacon ? 0.25 : 0)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    const spread = 6 + charge * 8;
    ctx.moveTo(p.sx - width / 2 - spread, p.sy);
    ctx.lineTo(p.sx - width / 4, p.sy - beamHeight);
    ctx.lineTo(p.sx + width / 4, p.sy - beamHeight);
    ctx.lineTo(p.sx + width / 2 + spread, p.sy);
    ctx.closePath();
    ctx.fill();
    glow(ctx, p.sx, p.sy - 10, 40 + charge * 40 + (beacon ? 60 : 0), 'rgba(140, 255, 230, 0.9)', (0.35 + charge * 0.4) * pulse);
    if (beacon) {
      // The lit sky-beacon throws a bright core, a halo and drifting sparks above the world.
      const core = ctx.createLinearGradient(0, 0, 0, p.sy);
      core.addColorStop(0, 'rgba(220, 255, 247, 0.9)');
      core.addColorStop(1, 'rgba(160, 255, 235, 0.25)');
      ctx.fillStyle = core;
      ctx.fillRect(p.sx - 3, 0, 6, p.sy);
      glow(ctx, p.sx, 90, 300, 'rgba(190, 255, 242, 0.7)', 0.8);
      glow(ctx, p.sx, 120, 380, 'rgba(150, 255, 235, 0.5)', 0.6);
      for (let i = 0; i < 3; i++) {
        const y = ((time * 0.12 + i * 150) % 400) + 80;
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#d8fff4';
        ctx.fillRect(p.sx - 1, y, 2, 10);
        ctx.globalAlpha = 1;
      }
    }
  }

  /** The heartroot itself: a floating seed of light above the centre column. */
  drawHeartOrb(ctx, p, time) {
    ctx.save();
    ctx.translate(p.sx, p.sy - 26 - Math.sin(time * 0.0017) * 3);
    const orb = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.5, '#a9ffe8');
    orb.addColorStop(1, '#2fbfa5');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    // three root-leaves curling out of the seed
    ctx.strokeStyle = 'rgba(180, 255, 235, 0.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = time * 0.0012 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 7);
      ctx.quadraticCurveTo(Math.cos(a) * 20, Math.sin(a) * 15 - 6, Math.cos(a) * 24, Math.sin(a) * 17 - 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The little gardener: a floating seed-sprite with a leaf crown and a soft shadow beneath. */
  drawSproutling(ctx, world, player, time) {
    const col = world.get(player.x, player.y);
    const z = Math.max(1, col ? col.blocks.length : 1);
    const base = project(player.vx ?? player.x, player.vy ?? player.y, z);
    const bob = Math.sin(time * 0.005) * 2.4;
    // shadow on the column top
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000';
    diamondPath(ctx, base.sx, base.sy, 18, 9);
    ctx.fill();
    ctx.globalAlpha = 1;
    const y = base.sy - 22 + bob;
    glow(ctx, base.sx, y, 26, 'rgba(160, 255, 230, 0.9)', 0.5);
    ctx.save();
    ctx.translate(base.sx, y);
    ctx.scale(1.35, 1.35);
    // body
    const g = ctx.createRadialGradient(-2, -3, 1, 0, 0, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#b7ffe8');
    g.addColorStop(1, '#3fb99b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    // leaf crown
    ctx.fillStyle = '#7ef0b8';
    ctx.beginPath();
    ctx.ellipse(-3, -9, 5, 2.4, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(3.5, -9.5, 5, 2.4, -0.7, 0, Math.PI * 2);
    ctx.fill();
    // eyes
    ctx.fillStyle = '#164e42';
    ctx.beginPath();
    ctx.arc(-2.8, -1, 1.3, 0, Math.PI * 2);
    ctx.arc(2.8, -1, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The outline around the target column, green when the action is possible and red when not. */
  drawHover(ctx, world, col, ok, selected) {
    const z = Math.max(1, col.blocks.length);
    const p = project(col.x, col.y, z);
    ctx.save();
    diamondPath(ctx, p.sx, p.sy);
    ctx.fillStyle = ok ? 'rgba(170, 255, 220, 0.16)' : 'rgba(255, 110, 120, 0.12)';
    ctx.fill();
    ctx.strokeStyle = ok ? '#b6ffe4' : '#ff8f97';
    ctx.lineWidth = 2;
    ctx.stroke();
    // vertical marks at the diamond's corners make the target read at a glance
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy - TILE_H / 2);
    ctx.lineTo(p.sx, p.sy - TILE_H / 2 - 10);
    ctx.moveTo(p.sx, p.sy + TILE_H / 2);
    ctx.lineTo(p.sx, p.sy + TILE_H / 2 + 10);
    ctx.stroke();
    ctx.restore();
    if (selected === 'seed') {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#c9ffe6';
      ctx.setLineDash([4, 5]);
      diamondPath(ctx, p.sx, p.sy - BLOCK_H * 2, TILE_W * 0.7, TILE_H * 0.7);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(640, 380, 280, 640, 380, 780);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(2, 5, 9, 0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
