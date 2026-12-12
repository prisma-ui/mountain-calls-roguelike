// The mountain pass: nine connected regions in a 3x3 grid, generated
// from the seed. Region 1 is the foothill trailhead (south-west),
// region 9 the summit (north-east). Each seed also sets exactly one
// quest, places its objective in a far region, and writes a true clue.

import { Rng } from './rng.js';

export const W = 75;
export const H = 33;
const RW = 25; // region width
const RH = 11; // region height

export const REGION_NAMES = [
  'Icefall', 'Ember Cleft', 'Summit Shrine',
  'Frozen Tarn', 'Wind Gap', 'Old Shrine',
  'Foothill Pines', 'Scree Slope', 'Wolf Hollow',
];
// Index above is screen order (top row first); region number runs the
// other way: 1 = Foothill Pines ... 9 = Summit Shrine.

export function regionAt(x, y) {
  const rx = Math.min(2, Math.floor(x / RW));
  const ry = Math.min(2, Math.floor(y / RH));
  return (2 - ry) * 3 + rx + 1;
}

export function regionName(n) {
  const rx = (n - 1) % 3;
  const ry = 2 - Math.floor((n - 1) / 3);
  return REGION_NAMES[ry * 3 + rx];
}

function regionRect(n) {
  const rx = (n - 1) % 3;
  const ry = 2 - Math.floor((n - 1) / 3);
  return { x0: rx * RW, y0: ry * RH, x1: rx * RW + RW - 1, y1: ry * RH + RH - 1 };
}

const THEMES = {
  1: { fill: '.', scatter: [['T', 26], ['"', 30]] },
  2: { fill: ':', scatter: [['^', 34], ['#', 8]] },
  3: { fill: '.', scatter: [['T', 20], ['"', 16]] },
  4: { fill: '.', scatter: [['~', 52], ['#', 6]] },
  5: { fill: ':', scatter: [['^', 18], ['#', 10]] },
  6: { fill: '.', scatter: [['#', 14], ['"', 8]] },
  7: { fill: ':', scatter: [['~', 40], ['^', 22]] },
  8: { fill: ':', scatter: [['x', 30], ['#', 10]] },
  9: { fill: '.', scatter: [['~', 16], ['#', 8]] },
};

export const GEAR = {
  crampons: { ch: 'c', name: 'Crampons', blurb: 'ice and meltwater are safe' },
  rope: { ch: 'r', name: 'Climbing rope', blurb: 'scree cannot hurt you' },
  lantern: { ch: 'l', name: 'Storm lantern', blurb: 'see far; wraiths can be hurt' },
  cloak: { ch: 'k', name: 'Warm cloak', blurb: 'no cold damage up high' },
  spear: { ch: '/', name: 'Boar spear', blurb: 'hit harder, reach 2 tiles' },
  bell: { ch: 'b', name: 'Ritual bell', blurb: 'ring it (B): wraiths recoil' },
  ration: { ch: '%', name: 'Trail ration', blurb: 'eat (1-4): heal 6' },
  flask: { ch: '!', name: 'Fire flask', blurb: 'throw (1-4): burn a 3x3' },
};

