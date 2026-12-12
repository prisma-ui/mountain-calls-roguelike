// Turn logic: movement, hazards gated by gear, monster behaviour,
// the quest, and the storm that changes the pass on the way back.

import { generate, regionAt, regionName, GEAR, W, H } from './world.js';

const BLOCKED = new Set(['#', 'T', 'D', '*']);
const DARK_REGIONS = new Set([6, 8]);

export function createGame(seed) {
  const world = generate(seed);
  const state = {
    world,
    seed,
    turn: 0,
    player: { x: world.start.x, y: world.start.y, hp: 24, maxHp: 24 },
    pack: [],
    monsters: world.monsters.map((m) => ({ ...m, stun: 0, charge: 0, telegraph: null })),
    items: world.items.map((i) => ({ ...i })),
    log: [
      'The mountain calls. ' + world.quest.text,
      'A carved stone waits in the Scree Slope (region 2).',
    ],
    explored: new Set(),
    storm: false,
    over: null, // 'win' | 'death'
    outcome: '',
    kills: 0,
  };
  if (world.quest.kind === 'relic') {
    state.items.push({ kind: 'relic', x: world.quest.objective.x, y: world.quest.objective.y });
  }
  return state;
}

export function hasGear(state, kind) {
  return state.pack.some((i) => i.kind === kind);
}

export function viewRadius(state) {
  let r = hasGear(state, 'lantern') ? 8 : 5;
  if (DARK_REGIONS.has(regionAt(state.player.x, state.player.y)) && !hasGear(state, 'lantern')) r = 3;
  if (state.storm) r = Math.max(3, r - 2);
  return r;
}

function say(state, msg) {
  state.log.push(msg);
  if (state.log.length > 30) state.log.shift();
}

function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return state.world.grid[y][x];
}

function monsterAt(state, x, y) {
  return state.monsters.find((m) => m.hp > 0 && m.x === x && m.y === y);
}

function hurt(state, dmg, why) {
  state.player.hp -= dmg;
  say(state, `${why} (-${dmg} HP)`);
  if (state.player.hp <= 0 && !state.over) {
    state.over = 'death';
    state.outcome = `Died in the ${regionName(regionAt(state.player.x, state.player.y))} on turn ${state.turn}, quest unfinished. The mountain keeps its secret.`;
  }
}

function completeQuest(state, how) {
  const q = state.world.quest;
  if (q.done) return;
  q.done = true;
  say(state, how);
  stormChange(state);
}

// The pass changes on the way back: avalanche blocks two doors (never
// sealing the route home), ice melts to floodwater, wolves move in.
function stormChange(state) {
  const world = state.world;
  const rng = world.rng;
  state.storm = true;
  for (const row of world.grid)
    for (let x = 0; x < W; x++) if (row[x] === '~') row[x] = '=';
  const candidates = rng.shuffle([...world.doors]);
  let blocked = 0;
  for (const d of candidates) {
    if (blocked >= 2) break;
    if (regionAt(state.player.x, state.player.y) === 1) break;
    for (const c of d.cells) world.grid[c.y][c.x] = 'D';
    if (reachable(state, state.player.x, state.player.y, world.trailhead.x, world.trailhead.y)) {
      blocked++;
      say(state, `Avalanche! The pass between regions ${d.a} and ${d.b} is buried.`);
    } else {
      for (const c of d.cells) world.grid[c.y][c.x] = '+';
    }
  }
  for (const region of [2, 4, 6]) {
    const spot = findFree(state, region);
    if (spot) state.monsters.push({ kind: 'wolf', x: spot.x, y: spot.y, hp: 6, maxHp: 6, stun: 0, charge: 0, telegraph: null });
  }
  say(state, 'THE PASS HAS CHANGED: storm, meltwater, wolves. Get back to the trailhead (>)!');
}

function findFree(state, region) {
  const rng = state.world.rng;
  for (let i = 0; i < 200; i++) {
    const x = rng.int(1, W - 2);
    const y = rng.int(1, H - 2);
    if (regionAt(x, y) !== region) continue;
    const ch = tileAt(state, x, y);
    if ((ch === '.' || ch === ':' || ch === '"') && !monsterAt(state, x, y)) return { x, y };
  }
  return null;
}

