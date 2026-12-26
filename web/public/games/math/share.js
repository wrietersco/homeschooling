/* ============================================================
   Math Games · Break & Share — division by partial quotients
   567 ÷ 2  →  500→250, 60→30, 7→3.5  →  250 + 30 + 3.5 = 283.5
   Shared with 2 to 5 friends. Vanilla JS + DOM. No frameworks, no build step.

   Every amount is an integer number of 300ths (567 → 170100), so halves,
   quarters, fifths and thirds are all exact and never rounded.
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
const ONE = 300;                                     // units in a whole one
function fmt(units) {
  const whole = Math.floor(units / ONE), rest = units % ONE;
  if (!rest) return String(whole);
  if (rest % (ONE / 3) === 0) return (whole || '') + (rest === ONE / 3 ? '⅓' : '⅔');
  return `${whole}.${String(rest / 3).padStart(2, '0').replace(/0$/, '')}`;   // 75 → 0.25
}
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

/* ---------- the friends' faces and voices (share/) ---------- */
const ASSET_V = '20261228';                          // bump when a file in share/ changes
const asset = name => `share/${name}?v=${ASSET_V}`;
const WHO = ['fox', 'panda', 'frog', 'rabbit', 'elephant'];
const MOODS = ['neutral', 'happy', 'sad', 'thinking', 'surprised'];
const SITUATIONS = ['happy', 'less', 'none', 'fair', 'think', 'left', 'crack', 'done'];
const LINES = SITUATIONS.flatMap(s => [`${s}-1`, `${s}-2`]);

const clips = {};                                    // name → Promise of the file (null if it failed)
const fetchClip = name => clips[name] = clips[name] ||
  fetch(asset(name + '.mp3')).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
const decoded = {};
const decodeClip = name => decoded[name] = decoded[name] ||
  fetchClip(name).then(data => data && new Promise(done => AC.decodeAudioData(data.slice(0), done, () => done(null))));

let voiceTurn = 0, stopLine = null;                  // a new turn silences whoever is talking
function stopVoices() {
  voiceTurn++;
  stopLine && stopLine();
  stopLine = null;
}
// Plays one line and resolves when it ends. Muted, blocked or missing: resolves at once.
async function playLine(name, turn) {
  if (muted || !AC || document.hidden) return;
  if (AC.state === 'suspended') AC.resume();
  const buffer = await Promise.race([decodeClip(name), wait(800)]);   // never hang on audio
  if (!buffer || turn !== voiceTurn || muted || AC.state !== 'running') return;
  const source = AC.createBufferSource(), gain = AC.createGain();
  source.buffer = buffer;
  gain.gain.value = .9;
  source.connect(gain).connect(AC.destination);
  document.body.dataset.voices = `${document.body.dataset.voices || ''} ${name}`.trim();
  await new Promise(done => {
    stopLine = () => { try { source.stop(); } catch (e) {} done(); };
    source.onended = done;
    source.start();
    setTimeout(done, buffer.duration * 1000 + 500);
  });
  stopLine = null;
}
async function speak(names) {                        // one at a time
  stopVoices();
  const turn = voiceTurn;
  for (const name of names) {
    if (turn !== voiceTurn) return;
    await playLine(name, turn);
    await wait(120);
  }
}
// friend = a place at the table (0 …); game.cast says which animal sits there
const lastTake = {};                                 // never the same take twice running
function lineFor(friend, kind) {
  const key = `${WHO[game.cast[friend]]}-${kind}`;
  return `${key}-${lastTake[key] = lastTake[key] ? 3 - lastTake[key] : pick([1, 2])}`;
}
let lastSpeaker;                                     // nobody does all the talking
function react(kind) {
  const friend = pick(game.cast.map((who, i) => i).filter(i => game.cast[i] !== lastSpeaker));
  lastSpeaker = game.cast[friend];
  return speak([lineFor(friend, kind)]);
}

// Only the friends at the table are fetched; the others when they first come. Pictures first.
const fetched = new Set();
let ready = false;                                   // after the first screen is up
function preload(cast) {
  if (!ready) return;
  const coming = cast.map(i => WHO[i]).filter(who => !fetched.has(who));
  coming.forEach(who => { fetched.add(who); MOODS.forEach(mood => { new Image().src = asset(`${who}-${mood}.webp`); }); });
  coming.forEach(who => LINES.forEach(line => fetchClip(`${who}-${line}`)));
}
addEventListener('load', () => setTimeout(() => { ready = true; preload(game.cast); }, 300));
document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoices(); });

/* ---------- places, levels & numbers ---------- */
const PLACES = [
  { id: 'h', units: 100 * ONE, name: 'hundred' },
  { id: 't', units: 10 * ONE,  name: 'ten' },
  { id: 'o', units: ONE,       name: 'one' },
];
const FACES = ['🦊', '🐼', '🐸', '🐰', '🐘'];
const NAMES = ['Fox', 'Panda', 'Frog', 'Rabbit', 'Elephant'];
const CHOICES = [2, 3, 4, 5];                        // how many friends can share
const HOLD = 2500;                                   // time for a young child to read one line
const digitsOf = n => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
const enoughChunks = n => digitsOf(n).filter(Boolean).length >= 2;

