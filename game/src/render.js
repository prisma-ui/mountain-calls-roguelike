// Rendering: builds one frame of coloured cells (map + side panel).
// The browser draws the frame on a canvas; the screenshot tool draws
// the same frame to PNG, so shots show exactly what players see.

import { regionAt, regionName, GEAR, W, H } from './world.js';
import { viewRadius } from './game.js';

export const FRAME_W = 110;
export const FRAME_H = 35;
const PANEL_X = 76;

const TERRAIN = {
  '#': ['#', '#5b6b7f', '#141a24'],
  '.': ['.', '#8fa3b8', '#0d1117'],
  ':': [':', '#7d7466', '#100e0a'],
  '"': ['"', '#4d7c4d', '#0a120a'],
  'T': ['T', '#3f9e4d', '#0a1a0e'],
  '^': ['^', '#c9a86a', '#1a1408'],
  '~': ['~', '#9fd8ef', '#0e2438'],
  '=': ['=', '#4da3c9', '#08202e'],
  'x': ['x', '#ff7b3d', '#2a0e04'],
  '+': ['+', '#ffd76a', '#241a04'],
  '*': ['*', '#e6b3ff', '#1e0a2e'],
  '>': ['>', '#7dff8a', '#0a2410'],
  '?': ['?', '#ffe28a', '#241c04'],
  'D': ['D', '#dfe9f5', '#2a3444'],
};
const MONSTER = {
  wolf: ['w', '#ffb3b3'],
  wraith: ['W', '#c9b3ff'],
  beast: ['B', '#ff4d4d'],
};

function blankFrame() {
  return Array.from({ length: FRAME_H }, () =>
    Array.from({ length: FRAME_W }, () => ({ ch: ' ', fg: '#c9d4e3', bg: '#0d1117' })));
}

function text(frame, x, y, s, fg = '#c9d4e3', bg = '#0d1117') {
  for (let i = 0; i < s.length && x + i < FRAME_W; i++) {
    if (y >= 0 && y < FRAME_H) frame[y][x + i] = { ch: s[i], fg, bg };
  }
}

