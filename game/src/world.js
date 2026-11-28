// SPROUTSPIRE's world: a procedural isometric field of columns the player mines, builds in and grows.
//
// Every block is alive. Planting a seed on a column starts a growth chain — seed, sprout, sapling,
// spiretree — and each stage pushes one more living block onto the tower. A blight creeps in from the
// world's edge, ring by ring, eating dead blocks: loam dies to one wave, stone holds for four, and any
// column holding a living block holds the blight back twice. The game is won by growing one living
// tower WIN_HEIGHT blocks high; it is lost when the blight reaches the heartroot at the centre.
//
// This module is pure logic (no DOM, no canvas, no audio) so it can be played and tested under Node.

import {
  B,
  BLIGHT_GRACE_MS,
  BLIGHT_HOLD_LIVING,
  BLIGHT_TICK_MS,
  BLOCK_DEFS,
  CENTER,
  GROWTH_CHAIN,
  GROWTH_TIMES,
  MAX_STACK,
  REACH,
  RINGS,
  SCORE,
  START_SEEDS,
  SUNPETAL_MS,
  WIN_HEIGHT,
  WORLD_SIZE,
  isLiving,
  ringOf,
  tileDistance,
} from './config.js';
import { mulberry32, shuffled, valueNoise } from './random.js';

