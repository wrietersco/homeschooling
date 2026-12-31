/* ============================================================
   Math Games · Fractions — pizza slices
   Level 1 "Fair slices": cut the pizza, give out slices, name the fraction.
   Level 2 "Same or more?": compare two shares, or make them match.
   Vanilla JS + DOM + SVG. No frameworks, no build step.

   A fraction is always a pair of whole numbers {n, d}; they are compared by
   cross-multiplying, never with decimals.
   ============================================================ */
'use strict';

const $ = s => document.querySelector(s);
function make(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const cl = (lo, v, hi) => Math.max(lo, Math.min(v, hi));
const range = n => Array.from({ length: n }, (_, i) => i);
const compare = (a, b) => Math.sign(a.n * b.d - b.n * a.d);   // 1 if a is more, 0 if the same

/* ---------- audio (same tiny synth as Division Playland) ---------- */
let AC = null, muted = false;
function ensureAC() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  AC && AC.state === 'suspended' && AC.resume();
}
document.addEventListener('pointerdown', ensureAC, { once: true });
document.addEventListener('keydown', ensureAC, { once: true });
function tone(f0, f1, dur, type = 'sine', vol = .2, delay = 0) {
  if (!AC || muted) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(AC.destination);
  o.start(t); o.stop(t + dur + .02);
}
const blip  = () => tone(660, 660, .07, 'triangle', .12);
const popS  = () => tone(300, 820, .16, 'sine', .22);
const soft  = () => tone(330, 260, .22, 'sine', .12);
const snip  = () => { tone(1500, 900, .06, 'square', .10); tone(1500, 900, .06, 'square', .10, .09); };
const chime = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .32, 'sine', .14, i * .08));

/* ---------- the friends (pictures and voices are Break & Share's, read only) ---------- */
const ASSET_V = '20261228';                          // the same as in share.js
const asset = name => `share/${name}?v=${ASSET_V}`;
const WHO = ['fox', 'panda', 'frog', 'rabbit', 'elephant'];
const NAMES = ['Fox', 'Panda', 'Frog', 'Rabbit', 'Elephant'];
const FACES = ['🦊', '🐼', '🐸', '🐰', '🐘'];
// Only lines whose words are true here (the texts are in functions/scripts/generate-share-friends.mjs)
const LINES = {
  cut: ['crack-2'],                                  // "Snap! Little pieces!"
  none: ['none-1'],                                  // "Oh no, I got none."
  left: ['left-1', 'left-2'],                        // "Look, there's more!" / "don't forget these!"
  fair: ['fair-1', 'fair-2'],                        // "Yay, that's fair!" / "We all match!"
  match: ['fair-2'],
  think: ['think-2'],                                // "Ooh, let me think!"
  done: ['done-1'],                                  // "We did it!"
};
const clips = {}, decoded = {};
const fetchClip = name => clips[name] = clips[name] ||
  fetch(asset(name + '.mp3')).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
const decodeClip = name => decoded[name] = decoded[name] ||
  fetchClip(name).then(data => data && new Promise(done => AC.decodeAudioData(data.slice(0), done, () => done(null))));
let voiceTurn = 0, stopLine = null;
function stopVoices() {
  voiceTurn++;
  stopLine && stopLine();
  stopLine = null;
}
// One friend says one line; a newer line or a new pizza silences it.
async function speak(who, kind) {
  stopVoices();
  const turn = voiceTurn;
  if (muted || !AC || document.hidden) return;
  if (AC.state === 'suspended') AC.resume();
  const name = `${WHO[who]}-${pick(LINES[kind])}`;
  const buffer = await Promise.race([decodeClip(name), wait(800)]);
  if (!buffer || turn !== voiceTurn || muted || AC.state !== 'running') return;
  const source = AC.createBufferSource(), gain = AC.createGain();
  source.buffer = buffer;
  gain.gain.value = .9;
  source.connect(gain).connect(AC.destination);
  stopLine = () => { try { source.stop(); } catch (e) {} };
  source.start();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoices(); });

function setFace(box, who, mood) {
  box.dataset.mood = mood;
  const face = box.querySelector('.face');
  face.setAttribute('aria-label', mood === 'neutral' ? NAMES[who] : `${NAMES[who]}, ${mood}`);
  const img = face.querySelector('img');
  if (img) img.src = asset(`${WHO[who]}-${mood}.webp`);
}
function makeFace(box, who) {
  const face = make('div', 'face', box);
  face.setAttribute('role', 'img');
  const img = make('img', '', face);
  img.alt = '';
  img.addEventListener('error', () => { face.textContent = FACES[who]; });   // the emoji stands in
  setFace(box, who, 'neutral');
}

/* ---------- the pizza, drawn here ---------- */
const xy = (r, turn) => [r * Math.sin(turn * 2 * Math.PI), -r * Math.cos(turn * 2 * Math.PI)].map(v => +v.toFixed(2));
const sector = (r, i, d) => {
  const a = xy(r, i / d), b = xy(r, (i + 1) / d);
  return `M0 0L${a}A${r} ${r} 0 ${d < 2 ? 1 : 0} 1 ${b}Z`;
};
const olive = '<circle r="6" fill="#4a3b52"/><circle r="2.3" fill="#FFD45E"/><circle cx="-2.4" cy="-2.8" r="1.1" fill="#ffffff88"/>';
const pepper = '<path d="M-8 2Q0 -9 8 2" fill="none" stroke="#2F9E5B" stroke-width="4.6" stroke-linecap="round"/>';
const mushroom = '<path d="M-7 0a7 6.5 0 0 1 14 0z" fill="#E8D2B4" stroke="#A9825C" stroke-width="1.2"/><rect x="-2.6" y="-.4" width="5.2" height="6" rx="2" fill="#F4E6CF" stroke="#A9825C" stroke-width="1"/>';
const onion = '<path d="M-7 3Q0 -7 7 3" fill="none" stroke="#A56BC4" stroke-width="2.6" stroke-linecap="round"/>';
const corn = '<ellipse rx="3" ry="3.8" fill="#FFB52E" stroke="#D98E14" stroke-width=".8"/>';
// one fixed scatter for the whole pizza, so cutting never moves a topping
const TOPPINGS = [
  ...range(8).map(i => ({ r: 30, t: (i + .5) / 8, art: [olive, pepper, corn, mushroom][i % 4] })),
  ...range(16).map(i => ({ r: 56, t: (i + .5) / 16, art: [pepper, olive, onion, mushroom][(i + Math.floor(i / 4)) % 4] })),
  ...range(3).map(i => ({ r: 9, t: i / 3 + .1, art: corn })),
];
const ART = '<circle r="90" fill="#C9772E"/>'
  + range(30).map(i => `<circle cx="${xy(86, i / 30)[0]}" cy="${xy(86, i / 30)[1]}" r="7" fill="#E39E48"/>`).join('')
  + '<circle r="85" fill="#EBAE55"/><circle r="75" fill="#E9813B"/><circle r="71" fill="#FFD45E"/>'
  + range(9).map(i => `<circle cx="${xy(20 + (i * 17) % 45, i * .39)[0]}" cy="${xy(20 + (i * 17) % 45, i * .39)[1]}" r="${8 + i % 3 * 2}" fill="#FFE690"/>`).join('')
  + TOPPINGS.map(({ r, t, art }) => `<g transform="translate(${xy(r, t)}) rotate(${t * 360})">${art}</g>`).join('');

