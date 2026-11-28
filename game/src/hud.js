// SPROUTSPIRE's HUD and screens: the DOM layer over the canvas. It shows the goal (tower height and
// blight distance), the player's seeds and score, the block palette and the title, win and loss screens.

import { formatClock } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.hud = $('hud');
    this.titleScreen = $('title-screen');
    this.endScreen = $('end-screen');
    this.tower = $('stat-tower');
    this.seeds = $('stat-seeds');
    this.blightBox = $('stat-blight');
    this.blight = $('stat-blight-v');
    this.score = $('stat-score');
    this.time = $('stat-time');
    this.counts = { loam: $('count-loam'), stone: $('count-stone'), seed: $('count-seed') };
    this.slots = [...document.querySelectorAll('.slot')];
    this.brandLine = $('seed-line');
    this.buffLine = $('buff-line');
    this.toastEl = $('toast');
    this.banner = $('wave-banner');
    this.endTitle = $('end-title');
    this.endSub = $('end-sub');
    this.endStats = $('end-stats');
    this.endScore = $('end-score-line');
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this.defaultBrand = this.brandLine.textContent;
  }

  /** Show the in-game HUD; hide the title and end screens. */
  showPlaying() {
    this.hud.classList.remove('hidden');
    this.titleScreen.classList.add('hidden');
    this.endScreen.classList.add('hidden');
  }

  showTitle() {
    this.hud.classList.add('hidden');
    this.endScreen.classList.add('hidden');
    this.titleScreen.classList.remove('hidden');
  }

  setSelected(kind) {
    for (const slot of this.slots) slot.classList.toggle('selected', slot.dataset.kind === kind);
  }

  setBrand(text) {
    this.brandLine.textContent = text ?? this.defaultBrand;
  }

  /** Refresh every stat from the world. */
  update(world, dt = 0) {
    const tower = world.towerHeight();
    this.tower.innerHTML = `${tower}<small>/12</small>`;
    this.seeds.textContent = world.seeds;
    const rings = world.blightDistance();
    this.blight.innerHTML = `${rings}<small> ${rings === 1 ? 'ring' : 'rings'}</small>`;
    this.blightBox.classList.toggle('near', rings <= 3);
    this.blightBox.classList.toggle('far', rings > 3);
    this.score.textContent = world.score;
    this.time.textContent = formatClock(world.time);
    this.counts.loam.textContent = world.loam;
    this.counts.stone.textContent = world.stone;
    this.counts.seed.textContent = world.seeds;
    if (world.sunpetalActive()) {
      this.buffLine.textContent = `SUNPETAL ×2 GROWTH · ${world.sunpetalSeconds().toFixed(0)}s`;
      this.buffLine.style.color = '#ffd76a';
    } else {
      const next = world.secondsUntilWave();
      this.buffLine.textContent = world.status === 'playing' ? `next blight wave in ${next.toFixed(0)}s · ${world.waves} waves so far` : '\u00a0';
      this.buffLine.style.color = '#8f6fbf';
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove('show');
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.remove('show');
    }
  }

  toast(message) {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    this.toastTimer = 2.2;
  }

  waveBanner(text, eaten) {
    this.banner.textContent = eaten > 0 ? `The blight advances · ${eaten} blocks eaten` : 'The blight advances';
    this.banner.classList.add('show');
    this.bannerTimer = 2.2;
  }

  /** The win or loss screen, with the run's numbers. */
  showEnd(world, status) {
    this.hud.classList.add('hidden');
    this.titleScreen.classList.add('hidden');
    this.endScreen.classList.remove('hidden');
    this.endScreen.classList.toggle('won', status === 'won');
    this.endScreen.classList.toggle('lost', status === 'lost');
    const tower = world.tallestTower();
    if (status === 'won') {
      this.endTitle.textContent = 'THE SKY-BEACON BURNS';
      this.endSub.textContent = `a living tower of ${tower.height} lit the sky over the heartroot`;
    } else {
      this.endTitle.textContent = 'THE HEARTROOT FALLS';
      this.endSub.textContent = `the blight reached the centre with your tallest tower at ${tower.height}`;
    }
    const rings = world.blightDistance();
    const cells = [
      ['Tower', `${tower.height} / 12`],
      ['Blight', `${rings} ${rings === 1 ? 'ring' : 'rings'}`],
      ['Seeds left', `${world.seeds}`],
      ['Living blocks', `${world.totalLiving()}`],
    ];
    this.endStats.innerHTML = cells
      .map(([k, v]) => `<div class="cell"><div class="k">${k}</div><div class="v">${v}</div></div>`)
      .join('');
    this.endScore.textContent = `score ${world.score} · time ${formatClock(world.time)}`;
  }
}
