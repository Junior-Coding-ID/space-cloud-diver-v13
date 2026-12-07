// CLOUD DIVER: PRESSURE FRONT — shot driver.
// Builds the four screenshot states from REAL legal engine action sequences
// (never hand-made numbers) and picks the camera + selection each shot shows.
// Pure logic, no DOM: Node tests import this directly; the browser main.js
// reads the same ?shot=1..4 parameter.

import { createInitialState, applyAction, ROUTE_B, displayScore } from './engine.js';
import { surveyedCount } from './config.js';

export const SHOT_SCRIPTS = {
  1: {
    name: '01-hero — INTO CORIOLIS-7',
    actions: [{ type: 'travel', to: 'cloud-shelf', mode: 'RIDE' }],
    camera: 'full',
    selectedTo: null,
    selectedMode: null,
  },
  2: {
    name: '02-action — CHOOSE YOUR CURRENT',
    actions: [
      { type: 'travel', to: 'cloud-shelf', mode: 'RIDE' },
      { type: 'survey' },
      { type: 'travel', to: 'thunder-belt', mode: 'RIDE' },
      { type: 'survey' },
    ],
    camera: 'thunder',
    selectedTo: 'storm-eye',
    selectedMode: 'CUT',
  },
  3: {
    name: '03-discovery — THE LIFT LENS',
    actions: [
      { type: 'travel', to: 'cloud-shelf', mode: 'RIDE' },
      { type: 'survey' },
      { type: 'travel', to: 'quartz-canopy', mode: 'RIDE' },
      { type: 'survey' },
    ],
    camera: 'crystal',
    selectedTo: null,
    selectedMode: null,
  },
  4: {
    name: '04-victory — RETURN FROM THE DEEP',
    actions: ROUTE_B,
    camera: 'orbit',
    selectedTo: null,
    selectedMode: null,
  },
};

export function buildShot(n) {
  const def = SHOT_SCRIPTS[n];
  if (!def) return null;
  let state = createInitialState();
  for (const action of def.actions) {
    const res = applyAction(state, action);
    if (!res.ok) throw new Error(`shot ${n}: illegal action ${JSON.stringify(action)}: ${res.reason}`);
    state = res.state;
  }
  return {
    n,
    name: def.name,
    state,
    camera: def.camera,
    selectedTo: def.selectedTo,
    selectedMode: def.selectedMode,
    // HUD numbers the spec locks for this shot.
    hud: {
      fuel: state.fuel,
      hull: state.hull,
      charge: state.charge,
      window: state.window,
      score: displayScore(state),
      sites: surveyedCount(state),
      samples: Math.min(surveyedCount(state), 4),
    },
  };
}