function wrap(s, width) {
  const lines = [];
  let line = '';
  for (const word of s.split(' ')) {
    if ((line + ' ' + word).trim().length > width) {
      lines.push(line.trim());
      line = word;
    } else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

export function buildFrame(state) {
  const frame = blankFrame();
  const p = state.player;
  const radius = viewRadius(state);
  const seen = (x, y) =>
    Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= radius;

  text(frame, 0, 0, ' WHEN THE MOUNTAIN CALLS ', '#ffd76a', '#1a1408');
  text(frame, 27, 0, state.storm ? '— THE STORM RETURN —' : '— the ascent —',
    state.storm ? '#ff9d5c' : '#8fa3b8');

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const key = y * W + x;
      if (seen(x, y)) state.explored.add(key);
      else if (!state.explored.has(key)) continue;
      const ch = state.world.grid[y][x];
      const [glyph, fg, bg] = TERRAIN[ch] ?? ['?', '#fff', '#000'];
      const dim = !seen(x, y);
      frame[y + 1][x] = {
        ch: glyph,
        fg: dim ? '#54657c' : fg,
        bg: dim ? '#0c1016' : bg,
      };
    }
  }
  // Beast charge telegraph.
  for (const m of state.monsters) {
    if (m.hp > 0 && m.telegraph) {
      for (let s = 1; s <= 4; s++) {
        const x = m.x + m.telegraph.dx * s;
        const y = m.y + m.telegraph.dy * s;
        if (x >= 0 && x < W && y >= 0 && y < H && seen(x, y)) {
          frame[y + 1][x] = { ...frame[y + 1][x], bg: '#5c1414' };
        }
      }
    }
  }
  for (const item of state.items) {
    if (!seen(item.x, item.y)) continue;
    const glyph = item.kind === 'relic' ? '&' : GEAR[item.kind].ch;
    frame[item.y + 1][item.x] = {
      ch: glyph, fg: item.kind === 'relic' ? '#ffe28a' : '#7dffd4', bg: '#0d1a14',
    };
  }
  for (const m of state.monsters) {
    if (m.hp <= 0 || !seen(m.x, m.y)) continue;
    const [glyph, fg] = MONSTER[m.kind];
    frame[m.y + 1][m.x] = { ch: glyph, fg, bg: m.stun > 0 ? '#24304a' : '#2a0e14' };
  }
  frame[p.y + 1][p.x] = { ch: '@', fg: '#ffffff', bg: '#3a5c2e' };

  // Side panel: seed, region, quest, clue, HP, gear, log, credits.
  const region = regionAt(p.x, p.y);
  const q = state.world.quest;
  let y = 1;
  const line = (s, fg) => text(frame, PANEL_X, y++, s.slice(0, FRAME_W - PANEL_X), fg);
  line(`Seed: ${state.seed}`, '#8fa3b8');
  line(`Region ${region}/9: ${regionName(region)}`, '#ffd76a');
  line(`Turn ${state.turn}   Kills ${state.kills}`, '#8fa3b8');
  y++;
  line('QUEST', '#7dff8a');
  for (const l of wrap(q.text, 33)) line(l);
  line(q.done ? 'Objective DONE: return to >' : `Objective: region ${q.targetRegion} (${regionName(q.targetRegion)})`,
    q.done ? '#7dff8a' : '#ffb3b3');
  y++;
  line('CLUE', '#ffe28a');
  for (const l of wrap(state.world.clue.replace('Carved stone: ', ''), 33).slice(0, 4)) line(l, '#c9c2a3');
  y++;
  const hpFrac = Math.max(0, p.hp) / p.maxHp;
  const bar = '#'.repeat(Math.round(hpFrac * 16)).padEnd(16, '-');
  line(`HP [${bar}] ${Math.max(0, p.hp)}/${p.maxHp}`, hpFrac > 0.35 ? '#7dff8a' : '#ff4d4d');
  y++;
  line(`PACK ${state.pack.length}/4 (gear gates danger)`, '#7dffd4');
  state.pack.forEach((item, i) => {
    line(`${i + 1}. ${GEAR[item.kind].name}`, '#c9d4e3');
    line(`   ${GEAR[item.kind].blurb}`, '#6b7a8f');
  });
  if (!state.pack.length) line('(empty — find gear!)', '#6b7a8f');
  y++;
  line('LOG', '#8fa3b8');
  for (const msg of state.log.slice(-5)) {
    for (const l of wrap(msg, 33).slice(0, 2)) {
      if (y < FRAME_H - 3) line(l, '#aebdd1');
    }
  }

  text(frame, 0, FRAME_H - 1,
    ' Move arrows/WASD/hjkl (bump=fight)  . wait  1-4 use  B bell  D drop  R seed',
    '#6b7a8f');
  text(frame, PANEL_X, FRAME_H - 1, 'Art: ASCII, drawn in code.', '#6b7a8f');

  if (state.over) {
    const title = state.over === 'win' ? ' *** YOU MADE IT DOWN *** ' : ' *** THE MOUNTAIN CLAIMS YOU *** ';
    text(frame, 18, 14, title, state.over === 'win' ? '#7dff8a' : '#ff4d4d', '#141a24');
    wrap(state.outcome, 52).forEach((l, i) =>
      text(frame, 12, 16 + i, ' ' + l + ' ', '#ffffff', '#141a24'));
    text(frame, 18, 20, ' Press R for a new seed ', '#ffd76a', '#141a24');
  }
  return frame;
}

export function drawFrame(ctx, frame, cellW, cellH) {
  ctx.textBaseline = 'top';
  ctx.font = `${cellH - 3}px "DejaVu Sans Mono", monospace`;
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const c = frame[y][x];
      ctx.fillStyle = c.bg;
      ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
      if (c.ch !== ' ') {
        ctx.fillStyle = c.fg;
        ctx.fillText(c.ch, x * cellW + 1, y * cellH + 1);
      }
    }
  }
}
