/* ============================================================
   Math Games · what the two ruler games share (Addition and
   Multiplication): sounds, screens, links, picking an answer,
   tap-or-drag and the little animations. Vanilla JS + DOM.

   A game calls runGame({ levels, start, render }):
     levels  { 1: { first: [a, b], random(), valid(a, b) }, 2: … }
     start   sets up a round for (a, b)
     render  draws #stage from the state, at whatever size it is now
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
const cl = (lo, v, hi) => Math.max(lo, Math.min(v, hi));
const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- audio (same tiny synth as the other math games) ---------- */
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

/* ---------- state shared with the game ---------- */
let GAME = null, level = 1, token = 0;               // a new token cancels whatever is still moving
let keyboard = false;                                // then the next thing to press gets the focus
addEventListener('keydown', () => { keyboard = true; }, true);
addEventListener('pointerdown', () => { keyboard = false; }, true);
const say = text => { $('#say').textContent = text; };
const phase = () => document.body.dataset.phase;
const setPhase = p => { document.body.dataset.phase = p; };
function focusNext() {
  if (!keyboard) return;
  const next = $('#stage button.go, #stage [tabindex="0"], #dock button:not(:disabled)');
  next && next.focus();
}

/* ---------- pieces ---------- */
// a ruler `len` units long, with a mark at every unit
function ruler(parent, len, u, h, cls, label) {
  const r = make('span', 'ruler ' + (cls || ''), parent);
  r.style.width = len * u + 'px';
  r.style.height = h + 'px';
  r.style.setProperty('--len', len);
  if (label !== undefined) make('b', '', r, String(label));
  return r;
}
// numbers under a track of `count` units, as many as have room
function scale(parent, count, u) {
  const s = make('div', 'scale', parent);
  s.style.width = count * u + 'px';
  s.style.setProperty('--len', count);
  // every number on a short track where it fits; a long one stays uncrowded with fives or tens
  const label = cl(12, Math.min(innerWidth, innerHeight) * .02, 18);   // the font size set in rulers.css
  const need = label * (count > 20 ? 2.2 : 1.3);
  const step = [1, 5, 10].find(v => v * u >= need) || 10;
  for (let i = 0; i <= count; i += step) make('span', '', s, String(i)).style.left = i * u + 'px';
  return s;
}

// words for a wrong answer: [when it is under, when it is over]
const LENGTH = ['short', 'long'], COUNT = ['few', 'many'], SIZE = ['small', 'big'];
const tooWhat = (v, answer, words) => words[v < answer ? 0 : 1];

// Two rulers, the real one and one as long as the child's answer. Both start at nought and share
// one scale, so a length is always in proportion to its number. The real number is never written.
function compare(parent, real, guess, width, words = LENGTH) {
  const u = Math.min((width - 100) / Math.max(real, guess), 28);
  const every = u < 5 ? 10 : 1;                       // a mark at every unit, or at every ten
  const box = make('div', 'compare', parent);
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `Your ${guess} is too ${tooWhat(guess, real, words)}`);
  [['Ours', real, '?', 'real'], ['Yours', guess, guess, 'yours']].forEach(([name, len, end, cls]) => {
    const row = make('div', 'cmpRow ' + cls, box);
    make('span', 'cmpName', row, name);
    ruler(row, len, u, 20, cls).style.setProperty('--len', len / every);
    make('b', 'cmpEnd', row, String(end));
  });
  make('i', 'cmpLine', box).style.left = 52 + real * u + 'px';
}

