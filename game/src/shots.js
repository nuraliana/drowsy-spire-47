// SPROUTSPIRE's staged screenshot scenes. `?shot=start|play|win|lose&seed=N` builds a deterministic
// moment of the game — the title screen, a garden mid-build, a win, a loss — so the screenshots in
// screenshots/ are real renders of this game in a browser. The scene sets window.__shotReady once it
// has drawn its first frame.

import { CENTER } from './config.js';

/** Build a column of living blocks by planting and growing whole chains on one tile. */
function growTower(world, x, y, chains) {
  world.seeds = 40;
  const player = { x, y };
  for (let chain = 0; chain < chains; chain++) {
    const planted = world.place(x, y, 'seed', player);
    if (!planted.ok) return;
    let guard = 0;
    while (world.get(x, y).growth !== null && guard++ < 400) world.update(250);
  }
}

/** Advance the blight a number of waves without growing anything. */
function advanceBlight(world, waves) {
  for (let i = 0; i < waves; i++) {
    world.nextWaveAt = world.time;
    world.update(1);
  }
}

/** Stage one of the named scenes on a running game. */
export function stageShot(name, game) {
  const world = game.world;

  if (name === 'start') {
    // A living garden behind the title screen: two young towers and wild growth, no blight waves yet.
    world.nextWaveAt = 1e12;
    growTower(world, CENTER + 2, CENTER + 1, 2);
    growTower(world, CENTER - 2, CENTER + 1, 1);
    world.time = 74000;
    world.score = 480;
    world.seeds = 3;
    world.loam = 5;
    world.stone = 4;
    game.hud.showTitle();
    game.mode = 'title';
    return;
  }

  if (name === 'play') {
    // Grow the towers with the blight held back, then let three rings of it creep in for the scene.
    world.nextWaveAt = 1e12;
    growTower(world, CENTER + 2, CENTER + 1, 2);
    growTower(world, CENTER - 2, CENTER + 2, 1);
    world.time = 0;
    advanceBlight(world, 3);
    world.time = 62000;
    world.nextWaveAt = world.time + 9000;
    world.score = 1130;
    world.seeds = 2;
    world.loam = 4;
    world.stone = 3;
    world.sunpetalUntil = world.time + 17000;
    game.player.x = CENTER + 2;
    game.player.y = CENTER + 3;
    game.player.vx = game.player.x;
    game.player.vy = game.player.y;
    game.setSelected('seed');
    game.hover = world.get(CENTER + 2, CENTER + 1);
    game.hoverOk = true;
    game.mode = 'play';
    game.hud.showPlaying();
    return;
  }

  if (name === 'win') {
    advanceBlight(world, 2);
    world.nextWaveAt = 1e12;
    growTower(world, CENTER + 2, CENTER + 1, 3);
    world.time = 64000;
    world.seeds = 7;
    if (world.status !== 'won') world.win();
    game.player.x = CENTER + 2;
    game.player.y = CENTER + 3;
    game.player.vx = game.player.x;
    game.player.vy = game.player.y;
    game.mode = 'won';
    game.beacon = true;
    game.hud.showEnd(world, 'won');
    return;
  }

  if (name === 'lose') {
    // The tower stands beside the heartroot: it survives one wave, but the next reaches the centre.
    world.nextWaveAt = 1e12;
    growTower(world, CENTER + 1, CENTER + 1, 1);
    advanceBlight(world, 7);
    world.time = 112000;
    world.seeds = 4;
    world.score = 260;
    if (world.status === 'playing') {
      world.nextWaveAt = world.time;
      world.update(1);
    }
    world.time = 118000;
    game.player.x = CENTER + 1;
    game.player.y = CENTER + 2;
    game.player.vx = game.player.x;
    game.player.vy = game.player.y;
    game.mode = 'lost';
    game.hud.showEnd(world, 'lost');
  }
}
