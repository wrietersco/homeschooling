/* ============================================================
   Math Games · Break & Share — division by partial quotients
   567 ÷ 2  →  500→250, 60→30, 7→3.5  →  250 + 30 + 3.5 = 283.5
   Vanilla JS + DOM. No frameworks, no build step.

   Every amount is an integer number of TENTHS (567 → 5670), so
   halves never produce floating-point noise on screen.
   ============================================================ */
'use strict';

const $ = s => document.querySelector(s);
function make(tag, cls, parent, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}
const fmt = t => t % 10 ? `${Math.floor(t / 10)}.${t % 10}` : String(t / 10);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- audio (same tiny synth as Division Playland) ---------- */
let AC = null, muted = false;
function ensureAC() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  AC && AC.state === 'suspended' && AC.resume();
}
document.addEventListener('pointerdown', ensureAC, { once: true });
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

/* ---------- places, levels & numbers ---------- */
const PLACES = [
  { id: 'h', tenths: 1000, name: 'hundred' },
  { id: 't', tenths: 100,  name: 'ten' },
  { id: 'o', tenths: 10,   name: 'one' },
];
const FACES = ['🦊', '🐼', '🐸'];
const digitsOf = n => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
const enoughChunks = n => digitsOf(n).filter(Boolean).length >= 2;

// A new level = one more entry here: its first round, and how to make the next ones.
const LEVELS = {
  1: {
    first: { n: 468, friends: 2 },
    make(round) {
      const friends = round % 3 === 2 ? 3 : 2;           // every third round: 3 friends
      const ok = friends === 3 ? [0, 3, 6, 9] : [0, 2, 4, 6, 8];
      const n = pick(ok.slice(1)) * 100 + pick(ok) * 10 + pick(ok);
      return { n, friends };
    },
    valid: ({ n }) => enoughChunks(n),
  },
  2: {
    first: { n: 567, friends: 2 },
    make: () => ({ n: 100 + Math.floor(Math.random() * 900), friends: 2 }),
    valid: ({ n }) => enoughChunks(n) && digitsOf(n).some(d => d % 2),
  },
};

/* ---------- state ---------- */
let level = 1, round = 0, game = null, token = 0;
const recent = [];
const say = text => { $('#say').textContent = text; };
const setPhase = p => { game.phase = p; document.body.dataset.phase = p; };

function newRound(fresh) {
  const L = LEVELS[level];
  let r = L.first;
  if (!fresh) {
    round++;
    do r = L.make(round); while (!L.valid(r) || recent.includes(r.n));
  } else { round = 0; recent.length = 0; }
  recent.push(r.n);
  if (recent.length > 8) recent.shift();
  start(r);
}

function start({ n, friends }) {
  token++;
  const digits = digitsOf(n);
  game = { n, friends, phase: 'see', chosen: null,
    chunks: PLACES.map((p, i) => ({ ...p, count: digits[i], value: digits[i] * p.tenths, broken: false, shared: false }))
      .filter(c => c.count),
    parts: {} };                                   // place id → each friend's share (tenths)
  Object.assign(document.body.dataset, { level, number: n, friends });
  setPhase('see');
  $('#fx').textContent = '';
  $('#dock').textContent = '';
  $('#sums').textContent = '';
  $('#joinBox').hidden = true; $('#joinBox').textContent = '';
  $('#stage').classList.remove('done');

  const big = $('#big'); big.textContent = '';
  String(n).split('').forEach((d, i) => make('span', 'd-' + PLACES[i].id, big, d));

  const pile = $('#pile'); pile.textContent = ''; pile.hidden = false; pile.className = 'whole';
  game.chunks.forEach(c => {
    const b = make('button', `chunk c-${c.id}`, pile);
    b.type = 'button';
    b.dataset.place = c.id;
    b.setAttribute('aria-label', `${c.count} ${c.name}${c.count > 1 ? 's' : ''}`);
    const blocks = make('span', 'blocks', b);
    for (let i = 0; i < c.count; i++) make('span', 'blk ' + c.id, blocks);
    make('span', 'tag', b, fmt(c.value));
    draggable(b, c);
    c.el = b;
  });

  const box = $('#friends'); box.textContent = '';
  box.className = 'n' + friends;
  for (let i = 0; i < friends; i++) {
    const f = make('div', 'friend', box);
    make('div', 'face', f, FACES[i]);
    const basket = make('div', 'basket', f);
    PLACES.forEach(p => make('div', 'row r-' + p.id, basket));
    make('div', 'total', f);
  }
  say(`Share ${n} with ${friends} friends. Pull the blocks apart!`);
}

