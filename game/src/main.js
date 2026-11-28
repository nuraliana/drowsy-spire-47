// SPROUTSPIRE's entry point: builds the world, runs the loop, turns pointer and keyboard intent into
// mining, placing and walking, answers the world's events with sound and particles, and switches
// between the title screen, play and the win or loss screens.

import { B, BLOCK_DEFS, CENTER, WORLD_SIZE, formatClock, isLiving } from './config.js';
import { World } from './world.js';
import { Renderer, project } from './render.js';
import { Input } from './input.js';
import { Chimes } from './audio.js';
import { Hud } from './hud.js';
import { stageShot } from './shots.js';

const MOVE_STEP_MS = 135;

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.chimes = new Chimes();
    this.hud = new Hud();
    this.pointer = null;
    this.selected = 'seed';
    this.mode = 'title';
    this.frozen = false;
    this.beacon = false;
    this.flash = 0;
    this.shake = 0;
    this.moveAcc = 0;
    this.world = null;
    this.player = { x: CENTER + 1, y: CENTER + 1, vx: CENTER + 1, vy: CENTER + 1 };
    this.hover = null;
    this.hoverOk = false;
    this.shot = null;
    this.frames = 0;

    this.input = new Input(canvas, {
      onPointer: (p) => {
        this.pointer = p;
      },
      onAction: (kind, p) => {
        this.pointer = p;
        this.act(kind);
      },
      onKey: (key, event) => this.onKey(key, event),
    });

    this.bindUi();
  }

  bindUi() {
    const start = document.getElementById('btn-start');
    const again = document.getElementById('btn-again');
    const title = document.getElementById('btn-title');
    if (start) start.addEventListener('click', () => this.startRun());
    if (again) again.addEventListener('click', () => this.startRun());
    if (title) title.addEventListener('click', () => this.showTitle());
    for (const slot of this.hud.slots) {
      slot.addEventListener('click', () => this.setSelected(slot.dataset.kind));
    }
    window.addEventListener('pointerdown', () => this.chimes.unlock(), { once: true, capture: true });
    window.addEventListener('keydown', () => this.chimes.unlock(), { once: true, capture: true });
    window.addEventListener('blur', () => this.input.keys.clear());
  }

  // ---------------------------------------------------------------- runs and screens

  /** A fresh world at a tile: the player's sproutling starts beside the heartroot. */
  createWorld(seed) {
    this.world = new World(seed);
    this.player = { x: CENTER + 1, y: CENTER + 1, vx: CENTER + 1, vy: CENTER + 1 };
    this.hover = null;
    this.hoverOk = false;
    this.renderer.particles.items = [];
    this.renderer.cachedWorld = null;
    this.flash = 0;
    this.shake = 0;
    this.beacon = false;
    this.moveAcc = 0;
  }

  /** Start a real run with a fresh procedural world. */
  startRun(seed = Math.floor(Math.random() * 1e9)) {
    this.chimes.unlock();
    this.chimes.click();
    this.frozen = false;
    this.createWorld(seed);
    this.setSelected('seed');
    this.mode = 'play';
    this.hud.showPlaying();
    this.hud.update(this.world, 0);
  }

  /** The title screen, with a living garden growing quietly behind it. */
  showTitle() {
    this.chimes.unlock();
    this.frozen = true;
    this.createWorld(7);
    this.shot = 'start';
    stageShot('start', this);
    this.mode = 'title';
    this.hud.showTitle();
  }

  setSelected(kind) {
    this.selected = kind;
    this.hud.setSelected(kind);
  }

  // ---------------------------------------------------------------- the loop

  tick(dt, now) {
    if (this.mode === 'play' && !this.frozen) {
      this.world.update(dt);
      this.handleEvents();
      this.movePlayer(dt);
    }
    if (this.player.vx !== this.player.x || this.player.vy !== this.player.y) {
      const k = Math.min(1, dt * 0.02);
      this.player.vx += (this.player.x - this.player.vx) * k;
      this.player.vy += (this.player.y - this.player.vy) * k;
    }
    this.renderer.particles.update(dt / 1000);
    this.flash = Math.max(0, this.flash - dt / 320);
    this.shake = Math.max(0, this.shake - dt * 0.022);
    this.updateHover();
    if (this.world) this.hud.update(this.world, dt / 1000);
    this.frames += 1;
    if (this.shot !== null && this.frames > 3 && this.mode === this.shotMode) window.__shotReady = true;
  }

  draw(now) {
    if (this.world === null) return;
    this.renderer.shake = this.shake;
    this.renderer.draw({
      world: this.world,
      player: this.player,
      hover: this.hover,
      hoverOk: this.hoverOk,
      selected: this.selected,
      time: now,
      beacon: this.beacon,
      flash: this.flash,
    });
  }

  /** Walk one tile along the held direction, on a short cadence. */
  movePlayer(dt) {
    const step = this.input.moveStep();
    if (step === null) {
      this.moveAcc = MOVE_STEP_MS;
      return;
    }
    this.moveAcc += dt;
    if (this.moveAcc < MOVE_STEP_MS) return;
    this.moveAcc = 0;
    const nx = Math.max(0, Math.min(WORLD_SIZE - 1, this.player.x + step.dx));
    const ny = Math.max(0, Math.min(WORLD_SIZE - 1, this.player.y + step.dy));
    this.player.x = nx;
    this.player.y = ny;
  }

  /** The column under the pointer, with the hover outline's verdict on the selected action. */
  updateHover() {
    if (this.frozen) return;
    if (this.mode !== 'play' || this.pointer === null) {
      this.hover = null;
      this.hud.setBrand(null);
      return;
    }
    const col = this.renderer.columnAt(this.world, this.pointer.x, this.pointer.y);
    this.hover = col;
    if (col === null) {
      this.hud.setBrand(null);
      return;
    }
    const reach = this.world.inReach(this.player.x, this.player.y, col.x, col.y);
    const canPlace = this.canPlace(col) && reach;
    const canMine = this.canMine(col) && reach;
    this.hoverOk = canPlace || canMine;
    this.hud.setBrand(this.describeColumn(col, reach));
  }

  /** A one-line description of the hovered column for the HUD. */
  describeColumn(col, reach) {
    if (!reach) return 'out of reach — walk closer with W A S D';
    const top = this.world.top(col);
    if (col.blighted) return 'blight — dead ground, it cannot be dug out';
    if (col.sacred) return 'heartroot — the garden\u2019s heart, never mined';
    if (col.growth !== null) return `${BLOCK_DEFS[top].label} · growing, stage ${col.growth.stage + 1} of 4`;
    if (isLiving(top)) return `${BLOCK_DEFS[top].label} · living, holds the blight back twice (${this.world.livingCount(col)} high)`;
    const def = BLOCK_DEFS[top];
    if (top === B.CRYSTAL) return 'crystal shard · mine it for +5 seeds';
    if (top === B.SUNPETAL) return 'sunpetal · mine it, growth doubles for 25s';
    if (def.mineable) return `${def.label} · gives way to ${def.resist} blight wave${def.resist === 1 ? '' : 's'}`;
    return def.label;
  }

  canMine(col) {
    if (col === null || col.blighted || col.sacred || col.growth !== null) return false;
    const def = BLOCK_DEFS[this.world.top(col)];
    return def !== undefined && def.mineable === true;
  }

  canPlace(col) {
    if (col === null || col.blighted || col.sacred || col.growth !== null) return false;
    if (col.blocks.length >= 18) return false;
    if (this.selected === 'seed') return this.world.seeds > 0;
    if (this.selected === 'loam') return this.world.loam > 0;
    if (this.selected === 'stone') return this.world.stone > 0;
    return false;
  }

  /** A click: mine the hovered block, or place the selected block on it. */
  act(kind) {
    if (this.mode !== 'play' || this.frozen) return;
    this.updateHover();
    if (this.hover === null) return;
    const col = this.hover;
    const result =
      kind === 'mine'
        ? this.world.mine(col.x, col.y, this.player)
        : this.world.place(col.x, col.y, this.selected, this.player);
    if (!result.ok) {
      this.chimes.deny();
      this.hud.toast(result.reason);
      return;
    }
    this.handleEvents();
    // A click's particles appear under the pointer even before the next frame's event pass.
    this.updateHover();
  }

  /** Answer the world's events once each: sound, particles, screens and score labels. */
  handleEvents() {
    const events = this.world.drainEvents();
    for (const event of events) {
      const col = this.world.get(event.x ?? 0, event.y ?? 0);
      const z = col === null ? 1 : Math.max(1, col.blocks.length);
      const p = project(event.x ?? 0, event.y ?? 0, z);
      if (event.type === 'plant') {
        this.chimes.plant();
        this.renderer.particles.burst('grow', p.sx, p.sy - 4, '#c9ffb0');
      } else if (event.type === 'grow') {
        this.chimes.grow(event.stage);
        this.renderer.particles.burst('grow', p.sx, p.sy - 6, event.stage >= 3 ? '#d8fff0' : '#a8ff9e');
        this.renderer.particles.label(p.sx, p.sy - 22, '+1', '#c9ffe6');
      } else if (event.type === 'mature') {
        this.renderer.particles.burst('grow', p.sx, p.sy - 12, '#8dffd6');
      } else if (event.type === 'mine') {
        const id = BLOCK_DEFS[event.kind].id;
        this.chimes.mine(id);
        const color = BLOCK_DEFS[event.kind].top;
        this.renderer.particles.burst('mine', p.sx, p.sy, color);
        if (event.kind === B.CRYSTAL) {
          this.renderer.particles.burst('crystal', p.sx, p.sy - 10, '#e3a0ff');
          this.renderer.particles.label(p.sx, p.sy - 32, '+5 SEEDS', '#e9b8ff');
          this.flash = 0.25;
        } else if (event.kind === B.SUNPETAL) {
          this.renderer.particles.burst('petal', p.sx, p.sy - 10, '#ffd76a');
          this.renderer.particles.label(p.sx, p.sy - 32, 'SUNPETAL ×2', '#ffd76a');
          this.flash = 0.2;
        }
      } else if (event.type === 'place') {
        this.chimes.place();
        this.renderer.particles.burst('mine', p.sx, p.sy, BLOCK_DEFS[event.kind === 'seed' ? B.SEED : event.kind === 'stone' ? B.STONE : B.LOAM].top);
      } else if (event.type === 'wave') {
        this.chimes.wave();
        this.shake = 7;
        this.hud.waveBanner('The blight advances', event.count ?? 0);
        for (const eaten of event.eaten ?? []) {
          const ep = project(eaten.x, eaten.y, 1);
          this.renderer.particles.burst('blight', ep.sx, ep.sy - 4, '#c46bff');
        }
        if (this.world.status === 'lost') this.endRun();
      } else if (event.type === 'win') {
        this.chimes.win();
        this.flash = 0.9;
        this.beacon = true;
        for (const [dx, dy] of [[0, 0], [3, 2], [-3, 2], [2, -3], [-2, -3]]) {
          const wp = project(event.x + dx, event.y + dy, 4);
          this.renderer.particles.burst('win', wp.sx, wp.sy, '#b9ffe9');
        }
        this.endRun();
      } else if (event.type === 'lose') {
        this.chimes.lose();
        this.shake = 14;
        this.endRun();
      }
    }
  }

  endRun() {
    this.mode = this.world.status === 'won' ? 'won' : 'lost';
    this.beacon = this.world.status === 'won';
    this.hud.showEnd(this.world, this.world.status);
  }

  // ---------------------------------------------------------------- keys

  onKey(key, event) {
    if (key === 'm') {
      this.chimes.muted = !this.chimes.muted;
      this.hud.toast(this.chimes.muted ? 'sound off' : 'sound on');
      return;
    }
    if (key === 'escape' && this.mode !== 'title') {
      this.showTitle();
      return;
    }
    if (key === 'r') {
      this.startRun();
      return;
    }
    if (this.mode !== 'play') {
      if (key === 'enter' || key === ' ') this.startRun();
      return;
    }
    if (key === '1') this.setSelected('loam');
    if (key === '2') this.setSelected('stone');
    if (key === '3') this.setSelected('seed');
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key) && !event.repeat) {
      this.moveAcc = MOVE_STEP_MS;
    }
  }

  /** Take the scene a screenshot asked for, once, from a deterministic seed. */
  stage(shot, seed) {
    this.shot = shot;
    this.frozen = true;
    this.createWorld(seed);
    stageShot(shot, this);
    this.shotMode = this.mode;
    this.hud.update(this.world, 0);
    this.frames = 0;
  }
}

// ---------------------------------------------------------------- boot

const canvas = document.getElementById('game');
const game = new Game(canvas);
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

if (shot !== null) {
  game.stage(shot, seed);
} else {
  game.showTitle();
}

window.__game = game;
window.__sproutspireState = () => ({
  mode: game.mode,
  tower: game.world ? game.world.towerHeight() : 0,
  seeds: game.world ? game.world.seeds : 0,
  blight: game.world ? game.world.blightDistance() : 0,
  score: game.world ? game.world.score : 0,
  status: game.world ? game.world.status : 'none',
  clock: game.world ? formatClock(game.world.time) : '00:00',
  selected: game.selected,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  game.tick(dt, now);
  game.draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