let uid = 0;
/* d equal slices; only those in `present` are on the plate (null = all of them).
   holes: dashed places where a slice is missing. gap: how far the cut slices stand apart. */
function pizzaSVG(d, { present = null, holes = true, plate = true, gap = 2.4, cls = '' } = {}) {
  const id = 'p' + (++uid);
  let defs = `<g id="${id}">${ART}</g>`, body = '';
  if (plate) body += '<circle r="99" fill="#fff" stroke="#E4D6C8" stroke-width="2"/><circle r="93" fill="none" stroke="#F1E7DC" stroke-width="2"/>';
  if (d === 1) body += `<use href="#${id}"/>`;
  else range(d).forEach(i => {
    if (present && !present.has(i)) {
      if (holes) body += `<path class="hole" d="${sector(88, i, d)}"/>`;
      return;
    }
    const [dx, dy] = xy(gap, (i + .5) / d);
    defs += `<clipPath id="${id}-${i}"><path d="${sector(100, i, d)}"/></clipPath>`;
    body += `<g class="slice" data-i="${i}" transform="translate(${dx},${dy})"><g clip-path="url(#${id}-${i})"><use href="#${id}"/></g>`
      + `<path class="edge" d="${sector(90, i, d)}"/></g>`;
  });
  return `<svg class="${cls}" viewBox="-101 -101 202 202" aria-hidden="true" focusable="false"><defs>${defs}</defs>${body}</svg>`;
}
// the small picture on a "cut into …" button: just the cuts
const cutIcon = d => `<svg viewBox="-21 -21 42 42" aria-hidden="true"><circle r="18" fill="#FFD45E" stroke="#C9772E" stroke-width="4"/>${
  range(d).map(i => `<path d="M0 0L${xy(18, i / d)}" stroke="#B9602A" stroke-width="2.4"/>`).join('')}</svg>`;

/* a fraction, stacked with a bar */
function frac(n, d, cls = '') {
  const f = make('span', 'fr ' + cls);
  f.setAttribute('role', 'img');
  f.setAttribute('aria-label', `${n} out of ${d}`);
  make('b', 'top', f, String(n));
  make('i', 'bar', f);
  make('b', 'bot', f, String(d));
  return f;
}

/* ---------- rounds ---------- */
const DENS = [2, 3, 4, 6, 8];
const PAIRS = [[2, 1], [3, 1], [4, 1], [2, 2], [3, 2], [2, 3], [4, 2], [2, 4]];   // friends × slices each
const OPENING = [
  { friends: 4, slices: 4, ask: 'one', eat: 1 },     // 1/4
  { friends: 3, slices: 3, ask: 'gone', eat: 2 },    // 2/3
  { friends: 4, slices: 4, ask: 'left', eat: 1 },    // 3/4
  { friends: 3, slices: 6, ask: 'one', eat: 1 },     // 2/6
  { friends: 4, slices: 8, ask: 'gone', eat: 3 },    // 6/8
];
function randomShare(last) {
  let r;
  do {
    const [friends, each] = pick(PAIRS);
    r = { friends, slices: friends * each, ask: pick(['one', 'gone', 'left']), eat: 1 + Math.floor(Math.random() * (friends - 1)) };
  } while (last && r.friends === last.friends && r.slices === last.slices);
  return r;
}
const allFracs = DENS.flatMap(d => range(d - 1).map(i => ({ n: i + 1, d })));
const OPEN2 = [
  { kind: 'more', a: { n: 1, d: 3 }, b: { n: 1, d: 4 } },
  { kind: 'same', a: { n: 1, d: 2 }, b: 4 },
  { kind: 'more', a: { n: 1, d: 8 }, b: { n: 1, d: 4 } },        // the trap: 8 is bigger than 4
  { kind: 'same', a: { n: 2, d: 3 }, b: 6 },
  { kind: 'more', a: { n: 3, d: 4 }, b: { n: 5, d: 8 } },
  { kind: 'same', a: { n: 3, d: 4 }, b: 8 },
  { kind: 'more', a: { n: 1, d: 2 }, b: { n: 3, d: 6 } },        // the same
];
// every "make the same" there is: the second pizza can be cut to show exactly a
const SAMES = allFracs.flatMap(a => DENS.filter(d => d !== a.d && (a.n * d) % a.d === 0).map(b => ({ kind: 'same', a, b })));
function randomMore() {
  const roll = Math.random();
  const unit = allFracs.filter(f => f.n === 1);
  let a, b;
  do {
    a = pick(roll < .4 ? unit : allFracs);
    b = pick(roll < .4 ? unit : allFracs);
  } while (a.d === b.d && a.n === b.n || (roll >= .4 && roll < .6 ? compare(a, b) !== 0 : compare(a, b) === 0));
  return { kind: 'more', a, b };
}
const sameKey = r => r && `${r.kind} ${r.a.n}/${r.a.d} ${r.b.n || r.b}`;
function randomCompare(kind, last) {
  let r;
  do r = kind === 'same' ? pick(SAMES) : randomMore(); while (sameKey(r) === sameKey(last));
  return r;
}