// A new level = one more entry here: its first number for each number of friends, and its rule.
const LEVELS = {
  1: {                                               // every digit shares evenly
    first: { 2: 468, 3: 639, 4: 848, 5: 555 },
    ok: (digits, friends) => digits.every(d => d % friends === 0),
  },
  2: {                                               // something must be cut; for 3, only a one
    first: { 2: 567, 3: 367, 4: 567, 5: 678 },
    ok: (digits, friends) => digits.some(d => d % friends) && (friends !== 3 || (!(digits[0] % 3) && !(digits[1] % 3))),
  },
};
const numbersFor = (lv, friends) => Array.from({ length: 900 }, (_, i) => i + 100)
  .filter(n => enoughChunks(n) && LEVELS[lv].ok(digitsOf(n), friends));

/* ---------- state ---------- */
let level = 1, friends = 2, seat = 0, game = null, token = 0;
const say = text => { $('#say').textContent = text; };
const setPhase = p => { game.phase = p; document.body.dataset.phase = p; };

function newRound(fresh) {
  // who comes moves round the table, so with fewer than five everyone still gets a turn
  seat = fresh ? 0 : (seat + game.friends) % WHO.length;
  const n = fresh ? LEVELS[level].first[friends]
    : pick(numbersFor(level, friends).filter(v => v !== game.n));   // just not the same again
  start(n);
}

function start(n) {
  token++;
  stopVoices();
  delete document.body.dataset.voices;
  const digits = digitsOf(n);
  game = { n, friends, cast: Array.from({ length: friends }, (_, i) => (seat + i) % WHO.length),
    phase: 'see', chosen: null, cheers: 0,
    chunks: PLACES.map((p, i) => ({ ...p, count: digits[i], value: digits[i] * p.units, broken: false, shared: false }))
      .filter(c => c.count),
    parts: {} };                                   // place id → each friend's share (units)
  Object.assign(document.body.dataset, { level, number: n, friends });
  setPhase('see');
  $('#fx').textContent = '';
  $('#dock').textContent = '';
  $('#sums').textContent = '';
  $('#joinBox').hidden = true; $('#joinBox').textContent = '';
  $('#stage').classList.remove('done');
  fit();                                             // the sizes depend on how many friends there are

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
  game.cast.forEach((who, i) => {
    const f = make('div', 'friend', box);
    f.dataset.who = WHO[who];
    const face = make('div', 'face', f);
    face.setAttribute('role', 'img');
    const picture = make('img', '', face);
    picture.alt = '';
    picture.addEventListener('error', () => { face.textContent = FACES[who]; });   // the emoji stands in
    setFace(f, i, 'neutral');
    const basket = make('div', 'basket', f);
    PLACES.forEach(p => make('div', 'row r-' + p.id, basket));
    make('div', 'total', f);
  });
  chooser($('#dock'));
  preload(game.cast);
  say(`Share ${n} with ${friends} friends. Pull the blocks apart!`);
}

/* ---------- how many friends: on the intro, and at the start of each number ---------- */
function chooser(parent) {
  const box = make('div', 'pals', parent);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'How many friends?');
  make('span', 'palsIcon', box, '👫').setAttribute('aria-hidden', 'true');
  CHOICES.forEach(n => {
    const b = make('button', 'pal', box, String(n));
    b.type = 'button';
    b.dataset.friends = n;
    b.setAttribute('aria-label', `${n} friends`);
    b.addEventListener('click', () => choosePals(n));
  });
  markPals();
}
const markPals = () => document.querySelectorAll('.pal')
  .forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.friends === friends)));
function choosePals(n) {
  if (n === friends) return;
  friends = n;
  markPals();
  blip();
  if (!$('#intro').classList.contains('hide')) return;   // on the intro: the level buttons start
  history.replaceState(null, '', urlFor(level));
  newRound(false);
}

function setFace(friend, i, mood) {
  const who = game.cast[i];
  friend.dataset.mood = mood;
  const face = friend.querySelector('.face');
  face.setAttribute('aria-label', mood === 'neutral' ? NAMES[who] : `${NAMES[who]}, ${mood}`);
  const picture = face.querySelector('img');
  if (picture) picture.src = asset(`${WHO[who]}-${mood}.webp`);
}
const allFaces = mood => [...$('#friends').children].forEach((f, i) => setFace(f, i, mood));

// a reacting friend grows as far as there is free room, never over blocks, amounts or words
function growFaces() {
  const faces = [...document.querySelectorAll('.face')];
  faces.forEach(f => { f.style.transform = ''; });
  const beside = document.body.classList.contains('footin');   // face under the basket
  const crowded = beside || document.body.classList.contains('two');
  faces.forEach(face => {
    if (!['happy', 'sad', 'surprised'].includes(face.parentNode.dataset.mood)) return;
    const own = beside ? null : face.parentNode.querySelector('.basket');   // may overlap it a little
    const r = face.getBoundingClientRect();
    const others = [...document.querySelectorAll(
      `#say, #levels, .chunk, #sums .sum, #dock button, .total > *, .basket .blk${crowded ? ', .basket, .total' : ''}, .face`)]
      .filter(e => e !== face && e !== own && !(crowded && e === face.parentNode.querySelector('.total') && !beside)).map(e => e.getBoundingClientRect()).filter(o => o.width);
    for (let s = 1.5; s > 1; s -= .05) {
      const w = r.width * s, h = r.height * s;
      const left = beside ? r.right - w : r.left - (w - r.width) / 2;
      const top = beside ? r.top : r.bottom - h;
      const hit = others.some(o => left < o.right && o.left < left + w && top < o.bottom && o.top < top + h);
      if (!hit && left >= 0 && left + w <= innerWidth && top >= 0) {
        face.style.transformOrigin = beside ? 'right top' : 'center bottom';
        face.style.transform = `scale(${s.toFixed(2)})`;
        break;
      }
    }
  });
}