/* ---------- tap or drag ---------- */
function draggable(node, chunk) {
  let from = null, dragged = false;
  // or Chrome reads a quick drag as a flick and swallows the child's next tap
  node.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  node.addEventListener('pointerdown', e => {
    if (e.button > 0 || chunk.shared) return;
    from = { x: e.clientX, y: e.clientY }; dragged = false;
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', e => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!dragged && Math.hypot(dx, dy) < 10) return;
    if (game.phase === 'dealing') return;
    dragged = true;
    node.classList.add('drag');
    node.style.transform = `translate(${dx}px,${dy}px)`;
    $('#friends').classList.toggle('over', game.phase !== 'see' && overFriends(e));
  });
  const drop = (e, cancelled) => {
    if (!from) return;
    from = null;
    node.classList.remove('drag');
    node.style.transform = '';
    $('#friends').classList.remove('over');
    if (!dragged || cancelled) return;
    // pulling a group off works anywhere; sharing needs a drop on the friends
    if (game.phase === 'see' && !chunk.broken) breakOff(chunk);
    else if (overFriends(e)) choose(chunk);
  };
  node.addEventListener('pointerup', e => drop(e, false));
  node.addEventListener('pointercancel', e => drop(e, true));
  node.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }    // the drag already did its job
    if (game.phase === 'see') breakOff(chunk);
    else choose(chunk);
  });
}
function overFriends(e) {
  const r = $('#friends').getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 24 && e.clientY <= r.bottom;
}

/* ---------- 2. break ---------- */
function breakOff(chunk) {
  if (chunk.broken) return;
  chunk.broken = true;
  chunk.el.classList.add('broken');
  chunk.el.setAttribute('aria-label', fmt(chunk.value));
  popS();
  const left = game.chunks.filter(c => !c.broken);
  if (left.length) { say(`${fmt(chunk.value)}! Pull the next one.`); return; }
  $('#pile').className = 'apart';
  setPhase('share');
  say(`${game.n} = ${game.chunks.map(c => fmt(c.value)).join(' + ')}. Now give one to your friends!`);
}

/* ---------- 3. share (predict, then deal) ---------- */
function choose(chunk) {
  if (chunk.shared || !['share', 'predict'].includes(game.phase)) return;
  game.chosen = chunk;
  setPhase('predict');
  game.chunks.forEach(c => c.el.classList.toggle('chosen', c === chunk));
  blip();
  say(`Share ${fmt(chunk.value)}. How much does each friend get?`);
  const answer = chunk.value / game.friends, u = chunk.tenths;
  const near = [answer - u / 2, answer + u / 2, answer - u, answer + u, chunk.value]
    .filter(v => v > 0 && v !== answer);
  const wrong = shuffle([...new Set(near)]).slice(0, 2);
  const dock = $('#dock'); dock.textContent = '';
  shuffle([answer, ...wrong]).forEach(v => {
    const b = make('button', 'guess', dock, fmt(v));
    b.type = 'button';
    b.dataset.right = v === answer ? '1' : '0';
    b.addEventListener('click', () => guess(b, chunk, v === answer));
  });
}

async function guess(btn, chunk, right) {
  if (game.phase !== 'predict') return;
  setPhase('dealing');
  const my = token;
  btn.classList.add(right ? 'yes' : 'no');
  $('#dock').querySelectorAll('button').forEach(b => { b.disabled = true; });
  right ? chime() : soft();
  say(right ? 'Yes! Watch them go.' : 'Good try! Deal them out and see.');
  await wait(550);
  if (my !== token) return;
  $('#dock').textContent = '';
  await deal(chunk, my);
}

