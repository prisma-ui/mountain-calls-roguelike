// Browser entry: canvas, keyboard turns, seed from the URL (?seed=),
// demo scenes for screenshots (?shot=cover|encounter|return|end).

import { createGame, act } from './game.js';
import { buildFrame, drawFrame, FRAME_W, FRAME_H } from './render.js';
import { makeShot } from './shots.js';

const CELL_W = 11;
const CELL_H = 17;
const canvas = document.getElementById('game');
canvas.width = FRAME_W * CELL_W;
canvas.height = FRAME_H * CELL_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || '1';
let state = params.get('shot')
  ? makeShot(params.get('shot'), seed)
  : createGame(seed);

function draw() {
  drawFrame(ctx, buildFrame(state), CELL_W, CELL_H);
}

const MOVES = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
  h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (key === 'R') {
    seed = String(Math.floor(Math.random() * 100000));
    state = createGame(seed);
    history.replaceState(null, '', '?seed=' + seed);
  } else if (MOVES[key] && !(key === 'd' && ev.shiftKey)) {
    const [dx, dy] = MOVES[key];
    act(state, { type: 'move', dx, dy });
  } else if (key === '.' || key === ' ') {
    act(state, { type: 'wait' });
  } else if (key === 'B') {
    act(state, { type: 'bell' });
  } else if (key === 'D') {
    act(state, { type: 'drop' });
  } else if (key >= '1' && key <= '4') {
    act(state, { type: 'use', index: Number(key) - 1 });
  } else {
    return;
  }
  ev.preventDefault();
  draw();
});

draw();