// shared fairly: everyone is pleased
function cheer(forAWhile) {
  allFaces('happy');
  react('fair');
  if (!forAWhile) return;
  const my = token, turn = ++game.cheers;
  setTimeout(() => {
    if (my === token && turn === game.cheers && game.phase !== 'acting') allFaces('neutral');
  }, 2000);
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
    if (!['see', 'share', 'predict'].includes(game.phase)) return;
    dragged = true;
    node.classList.add('drag');
    const lift = e.pointerType === 'touch' ? Math.min(90, node.offsetHeight / 2 + 30) : 0;
    node.style.transform = `translate(${dx}px,${dy - lift}px)`;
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
  $('#dock').textContent = '';                       // the friends are settled for this number
  $('#pile').className = 'apart';
  setPhase('share');
  say(`${game.n} = ${game.chunks.map(c => fmt(c.value)).join(' + ')}. Now give one to your friends!`);
}

/* ---------- 3. share (predict, then deal) ---------- */
// The right share, "didn't share at all", and the nearest whole blocks below or above:
// every wrong guess can be acted out without cutting anything.
function optionsFor(chunk) {
  const answer = chunk.value / game.friends, u = chunk.units;
  const below = (Math.ceil(answer / u) - 1) * u;
  let above = (Math.floor(answer / u) + 1) * u;
  if (above === chunk.value) above += u;
  return shuffle([answer, chunk.value, pick([below, above].filter(v => v > 0))]);
}
const question = chunk => `Share ${fmt(chunk.value)}. How much does each friend get?`;

function choose(chunk) {
  if (chunk.shared || !['share', 'predict'].includes(game.phase)) return;
  game.chosen = chunk;
  setPhase('predict');
  game.chunks.forEach(c => c.el.classList.toggle('chosen', c === chunk));
  blip();
  game.cheers++;                                     // a pending "back to normal" must not undo this
  allFaces('thinking');
  if (!chunk.thought) { chunk.thought = true; react('think'); }
  say(question(chunk));
  chunk.opts = chunk.opts || optionsFor(chunk);      // kept, so switching chunks never reshuffles
  chunk.wrong = chunk.wrong || new Set();
  showGuesses(chunk);
}

// told = the blocks were dealt together and only the right number can be tapped
function showGuesses(chunk, told) {
  const answer = chunk.value / game.friends;
  const dock = $('#dock'); dock.textContent = '';
  chunk.opts.forEach(v => {
    const b = make('button', 'guess', dock, fmt(v));
    b.type = 'button';
    b.dataset.right = v === answer ? '1' : '0';
    if (told ? v !== answer : chunk.wrong.has(v)) {
      b.disabled = true;
      b.classList.add('tried');
      if (chunk.wrong.has(v)) b.setAttribute('aria-label', `${fmt(v)}, already tried`);
    }
    b.addEventListener('click', () => (told ? confirmShare : guess)(b, chunk, v));
  });
}
const lockGuesses = () => $('#dock').querySelectorAll('button').forEach(b => { b.disabled = true; });

async function guess(btn, chunk, v) {
  if (game.phase !== 'predict' || btn.disabled) return;
  const right = v === chunk.value / game.friends;
  if (!right) chunk.wrong.add(v);
  setPhase(right ? 'dealing' : chunk.wrong.size > 1 ? 'guided' : 'acting');
  game.cheers++;
  allFaces('neutral');
  const my = token;
  btn.classList.add(right ? 'yes' : 'no');
  lockGuesses();
  right ? chime() : soft();
  if (game.phase === 'acting') return actOut(chunk, v, my);
  say(right ? 'Yes! Watch them go.' : "Let's share it together.");
  await wait(right ? 550 : 1300);
  if (my !== token) return;
  $('#dock').textContent = '';
  await (right ? deal : together)(chunk, my);
}

/* ---------- a wrong guess: act out THEIR number ---------- */
const listed = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0];
const nameOf = i => NAMES[game.cast[i]];
const friendEl = i => $('#friends').children[i];
const amount = (i, units) => {                      // this chunk only, not the running total
  const total = friendEl(i).querySelector('.total');
  total.textContent = '';
  make('span', 'amount', total, fmt(units)).setAttribute('aria-label', `${nameOf(i)} has ${fmt(units)}`);
};
const totalText = () => orderedParts().map(p => fmt(p.each)).join(' + ');
const showTotals = () => document.querySelectorAll('.friend .total').forEach(t => { t.textContent = totalText(); });

// shrink the acted blocks until they all sit inside the basket
function fitAct(box) {
  const row = box.firstChild;
  let u = parseFloat(getComputedStyle(box.parentNode).getPropertyValue('--bu')) || 4;
  box.style.setProperty('--au', u + 'px');
  while (u > 1 && (row.offsetHeight > box.clientHeight || row.scrollWidth > row.clientWidth)) {
    box.style.setProperty('--au', (u -= .2) + 'px');
  }
}