function reachable(state, sx, sy, tx, ty) {
  const seen = new Set([sy * W + sx]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.pop();
    if (x === tx && y === ty) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      const key = ny * W + nx;
      if (seen.has(key)) continue;
      const ch = tileAt(state, nx, ny);
      if (BLOCKED.has(ch) && !(nx === tx && ny === ty)) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return false;
}

function attack(state, m) {
  const rng = state.world.rng;
  if (m.kind === 'wraith' && !hasGear(state, 'lantern')) {
    say(state, 'Your blow passes through the wraith. You need lantern light!');
    return;
  }
  let dmg = hasGear(state, 'spear') ? rng.int(5, 8) : rng.int(3, 5);
  if (m.kind === 'beast' && hasGear(state, 'spear')) dmg += 2;
  m.hp -= dmg;
  say(state, `You hit the ${m.kind} for ${dmg}.`);
  if (m.hp <= 0) {
    state.kills++;
    say(state, `The ${m.kind} falls.`);
    if (m.kind === 'beast') completeQuest(state, 'The beast is driven out! Now get back down.');
  }
}

function stepHazards(state, dx, dy) {
  const p = state.player;
  const ch = tileAt(state, p.x, p.y);
  const rng = state.world.rng;
  if (ch === '^' && !hasGear(state, 'rope') && rng.chance(0.4)) {
    hurt(state, 1, 'Scree shifts under your boots');
  } else if (ch === '~' && !hasGear(state, 'crampons')) {
    const nx = p.x + dx, ny = p.y + dy;
    if (!BLOCKED.has(tileAt(state, nx, ny)) && !monsterAt(state, nx, ny)) {
      p.x = nx; p.y = ny;
      say(state, 'You slide across the ice!');
    }
    if (rng.chance(0.3)) hurt(state, 1, 'You crack hard onto the ice');
  } else if (ch === '=' && !hasGear(state, 'crampons')) {
    hurt(state, 1, 'Meltwater soaks and chills you');
  } else if (ch === 'x') {
    hurt(state, 2, 'Embers burn through your soles');
  }
}

function pickup(state) {
  const p = state.player;
  const idx = state.items.findIndex((i) => i.x === p.x && i.y === p.y);
  if (idx < 0) return;
  const item = state.items[idx];
  if (item.kind === 'relic') {
    state.items.splice(idx, 1);
    completeQuest(state, 'You take the Sun Relic. Now get back down.');
    return;
  }
  if (state.pack.length >= 4) {
    say(state, `Pack full (4). Press d to drop, then take the ${GEAR[item.kind].name}.`);
    return;
  }
  state.items.splice(idx, 1);
  state.pack.push(item);
  say(state, `Picked up ${GEAR[item.kind].name} — ${GEAR[item.kind].blurb}.`);
}

function monstersAct(state) {
  const p = state.player;
  const rng = state.world.rng;
  for (const m of state.monsters) {
    if (m.hp <= 0 || state.over) continue;
    if (m.stun > 0) { m.stun--; continue; }
    const dist = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);

    if ((m.kind === 'beast' || m.kind === 'wolf') && m.telegraph) {
      // Charge/lunge along the telegraphed line.
      const { dx, dy } = m.telegraph;
      m.telegraph = null;
      const reach = m.kind === 'beast' ? 4 : 2;
      for (let step = 0; step < reach; step++) {
        const nx = m.x + dx, ny = m.y + dy;
        if (BLOCKED.has(tileAt(state, nx, ny))) break;
        m.x = nx; m.y = ny;
        if (m.x === p.x && m.y === p.y) {
          hurt(state, m.kind === 'beast' ? 6 : 3,
            m.kind === 'beast' ? 'The beast charges through you' : 'The wolf lunges into you');
          m.x -= dx; m.y -= dy;
          break;
        }
      }
      continue;
    }
    if (dist === 1) {
      const packBonus = m.kind === 'wolf' &&
        state.monsters.some((o) => o !== m && o.kind === 'wolf' && o.hp > 0 &&
          Math.abs(o.x - p.x) + Math.abs(o.y - p.y) === 1) ? 1 : 0;
      const dmg = m.kind === 'beast' ? rng.int(3, 5)
        : m.kind === 'wraith' ? rng.int(2, 4) : rng.int(1, 3) + packBonus;
      hurt(state, dmg, `The ${m.kind} hits you`);
      continue;
    }
    const sight = m.kind === 'beast' ? 12 : 9;
    if (dist > sight) continue;
    if (m.kind === 'beast' || m.kind === 'wolf') {
      m.charge++;
      const aligned = (m.x === p.x || m.y === p.y) && dist >= 2 && dist <= 5;
      if (aligned && m.charge >= 2) {
        m.charge = 0;
        m.telegraph = { dx: Math.sign(p.x - m.x), dy: Math.sign(p.y - m.y) };
        say(state, m.kind === 'beast'
          ? 'The beast paws the ground — it will charge! Move aside!'
          : 'A wolf crouches to lunge — step out of its line!');
        continue;
      }
    }
    // Greedy step toward the player, preferring the longer axis.
    const options = [[Math.sign(p.x - m.x), 0], [0, Math.sign(p.y - m.y)]];
    if (Math.abs(p.y - m.y) > Math.abs(p.x - m.x)) options.reverse();
    for (const [dx, dy] of options) {
      if (!dx && !dy) continue;
      const nx = m.x + dx, ny = m.y + dy;
      const ch = tileAt(state, nx, ny);
      if (BLOCKED.has(ch) || monsterAt(state, nx, ny)) continue;
      if (m.kind === 'wolf' && (ch === 'x' || ch === '~' || ch === '=')) continue;
      m.x = nx; m.y = ny;
      break;
    }
  }
}