// exact rounds from the address, for tests and links; anything odd is quietly ignored
function urlRound(lv) {
  const q = new URLSearchParams(location.search);
  const readFrac = text => {
    const m = /^(\d)-(\d)$/.exec(text || '');
    return m && DENS.includes(+m[2]) && +m[1] > 0 && +m[1] < +m[2] ? { n: +m[1], d: +m[2] } : null;
  };
  if (lv === 1) {
    const friends = +q.get('friends'), slices = +q.get('slices');
    if (!PAIRS.some(([f, e]) => f === friends && f * e === slices)) return null;
    const ask = ['one', 'gone', 'left'].includes(q.get('ask')) ? q.get('ask') : 'one';
    const eat = +q.get('eat');
    return { friends, slices, ask, eat: Number.isInteger(eat) && eat > 0 && eat < friends ? eat : 1 };
  }
  const a = readFrac(q.get('a'));
  if (!a) return null;
  if (q.get('kind') === 'same') {
    const b = +q.get('b');
    return SAMES.find(s => s.a.n === a.n && s.a.d === a.d && s.b === b) || null;
  }
  const b = readFrac(q.get('b'));
  return b ? { kind: 'more', a, b } : null;
}

/* ---------- state ---------- */
let level = 1, count = 0, game = null, token = 0, seat = 0, previous = null;
const say = text => { $('#say').textContent = text; };
const setPhase = p => { game.phase = p; document.body.dataset.phase = p; };
const HOLD = 2600;                                   // time for a young child to read one line

function newRound(forced) {
  token++;
  stopVoices();
  $('#fx').textContent = '';
  $('#table').textContent = '';
  $('#dock').textContent = '';
  seat = count ? (seat + (game ? game.cast.length : 1)) % WHO.length : 0;
  let r = forced;
  if (!r) {
    if (level === 1) r = OPENING[count] || randomShare(previous);
    else r = OPEN2[count] || randomCompare(count % 2 ? 'same' : 'more', previous);
  }
  previous = r;
  count++;
  const people = level === 1 ? r.friends : 2;
  game = { ...r, cast: range(people).map(i => (seat + i) % WHO.length) };
  delete document.body.dataset.kind;
  Object.assign(document.body.dataset, level === 1
    ? { level, friends: r.friends, slices: r.slices, ask: r.ask, eat: r.eat }
    : { level, kind: r.kind, a: `${r.a.n}-${r.a.d}`, b: r.kind === 'same' ? r.b : `${r.b.n}-${r.b.d}` });
  level === 1 ? startShare() : game.kind === 'more' ? startMore() : startSame();
}

/* ============================================================
   Level 1 — fair slices
   ============================================================ */
const each = () => game.slices / game.friends;       // what a fair cut gives each friend
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const listed = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0];
const friendBox = i => $(`.friend[data-i="${i}"]`);
const mood = (i, m) => setFace(friendBox(i), game.cast[i], m);
const moodAll = m => game.cast.forEach((_, i) => mood(i, m));

function startShare() {
  game.tried = new Set();
  const table = $('#table');
  make('div', 'pizza', table).id = 'pizza';
  game.cast.forEach((who, i) => {
    const box = make('div', 'friend', table);
    box.dataset.i = i;
    box.dataset.who = WHO[who];
    makeFace(box, who);
    const plate = make('div', 'plate', box);
    plate.setAttribute('role', 'img');
  });
  wholePizza();
  layout();
  askCut();
}
function wholePizza() {
  game.cut = 0;
  game.has = game.cast.map(() => []);               // slice numbers on each friend's plate
  $('#pizza').innerHTML = pizzaSVG(1);
  game.cast.forEach((_, i) => drawPlate(i));
}
// Every plate in a round is zoomed the same: onto the biggest share anyone may hold, so fair
// plates look equal and unfair ones unequal. It is the smallest circle round that many slices.
function plateView() {
  const turn = Math.min(1, each() / game.cut), R = 92;
  const half = turn * Math.PI;                       // half the angle of the share
  const r = turn >= .5 ? R : turn >= .25 ? R * Math.sin(half) : R / (2 * Math.cos(half));
  const out = turn >= .5 ? 0 : turn >= .25 ? R * Math.cos(half) : r;
  const [x, y] = xy(out, turn / 2), side = 2 * r * 1.08;
  return { x: x - side / 2, y: y - side / 2, side };
}
function drawPlate(i) {
  const plate = friendBox(i).querySelector('.plate');
  const slices = game.has[i];
  plate.textContent = '';
  if (slices.length) {
    plate.innerHTML = pizzaSVG(game.cut, { present: new Set(range(slices.length)), holes: false, plate: false, gap: 1 });
    const v = plateView();
    plate.firstChild.setAttribute('viewBox', `${v.x} ${v.y} ${v.side} ${v.side}`);
  }
  plate.setAttribute('aria-label', `${NAMES[game.cast[i]]} has ${plural(slices.length, 'slice')}`);
  friendBox(i).dataset.count = slices.length;
}

function askCut() {
  setPhase('cut');
  say(`${game.friends} friends want ${plural(each(), 'slice')} each. How many slices will you cut?`);
  const dock = $('#dock'); dock.textContent = '';
  dock.className = 'cuts';
  DENS.forEach(d => {
    const b = make('button', 'cutBtn', dock);
    b.type = 'button';
    b.dataset.d = d;
    b.innerHTML = cutIcon(d);
    make('span', '', b, String(d));
    b.setAttribute('aria-label', `Cut into ${d} slices${game.tried.has(d) ? ', already tried' : ''}`);
    b.disabled = game.tried.has(d);
    b.addEventListener('click', () => cut(d));
  });
}