/* ---------- moving things: draw the new state, then slide each piece from where it was ---------- */
function morph(change, ms = 420) {
  const before = new Map([...document.querySelectorAll('#stage [data-key]')]
    .map(e => [e.dataset.key, e.getBoundingClientRect()]));
  change();
  redraw();
  if (calm()) return;
  document.querySelectorAll('#stage [data-key]').forEach(e => {
    const a = before.get(e.dataset.key);
    if (!a) return;
    const b = e.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width || 1, sy = a.height / b.height || 1;
    if (!dx && !dy && sx === 1 && sy === 1) return;
    e.animate([{ transformOrigin: '0 0', zIndex: 5, transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` },
      { transformOrigin: '0 0', zIndex: 5, transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.3,.8,.3,1)' });
  });
}
function redraw() {
  const stage = $('#stage');
  stage.textContent = '';
  GAME.render(stage, stage.clientWidth, stage.clientHeight);
}

/* ---------- tap or drag ---------- */
// Tap, Enter or a drag onto target() all do the same thing.
function tapOrDrag(node, target, act) {
  let from = null, dragged = false;
  node.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  node.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    from = { x: e.clientX, y: e.clientY }; dragged = false;
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', e => {
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!dragged && Math.hypot(dx, dy) < 10) return;
    dragged = true;
    node.classList.add('drag');
    node.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const drop = (e, cancelled) => {
    if (!from) return;
    from = null;
    if (!dragged) return;
    const t = target().getBoundingClientRect();
    const onIt = !cancelled && e.clientX >= t.left - 40 && e.clientX <= t.right + 40 && e.clientY >= t.top - 40 && e.clientY <= t.bottom + 40;
    if (onIt) act();                                  // while it is still where the finger left it
    else { node.classList.remove('drag'); node.style.transform = ''; }
  };
  node.addEventListener('pointerup', e => drop(e, false));
  node.addEventListener('pointercancel', e => drop(e, true));
  node.addEventListener('click', e => {
    if (dragged && e.detail) { dragged = false; return; }   // the drag already did its job
    act();
  });
}

/* ---------- picking an answer ---------- */
// two believable mistakes besides the answer: every `must` one, then any of `also`
function options(answer, must, also) {
  const set = new Set([answer]);
  for (const v of [...must, ...shuffle(also), answer + 1, answer + 2, answer + 3]) {
    if (set.size < 3 && v > 0) set.add(v);
  }
  return shuffle([...set]);
}
function choices(values, answer, onPick) {
  const dock = $('#dock'); dock.textContent = '';
  values.forEach(v => {
    const b = make('button', 'guess', dock, String(v));
    b.type = 'button';
    b.dataset.right = v === answer ? '1' : '0';
    b.addEventListener('click', () => {
      if (b.disabled) return;
      if (v === answer) {
        b.classList.add('yes');
        dock.querySelectorAll('button').forEach(o => { o.disabled = true; });
        chime();
      } else {                                        // never a cross: it just steps back, and they look
        b.disabled = true;
        b.classList.add('tried');
        b.setAttribute('aria-label', `${v}, already tried`);
        soft();
      }
      onPick(v, v === answer);
      focusNext();
    });
  });
  focusNext();
}
const tryAgain = (v, answer, words = LENGTH) => `${v} is too ${tooWhat(v, answer, words)}. Look, and try again!`;
function action(text, id, onClick, cls = 'action') {
  const dock = $('#dock'); dock.textContent = '';
  const b = make('button', cls, dock, text);
  b.type = 'button'; b.id = id;
  b.addEventListener('click', () => { if (!b.disabled) { b.disabled = true; onClick(); focusNext(); } });
  focusNext();
}

/* ---------- the end of a round ---------- */
function celebrate() {
  setPhase('done');
  action('Next one ▶', 'btnNext', () => { blip(); newRound(); });
  if (calm()) return;
  const fx = $('#fx'), x = innerWidth / 2, y = innerHeight * .45;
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

/* ---------- rounds, screens, levels, links ---------- */
let current = [];
function begin(a, b) {
  token++;
  current = [a, b];
  Object.assign(document.body.dataset, { level, a, b });
  $('#fx').textContent = '';
  $('#dock').textContent = '';
  GAME.start(a, b);
}
function newRound() {                                 // never the same numbers twice running
  let next;
  do { next = GAME.levels[level].random(); } while (next[0] === current[0] && next[1] === current[1]);
  begin(...next);
}
// Only the app context (?from=) is carried around; the hub checks it before using it.
const keptParams = () => location.search.slice(1).split('&').filter(p => p.startsWith('from='));
const urlFor = lv => location.pathname + '?' + [...keptParams(), 'level=' + lv].join('&');
const urlLevel = () => { const v = new URLSearchParams(location.search).get('level'); return v === '1' || v === '2' ? Number(v) : 0; };
// exact numbers from the link, for tests and for sharing one sum; anything odd is ignored
function urlNumbers() {
  const q = new URLSearchParams(location.search), [a, b] = [q.get('a'), q.get('b')];
  const whole = v => /^\d{1,3}$/.test(v || '');
  return whole(a) && whole(b) && GAME.levels[level].valid(Number(a), Number(b)) ? [Number(a), Number(b)] : null;
}
function playLevel(lv, exact) {
  level = lv;
  document.querySelectorAll('.lvl').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.level === lv)));
  begin(...((exact && urlNumbers()) || GAME.levels[lv].first));
}
const showIntro = on => $('#intro').classList.toggle('hide', !on);

function runGame(game) {
  GAME = game;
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
    muted || blip();
  });
  addEventListener('popstate', () => {
    const lv = urlLevel();
    showIntro(!lv);
    if (lv) playLevel(lv, true);
  });
  document.addEventListener('gesturestart', e => e.preventDefault());   // stop iOS page zoom

  const kp = keptParams();
  const hub = location.pathname.replace(/[^/]*$/, '') + 'index.html' + (kp.length ? '?' + kp.join('&') : '');
  $('#backBtn').href = hub;
  $('.introBack').href = hub;

  const boot = urlLevel();
  if (boot) { $('#intro').style.transition = 'none'; showIntro(false); }
  playLevel(boot || 1, true);
  // redraw whenever the stage changes size: turning the screen, a longer instruction, a late font
  let size = '';
  new ResizeObserver(() => {
    const stage = $('#stage'), now = `${stage.clientWidth}x${stage.clientHeight} ${innerWidth}x${innerHeight}`;
    if (now !== size) { size = now; redraw(); }
  }).observe($('#stage'));
}
