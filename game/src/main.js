// CLOUD DIVER: PRESSURE FRONT — entry point (ES module).
// Owns the canvas, the rAF loop, travel animation and the ?shot=1..4 capture
// mode. Game rules live in engine.js; drawing in render.js + ui.js.

import { createInitialState, applyAction } from './engine.js';
import { render } from './render.js';
import { drawHeader, drawPanel, drawFooter } from './ui.js';
import { attachInput } from './input.js';
import { createAudio } from './audio.js';
import { buildShot } from './shots-driver.js';
import { GAME } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const errlog = document.getElementById('errlog');

window.addEventListener('error', (ev) => {
  errlog.textContent += `ERROR: ${ev.message}\n`;
});
window.addEventListener('unhandledrejection', (ev) => {
  errlog.textContent += `REJECTION: ${String(ev.reason)}\n`;
});

const audio = createAudio();
const DUR = { RIDE: 1.1, CUT: 0.6, SHIELD: 0.9 };

const game = {
  state: createInitialState(),
  camera: 'full',
  selectedTo: null,
  selectedMode: 'RIDE',
  time: 0,
  anim: null,
  flash: null,
  shotMode: false,
  prevStatus: 'playing',
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(1280 * dpr);
  canvas.height = Math.round(720 * dpr);
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();

function applyAndReact(action, sound) {
  const res = applyAction(game.state, action);
  if (!res.ok) {
    audio.denied();
    game.state.log.push(`Cannot: ${res.reason}.`);
    return false;
  }
  game.state = res.state;
  if (action.type === 'travel') {
    game.anim = { from: action.from, to: action.to, mode: action.mode, elapsed: 0, dur: DUR[action.mode] };
    audio.travel(action.mode);
  } else if (sound) sound();
  if (game.state.status === 'won' && game.prevStatus !== 'won') audio.win();
  if (game.state.status === 'lost' && game.prevStatus !== 'lost') audio.lose();
  game.prevStatus = game.state.status;
  return true;
}

const controller = {
  get view() { return game; },
  toFrame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  },
  selectSite(id) {
    if (game.anim) return;
    game.selectedTo = id;
    game.selectedMode = 'RIDE';
    if (id) audio.click();
  },
  selectMode(mode) {
    if (game.anim) return;
    game.selectedMode = mode;
    audio.click();
  },
  doTravel() {
    if (game.anim || !game.selectedTo || game.state.status !== 'playing') return;
    const from = game.state.loc;
    const ok = applyAndReact({ type: 'travel', from, to: game.selectedTo, mode: game.selectedMode });
    if (ok) {
      game.selectedTo = null;
      game.selectedMode = 'RIDE';
    }
  },
  doSurvey() {
    if (game.anim || game.state.status !== 'playing') return;
    const loc = game.state.loc;
    const ok = applyAndReact({ type: 'survey' }, () => audio.survey());
    if (ok) game.flash = { node: loc, radius: 90, until: game.time + 1.2 };
  },
  doService() {
    if (game.anim || game.state.status !== 'playing') return;
    applyAndReact({ type: 'service' }, () => audio.service());
  },
  toggleMute() {
    audio.unlock();
    audio.toggleMute();
  },
  restart() {
    game.state = createInitialState();
    game.selectedTo = null;
    game.selectedMode = 'RIDE';
    game.anim = null;
    game.flash = null;
    game.prevStatus = 'playing';
    audio.click();
  },
};

attachInput(canvas, controller);
canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// ---- ?shot=1..4 capture mode: real engine state, frozen frame ----------
const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
if (shotParam) {
  const n = Number(shotParam);
  const shot = buildShot(n);
  if (shot) {
    game.state = shot.state;
    game.camera = shot.camera;
    game.selectedTo = shot.selectedTo;
    game.selectedMode = shot.selectedMode || 'RIDE';
    game.time = 1.6; // frozen animation time: deterministic capture
    game.shotMode = true;
    if (n === 3) game.flash = { node: 'quartz-canopy', radius: 90, until: 99 };
    document.title = `SHOT ${n} READY — ${GAME.title}`;
  }
  // One-off synchronous benchmark of a full render pass (shot mode only):
  // 20 back-to-back renders, real CPU cost per frame. Runs at module load so
  // the headless DOM dump sees it even before the first rAF tick.
  render(ctx, game);
  drawHeader(ctx, game.state);
  drawPanel(ctx, game);
  drawFooter(ctx, game.state, audio.muted);
  const b0 = performance.now();
  for (let i = 0; i < 20; i++) {
    render(ctx, game);
    drawHeader(ctx, game.state);
    drawPanel(ctx, game);
    drawFooter(ctx, game.state, audio.muted);
  }
  errlog.dataset.benchMs = ((performance.now() - b0) / 20).toFixed(2);
}

let last = performance.now();
let frames = 0;
let worstMs = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t0 = performance.now();
  if (!game.shotMode) {
    game.time += dt;
    if (game.anim) {
      game.anim.elapsed += dt;
      if (game.anim.elapsed >= game.anim.dur) game.anim = null;
    }
    if (game.flash && game.time > game.flash.until) game.flash = null;
  }
  render(ctx, game);
  drawHeader(ctx, game.state);
  drawPanel(ctx, game);
  drawFooter(ctx, game.state, audio.muted);
  const ms = performance.now() - t0;
  frames += 1;
  // Skip warmup frames (module eval + first paint): steady-state render cost.
  if (frames > 10 && ms > worstMs) worstMs = ms;
  if (game.shotMode && frames >= 2) window.__shotReady = true;
  window.__worstFrameMs = worstMs;
  // Headless harness reads these from the DOM dump (no console access there).
  errlog.dataset.worstMs = worstMs.toFixed(2);
  errlog.dataset.scroll = `${document.documentElement.scrollWidth}x${document.documentElement.scrollHeight}`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