async function cut(d) {
  if (game.phase !== 'cut' || game.tried.has(d)) return;
  setPhase('cutting');
  const my = token;
  $('#dock').textContent = '';
  game.cut = d;
  say(`Cutting into ${d} equal slices.`);
  const box = $('#pizza');
  box.innerHTML = pizzaSVG(d, { gap: 0 });
  snip();
  if (!calm()) {                                     // the knife: one line after another
    const svg = box.firstChild;
    for (let i = 0; i < d; i++) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', `M0 0L${xy(92, i / d)}`);
      line.setAttribute('class', 'knife');
      svg.appendChild(line);
      blip();
      await wait(130);
      if (my !== token) return;
    }
    await wait(200);
    if (my !== token) return;
  }
  box.innerHTML = pizzaSVG(d);
  game.cast.forEach((_, i) => drawPlate(i));
  setPhase('give');
  say('Now give out the slices. Tap a slice, or drag it to a friend.');
  speak(game.cast[0], 'cut');
  box.querySelectorAll('.slice').forEach(wireSlice);
}

function wireSlice(node) {
  const i = +node.dataset.i;
  node.setAttribute('tabindex', '0');
  node.setAttribute('role', 'button');
  node.setAttribute('aria-label', `Slice ${i + 1} of ${game.cut}. Give it to a friend`);
  node.closest('svg').removeAttribute('aria-hidden');
  node.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    give(i, nextFriend());
  });
  draggable(node, {
    can: () => game.phase === 'give' && !node.classList.contains('gone'),
    tap: () => give(i, nextFriend()),
    ghost: () => sliceFlyer(i),
    drop: (e, held) => {
      const to = friendAt(e);
      if (to < 0) return false;
      const r = held.getBoundingClientRect();        // carry on from where the finger let go
      Object.assign(held.style, { left: r.left + 'px', top: r.top + 'px', transform: '' });
      held.classList.remove('held');
      return give(i, to, held);
    },
  });
}
// whoever has the fewest and still wants one
function nextFriend() {
  let best = -1;
  game.has.forEach((h, i) => { if (h.length < each() && (best < 0 || h.length < game.has[best].length)) best = i; });
  return best;
}
function friendAt(e) {
  return game.cast.findIndex((_, i) => {
    const r = friendBox(i).getBoundingClientRect();
    return e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8;
  });
}
// one slice as its own picture, the size of the pizza, to fly or drag
function sliceFlyer(i) {
  const r = $('#pizza').getBoundingClientRect();
  const f = make('div', 'flyer', $('#fx'));
  f.innerHTML = pizzaSVG(game.cut, { present: new Set([i]), holes: false, plate: false });
  Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const [x, y] = xy(55, (i + .5) / game.cut);
  f.style.transformOrigin = `${50 + x / 2.02}% ${50 + y / 2.02}%`;   // shrink about the slice itself
  return f;
}