/** A fresh, empty column at a tile. */
function makeColumn(x, y) {
  return {
    x,
    y,
    blocks: [],
    growth: null,
    blighted: false,
    blightedAt: 0,
    hold: 1,
    sacred: false,
    wobble: 0,
  };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.columns = [];
    this.time = 0;
    this.nextWaveAt = BLIGHT_GRACE_MS;
    this.waves = 0;
    this.seeds = START_SEEDS;
    this.loam = 3;
    this.stone = 2;
    this.score = 0;
    this.sunpetalUntil = 0;
    this.status = 'playing'; // 'playing' | 'won' | 'lost'
    this.events = [];
    this.generate();
  }

  // ---------------------------------------------------------------- world generation

  /** Carve this seed's world: loam and stone, wild growth, crystal shards, a sunpetal, the heartroot and
   *  the first blighted ring at the edge. */
  generate() {
    const rng = mulberry32(this.seed);
    const noiseSeed = this.seed >>> 0;
    for (let y = 0; y < WORLD_SIZE; y++) {
      const row = [];
      for (let x = 0; x < WORLD_SIZE; x++) {
        const col = makeColumn(x, y);
        const ring = ringOf(x, y);
        let base = B.LOAM;
        // Two octaves of value noise lay down stone outcrops, kept away from the heartroot's garden.
        const broad = valueNoise(x * 0.42 + 3.1, y * 0.42 + 7.7, noiseSeed);
        const fine = valueNoise(x * 0.95 + 11.4, y * 0.95 + 2.6, noiseSeed ^ 0x9e3779b9);
        if (ring >= 2 && broad > 0.61) base = B.STONE;
        if (ring >= 2 && broad > 0.55 && fine > 0.74) base = B.STONE;
        col.blocks = [base];
        if (base === B.STONE && rng() < 0.38 && ring >= 2) col.blocks.push(B.STONE);
        row.push(col);
      }
      this.columns.push(row);
    }

    // The heartroot holds the world together and cannot be mined or built on.
    const heart = this.get(CENTER, CENTER);
    heart.blocks = [B.HEARTROOT];
    heart.sacred = true;
    heart.hold = 99;

    // Wild growth scattered through the garden rings, so the world reads as alive from the start.
    const wild = shuffled(rng, this.tiles((x, y) => {
      const r = ringOf(x, y);
      return r >= 1 && r <= 6 && tileDistance(x, y, CENTER, CENTER) >= 2 && this.get(x, y).blocks[0] === B.LOAM;
    }));
    for (let i = 0; i < Math.min(6, wild.length); i++) {
      const tile = wild[i];
      const col = this.get(tile.x, tile.y);
      col.blocks.push(i % 3 === 0 ? B.SPIRE : B.SAPLING);
      this.recomputeHold(col);
    }

    // Crystal shards (worth five seeds) sit out in the middle rings, a walk away from the heartroot.
    const crystalRings = [2, 3, 4, 4, 5, 6];
    const crystalSpots = [];
    for (const wanted of crystalRings) {
      const options = shuffled(rng, this.tiles((x, y) => {
        const r = ringOf(x, y);
        return r === wanted && this.get(x, y).blocks.length === 1 && this.get(x, y).blocks[0] === B.LOAM && !crystalSpots.some((s) => tileDistance(s.x, s.y, x, y) <= 1);
      }));
      if (options.length > 0) {
        const tile = options[0];
        const col = this.get(tile.x, tile.y);
        col.blocks.push(B.CRYSTAL);
        crystalSpots.push(tile);
      }
    }

    // Two sunpetals, each doubling growth for a while: the reward for a longer walk.
    const petalSpots = [];
    for (const wanted of [3, 5]) {
      const options = shuffled(rng, this.tiles((x, y) => {
        const r = ringOf(x, y);
        return r >= wanted && r <= wanted + 1 && this.get(x, y).blocks.length === 1 && this.get(x, y).blocks[0] === B.LOAM && !crystalSpots.some((s) => tileDistance(s.x, s.y, x, y) <= 1) && !petalSpots.some((s) => tileDistance(s.x, s.y, x, y) <= 1);
      }));
      if (options.length > 0) {
        const tile = options[0];
        this.get(tile.x, tile.y).blocks.push(B.SUNPETAL);
        petalSpots.push(tile);
      }
    }

    // The blight already owns the world's edge: ring 0 is dead, ash-purple ground.
    for (let y = 0; y < WORLD_SIZE; y++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        if (ringOf(x, y) === 0) this.blightColumn(this.get(x, y));
      }
    }
    for (const row of this.columns) {
      for (const col of row) this.recomputeHold(col);
    }
  }

  /** Every tile whose coordinates pass a predicate, in row order. */
  tiles(predicate) {
    const out = [];
    for (let y = 0; y < WORLD_SIZE; y++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        if (predicate(x, y)) out.push({ x, y });
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- columns and their living state

  /** The column at a tile, or null outside the world. */
  get(x, y) {
    if (x < 0 || y < 0 || x >= WORLD_SIZE || y >= WORLD_SIZE) return null;
    return this.columns[y][x];
  }

  /** The top block of a column (B.AIR for a mined-out hole). */
  top(col) {
    return col === null || col.blocks.length === 0 ? B.AIR : col.blocks[col.blocks.length - 1];
  }

  /** How many living blocks a column holds; a tower is a column of them. */
  livingCount(col) {
    return col === null ? 0 : col.blocks.reduce((n, kind) => n + (isLiving(kind) ? 1 : 0), 0);
  }

  /** The tallest living tower in the world and where it stands. */
  tallestTower() {
    let best = { height: 0, x: CENTER, y: CENTER };
    for (const row of this.columns) {
      for (const col of row) {
        const height = this.livingCount(col);
        if (height > best.height) best = { height, x: col.x, y: col.y };
      }
    }
    return best;
  }

  towerHeight() {
    return this.tallestTower().height;
  }

  totalLiving() {
    let total = 0;
    for (const row of this.columns) for (const col of row) total += this.livingCount(col);
    return total;
  }

  /** How many rings sit between the blight's nearest front and the heartroot (0 means it is here). */
  blightDistance() {
    let nearest = RINGS;
    for (const row of this.columns) {
      for (const col of row) {
        if (!col.blighted) continue;
        nearest = Math.min(nearest, Math.max(Math.abs(col.x - CENTER), Math.abs(col.y - CENTER)));
      }
      if (nearest === 0) return 0;
    }
    return nearest;
  }

  /** Seconds until the next blight wave. */
  secondsUntilWave() {
    return Math.max(0, (this.nextWaveAt - this.time) / 1000);
  }

  /** How many waves a column's ground can still take before it is eaten. */
  recomputeHold(col) {
    if (col.sacred) {
      col.hold = 99;
      return;
    }
    const base = col.blocks.length > 0 ? BLOCK_DEFS[col.blocks[0]].resist : 1;
    col.hold = this.livingCount(col) > 0 ? Math.max(BLIGHT_HOLD_LIVING, base) : base;
  }

  sunpetalActive() {
    return this.time < this.sunpetalUntil;
  }

  sunpetalSeconds() {
    return Math.max(0, (this.sunpetalUntil - this.time) / 1000);
  }

  growSpeed() {
    return this.sunpetalActive() ? 2 : 1;
  }

  // ---------------------------------------------------------------- the loop

  /** Advance the world by dt milliseconds: grow trees, take a blight wave, check the heartroot. */
  update(dt) {
    if (this.status !== 'playing' || dt <= 0) return;
    this.time += dt;
    this.updateGrowth(dt);
    while (this.status === 'playing' && this.time >= this.nextWaveAt) {
      this.nextWaveAt += BLIGHT_TICK_MS;
      this.blightWave();
    }
    if (this.status === 'playing' && this.towerHeight() >= WIN_HEIGHT) this.win();
  }

  /** Every growing tree climbs its chain; a sunpetal's blessing doubles the pace. */
  updateGrowth(dt) {
    const rate = this.growSpeed();
    for (const row of this.columns) {
      for (const col of row) {
        const growth = col.growth;
        if (growth === null) continue;
        growth.t += dt * rate;
        let guard = 0;
        while (col.growth !== null && growth.t >= GROWTH_TIMES[growth.stage] && guard++ < 8) {
          growth.t -= GROWTH_TIMES[growth.stage];
          this.advanceGrowth(col);
        }
      }
    }
  }

  /** Push the next living stage onto a growing column: every stage raises the tower. */
  advanceGrowth(col) {
    const next = GROWTH_CHAIN[col.growth.stage + 1];
    if (next === undefined || col.blocks.length >= MAX_STACK) {
      col.growth = null;
      return;
    }
    col.blocks.push(next);
    col.growth.stage += 1;
    col.wobble = 1;
    this.recomputeHold(col);
    this.addScore(SCORE.stage);
    this.emit({ type: 'grow', x: col.x, y: col.y, stage: col.growth.stage, kind: next });
    if (col.growth.stage >= GROWTH_CHAIN.length - 1) {
      col.growth = null;
      this.emit({ type: 'mature', x: col.x, y: col.y, height: this.livingCount(col) });
    }
  }

  // ---------------------------------------------------------------- the blight

  /** One blight wave: every blighted column attacks its four neighbours. */
  blightWave() {
    this.waves += 1;
    const hits = new Set();
    const doomed = new Set();
    for (const row of this.columns) {
      for (const col of row) {
        if (!col.blighted) continue;
        const neighbours = [
          this.get(col.x + 1, col.y),
          this.get(col.x - 1, col.y),
          this.get(col.x, col.y + 1),
          this.get(col.x, col.y - 1),
        ];
        for (const n of neighbours) {
          if (n === null || n.blighted) continue;
          if (n.sacred) {
            this.emit({ type: 'wave', x: n.x, y: n.y, count: 1 });
            this.lose();
            return;
          }
          const key = n.y * WORLD_SIZE + n.x;
          if (!hits.has(key)) {
            hits.add(key);
            n.hold -= 1;
          }
          if (n.hold <= 0) doomed.add(n);
        }
      }
    }
    const eaten = [];
    for (const col of doomed) {
      eaten.push({ x: col.x, y: col.y, height: col.blocks.length });
      this.blightColumn(col);
    }
    this.emit({ type: 'wave', count: eaten.length, eaten, distance: this.blightDistance() });
  }

  /** The blight eats a column whole: its blocks become one mound of cold blight. */
  blightColumn(col) {
    col.blocks = [B.BLIGHT];
    col.growth = null;
    col.blighted = true;
    col.blightedAt = this.time;
    col.hold = 0;
  }

  // ---------------------------------------------------------------- player actions

  /** Whether the sproutling's hand reaches from its tile to another. */
  inReach(fromX, fromY, x, y) {
    return tileDistance(fromX, fromY, x, y) <= REACH;
  }

  /** Mine the top block of a column. Returns { ok, reason?, gained? }. */
  mine(x, y, player) {
    if (this.status !== 'playing') return { ok: false, reason: 'The sky-beacon has already decided.' };
    const col = this.get(x, y);
    if (col === null) return { ok: false, reason: 'There is nothing there.' };
    if (player !== undefined && !this.inReach(player.x, player.y, x, y)) return { ok: false, reason: 'Too far: walk closer to the block.' };
    if (col.sacred) return { ok: false, reason: 'The heartroot cannot be mined.' };
    if (col.blighted) return { ok: false, reason: 'Blight cannot be dug out — only held back.' };
    if (col.growth !== null) return { ok: false, reason: 'A tree is growing here.' };
    const kind = this.top(col);
    const def = BLOCK_DEFS[kind];
    if (def === undefined || !def.mineable) return { ok: false, reason: def?.label === 'Spiretree' ? 'Living blocks cannot be mined, only grown.' : 'That cannot be mined.' };
    col.blocks.pop();
    this.recomputeHold(col);
    if (def.drops === 'loam') {
      this.loam += 1;
    } else if (def.drops === 'stone') {
      this.stone += 1;
    } else if (def.drops === 'crystal') {
      this.seeds += 5;
      this.addScore(SCORE.crystal);
    } else if (def.drops === 'sunpetal') {
      this.sunpetalUntil = this.time + SUNPETAL_MS;
      this.addScore(SCORE.sunpetal);
    }
    this.emit({ type: 'mine', x, y, kind });
    return { ok: true, gained: def.drops ?? null };
  }

  /** Place a block or plant a seed on top of a column. kind is 'loam', 'stone' or 'seed'. */
  place(x, y, kind, player) {
    if (this.status !== 'playing') return { ok: false, reason: 'The sky-beacon has already decided.' };
    const col = this.get(x, y);
    if (col === null) return { ok: false, reason: 'There is nothing there.' };
    if (player !== undefined && !this.inReach(player.x, player.y, x, y)) return { ok: false, reason: 'Too far: walk closer to build there.' };
    if (col.sacred) return { ok: false, reason: 'The heartroot keeps its own ground.' };
    if (col.blighted) return { ok: false, reason: 'Blighted ground cannot be built on.' };
    if (col.growth !== null) return { ok: false, reason: 'A tree is already growing here.' };
    if (col.blocks.length >= MAX_STACK) return { ok: false, reason: 'The tower is as high as the sky allows.' };
    if (kind === 'seed') {
      if (this.seeds <= 0) return { ok: false, reason: 'No seeds: mine a crystal shard for five more.' };
      this.seeds -= 1;
      col.blocks.push(B.SEED);
      col.growth = { stage: 0, t: 0 };
      col.wobble = 0.6;
      this.recomputeHold(col);
      this.addScore(SCORE.plant);
      this.emit({ type: 'plant', x, y });
      return { ok: true };
    }
    if (kind === 'loam') {
      if (this.loam <= 0) return { ok: false, reason: 'No loam: mine some loam first.' };
      this.loam -= 1;
      col.blocks.push(B.LOAM);
    } else if (kind === 'stone') {
      if (this.stone <= 0) return { ok: false, reason: 'No stone: mine some stone first.' };
      this.stone -= 1;
      col.blocks.push(B.STONE);
    } else {
      return { ok: false, reason: 'Unknown block.' };
    }
    this.recomputeHold(col);
    this.emit({ type: 'place', x, y, kind });
    return { ok: true };
  }

  // ---------------------------------------------------------------- outcomes

  addScore(points) {
    this.score += points;
  }

  win() {
    if (this.status !== 'playing') return;
    this.status = 'won';
    const tower = this.tallestTower();
    const timeLeft = Math.max(0, (BLIGHT_GRACE_MS + BLIGHT_TICK_MS * RINGS - this.time) / 1000);
    this.score += SCORE.winBase + tower.height * SCORE.winTower + Math.floor(timeLeft * SCORE.winTimeLeft);
    this.emit({ type: 'win', x: tower.x, y: tower.y, height: tower.height });
  }

  lose() {
    if (this.status !== 'playing') return;
    this.status = 'lost';
    this.emit({ type: 'lose' });
  }

  emit(event) {
    this.events.push(event);
  }

  /** Take and clear this frame's events, so the presentation layer can answer them once. */
  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