// who to point at: anyone left short, or (guess bigger than the chunk) anyone with nothing
const isShort = (got, v, chunk) => v > chunk.value ? got === 0 : got < v;
function verdict(v, chunk, gets) {
  const left = chunk.value - gets.reduce((a, b) => a + b, 0);
  if (left > 0) return `${fmt(left)} is still here! Can they get more?`;
  const names = gets.map((g, i) => i).filter(i => isShort(gets[i], v, chunk)).map(nameOf);
  const who = names.length > 2 ? `${names.length} friends` : listed(names);   // no long lists
  const has = names.length > 1 ? 'have' : 'has';
  if (v > chunk.value) return `There is only ${fmt(chunk.value)}. ${who} ${has} none!`;
  if (v === chunk.value) return `${who} ${has} none!${game.friends === 2 ? " Let's share." : ''}`;
  return `Uh-oh, ${who} ${has} less. Is that fair?`;
}

// each friend is filled up to the guess before the next one, until the blocks run out
async function actOut(chunk, v, my) {
  say(`Good try! Let's give ${fmt(v)} each.`);
  const pieces = [...chunk.el.querySelectorAll('.blk')];
  let left = chunk.count;
  const order = shuffle(Array.from({ length: game.friends }, (_, i) => i));
  const counts = Array(game.friends).fill(0);
  order.forEach(i => {
    counts[i] = Math.min(v / chunk.units, left);
    left -= counts[i];
  });
  const slots = [];
  order.forEach(i => {
    const c = counts[i], friend = friendEl(i);
    friend.classList.add('acting');
    const box = make('div', 'actbox', friend.querySelector('.basket'));
    const row = make('div', 'actrow', box);
    for (let k = 0; k < c; k++) {
      const s = make('span', 'blk ' + chunk.id, row);
      s.style.visibility = 'hidden';
      slots.push({ el: s, friend: i });
    }
    fitAct(box);
    amount(i, 0);
  });
  const got = counts.map(() => 0);
  for (let k = 0; k < slots.length; k++) {
    const { el, friend } = slots[k];
    const rect = pieces[k].getBoundingClientRect();
    pieces[k].style.visibility = 'hidden';
    await fly(rect, el, 'blk ' + chunk.id, 300);
    if (my !== token) return;
    el.style.visibility = '';
    amount(friend, ++got[friend] * chunk.units);
    blip();
    await wait(calm() ? 140 : 40);
    if (my !== token) return;
  }

  const gets = counts.map(c => c * chunk.units);
  say(verdict(v, chunk, gets));
  if (left) chunk.el.classList.add('look');         // the blocks still in the pile
  else gets.forEach((g, i) => { if (isShort(g, v, chunk)) friendEl(i).querySelector('.basket').classList.add('look'); });
  // uneven: the friends with most are glad, the others are not. Blocks left over: what a surprise
  let voices = Promise.resolve();
  const most = Math.max(...gets);
  if (left) {
    allFaces('surprised');
    growFaces();
    voices = react('left').then(() => wait(400));
  } else if (gets.some(g => g < most)) {
    gets.forEach((g, i) => setFace(friendEl(i), i, g === most ? 'happy' : 'sad'));
    growFaces();
    const who = g => pick(gets.map((_, i) => i).filter(i => gets[i] === g));
    const glad = who(most), sad = who(Math.min(...gets));
    voices = speak([lineFor(glad, 'happy'), lineFor(sad, gets[sad] ? 'less' : 'none')]).then(() => wait(400));
  }
  await Promise.all([wait(HOLD), voices]);          // long enough to read, and to hear
  if (my !== token) return;

  chunk.el.classList.remove('look');
  await Promise.all(slots.map(({ el }, k) => {       // and back to the pile
    const rect = el.getBoundingClientRect();
    el.style.visibility = 'hidden';
    return fly(rect, pieces[k], 'blk ' + chunk.id, 380);
  }));
  if (my !== token) return;
  pieces.forEach(p => { p.style.visibility = ''; });
  clearAct();
  showTotals();
  setPhase('predict');
  say(question(chunk));
  showGuesses(chunk);
}
function clearAct() {
  document.querySelectorAll('.actbox').forEach(b => b.remove());
  document.querySelectorAll('.friend.acting').forEach(f => f.classList.remove('acting'));
  document.querySelectorAll('.basket.look').forEach(b => b.classList.remove('look'));
  allFaces('neutral');
  growFaces();                                       // back to their usual size
}

/* ---------- a second wrong guess: deal it together, one round at a time ---------- */
async function together(chunk, my) {
  const n = game.friends, pieces = [...chunk.el.querySelectorAll('.blk')];
  const rounds = Math.floor(chunk.count / n);
  const all = units => { for (let i = 0; i < n; i++) amount(i, units); };
  all(0);
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n; i++) {
      await give(chunk, pieces[r * n + i], i, my);
      if (my !== token) return;
      amount(i, (r + 1) * chunk.units);
    }
    say(n > 3 ? `${fmt(chunk.units)} for each friend`
      : game.cast.map(who => `${fmt(chunk.units)} for ${NAMES[who]}`).join(', '));
    await wait(1300);
    if (my !== token) return;
  }
  if (chunk.count % n) {
    await cutAll(chunk, pieces.slice(rounds * n), my, done => all(rounds * chunk.units + done * chunk.units / n));
    if (my !== token) return;
    await wait(1300);
    if (my !== token) return;
  }
  setPhase('tell');
  say('How much did each friend get?');
  showGuesses(chunk, true);
}
async function confirmShare(btn, chunk) {
  if (game.phase !== 'tell' || btn.disabled) return;
  setPhase('dealing');
  const my = token;
  btn.classList.add('yes');
  lockGuesses();
  chime();
  await wait(550);
  if (my !== token) return;
  $('#dock').textContent = '';
  finishChunk(chunk);
}

