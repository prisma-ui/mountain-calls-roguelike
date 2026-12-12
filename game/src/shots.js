// Deterministic demo scenes for screenshots (?shot=cover|encounter|
// return|end&seed=N). Each builds a real game state through the same
// generator and rules the player uses, then stages the moment.

import { createGame, act } from './game.js';
import { regionAt } from './world.js';

function give(state, kinds) {
  for (const kind of kinds) state.pack.push({ kind, x: -1, y: -1 });
}

function teleport(state, x, y) {
  state.player.x = x;
  state.player.y = y;
}

function freeNear(state, x, y) {
  for (let r = 0; r < 8; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, ny = y + dy;
        const ch = state.world.grid[ny]?.[nx];
        if (ch === '.' || ch === ':' || ch === '"') return { x: nx, y: ny };
      }
  return { x, y };
}

export function makeShot(kind, seed) {
  const state = createGame(seed);
  const q = state.world.quest;

  if (kind === 'cover') {
    // Mid-ascent: some gear carried, pass partly explored, clue read.
    give(state, ['rope', 'crampons', 'lantern']);
    const spot = freeNear(state, 37, 16);
    teleport(state, spot.x, spot.y);
    state.turn = 142;
    state.log.push(state.world.clue);
    state.log.push('Picked up Storm lantern — see far; wraiths can be hurt.');
    // Reveal a trail of explored regions behind the player.
    for (let y = 0; y < 33; y++)
      for (let x = 0; x < 75; x++)
        if (regionAt(x, y) <= 5) state.explored.add(y * 75 + x);
  } else if (kind === 'encounter') {
    // The tactical moment: beast telegraphing its charge, wolves closing,
    // flask and ration in the pack — move aside, throw, or stand?
    give(state, ['spear', 'lantern', 'flask', 'ration']);
    const spot = freeNear(state, q.objective.x - 6, q.objective.y);
    teleport(state, spot.x, spot.y);
    state.turn = 318;
    state.player.hp = 17;
    state.monsters = state.monsters.filter((m) => m.kind !== 'beast');
    state.monsters.push(
      { kind: 'beast', x: spot.x + 4, y: spot.y, hp: 19, maxHp: 26, stun: 0, charge: 0, telegraph: { dx: -1, dy: 0 } },
      { kind: 'wolf', x: spot.x - 2, y: spot.y + 2, hp: 6, maxHp: 6, stun: 0, charge: 0, telegraph: null },
      { kind: 'wolf', x: spot.x + 1, y: spot.y + 3, hp: 4, maxHp: 6, stun: 0, charge: 0, telegraph: null },
      { kind: 'wraith', x: spot.x + 3, y: spot.y - 3, hp: 8, maxHp: 8, stun: 0, charge: 0, telegraph: null },
    );
    state.log = [
      'Picked up Storm lantern — see far; wraiths can be hurt.',
      'The beast paws the ground — it will charge! Move aside!',
      'Wolves circle. Flask (3) burns a 3x3; spear reaches 2.',
    ];
  } else if (kind === 'return') {
    // Objective done, storm up: avalanche, meltwater, wolves on the way down.
    give(state, ['crampons', 'lantern', 'cloak', 'ration']);
    const spot = freeNear(state, q.objective.x, q.objective.y);
    teleport(state, spot.x, spot.y);
    state.turn = 402;
    state.player.hp = 14;
    q.done = false;
    // Run the real completion path so the storm is the game's own.
    state.pack.push({ kind: 'bell', x: -1, y: -1 });
    if (q.kind === 'beast') {
      const beast = state.monsters.find((m) => m.kind === 'beast');
      if (beast) { beast.hp = 1; teleport(state, beast.x - 1, beast.y); act(state, { type: 'move', dx: 1, dy: 0 }); }
    } else if (q.kind === 'relic') {
      teleport(state, q.objective.x, q.objective.y);
      act(state, { type: 'wait' });
      // pickup happens on step; step off and back on
      act(state, { type: 'move', dx: 1, dy: 0 });
      act(state, { type: 'move', dx: -1, dy: 0 });
    } else {
      teleport(state, q.objective.x - 1, q.objective.y);
      act(state, { type: 'bell' });
    }
    state.log.push('Avalanche debris (D) blocks a pass. Meltwater (=) floods the ice.');
  } else if (kind === 'end') {
    give(state, ['rope', 'lantern']);
    const spot = freeNear(state, 60, 5);
    teleport(state, spot.x, spot.y);
    state.turn = 287;
    state.kills = 5;
    state.player.hp = 0;
    state.over = 'death';
    state.outcome = `Died in region ${regionAt(spot.x, spot.y)} on turn 287, quest unfinished. The mountain keeps its secret.`;
    state.log.push('The wraith hits you (-4 HP)');
  }
  return state;
}