async function give(i, to, flyer) {
  if (game.phase !== 'give' || to < 0) return false;
  const node = $(`#pizza .slice[data-i="${i}"]`);
  if (!node || game.has.some(h => h.includes(i))) return false;
  if (game.has[to].length >= each()) {
    soft();
    say(`${NAMES[game.cast[to]]} has enough. Give it to someone else.`);
    return false;
  }
  const my = token;
  game.has[to].push(i);                              // taken at once: a second tap does nothing
  game.flying = (game.flying || 0) + 1;
  const hadFocus = document.activeElement === node;
  const fly = flyer || sliceFlyer(i);
  node.classList.add('gone');
  node.removeAttribute('tabindex');
  if (hadFocus) $('#pizza .slice:not(.gone)')?.focus();
  await flyTo(fly, friendBox(to).querySelector('.plate'), i, game.has[to].length - 1);
  if (my !== token) return true;
  game.flying--;
  popS();
  drawPlate(to);
  const full = game.has.every(h => h.length === each());
  const out = game.has.reduce((sum, h) => sum + h.length, 0) === game.cut;
  if (!game.flying && (full || out)) full && out ? shared() : actOut(my);
  return true;
}
// turn slice i into the next place on a friend's plate while it flies there, then remove it
async function flyTo(fly, plate, i, j) {
  if (!calm()) {
    const from = fly.getBoundingClientRect(), to = plate.getBoundingClientRect();
    const [x, y] = xy(55, (i + .5) / game.cut), [u, v] = xy(55, (j + .5) / game.cut), view = plateView();
    const k = (to.width / view.side) / (from.width / 202);
    const sx = from.left + from.width * (.5 + x / 202), sy = from.top + from.height * (.5 + y / 202);
    const tx = to.left + to.width * (u - view.x) / view.side, ty = to.top + to.height * (v - view.y) / view.side;
    const turn = (((j - i) / game.cut * 360) % 360 + 540) % 360 - 180;   // the short way round
    await fly.animate([{ transform: 'none' }, { transform: `translate(${tx - sx}px,${ty - sy}px) rotate(${turn}deg) scale(${k})` }],
      { duration: 380, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' }).finished.catch(() => {});
  }
  fly.remove();
}

/* a wrong cut: show what happened, then the pizza is whole again */
async function actOut(my) {
  setPhase('acting');
  $('#dock').textContent = '';
  soft();
  const left = game.cut - game.has.reduce((sum, h) => sum + h.length, 0);
  const none = game.cast.map((_, i) => i).filter(i => !game.has[i].length);
  const names = none.length > 2 ? `${none.length} friends` : listed(none.map(i => NAMES[game.cast[i]]));
  if (left) {
    say(`${plural(left, 'slice')} ${left === 1 ? 'is' : 'are'} left over! Cut fewer slices.`);
    moodAll('surprised');
    $('#pizza').classList.add('look');
    speak(game.cast[0], 'left');
  } else {
    say(none.length ? `${names} ${none.length === 1 ? 'has' : 'have'} no slice! Cut more slices.`
      : `Not everyone has ${each()} slices. Cut more slices.`);
    game.cast.forEach((_, i) => {
      const short = game.has[i].length < each();
      mood(i, short ? 'sad' : 'happy');
      friendBox(i).classList.toggle('look', short);
    });
    if (none.length) speak(game.cast[none[0]], 'none');
  }
  game.tried.add(game.cut);
  await wait(HOLD);
  if (my !== token) return;
  $('#pizza').classList.remove('look');
  game.cast.forEach((_, i) => friendBox(i).classList.remove('look'));
  moodAll('neutral');
  wholePizza();
  askCut();
}

async function shared() {
  setPhase('cheer');
  const my = token;
  $('#dock').textContent = '';
  moodAll('happy');
  chime();
  say(`Fair! Everyone has ${plural(each(), 'slice')}.`);
  speak(game.cast[0], 'fair');
  await wait(HOLD - 600);
  if (my !== token) return;
  askName();
}

/* name the fraction */
function question() {
  const { ask, eat, slices } = game, k = each();
  const eaten = new Set(range(eat * k));                // side by side, easy to count
  const marked = ask === 'one' ? new Set(range(k)) : ask === 'gone' ? eaten : new Set(range(slices).filter(i => !eaten.has(i)));
  return { n: ask === 'one' ? k : marked.size, d: slices, marked, eaten };
}
// the right answer and two believable mistakes, never equal in value to it
function choices({ n, d }) {
  const right = { n, d };
  const likely = [{ n: d, d: n }, { n: d - n, d }, { n, d: d - n }];
  const spare = [{ n: n + 1, d }, { n: n - 1, d }, { n, d: d + 1 }, { n: n + 2, d }];
  const out = [];
  [...shuffle(likely), ...spare].forEach(c => {
    if (out.length < 2 && c.n > 0 && c.d > 0 && compare(c, right) && !out.some(o => o.n === c.n && o.d === c.d)) out.push(c);
  });
  return shuffle([right, ...out]);
}

function askName() {
  const q = game.q = question();
  setPhase('name');
  moodAll('neutral');
  const gone = game.ask !== 'one';
  // the pizza comes back: whole, or with the eaten places empty
  $('#pizza').innerHTML = pizzaSVG(game.cut, { present: gone ? new Set(range(game.cut).filter(i => !q.eaten.has(i))) : null });
  const svg = $('#pizza').firstChild;
  if (game.ask !== 'gone') svg.querySelectorAll('.slice').forEach(s => s.classList.add(q.marked.has(+s.dataset.i) ? 'mark' : 'dim'));
  else svg.querySelectorAll('.hole').forEach(h => h.classList.add('mark'));
  if (gone) {
    range(game.eat).forEach(i => {
      mood(i, 'happy');
      friendBox(i).querySelector('.plate').classList.add('eaten');
    });
    const who = game.eat > 2 ? `${game.eat} friends` : listed(range(game.eat).map(i => NAMES[game.cast[i]]));
    say(`${who} ate. How much of the pizza is ${game.ask === 'gone' ? 'gone' : 'left'}?`);
  } else {
    mood(0, 'thinking');
    friendBox(0).classList.add('look');
    say(`Look at ${NAMES[game.cast[0]]}'s part. What fraction of the pizza is it?`);
  }
  speak(game.cast[game.cast.length - 1], 'think');
  const dock = $('#dock'); dock.textContent = '';
  dock.className = 'opts';
  choices(q).forEach(c => {
    const b = make('button', 'guess', dock);
    b.type = 'button';
    Object.assign(b.dataset, { n: c.n, d: c.d, right: c.n === q.n && c.d === q.d ? '1' : '0' });
    b.setAttribute('aria-label', `${c.n} out of ${c.d}`);
    b.appendChild(frac(c.n, c.d)).setAttribute('aria-hidden', 'true');
    b.addEventListener('click', () => answer(b, c));
  });
}

function answer(btn, c) {
  if (game.phase !== 'name' || btn.disabled) return;
  const q = game.q;
  if (c.n !== q.n || c.d !== q.d) {
    soft();
    btn.disabled = true;
    btn.classList.add('tried');
    btn.setAttribute('aria-label', `${c.n} out of ${c.d}, already tried`);
    const what = game.ask === 'one' ? 'in that part' : game.ask;
    say(c.d !== q.d ? `The bottom number is all the slices in the whole pizza: ${q.d}.`
      : `The top number is the slices ${what}. Count them!`);
    return;
  }
  setPhase('done');
  moodAll('happy');
  $('#pizza').classList.add('counted');
  const word = game.ask === 'one' ? 'in this part' : game.ask === 'gone' ? 'gone' : 'left';
  say(`Yes! ${q.n} of the ${q.d} equal slices ${q.n === 1 ? 'is' : 'are'} ${word}.`);
  const card = make('div', 'meaning');
  card.appendChild(frac(q.n, q.d));
  const words = make('div', 'words2', card);
  make('span', 'wTop', words, `${q.n === 1 ? 'slice' : 'slices'} ${word}`);
  make('span', 'wBot', words, 'equal slices in all');
  numberSlices(q);
  finish(card);
}
// count the slices we are talking about, on the pizza
function numberSlices(q) {
  const svg = $('#pizza').firstChild;
  [...q.marked].sort((a, b) => a - b).forEach((i, k) => {
    const [x, y] = xy(52, (i + .5) / q.d);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'tally');
    g.setAttribute('transform', `translate(${x},${y})`);
    g.innerHTML = `<circle r="14"/><text dy=".36em">${k + 1}</text>`;
    svg.appendChild(g);
  });
}

// the end of every round: the sum in the dock, confetti, chime and the next pizza
function finish(card) {
  const dock = $('#dock'); dock.textContent = '';
  dock.className = 'done';
  dock.appendChild(card);
  const b = make('button', 'action next', dock, 'Next ▶');
  b.type = 'button'; b.id = 'btnNext';
  b.setAttribute('aria-label', 'Next pizza');
  b.addEventListener('click', () => { if (game.phase === 'done') { blip(); newRound(); } });
  chime();
  speak(game.cast[0], 'done');
  if (!calm()) confettiAt(innerWidth / 2, innerHeight * .45);
}

/* ============================================================
   Level 2 — same or more?
   ============================================================ */
function station(side, who) {
  const s = make('div', 'station', $('#table'));
  s.dataset.side = side;
  s.dataset.who = WHO[who];
  makeFace(s, who);
  const pizza = make(side === 'a' || game.kind === 'more' ? 'button' : 'div', 'pizza', s);
  if (pizza.tagName === 'BUTTON') pizza.type = 'button';
  pizza.id = 'pizza-' + side;
  make('div', 'label', s);
  return s;
}
const stationEl = side => $(`.station[data-side="${side}"]`);
const bothMood = m => ['a', 'b'].forEach((side, i) => setFace(stationEl(side), game.cast[i], m));
function drawShare(side, n, d) {
  $('#pizza-' + side).innerHTML = pizzaSVG(d, { present: new Set(range(n)) });
  const label = stationEl(side).querySelector('.label');
  label.textContent = '';
  label.appendChild(frac(n, d));
}
function compareCard(a, b) {
  const sign = compare(a, b);
  const card = make('div', 'sum');
  card.appendChild(frac(a.n, a.d));
  const op = make('b', 'op', card, sign > 0 ? '>' : sign < 0 ? '<' : '=');
  op.setAttribute('aria-label', sign > 0 ? 'is more than' : sign < 0 ? 'is less than' : 'is the same as');
  card.appendChild(frac(b.n, b.d));
  return card;
}
// slide one share on top of the other: the bigger one sticks out from under the smaller
async function prove(my) {
  game.proved = true;
  const bShown = game.kind === 'same' ? { n: game.have, d: game.b } : game.b;
  const fromSide = compare(game.a, bShown) > 0 ? 'b' : 'a', toSide = fromSide === 'a' ? 'b' : 'a';
  const share = fromSide === 'a' ? game.a : bShown;
  const src = $('#pizza-' + fromSide).querySelector('svg'), dst = $('#pizza-' + toSide).querySelector('svg');
  const ghost = make('div', 'ghost', $('#pizza-' + toSide));
  ghost.innerHTML = pizzaSVG(share.d, { present: new Set(range(share.n)), holes: false, plate: false });
  popS();
  if (!calm()) {
    const a = src.getBoundingClientRect(), b = dst.getBoundingClientRect();
    await ghost.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }],
      { duration: 900, easing: 'ease-in-out' }).finished.catch(() => {});
    if (my !== token) return;
  }
}