// a piece of a block cut for n friends: 'half' for two, and f2 … f5 for its shape
const pieceCls = (place, n) => `blk ${place} cut f${n}${n === 2 ? ' half' : ''}`;
const slot = (friend, place, cls = `blk ${place}`) =>
  make('span', cls, friendEl(friend).querySelector('.r-' + place));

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

// one block from the pile into a friend's basket
async function give(chunk, src, friend, my) {
  const dst = slot(friend, chunk.id);
  dst.style.visibility = 'hidden';
  const rect = src.getBoundingClientRect();
  src.style.visibility = 'hidden';
  await fly(rect, dst, 'blk ' + chunk.id);
  if (my !== token) return;
  dst.style.visibility = '';
  blip();
}

async function deal(chunk, my) {
  const n = game.friends, pieces = [...chunk.el.querySelectorAll('.blk')];
  const whole = chunk.count - chunk.count % n;
  for (let i = 0; i < whole; i++) {             // one to each friend, in turn
    await give(chunk, pieces[i], i % n, my);
    if (my !== token) return;
    await wait(calm() ? 140 : 40);
    if (my !== token) return;
  }
  if (chunk.count % n) {                        // what is left over is cut up
    await cutAll(chunk, pieces.slice(whole), my);
    if (my !== token) return;
  }
  finishChunk(chunk);
}

// each leftover block is cut into as many pieces as there are friends: the first one slowly
async function cutAll(chunk, blocks, my, done) {
  allFaces('surprised');
  const count = blocks.length;
  say(count > 1 ? `${count} ${chunk.name}s are left over. Crack them!` : `One ${chunk.name} is left over. Crack it!`);
  react('crack');
  for (let k = 0; k < count; k++) {
    await (k ? quickCrack : crack)(chunk, blocks[k], my);
    if (my !== token) return;
    done && done(k + 1);
  }
}

// one piece for everyone, from the card (or the block) to the baskets
async function handOut(chunk, from, my) {
  const cls = pieceCls(chunk.id, game.friends);
  await Promise.all(from.map((rect, i) => {
    const dst = slot(i, chunk.id, cls);
    dst.style.visibility = 'hidden';
    return fly(rect, dst, cls, 420).then(() => { dst.style.visibility = ''; });
  }));
  if (my === token) popS();
}

async function quickCrack(chunk, src, my) {
  const rect = src.getBoundingClientRect();
  src.style.visibility = 'hidden';
  snip();
  await handOut(chunk, Array(game.friends).fill(rect), my);
  if (my !== token) return;
  await wait(250);
}

async function crack(chunk, src, my) {
  const n = game.friends;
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
  const each = fmt(chunk.units / n);            // what one piece is worth: 50, 2.5 or ⅓
  const halves = make('div', `halves ${chunk.id}${n > 2 ? ' many' : ''}`, $('#fx'));
  const pieces = Array.from({ length: n }, () => {
    const card = make('div', 'halfCard', halves);
    const art = make('div', 'halfArt', card);      // from three up, inside the outline of the whole block
    const block = make('span', pieceCls(chunk.id, n), n > 2 ? make('span', 'ghost ' + chunk.id, art) : art);
    make('b', 'halfValue', card, each);
    return block;
  });
  const clamp = (v, size, room) => Math.max(4, Math.min(v - size / 2, room - size - 4));
  halves.style.top = clamp(box.top + box.height / 2, halves.offsetHeight, innerHeight - 4) + 'px';
  halves.style.left = clamp(box.left + box.width / 2, halves.offsetWidth, document.documentElement.clientWidth) + 'px';
  say(n === 2 ? `${fmt(chunk.units)} cracks into ${each} and ${each}.`
    : `${fmt(chunk.units)} cracks into ${n} pieces of ${each}.`);
  snip();
  await wait(n === 2 ? 1500 : 2200);            // time to read it, motion or not
  if (my !== token) return;
  const from = pieces.map(el => el.getBoundingClientRect());
  halves.remove();
  await handOut(chunk, from, my);
}