const slot = (friend, place, half) =>
  make('span', `blk ${place}${half ? ' half' : ''}`, $('#friends').children[friend].querySelector('.r-' + place));

// Fly a copy of a block from one spot to another, above everything.
async function fly(fromRect, target, cls, ms = 340) {
  if (calm()) return;
  const to = target.getBoundingClientRect();
  const g = make('span', 'flyer ' + cls, $('#fx'));
  Object.assign(g.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
  const dx = fromRect.left - to.left, dy = fromRect.top - to.top;
  const sx = fromRect.width / to.width || 1, sy = fromRect.height / to.height || 1;
  const a = g.animate(
    [{ transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transform: 'none' }],
    { duration: ms, easing: 'cubic-bezier(.3,.8,.3,1)' });
  await a.finished.catch(() => {});
  g.remove();
}

async function deal(chunk, my) {
  const n = game.friends, pieces = [...chunk.el.querySelectorAll('.blk')];
  const whole = chunk.count - chunk.count % n;
  for (let i = 0; i < whole; i++) {             // one to each friend, in turn
    const src = pieces[i], dst = slot(i % n, chunk.id);
    dst.style.visibility = 'hidden';
    const rect = src.getBoundingClientRect();
    src.style.visibility = 'hidden';
    await fly(rect, dst, 'blk ' + chunk.id);
    if (my !== token) return;
    dst.style.visibility = '';
    blip();
    await wait(calm() ? 140 : 40);
    if (my !== token) return;
  }
  if (chunk.count % n) {                        // the odd one out cracks in half (2 friends)
    await crack(chunk, pieces[whole], my);
    if (my !== token) return;
  }
  finishChunk(chunk);
}

async function crack(chunk, src, my) {
  say(`One ${chunk.name} is left over. Crack it!`);
  const box = $('#friends').getBoundingClientRect();
  const mid = make('span', `flyer blk ${chunk.id} cracker`, $('#fx'));
  const rect = src.getBoundingClientRect();
  const k = Math.max(1.4, 56 / Math.max(rect.width, rect.height));   // big enough to watch it crack
  const w = rect.width * k, h = rect.height * k;
  Object.assign(mid.style, { width: w + 'px', height: h + 'px',
    left: box.left + box.width / 2 - w / 2 + 'px', top: box.top + box.height / 2 - h / 2 + 'px' });
  mid.style.visibility = 'hidden';
  src.style.visibility = 'hidden';
  await fly(rect, mid, 'blk ' + chunk.id);
  if (my !== token) return;
  mid.style.visibility = '';
  await wait(350);
  if (my !== token) return;
  mid.remove();
  const each = fmt(chunk.tenths / 2);           // what one half is worth: 50, 5 or 0.5
  const halves = make('div', `halves ${chunk.id}`, $('#fx'));
  const blocks = [0, 1].map(() => {
    const card = make('div', 'halfCard', halves);
    const block = make('span', `blk ${chunk.id} half`, make('div', 'halfArt', card));
    make('b', 'halfValue', card, each);
    return block;
  });
  halves.style.top = box.top + box.height / 2 - halves.offsetHeight / 2 + 'px';
  halves.style.left = box.left + box.width / 2 - halves.offsetWidth / 2 + 'px';
  say(`${fmt(chunk.tenths)} cracks into ${each} and ${each}.`);
  snip();
  await wait(1500);                             // time to read it, motion or not
  if (my !== token) return;
  const from = blocks.map(el => el.getBoundingClientRect());
  halves.remove();
  const flights = [0, 1].map(i => {
    const dst = slot(i, chunk.id, true);
    dst.style.visibility = 'hidden';
    return fly(from[i], dst, `blk ${chunk.id} half`, 420).then(() => { dst.style.visibility = ''; });
  });
  await Promise.all(flights);
  popS();
}

function finishChunk(chunk) {
  const each = chunk.value / game.friends;
  chunk.shared = true;
  chunk.el.remove();
  game.parts[chunk.id] = each;
  const text = `${fmt(chunk.value)} ÷ ${game.friends} = ${fmt(each)}`;
  make('span', `sum c-${chunk.id}`, $('#sums'), text);
  const parts = orderedParts().map(p => fmt(p.each)).join(' + ');
  document.querySelectorAll('.friend .total').forEach(t => { t.textContent = parts; });
  if (game.chunks.some(c => !c.shared)) {
    setPhase('share');
    say(`${text}. Share the next one!`);
    return;
  }
  setPhase('join');
  $('#pile').hidden = true;
  say(`All shared! Join the parts.`);
  const b = make('button', 'action join', $('#dock'), 'Join ➕');
  b.type = 'button'; b.id = 'btnJoin';
  b.addEventListener('click', join);
}
const orderedParts = () => PLACES.filter(p => p.id in game.parts).map(p => ({ id: p.id, each: game.parts[p.id] }));

/* ---------- 4. join ---------- */
async function join() {
  if (game.phase !== 'join') return;
  setPhase('joining');
  const my = token;
  $('#dock').textContent = '';
  $('#stage').classList.add('done');
  const parts = orderedParts();
  const total = parts.reduce((s, p) => s + p.each, 0);
  const box = $('#joinBox'); box.textContent = ''; box.hidden = false;
  const line = make('div', 'addline', box);
  const chips = [];
  parts.forEach((p, i) => {
    if (i) make('span', 'plus', line, '+');
    chips.push(make('span', 'part c-' + p.id, line, fmt(p.each)));
  });
  popS();
  if (!calm()) {
    const from = $('.friend .total').getBoundingClientRect();
    chips.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      c.animate([{ transform: `translate(${from.left - r.left}px,${from.top - r.top}px) scale(.6)`, opacity: 0 },
        { transform: 'none', opacity: 1 }], { duration: 500, delay: i * 160, fill: 'backwards' });
    });
    await wait(1100);
    if (my !== token) return;
  }
  make('span', 'plus', line, '=');
  make('span', 'part total-part', line, fmt(total));
  make('div', 'answer', box, `${game.n} ÷ ${game.friends} = ${fmt(total)}`);
  setPhase('done');
  chime();
  say(`Each friend gets ${fmt(total)}. You did it! 🎉`);
  if (!calm()) confettiAt(innerWidth / 2, innerHeight * .45);
  const b = make('button', 'action next', $('#dock'), 'Next number ▶');
  b.type = 'button'; b.id = 'btnNext';
  b.addEventListener('click', () => { blip(); newRound(false); });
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