export function act(state, action) {
  if (state.over) return state;
  const p = state.player;
  const rng = state.world.rng;
  let spent = true;

  if (action.type === 'move') {
    const { dx, dy } = action;
    const nx = p.x + dx, ny = p.y + dy;
    const target = monsterAt(state, nx, ny);
    if (target) {
      attack(state, target);
    } else if (hasGear(state, 'spear') && monsterAt(state, p.x + 2 * dx, p.y + 2 * dy) &&
               !BLOCKED.has(tileAt(state, nx, ny))) {
      attack(state, monsterAt(state, p.x + 2 * dx, p.y + 2 * dy));
    } else if (BLOCKED.has(tileAt(state, nx, ny))) {
      say(state, tileAt(state, nx, ny) === 'D'
        ? 'Avalanche debris blocks the pass. Find another way.'
        : 'Rock bars the way.');
      spent = false;
    } else {
      p.x = nx; p.y = ny;
      stepHazards(state, dx, dy);
      pickup(state);
      if (tileAt(state, p.x, p.y) === '?') say(state, state.world.clue);
      if (tileAt(state, p.x, p.y) === '>' && state.world.quest.done) {
        state.over = 'win';
        state.outcome = `Quest complete in ${state.turn + 1} turns, ${state.kills} kills, ${p.hp} HP left. The mountain lets you go.`;
      }
    }
  } else if (action.type === 'wait') {
    say(state, 'You catch your breath.');
  } else if (action.type === 'bell') {
    if (!hasGear(state, 'bell')) {
      say(state, 'You have no bell to ring.');
      spent = false;
    } else {
      let recoiled = 0;
      for (const m of state.monsters) {
        if (m.kind === 'wraith' && m.hp > 0 &&
            Math.abs(m.x - p.x) + Math.abs(m.y - p.y) <= 5) {
          m.stun = 3; recoiled++;
        }
      }
      say(state, recoiled ? `The bell tolls: ${recoiled} wraith(s) recoil!` : 'The bell tolls over the pass.');
      const q = state.world.quest;
      if (q.kind === 'curse' && !q.done &&
          Math.abs(q.objective.x - p.x) + Math.abs(q.objective.y - p.y) <= 1) {
        completeQuest(state, 'The bell breaks the curse! Now get back down.');
      }
    }
  } else if (action.type === 'use') {
    const item = state.pack[action.index];
    if (!item) spent = false;
    else if (item.kind === 'ration') {
      state.pack.splice(action.index, 1);
      p.hp = Math.min(p.maxHp, p.hp + 6);
      say(state, 'You eat a trail ration (+6 HP).');
    } else if (item.kind === 'flask') {
      state.pack.splice(action.index, 1);
      let hit = 0;
      for (const m of state.monsters) {
        if (m.hp > 0 && Math.abs(m.x - p.x) <= 2 && Math.abs(m.y - p.y) <= 2 &&
            !(m.x === p.x && m.y === p.y)) {
          m.hp -= 6; hit++;
          if (m.hp <= 0) {
            state.kills++;
            say(state, `The ${m.kind} burns and falls.`);
            if (m.kind === 'beast') completeQuest(state, 'The beast is driven out! Now get back down.');
          }
        }
      }
      say(state, hit ? `Fire flask bursts: ${hit} creature(s) burned.` : 'The flask bursts on empty rock.');
    } else {
      say(state, `${GEAR[item.kind].name} works by being carried.`);
      spent = false;
    }
  } else if (action.type === 'drop') {
    const item = state.pack.shift();
    if (item) {
      state.items.push({ kind: item.kind, x: p.x, y: p.y });
      say(state, `Dropped ${GEAR[item.kind].name}.`);
    } else spent = false;
  }

  if (!spent || state.over) return state;
  state.turn++;
  const region = regionAt(p.x, p.y);
  if (region >= 7 && !hasGear(state, 'cloak') && state.turn % 6 === 0) {
    hurt(state, 1, 'The high cold gnaws at you (find a warm cloak)');
  }
  monstersAct(state);
  return state;
}
