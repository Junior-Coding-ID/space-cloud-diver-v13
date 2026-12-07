// CLOUD DIVER: PRESSURE FRONT — mouse + keyboard input.
// Clicks are tested against ui.computeHitboxes(view) so they always match
// what the player sees. Keyboard: 1/2/3 modes, E survey, F service,
// Space/Enter travel, arrows/Tab/WASD cycle neighbours, M mute, R restart.

import { computeHitboxes } from './ui.js';
import { neighboursOf } from './config.js';

function inside(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function attachInput(canvas, game) {
  canvas.addEventListener('click', (ev) => {
    const pt = game.toFrame(ev.clientX, ev.clientY);
    if (!pt) return;
    const { x, y } = pt;
    const boxes = computeHitboxes(game.view);
    if (inside(x, y, boxes.mute)) { game.toggleMute(); return; }
    if (boxes.flyAgain && inside(x, y, boxes.flyAgain)) { game.restart(); return; }
    if (game.view.state.status !== 'playing') return;
    for (const mode of boxes.modes) {
      if (inside(x, y, mode)) { game.selectMode(mode.mode); return; }
    }
    if (boxes.travel && inside(x, y, boxes.travel)) { game.doTravel(); return; }
    if (boxes.survey && inside(x, y, boxes.survey)) { game.doSurvey(); return; }
    if (boxes.service && inside(x, y, boxes.service)) { game.doService(); return; }
    // Node clicks: only neighbours can be selected as a target.
    let best = null;
    let bestD = 1e9;
    for (const n of boxes.nodes) {
      const d = Math.hypot(x - n.x, y - n.y);
      if (d < n.r && d < bestD) { best = n; bestD = d; }
    }
    if (best) {
      if (best.id === game.view.state.loc) { game.selectSite(null); return; }
      const isNeighbour = neighboursOf(game.view.state.loc).some((nb) => nb.to === best.id);
      if (isNeighbour) game.selectSite(best.id);
    }
  });

  window.addEventListener('keydown', (ev) => {
    const view = game.view;
    const key = ev.key;
    if (key === 'm' || key === 'M') { game.toggleMute(); return; }
    if (key === 'r' || key === 'R') { game.restart(); return; }
    if (view.state.status !== 'playing') return;
    if (key === '1') game.selectMode('RIDE');
    else if (key === '2') game.selectMode('CUT');
    else if (key === '3') game.selectMode('SHIELD');
    else if (key === 'e' || key === 'E') game.doSurvey();
    else if (key === 'f' || key === 'F') game.doService();
    else if (key === ' ' || key === 'Enter') { ev.preventDefault(); game.doTravel(); }
    else if (key === 'Tab' || key.startsWith('Arrow') || ['w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(key)) {
      ev.preventDefault();
      const nbs = neighboursOf(view.state.loc).map((nb) => nb.to);
      if (nbs.length === 0) return;
      const cur = view.selectedTo ? nbs.indexOf(view.selectedTo) : -1;
      const dir = (key === 'Tab' || key === 'ArrowRight' || key === 'ArrowDown' || key === 'd' || key === 'D' || key === 's' || key === 'S') ? 1 : -1;
      game.selectSite(nbs[(cur + dir + nbs.length) % nbs.length]);
    }
  });
}