function finishChunk(chunk) {
  const each = chunk.value / game.friends;
  chunk.shared = true;
  chunk.el.remove();
  game.parts[chunk.id] = each;
  const text = `${fmt(chunk.value)} ÷ ${game.friends} = ${fmt(each)}`;
  make('span', `sum c-${chunk.id}`, $('#sums'), text);
  showTotals();
  cheer(game.chunks.some(c => !c.shared));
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
  game.cheers++;
  allFaces('happy');
  react('done');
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

/* ---------- one scale for the whole screen ---------- */
// Everything is sized from the window and the number of friends, never from the number
// in play, so blocks stay the same size from round to round. The block unit is the biggest
// one for which the worst case still fits without scrolling.
const PLAY_GAPS = 4;
const cl = (lo, v, hi) => Math.max(lo, Math.min(v, hi));
const MODES = ['wide', 'land', 'phone', 'onebar', 'side', 'saybar', 'footin', 'stack', 'pair', 'two'];
function apply(vars, on) {
  for (const k in vars) document.body.style.setProperty('--' + k, Math.round(vars[k] * 10) / 10 + 'px');
  MODES.forEach(m => document.body.classList.toggle(m, !!on[m]));
}
function fit() {
  const W = document.documentElement.clientWidth, H = innerHeight;
  if (W < 700 && H > W) fitPhone(W, H, false);
  else if (W > H && H < 500) fitPhone(W, H, true);
  else fitWide(W, H);
}

// The blocks in a basket, as [width, height] in block units: whole ones, and the piece
// each friend gets when one is cut for 2 … 5 friends (the same shapes as in share.css).
const WHOLE = { h: [10, 10], t: [1, 10], o: [1.8, 1.8] };
const PIECE = {
  h: { 2: [5, 10], 4: [5, 5], 5: [2, 10] },          // hundreds and tens are never cut for 3
  t: { 2: [1, 5], 4: [1, 2.5], 5: [1, 2] },
  o: { 2: [1.8, .9], 3: [1.8, .6], 4: [.9, .9], 5: [1.8, .36] },
};
// everything a place can put into one basket, one list per digit: which of them is widest or
// tallest depends on how it wraps, so the sizing below tries them all
function loads(place, n) {
  return Array.from({ length: 10 }, (_, d) => d).filter(d => !(d % n) || PIECE[place][n]).map(d => [
    ...Array(Math.floor(d / n)).fill({ size: WHOLE[place] }),
    ...Array(d % n).fill({ size: PIECE[place][n], cut: true })]).filter(items => items.length);
}
const LOADS = Object.fromEntries(CHOICES.map(n => [n, PLACES.map(p => ({ place: p.id, digits: loads(p.id, n) }))]));

// how tall a basket gets at block unit u, laid out as the CSS flexes it
function basketFill(u, n, inner, onesMax) {
  let height = 0, line = 0, x = 0, wide = 0, hundredLines = 1;
  LOADS[n].forEach(({ place, digits }) => {
    const max = place === 'o' && onesMax ? Math.min(onesMax, inner) : inner;
    let w = 0, h = 0, lines = 1;                     // the most any digit needs, each way
    digits.forEach(items => {
      let widest = 0, lw = 0, tall = 0, lh = 0, count = 1;
      items.forEach(({ size, cut }) => {
        const iw = Math.max(cut ? 3 : 0, size[0] * u) + (cut ? (place !== 'h' && n > 2 ? 4 : 6) : 0);
        const ih = Math.max(cut ? 3 : 0, size[1] * u);
        wide = Math.max(wide, iw);
        if (lw && lw + 3 + iw > max) { tall += lh + 3; count++; lw = iw; lh = ih; }
        else { lw += (lw ? 3 : 0) + iw; lh = Math.max(lh, ih); }
        widest = Math.max(widest, lw);
      });
      w = Math.max(w, count > 1 ? max : widest);     // a wrapped row takes the whole line
      h = Math.max(h, tall + lh);
      lines = Math.max(lines, count);
    });
    if (place === 'h') hundredLines = lines;
    if (x && x + 7 + w > inner) { height += line + 6; x = w; line = h; }
    else { x += (x ? 7 : 0) + w; line = Math.max(line, h); }
  });
  return { h: height + line, wide, hundredLines };
}

// the running total under a basket, "225 + 22.5 + 2.25", may need two or three lines
const TOTAL_EMS = { 2: 7, 3: 6.2, 4: 8.6, 5: 7 };  // how wide the longest one is, in font sizes
const totalLines = (width, size, n) => Math.min(3, Math.ceil(size * TOTAL_EMS[n] / Math.max(1, width)));
// friends in a row: all of them, or two rows where one would squeeze the baskets
const rowsOf = n => n < 4 ? [n] : [n, Math.ceil(n / 2)];

function phoneBasket(bu, n, width) {
  const fill = basketFill(bu, n, width);
  // two rows of hundreds at most, or the basket towers over the rest of the screen
  return { h: Math.ceil(fill.h + 27), ok: fill.hundredLines <= 2 && fill.wide <= width };
}
function basketUnit(u, n, width, maxH) {
  for (let bu = u; bu > 1.6; bu -= .1) {
    const b = phoneBasket(bu, n, width);
    if (b.ok && b.h <= maxH) return { bu: Math.floor(bu * 10) / 10, h: b.h };
  }
  return { bu: 1.6, h: phoneBasket(1.6, n, width).h };
}

// Phones: hundreds three across on the left; the number, tens and ones on the right.
// A short upright phone puts the tens and ones side by side, so the blocks can be bigger.
function fitPhone(W, H, land) {
  apply({}, { phone: true, land });
  const bottom = parseFloat(getComputedStyle($('#play')).paddingBottom) || 8;   // includes the safe area
  const n4 = friends > 3;
  const short = land || H < 700, tiny = !land && H < 600;
  const f = land || tiny ? 18 : cl(18, W * .047, 20);
  const n = land ? cl(40, H * .12, 60) : tiny ? 40 : cl(44, H * .075, 76);
  const tag = short ? 22 : 26, total = n4 ? (short ? 15 : 17) : friends === 3 && W < 380 ? 16 : 18, sumf = W < 380 ? 14 : 16;
  const face = tiny && n4 ? 26 : short ? 28 : 38, dh = short ? 56 : 64;
  const sayh = Math.ceil(2 * f * 1.25 + (land ? 8 : 12)), sumh = Math.ceil(sumf * 1.25 + 10);
  const pair = !land && H < 700;
  const chunkW = w => Math.max(48, w + 14);
  const hw = u => Math.ceil(chunkW(30 * u + 7));
  const tw = u => Math.ceil(chunkW(9 * u + 24)), ow = u => Math.ceil(chunkW(5.4 * u + 6));
  const rw = u => Math.max(pair ? tw(u) + 6 + ow(u) : Math.max(tw(u), ow(u)), Math.ceil(n * 1.75));
  const stageH = u => {
    const left = 30 * u + 6 + tag + 4 + 14;
    const right = n * 1.05 + (10 * u + tag + 18) + (pair ? 8 : (5.4 * u + 6 + tag + 18) + 16);
    return Math.ceil(Math.max(left, right, f * 2.4 + n * .9 + 24)) + sumh + 8;
  };
  const avail = W - 12;

  // Baskets stay close in size to the pile. Narrower baskets (three or more) may go a bit
  // further; only give up more if nothing else fits.
  // (short phones trade some of that match for a bigger pile)
  const nears = n4 ? [.7, .55, 0] : (pair ? [[.7, .65], [0, 0]] : [[.85, .7], [.75, .6], [0, 0]]).map(x => x[friends - 2]);
  const tryRows = cols => {
    const rows = Math.ceil(friends / cols);
    for (let tier = 0; tier < nears.length; tier++) {
      for (let u = 14; u >= 2.55; u -= .1) {
        if (hw(u) + 6 + rw(u) > avail) continue;
        let width = avail;
        if (land) {
          width = avail - hw(u) - 6 - rw(u) - 8;
          if (width < 240 || sayh + 6 + stageH(u) + bottom > H) continue;
        }
        const fw = (width - 4 - (cols - 1) * 4) / cols;
        const totalh = totalLines(fw, total, friends) * total * 1.4;
        const foot = face * 1.1 - 14 + totalh;
        const room = land ? (H - sayh - 6 - bottom - dh - 6 - 8 - rows * foot - (rows - 1) * 4) / rows : Infinity;
        const b = basketUnit(u, friends, fw - 4, room);
        if (b.bu < nears[tier] * u) continue;
        let bh = b.h, spare;
        if (land) {
          if (bh > room) continue;
          spare = room - bh;
        } else {
          spare = (H - (48 + sayh + stageH(u) + rows * (bh + foot) + (rows - 1) * 4 + 4 + dh + 6 + bottom + 4 * 4)) / rows;
          if (spare < 0) continue;
        }
        // left-over height: up to 80px makes roomier baskets, the rest (at least a little) bigger faces
        const extra = Math.max(spare - 80 / rows, Math.min(spare, 20));
        const grow = Math.max(0, Math.min(Math.floor(extra / 1.1), 56 - face, Math.floor(fw / 1.1) - face));
        bh += Math.min(spare - grow * 1.1, 80 / rows);
        return { tier, cols, u: Math.floor(u * 10) / 10, bu: b.bu, bh: Math.floor(bh), big: face + grow, totalh };
      }
    }
    return null;
  };
  // one row, unless two make the baskets clearly easier to see
  const found = rowsOf(friends).map(tryRows).filter(Boolean)
    .reduce((a, b) => !a || b.tier < a.tier || (b.tier === a.tier && b.bu > a.bu + .4) ? b : a, null);
  const pick = found || { cols: rowsOf(friends).pop(), u: 3, bu: 1.6, bh: 60, totalh: 2 * total * 1.4 };
  const { u } = pick;
  apply({ u, bu: pick.bu, bh: pick.bh, unit: u, f, n, tag, total, totalh: pick.totalh, sumf, face: pick.big || face, dh, sayh, sumh,
    stage: stageH(u), gap: 4, cpx: 4, cpy: 4, cg: 6, fg: 4, fb: 2, bbw: 2, bpx: 0, pilew: 30 * u + 7,
    hw: hw(u), rw: rw(u), tw: tw(u), ow: ow(u), leftw: hw(u) + 6 + rw(u), lw: cl(200, W * .3, 260) },
  { phone: true, land, pair, two: pick.cols < friends });
}

// Tablets and computers.
function fitWide(W, H) {
  const short = H < 760 && W < 700;
  const phone = W < 700;
  const f = cl(16, Math.min(H * .029, 9 + W * .016), 34);
  const onebar = W >= 1000;                            // levels share the title bar
  const side = onebar && W >= H * 1.3;                 // number and sums beside the blocks
  const saybar = onebar && W >= 750 + 27 * f;          // ...and the instruction too
  const n = short ? 40 : side ? cl(44, H * .097, 130) : cl(54, H * .065, 100);
  const tag = cl(24, f * 1.3, 44), total = phone ? 18 : cl(18, f * 1.15, 38), sumf = cl(16, f * .95, 30);
  const face = short ? 28 : cl(36, f * 2.2, 72);
  const dh = phone ? 62 : cl(62, H * (side ? .086 : .072), 112);
  const gap = phone ? 2 : cl(2, H * .008, 12), px = phone ? 2 : 10, avail = W - 2 * px;
  const cpx = cl(3, W * .006, 14), cpy = phone ? 4 : cl(4, H * .007, 12), cg = cl(6, W * .012, 40), fg = phone ? 4 : cl(6, W * .006, 16);
  // narrow phones: thinner frames, so two hundreds still sit side by side in three baskets
  const fb = phone ? 2 : 3, bbw = phone ? 2 : 3, bpx = phone ? 0 : 4;
  const sidew = side ? Math.ceil(Math.max(n * 1.9, sumf * 8.6 + 16)) : 0;
  const friendW = (avail - 2 * fb - (friends - 1) * fg) / friends;
  const roomBeside = friendW >= face + total * 8.6;
  const totalh = Math.ceil(totalLines(friendW, total, friends) * total * 1.4);
  // wide baskets stack their single cubes two across, so everything fits on one row
  const onesW = u => phone ? 0 : 3.6 * u + 11;
  const sayh = Math.ceil((avail >= f * 30 ? 1 : 2) * f * 1.25 + 14);
  const sumh = Math.ceil(sumf * 1.25 + 10);
  const joinh = f * 2.4 + n * .9 + 24;
  const top = onebar ? 8 + Math.max(48, saybar ? sayh : 0) : 56 + 44 + gap;

  const pileH = (u, per, stack) => {
    const rows = Math.ceil(9 / per), h = rows * 10 * u + (rows - 1) * 3, extra = tag + 4 + 2 * cpy + 6;
    return stack ? h + 10 * u + 2 * extra + 12 : Math.max(h, 10 * u) + extra;
  };
  const pileW = (u, per, stack) => {
    const chunkW = w => Math.max(48, w + 2 * cpx + 6);
    const h = chunkW(per * 10 * u + (per - 1) * 3), t = chunkW(9 * u + 24), o = chunkW(5.4 * u + 6);
    return stack ? Math.max(h, t + o + cg) : h + t + o + 2 * cg;
  };
  const basketH = u => Math.ceil(basketFill(u, friends, friendW - 2 * (bbw + bpx), onesW(u)).h + 27);   // padding and rim
  const layout = (u, per, stack, footin) => {
    // the friend's face sits above the basket, or beside the running parts to save height
    const foot = footin ? Math.max(face * 1.1, totalh) : face * 1.1 - 14 + totalh;
    const ph = Math.ceil(Math.max(pileH(u, per, stack), joinh));
    const stage = side ? Math.max(ph, Math.ceil(n * 1.1 + 3 * (sumh + 8))) : Math.ceil(n * 1.05) + ph + sumh;
    const bh = basketH(u);
    const height = top + (saybar ? 0 : sayh + gap) + stage + bh + foot + 6 + dh + 8 + 8 + (PLAY_GAPS - 1) * gap;
    return { ph, stage, bh, ok: height <= H && pileW(u, per, stack) <= avail - sidew };
  };

  // biggest block unit wins; on a near tie the earlier choice (lower pile, face on top) stays
  let best = { u: 3, per: 3, stack: false, footin: false };
  (roomBeside ? [false, true] : [false]).forEach(footin => {
    [[9, false], [5, false], [3, false], [5, true], [3, true]].forEach(([per, stack]) => {
      let lo = 3, hi = 28;
      if (!layout(lo, per, stack, footin).ok) return;
      for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (layout(mid, per, stack, footin).ok) lo = mid; else hi = mid; }
      if (lo > best.u + .15) best = { u: lo, per, stack, footin };
    });
  });
  const u = Math.floor(best.u * 10) / 10, footin = best.footin;
  const { ph, stage, bh } = layout(u, best.per, best.stack, footin);
  const pw = Math.ceil(pileW(u, best.per, best.stack)) + 8;   // slack for rounding, or it wraps
  const vars = { u, unit: u, bu: u, f, n, tag, total, totalh, sumf, face, dh, gap, px, cpx, cpy, cg, fg, fb, bbw, bpx, sayh, sumh, ph, stage, bh, sidew,
    pw, spacer: pw <= avail - 2 * sidew - 2 * cg ? sidew : 0,
    pilew: best.per * 10 * u + (best.per - 1) * 3 + 1 };
  apply(vars, { wide: true, onebar, side, saybar, footin, phone, stack: best.stack });
}

