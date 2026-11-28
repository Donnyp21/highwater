// The heads-up display and the three screens, as plain DOM over the canvas: stats, sea warning,
// breath bar, hotbar, title screen and the drowned screen.
import { BLOCKS, HOTBAR } from './config.js';

const SWATCH = {
  1: 'linear-gradient(180deg,#5a9c3e 40%,#8a5a36 40%)',
  2: '#8a5a36',
  3: '#7d818a',
  4: '#ddc887',
  5: '#b98a52',
  6: '#6f4a29',
  7: '#2f6b2c',
  8: 'linear-gradient(135deg, rgba(200,240,255,0.85), rgba(140,200,225,0.35))',
};

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.water = document.getElementById('stat-water');
    this.height = document.getElementById('stat-height');
    this.time = document.getElementById('stat-time');
    this.score = document.getElementById('stat-score');
    this.warning = document.getElementById('warning');
    this.breath = document.getElementById('breath');
    this.breathFill = document.getElementById('breath-fill');
    this.tint = document.getElementById('tint');
    this.hotbar = document.getElementById('hotbar');
    this.start = document.getElementById('start');
    this.over = document.getElementById('over');
    this.pause = document.getElementById('pause');
    this.endTime = document.getElementById('end-time');
    this.endHeight = document.getElementById('end-height');
    this.endScore = document.getElementById('end-score');
    this.slots = [];
    this.buildHotbar();
  }

  buildHotbar() {
    this.hotbar.innerHTML = '';
    this.slots = HOTBAR.map((id, index) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.innerHTML = `
        <div class="swatch" style="background:${SWATCH[id] ?? '#888'}"></div>
        <div class="name">${BLOCKS[id].name}</div>
        <div class="num">${index + 1}</div>`;
      this.hotbar.appendChild(slot);
      return slot;
    });
  }

  selectSlot(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('on', i === index));
  }

  showHud(show) {
    this.root.classList.toggle('hidden', !show);
  }

  showStart(show) {
    this.start.classList.toggle('hidden', !show);
  }

  showEnd(show) {
    this.over.classList.toggle('hidden', !show);
  }

  showPause(show) {
    this.pause.classList.toggle('hidden', !show);
  }

  /**
   * Paint the live HUD. `state` carries everything one frame needs: sea level, player state, clock,
   * score, breath left (1 is full), and how close the sea is to the player's feet.
   */
  update(state) {
    const level = state.seaLevel;
    this.water.textContent = `${level.toFixed(1)} m`;
    this.height.textContent = `${Math.max(0, state.playerHeight).toFixed(1)} m`;
    this.time.textContent = `${Math.floor(state.time)}s`;
    this.score.textContent = String(state.score);

    const gap = state.playerHeight - level;
    const near = gap < 3.2;
    const critical = gap < 1;
    this.warning.classList.toggle('on', near && !state.underwater);
    this.warning.classList.toggle('critical', critical);
    this.warning.textContent = critical
      ? 'The water is at your feet — climb now'
      : near
        ? 'The water is close — build up'
        : 'The water is rising — build up';

    const showBreath = state.underwater;
    this.breath.classList.toggle('on', showBreath);
    this.breathFill.style.width = `${Math.max(0, Math.min(1, state.breath)) * 100}%`;
    this.breathFill.style.background = state.breath < 0.35
      ? 'linear-gradient(90deg,#ff5c5c,#ff9a5c)'
      : 'linear-gradient(90deg,#35c6ff,#8ef2ff)';

    this.tint.classList.toggle('deep', state.underwater);
  }

  fillEnd({ time, height, score }) {
    this.endTime.textContent = `${Math.floor(time)}s`;
    this.endHeight.textContent = String(Math.floor(height));
    this.endScore.textContent = String(Math.round(score));
  }
}