/* which is more? */
function startMore() {
  station('a', game.cast[0]);
  station('b', game.cast[1]);
  drawShare('a', game.a.n, game.a.d);
  drawShare('b', game.b.n, game.b.d);
  ['a', 'b'].forEach((side, i) => {
    const f = game[side];
    $('#pizza-' + side).setAttribute('aria-label', `${NAMES[game.cast[i]]}'s share, ${f.n} out of ${f.d}. This one is more`);
    $('#pizza-' + side).addEventListener('click', () => choose(side));
  });
  const dock = $('#dock');
  dock.className = 'same';
  const b = make('button', 'action sameBtn', dock, 'They are the same');
  b.type = 'button'; b.id = 'btnSame';
  b.addEventListener('click', () => choose('same'));
  setPhase('more');
  layout();
  say('Who has more pizza? Tap it!');
}

async function choose(choice) {
  if (game.phase !== 'more') return;
  const sign = compare(game.a, game.b);
  const right = sign > 0 ? 'a' : sign < 0 ? 'b' : 'same';
  const first = !game.proved;
  setPhase('proving');
  const my = token;
  blip();
  if (first) {
    say("Let's put one on top of the other.");
    bothMood('thinking');
    await prove(my);
    if (my !== token) return;
  }
  const { a, b } = game;
  if (choice !== right) {
    setPhase('more');
    soft();
    say(right === 'same' ? 'Look! They cover the same. Tap "They are the same".'
      : 'Look! The one that sticks out is more. Tap it!');
    return;
  }
  setPhase('done');
  bothMood('happy');
  if (right !== 'same') stationEl(right).classList.add('winner');
  say(right === 'same' ? 'Yes! They are the same amount.'
    : a.n === b.n ? 'Yes! Fewer cuts make bigger slices.' : 'Yes! That share is bigger.');
  finish(compareCard(a, b));
}

/* make the same: the child adds and takes back slices, and says when it is the same */
function startSame() {
  game.have = 0;
  station('a', game.cast[0]);
  station('b', game.cast[1]);
  drawShare('a', game.a.n, game.a.d);
  drawShare('b', 0, game.b);
  $('#pizza-a').disabled = true;
  $('#pizza-a').setAttribute('aria-label', `${NAMES[game.cast[0]]}'s share, ${game.a.n} out of ${game.a.d}`);
  // on the pizza itself: an empty place takes a slice, a slice goes back (the buttons do the same)
  $('#pizza-b').addEventListener('click', e => {
    if (e.target.closest('.hole')) change(1);
    else if (e.target.closest('.slice')) change(-1);
  });
  const dock = $('#dock');
  dock.className = 'make';
  const less = make('button', 'action less', dock, '−');
  less.type = 'button'; less.id = 'btnLess';
  less.setAttribute('aria-label', 'Take one slice back');
  less.addEventListener('click', () => change(-1));
  const add = make('button', 'action add', dock);
  add.type = 'button'; add.id = 'btnAdd';
  add.setAttribute('aria-label', 'Add a slice');
  add.innerHTML = pizzaSVG(game.b, { present: new Set([0]), holes: false, plate: false, gap: 0, cls: 'mini' });
  const [x1, y1] = xy(92, 1 / game.b), wide = game.b === 2 ? 92 : x1;       // close up on the one slice
  add.querySelector('svg').setAttribute('viewBox', `-3 -95 ${wide + 6} ${95 + Math.max(3, y1 + 3)}`);
  make('span', '', add, 'Add');
  draggable(add, {
    can: () => game.phase === 'make' && game.have < game.b,
    tap: () => change(1),
    ghost: () => {
      const r = add.getBoundingClientRect(), f = make('div', 'flyer', $('#fx'));
      f.innerHTML = add.querySelector('svg').outerHTML;
      Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: '72px', height: '72px' });
      return f;
    },
    drop: (e, ghost) => {
      const r = $('#pizza-b').getBoundingClientRect();
      ghost.remove();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false;
      change(1);
      return true;
    },
  });
  const ok = make('button', 'action check', dock, 'Same now!');
  ok.type = 'button'; ok.id = 'btnCheck';
  ok.addEventListener('click', check);
  setPhase('make');
  makeButtons();
  layout();
  say(`Give ${NAMES[game.cast[1]]} as much pizza as ${NAMES[game.cast[0]]}. Then tap “Same now!”`);
}
function makeButtons() {
  const busy = game.phase !== 'make';
  $('#btnLess').disabled = busy || game.have === 0;
  $('#btnAdd').disabled = busy || game.have === game.b;
  $('#btnCheck').disabled = busy;
}