export function generate(seed) {
  const rng = new Rng(seed);
  const grid = Array.from({ length: H }, () => Array(W).fill('#'));

  // Region interiors.
  for (let n = 1; n <= 9; n++) {
    const r = regionRect(n);
    const theme = THEMES[n];
    for (let y = r.y0 + 1; y < r.y1; y++)
      for (let x = r.x0 + 1; x < r.x1; x++) grid[y][x] = theme.fill;
    for (const [ch, count] of theme.scatter) {
      for (let i = 0; i < count; i++) {
        const x = rng.int(r.x0 + 1, r.x1 - 1);
        const y = rng.int(r.y0 + 1, r.y1 - 1);
        grid[y][x] = ch;
      }
    }
  }

  // Doors between neighbouring regions; remember them for the storm.
  const doors = [];
  const doorBetween = (a, b) => {
    const ra = regionRect(a);
    const rb = regionRect(b);
    let cells;
    if (ra.x1 < rb.x1 && ra.y0 === rb.y0) { // b east of a: pierce both walls
      const y = rng.int(ra.y0 + 2, ra.y1 - 2);
      cells = [{ x: ra.x1, y }, { x: rb.x0, y }];
    } else { // b north of a
      const x = rng.int(ra.x0 + 2, ra.x1 - 2);
      cells = [{ x, y: ra.y0 }, { x, y: rb.y1 }];
    }
    for (const c of cells) grid[c.y][c.x] = '+';
    doors.push({ x: cells[0].x, y: cells[0].y, cells, a, b });
    return cells[0];
  };
  for (let n = 1; n <= 9; n++) {
    const rx = (n - 1) % 3;
    const ry = Math.floor((n - 1) / 3);
    if (rx < 2) doorBetween(n, n + 1);
    if (ry < 2) doorBetween(n, n + 3);
  }

  // Carve a guaranteed path inside each region between its doors and
  // its centre, so the whole pass is always connected.
  const carve = (x0, y0, x1, y1) => {
    let x = x0, y = y0;
    while (x !== x1) { grid[y][x] = '.'; x += Math.sign(x1 - x); }
    while (y !== y1) { grid[y][x] = '.'; y += Math.sign(y1 - y); }
    grid[y][x] = '.';
  };
  for (let n = 1; n <= 9; n++) {
    const r = regionRect(n);
    const cx = (r.x0 + r.x1) >> 1;
    const cy = (r.y0 + r.y1) >> 1;
    for (const d of doors) {
      if (d.a === n || d.b === n) {
        const ix = Math.min(r.x1 - 1, Math.max(r.x0 + 1, d.x));
        const iy = Math.min(r.y1 - 1, Math.max(r.y0 + 1, d.y));
        carve(cx, cy, ix, iy);
      }
    }
  }

  const freeTile = (n, avoid = []) => {
    const r = regionRect(n);
    for (let tries = 0; tries < 400; tries++) {
      const x = rng.int(r.x0 + 1, r.x1 - 1);
      const y = rng.int(r.y0 + 1, r.y1 - 1);
      const ch = grid[y][x];
      if ((ch === '.' || ch === ':' || ch === '"') &&
          !avoid.some((p) => p.x === x && p.y === y)) return { x, y };
    }
    return { x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 };
  };

  // Trailhead and start in region 1.
  const r1 = regionRect(1);
  const trailhead = { x: r1.x0 + 2, y: r1.y1 - 2 };
  grid[trailhead.y][trailhead.x] = '>';
  const start = { x: trailhead.x + 2, y: trailhead.y };
  grid[start.y][start.x] = '.';

  // The seed's one quest, objective in a far region.
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const targetRegion = rng.pick([7, 8, 9]);
  const objective = freeTile(targetRegion);
  if (questKind === 'curse') grid[objective.y][objective.x] = '*';
  const dirWord = targetRegion === 7 ? 'north-west' : targetRegion === 8 ? 'north' : 'north-east';
  const questText = {
    relic: 'Recover the Sun Relic and bring it back to the trailhead.',
    curse: 'Break the curse at the summit altar, then return.',
    beast: 'Drive out the beast of the high pass, then return.',
  }[questKind];
  const clue = {
    relic: `Carved stone: "The relic glints in the ${regionName(targetRegion)}, ${dirWord}. Gear first: the high pass bites."`,
    curse: `Carved stone: "The cursed altar stands in the ${regionName(targetRegion)}, ${dirWord}. Only a ritual bell can break it."`,
    beast: `Carved stone: "The beast dens in the ${regionName(targetRegion)}, ${dirWord}. Do not face it with bare hands."`,
  }[questKind];
  const clueStone = freeTile(2);
  grid[clueStone.y][clueStone.x] = '?';

  // Gear: the tools that gate the dangers, placed before they are needed.
  const items = [];
  const place = (kind, region) => {
    const p = freeTile(region, items);
    items.push({ kind, x: p.x, y: p.y });
  };
  place('rope', 2);
  place('crampons', rng.pick([2, 3]));
  place('lantern', rng.pick([3, 4]));
  place('cloak', rng.pick([4, 5]));
  place('spear', rng.pick([5, 6]));
  place('bell', 6);
  place('flask', rng.pick([6, 7]));
  place('ration', 1);
  place('ration', rng.pick([3, 4, 5]));
  place('ration', rng.pick([6, 7, 8]));

  // Monsters: wolves low, wraiths in the dark places, the beast if quested.
  const monsters = [];
  const wolfRegions = [3, 3, 5, 6, 7, 8];
  for (const region of wolfRegions) {
    const p = freeTile(region, monsters);
    monsters.push({ kind: 'wolf', x: p.x, y: p.y, hp: 6, maxHp: 6 });
  }
  for (const region of [6, 8]) {
    const p = freeTile(region, monsters);
    monsters.push({ kind: 'wraith', x: p.x, y: p.y, hp: 8, maxHp: 8 });
  }
  if (questKind === 'beast') {
    monsters.push({ kind: 'beast', x: objective.x, y: objective.y, hp: 26, maxHp: 26 });
  }

  return {
    seed, rng, grid, doors, trailhead, start, items, monsters,
    quest: { kind: questKind, text: questText, targetRegion, objective, done: false },
    clue, clueStone,
  };
}