/* ---------- screens, levels, links ---------- */
// Only the app context (?from=) is carried around; the hub checks it before using it.
const keptParams = () => location.search.slice(1).split('&').filter(p => p.startsWith('from='));
const urlFor = lv => location.pathname + '?' + [...keptParams(), ...(lv ? ['level=' + lv] : [])].join('&');
const urlLevel = () => { const v = new URLSearchParams(location.search).get('level'); return LEVELS[v] ? Number(v) : 0; };

function playLevel(lv) {
  level = lv;
  document.querySelectorAll('.lvl').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.level === lv)));
  newRound(true);
}
function showIntro(on) { $('#intro').classList.toggle('hide', !on); }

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
$('#btnSkip').addEventListener('click', () => { blip(); newRound(false); });
$('#btnSound').addEventListener('click', e => {
  muted = !muted;
  e.currentTarget.textContent = muted ? '🔇' : '🔊';
  e.currentTarget.setAttribute('aria-pressed', String(!muted));
  if (!muted) blip();
});
addEventListener('popstate', () => {
  const lv = urlLevel();
  if (lv) { showIntro(false); playLevel(lv); } else showIntro(true);
});
document.addEventListener('gesturestart', e => e.preventDefault()); // stop iOS page zoom

{
  const kp = keptParams();
  const hub = location.pathname.replace(/share(\.html)?$/, '') + 'index.html' + (kp.length ? '?' + kp.join('&') : '');
  $('#backBtn').href = hub;
  $('.introBack').href = hub;
}

const boot = urlLevel();
if (boot) { $('#intro').style.transition = 'none'; showIntro(false); }
playLevel(boot || 1);