function change(by) {
  if (game.phase !== 'make') return;
  const have = game.have + by;
  if (have < 0 || have > game.b) return;
  game.have = have;
  by > 0 ? popS() : blip();
  document.querySelectorAll('.ghost').forEach(g => g.remove());   // the last check is over
  drawShare('b', have, game.b);
  bothMood('neutral');
  makeButtons();
  say(`${NAMES[game.cast[1]]} has ${plural(have, 'slice')}. Is it the same now?`);
}

async function check() {
  if (game.phase !== 'make') return;
  const name = NAMES[game.cast[1]];
  const shown = { n: game.have, d: game.b };
  const sign = compare(shown, game.a);
  if (!game.have) {
    soft();
    say(`${name} has no pizza yet. Add some!`);
    return;
  }
  setPhase('proving');
  makeButtons();
  const my = token;
  blip();
  document.querySelectorAll('.ghost').forEach(g => g.remove());
  bothMood('thinking');
  say("Let's put one on top of the other.");
  await prove(my);
  if (my !== token) return;
  if (sign) {
    setPhase('make');
    makeButtons();
    soft();
    // one slice away from the match is only "a bit" out
    const near = Math.abs(game.have - game.a.n * game.b / game.a.d) === 1;
    say(sign > 0 ? `${name} has ${near ? 'a bit ' : ''}more. Take ${near ? 'one' : 'some'} back.`
      : `${name} has ${near ? 'a bit ' : ''}less. Add ${near ? 'one' : 'some'} more.`);
    return;
  }
  setPhase('done');
  bothMood('happy');
  speak(game.cast[1], 'match');
  say(`Same amount of pizza, in ${game.b > game.a.d ? 'smaller' : 'bigger'} slices!`);
  finish(compareCard(game.a, shown));
}

/* ---------- tap or drag ---------- */
function draggable(node, { can, tap, ghost, drop }) {
  let from = null, fly = null, dragged = false;
  node.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  node.addEventListener('pointerdown', e => {
    dragged = false;
    if (e.button > 0 || from || !can()) return;
    from = { x: e.clientX, y: e.clientY };
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', e => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!fly && Math.hypot(dx, dy) < 10) return;
    if (!fly) {
      if (!can()) return;
      dragged = true;
      fly = ghost();
      fly.classList.add('held');
      node.classList.add('lifted');
    }
    fly.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const end = async (e, cancelled) => {
    if (!from) return;
    from = null;
    if (!fly) return;
    const held = fly;
    fly = null;
    node.classList.remove('lifted');
    // a slice keeps its picture and flies the rest of the way; a bad drop just lets go
    const taken = !cancelled && await drop(e, held);
    if (!taken) held.remove();
  };
  node.addEventListener('pointerup', e => end(e, false));
  node.addEventListener('pointercancel', e => end(e, true));
  node.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }        // the drag already did its job
    tap();
  });
}