/* ---------- screens, levels, links ---------- */
// Only the app context (?from=) is carried around; the hub checks it before using it.
const keptParams = () => location.search.slice(1).split('&').filter(p => p.startsWith('from='));
const urlFor = lv => location.pathname + '?' + [...keptParams(), ...(lv ? ['level=' + lv] : []),
  ...(friends !== 2 ? ['friends=' + friends] : [])].join('&');
const urlFriends = () => { const v = Number(new URLSearchParams(location.search).get('friends')); return CHOICES.includes(v) ? v : 2; };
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
  if (muted) stopVoices(); else blip();
});
addEventListener('popstate', () => {
  stopVoices();
  const lv = urlLevel();
  if (lv) { friends = urlFriends(); showIntro(false); playLevel(lv); } else showIntro(true);
  markPals();
});
document.addEventListener('gesturestart', e => e.preventDefault()); // stop iOS page zoom

{
  const kp = keptParams();
  const hub = location.pathname.replace(/share(\.html)?$/, '') + 'index.html' + (kp.length ? '?' + kp.join('&') : '');
  $('#backBtn').href = hub;
  $('.introBack').href = hub;
}

addEventListener('resize', () => {   // also covers turning the screen
  fit();
  document.querySelectorAll('.actbox').forEach(fitAct);
  growFaces();
});
friends = urlFriends();
chooser($('#introPals'));
const boot = urlLevel();
if (boot) { $('#intro').style.transition = 'none'; showIntro(false); }
playLevel(boot || 1);