function confettiAt(x, y) {
  const fx = $('#fx');
  const colors = ['#FF8FA3', '#6FD6A8', '#6FB9F2', '#FFC94D', '#B492F5', '#FFAB6B'];
  for (let i = 0; i < 30; i++) {
    const d = make('div', 'conf', fx);
    d.style.background = colors[i % colors.length];
    d.style.borderRadius = Math.random() < .4 ? '50%' : '3px';
    const dx = (Math.random() - .5) * 320, up = 80 + Math.random() * 180;
    d.animate([
      { transform: `translate(${x}px,${y}px)`, opacity: 1 },
      { transform: `translate(${x + dx * .6}px,${y - up}px) rotate(200deg)`, opacity: 1, offset: .4 },
      { transform: `translate(${x + dx}px,${y + 160}px) rotate(420deg)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 500, easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => d.remove(), () => {});
  }
}

/* ---------- sizes: everything from the window ---------- */
const place = (node, x, y, w, h) => Object.assign(node.style,
  { left: Math.round(x) + 'px', top: Math.round(y) + 'px', width: Math.floor(w) + 'px', height: Math.floor(h) + 'px' });

function sizes() {
  const W = document.documentElement.clientWidth, H = innerHeight;
  const land = W > H && H < 500;
  const phone = Math.min(W, H) < 500;
  document.body.classList.toggle('land', land);
  document.body.classList.toggle('wide', !land && W >= 700);
  const f = phone ? 18 : cl(20, Math.min(H * .028, W * .022), 34);
  const vars = { f, dh: land ? 0 : phone ? cl(84, H * .12, 100) : cl(96, H * .12, 150),
    dw: land ? cl(150, W * .22, 190) : 0 };
  for (const k in vars) document.body.style.setProperty('--' + k, Math.round(vars[k]) + 'px');
}

function layout() {
  sizes();
  const table = $('#table');
  if (!game || !table.firstChild) return;
  const w = table.clientWidth, h = table.clientHeight;
  level === 1 ? layoutShare(w, h) : layoutCompare(w, h);
}
// the pizza in the middle, the friends round it
function layoutShare(w, h) {
  const n = game.friends, g = 8, tall = h > w * .9;
  let S, face;
  const seats = [];
  if (tall) {                                        // friends above and below, face beside plate
    face = Math.floor(cl(44, Math.min(h * .14, (w - 24) / 4.3), 150));
    const sw = face * 2 + 6, rows = n === 2 ? 1 : 2;
    S = Math.floor(Math.min(w - 4, h - rows * (face + g) - 4, 760));
    const top = (h - S - rows * (face + g)) / 2;
    const topCount = n === 2 ? 0 : n - 2;
    const py = top + (topCount ? face + g : 0);
    const row = (k, y) => range(k).forEach(i => seats.push({ x: w / 2 - (k * sw + (k - 1) * 14) / 2 + i * (sw + 14), y, w: sw, h: face }));
    row(topCount, top);
    row(n - topCount, py + S + g);
    place($('#pizza'), (w - S) / 2, py, S, S);
  } else {                                           // friends left and right, face above plate
    face = Math.floor(cl(44, Math.min((h - 12) / 4.2, w * .13), 160));
    const sh = face * 2 + 4;
    S = Math.floor(Math.min(h - 4, w - 2 * (face + g + 4), 760));
    const left = Math.ceil(n / 2), x0 = (w - S) / 2;
    const col = (k, x) => range(k).forEach(i => seats.push({ x, y: h / 2 - (k * sh + (k - 1) * 8) / 2 + i * (sh + 8), w: face, h: sh }));
    col(left, x0 - face - g);
    col(n - left, x0 + S + g);
    place($('#pizza'), x0, (h - S) / 2, S, S);
  }
  document.body.style.setProperty('--face', face + 'px');
  $('#table').classList.toggle('tall', tall);
  seats.forEach((s, i) => place(friendBox(i), s.x, s.y, s.w, s.h));
}
// two shares, side by side or one above the other: whichever makes the bigger pizzas
function layoutCompare(w, h) {
  const gap = 12;
  const f = parseFloat(document.body.style.getPropertyValue('--f'));
  const labelH = Math.ceil(f * 3.3), face = Math.floor(cl(44, Math.min(h, w) * .17, 120));
  const beside = Math.floor(Math.min((w - gap) / 2 - 4, h - face - labelH - 12, 620));
  const sideW = Math.ceil(Math.max(face, f * 2.6));
  const stacked = Math.floor(Math.min((h - gap) / 2 - 4, w - sideW - 12, 620));
  const rowed = Math.floor(Math.min((w - gap * 3) / 2 - sideW - 8, h - 4, 620));
  const best = Math.max(beside, stacked, rowed);
  const mode = best === beside ? 'above' : best === stacked ? 'stack' : 'row';
  const stack = mode !== 'above';                  // face and fraction beside the pizza
  const S = best;
  $('#table').classList.toggle('stack', stack);
  document.body.style.setProperty('--face', face + 'px');
  ['a', 'b'].forEach((side, i) => {
    const s = stationEl(side);
    if (stack) {
      const sw = S + sideW + 8, sh = S;
      if (mode === 'row') place(s, w / 2 - (2 * sw + 3 * gap) / 2 + i * (sw + 3 * gap), (h - sh) / 2, sw, sh);
      else place(s, (w - sw) / 2, h / 2 - (2 * sh + gap) / 2 + i * (sh + gap), sw, sh);
    } else {
      const sh = face + S + labelH + 8;
      place(s, w / 2 - (2 * S + gap) / 2 + i * (S + gap), (h - sh) / 2, S, sh);
    }
    s.style.setProperty('--s', S + 'px');
    s.style.setProperty('--sw', sideW + 'px');
  });
}

/* ---------- screens, levels, links ---------- */
// Only the app context (?from=) is carried around; the hub checks it before using it.
const keptParams = () => location.search.slice(1).split('&').filter(p => p.startsWith('from='));
const urlFor = lv => location.pathname + '?' + [...keptParams(), 'level=' + lv].join('&');
const urlLevel = () => { const v = new URLSearchParams(location.search).get('level'); return v === '1' || v === '2' ? +v : 0; };

function playLevel(lv, forced) {
  level = lv;
  count = 0;
  previous = null;
  document.querySelectorAll('.lvl').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.level === lv)));
  newRound(forced);
}
const showIntro = on => {
  $('#intro').classList.toggle('hide', !on);
  $('#play').inert = on; $('#tools').inert = on;      // the game behind it is out of reach
};

document.querySelectorAll('.lvlBig').forEach(b => b.addEventListener('click', () => {
  if ($('#intro').classList.contains('hide')) return;
  ensureAC();
  history.pushState(null, '', urlFor(+b.dataset.level));   // Back returns to the intro
  showIntro(false);
  playLevel(+b.dataset.level);
  chime();
}));
document.querySelectorAll('.lvl').forEach(b => b.addEventListener('click', () => {
  history.replaceState(null, '', urlFor(+b.dataset.level));
  blip();
  playLevel(+b.dataset.level);
}));
$('#btnSkip').addEventListener('click', () => { blip(); newRound(); });
$('#btnSound').addEventListener('click', e => {
  muted = !muted;
  e.currentTarget.textContent = muted ? '🔇' : '🔊';
  e.currentTarget.setAttribute('aria-pressed', String(!muted));
  if (muted) stopVoices(); else blip();
});
addEventListener('popstate', () => {
  stopVoices();
  const lv = urlLevel();
  if (lv) { showIntro(false); playLevel(lv, urlRound(lv)); } else { token++; $('#fx').textContent = ''; showIntro(true); }
});
document.addEventListener('gesturestart', e => e.preventDefault()); // stop iOS page zoom
addEventListener('resize', layout);                                  // also covers turning the screen

{
  const kp = keptParams();
  const hub = location.pathname.replace(/fractions(\.html)?$/, '') + 'index.html' + (kp.length ? '?' + kp.join('&') : '');
  $('#backBtn').href = hub;
  $('.introBack').href = hub;
}
WHO.forEach(who => { const i = make('img', '', $('#introPals')); i.alt = ''; i.onerror = () => i.remove(); i.src = asset(`${who}-neutral.webp`); });

const boot = urlLevel();
if (boot) $('#intro').style.transition = 'none';
showIntro(!boot);
playLevel(boot || 1, boot ? urlRound(boot) : null);
