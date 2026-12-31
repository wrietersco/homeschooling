/* ============================================================
   Math Games · Multiplication — snap equal rulers together
   One rule everywhere: 3 × 4 means 3 rulers of length 4.
   Level 1  snap the rulers on one at a time (4, 8, 12), then turn it round.
   Level 2  7 rulers of 8 stacked into a rectangle; cut it into two easier
            parts (5 × 8 and 2 × 8), solve each and join them.
   ============================================================ */
'use strict';

let S = null;                                        // this round
const counts = (L, n) => Array.from({ length: n }, (_, i) => (i + 1) * L);
const skipped = () => counts(S.L, S.placed).map((v, i) => i === S.n - 1 && !S.told ? '?' : v);
const rulers = n => `${n} ruler${n > 1 ? 's' : ''}`;
const chips = (parent, list) => list.forEach(v => make('span', 'chip', parent, String(v)));

// the sum at the top: strings, and [class, value] pairs. It only ever breaks before an "=".
function sumLine(parent, size, terms) {
  const eq = make('div', 'eq', parent);
  eq.style.fontSize = size + 'px';
  let group;
  terms.forEach((t, i) => {
    if (!i || t === '=') group = make('span', 'grp', eq);
    const [cls, text] = Array.isArray(t) ? t : ['', t];
    make('span', cls, group, String(text));
  });
  return eq;
}

// one question of a round: show three answers, hold wrong ones against the rulers
function ask(name, answer, opts, question, then, words = LENGTH) {
  setPhase(name);
  S.real = answer;
  S.guess = null;
  redraw();
  say(question);
  choices(opts, answer, (v, right) => {
    if (!right) { S.guess = v; redraw(); say(tryAgain(v, answer, words)); return; }
    S.guess = null;
    then();
  });
}

/* ---------- level 1: equal jumps ---------- */
function start1(n, L) {
  S = { n, L, total: n * L, placed: 0, turned: 0, guess: null, told: false };
  S.opts = options(S.total, [], [S.total - L, S.total + L, S.total - 1, S.total + 1, n + L]);
  setPhase('snap');
  redraw();
  say(`${n} rulers, each ${L} long. Tap to snap one on!`);
}

async function snap() {
  if (phase() !== 'snap') return;
  setPhase('moving');
  const my = token;
  popS();
  morph(() => { S.placed++; }, 340);
  await wait(380);
  if (my !== token) return;
  const list = skipped().join(', ');
  if (S.placed < S.n) {
    setPhase('snap');
    redraw();
    say(`${list}… snap the next one!`);
    focusNext();
    return;
  }
  ask('pick', S.total, S.opts, `${list} How long altogether?`, async () => {
    setPhase('moving');
    S.told = true;
    redraw();
    say(`Yes! ${S.n} rulers of ${S.L} make ${S.total}.`);
    await wait(700);
    if (my !== token) return;
    setPhase('equation');
    action('Turn it round', 'btnTurn', turn);
  });
}

async function turn() {
  if (phase() !== 'equation') return;
  setPhase('moving');
  const my = token;
  $('#dock').textContent = '';
  say(`Now ${S.L} rulers, each ${S.n} long…`);
  for (let i = 1; i <= S.L; i++) {
    blip();
    morph(() => { S.turned = i; }, 200);
    await wait(calm() ? 40 : 230);
    if (my !== token) return;
  }
  await wait(400);
  if (my !== token) return;
  setPhase('done');
  redraw();
  say(S.n === S.L ? `Turn it round: it is still ${S.total}! 🎉` : `${S.L} × ${S.n} is ${S.total} too. Same length! 🎉`);
  celebrate();
}

// Every part has its own slot of a fixed height, whatever is in it at this step,
// so the track stays where it is from the first ruler to the last.
function render1(stage, W, H) {
  const { n, L, total } = S;
  // room for one ruler too many, so a guess that long can be shown, and so the end gives nothing away
  const units = Math.max(20, Math.ceil((n + 1) * L / 10) * 10);
  const short = H < 340;                              // a phone on its side
  const u = Math.min((W - 20) / units, 48);
  const size = cl(22, Math.min(H * (short ? .09 : .065), W * .072), 56);
  const sumsH = size * (short ? 1.2 : 2.3), skipH = short ? 28 : cl(34, H * .065, 52), afterH = short ? 0 : size * 1.3;
  // what the words leave over goes to the rulers: the track takes a third, the waiting pile the rest
  const room = H - sumsH - skipH - afterH - 30 - (short ? 4 : 6) * parseFloat(getComputedStyle(stage).rowGap);
  const h = Math.floor(cl(34, room * .33, 120));
  const th = Math.floor(cl(8, (room - h * 1.7 - 8) / n - 2, 40));
  const slot = (cls, height) => {
    const e = make('div', 'slot1 ' + cls, stage);
    e.style.height = Math.ceil(height) + 'px';
    return e;
  };

  const top = slot('sums', sumsH);
  const terms = [];
  counts(L, n).forEach((_, i) => { if (i) terms.push('+'); terms.push(['nb', L]); });
  const product = ['=', ['na', n], '×', ['nb', L], '=', ['sum', total]];
  if (!S.told) sumLine(top, size, [['na', n], 'rulers of', ['nb', L]]);
  else if (short) sumLine(top, Math.min(size * .9, W / (n + 7)), [...terms, ...product]);
  else { sumLine(top, size * .8, terms); sumLine(top, size, product); }

  chips(slot('skip', skipH), skipped());

  // the rulers still to snap on
  const tray = slot('tray', Math.max(48, n * (th + 2) + 8));
  if (S.placed < n) {
    const b = make('button', 'piece stack', tray);
    b.type = 'button';
    b.id = 'mover';
    b.setAttribute('aria-label', `Snap on a ruler of ${L}. ${n - S.placed} left`);
    if (phase() === 'snap') { b.classList.add('go'); tapOrDrag(b, () => $('.lane'), snap); }
    for (let i = n - 1; i >= S.placed; i--) ruler(b, L, u, th, i % 2 ? 'rg alt' : 'rg').dataset.key = 'r' + i;
  }

  const track = make('div', 'track', stage);
  const lane = make('div', 'lane', track);
  lane.style.width = units * u + 'px';
  lane.style.height = h + 'px';
  for (let i = 0; i < S.placed; i++) ruler(lane, L, u, h, i % 2 ? 'rg alt' : 'rg', L * u >= 20 ? L : undefined).dataset.key = 'r' + i;
  scale(track, units, u);
  const under = make('div', 'under', track);
  under.style.height = Math.round(h * .7) + 'px';
  if (S.guess !== null) {
    ruler(under, S.guess, u, Math.round(h * .7), 'yours', S.guess);
    make('i', 'end', track).style.left = total * u + 'px';
  } else {
    for (let i = 0; i < S.turned; i++) ruler(under, n, u, Math.round(h * .7), i % 2 ? 'rb alt' : 'rb', n * u >= 20 ? n : undefined).dataset.key = 't' + i;
  }

  // the turned sum: under the rulers, or on a sideways phone where the waiting rulers were
  const after = short ? tray : slot('after', afterH);
  if (phase() === 'done') sumLine(after, size * (short ? .9 : 1), [['na', L], '×', ['nb', n], '=', ['sum', total]]);
}

/* ---------- level 2: break it up ---------- */
function start2(n, L) {
  S = { n, L, total: n * L, k: 5, cut: false, solved: 0, joined: false, guess: null, real: 0 };
  setPhase('cut');
  redraw();
  say('Tap to move the cut line. 5 is easy!');
  action('Cut here ✂️', 'btnCut', cut);
}
// the two easier parts: rows of rulers above the cut and below it
const parts = () => [S.k, S.n - S.k].map(rows => ({ rows, value: rows * S.L }));
const partOptions = p => options(p.value, [], [p.value - S.L, p.value + S.L, p.value - 1, p.value + 1]);

function moveCut(k) {
  k = cl(1, k, S.n - 1);
  if (phase() !== 'cut' || k === S.k) return;
  S.k = k;
  blip();
  const focused = document.activeElement === $('#cutter');
  redraw();
  focused && $('#cutter').focus();
}

// the board is redrawn as the line moves, so the finger is followed from the window
function followFinger(start, top, cell) {
  const to = e => moveCut(Math.round((e.clientY - top) / cell));
  const lift = () => ['pointermove', 'pointerup', 'pointercancel']
    .forEach((n, i) => removeEventListener(n, i ? lift : to));
  addEventListener('pointermove', to);
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  to(start);
}

async function cut() {
  if (phase() !== 'cut') return;
  setPhase('moving');
  $('#dock').textContent = '';
  const my = token;
  snip();
  morph(() => { S.cut = true; }, 350);
  say(`${S.n} × ${S.L} breaks into ${S.k} × ${S.L} and ${S.n - S.k} × ${S.L}.`);
  await wait(1500);
  if (my !== token) return;
  solve(0);
}

function solve(i) {
  const p = parts()[i], my = token;
  ask('part' + (i + 1), p.value, partOptions(p), `How much is ${p.rows} × ${S.L}?`, async () => {
    setPhase('moving');
    S.solved = i + 1;
    redraw();
    say(`Yes! ${p.rows} × ${S.L} = ${p.value}.`);
    await wait(900);
    if (my !== token) return;
    i ? addUp() : solve(1);
  }, SIZE);
}

function addUp() {
  const [a, b] = parts(), my = token, t = S.total;
  const opts = options(t, [], [t - S.L, t + S.L, t - 1, t + 1, t - 10, t + 10]);
  ask('join', t, opts, `Join them! ${a.value} + ${b.value} = ?`, async () => {
    setPhase('moving');
    popS();
    morph(() => { S.joined = true; }, 500);
    say(`Yes! ${S.n} × ${S.L} = ${t}. You did it! 🎉`);
    await wait(700);
    if (my !== token) return;
    celebrate();
  }, SIZE);
}

function render2(stage, W, H) {
  const { n, L, k, total } = S;
  const side = W > H * 1.5;                           // a phone on its side: words left, rulers right
  stage.classList.toggle('side', side);
  const [a, b] = parts();
  const info = make('div', 'info', stage);
  const size = cl(20, side ? Math.min(W * .038, H * .11) : Math.min(H * .06, W * .064), 48);
  const slot = Math.max(58, H * .13), gap = 14;
  const labelW = cl(92, W * .24, 190);
  const boardH = side ? H : H - size * 3.2 - slot - 16;
  const cell = Math.floor(Math.min(((side ? W * .56 : W) - labelW - 24) / L, (boardH - gap - 8) / n, 60));

  if (!S.cut) sumLine(info, size * 1.3, [['na', n], '×', ['nb', L], '=', '?']);
  else {
    sumLine(info, size, [['na', n], '×', ['nb', L], '=', ['ra1', `${a.rows} × ${L}`], '+', ['rb1', `${b.rows} × ${L}`]]);
    const known = i => S.solved > i ? parts()[i].value : '?';
    sumLine(info, size * 1.1, ['=', ['ra1', known(0)], '+', ['rb1', known(1)], '=', S.joined ? ['sum', total] : '?']);
  }

  const notes = make('div', 'slot', info);
  notes.style.minHeight = slot + 'px';
  if (S.guess !== null) compare(notes, S.real, S.guess, side ? W * .42 - 8 : Math.min(W, 560), SIZE);
  else if (!S.cut) make('div', 'hint', notes, `Cut after ${k}: ${rulers(k)} and ${rulers(n - k)}`);

  const board = make('div', 'board', stage);
  board.style.setProperty('--label', labelW + 'px');
  const block = (parent, from, to, cls) => {
    const g = make('div', 'blockRow', parent);
    const rows = make('div', 'rows', g);
    for (let i = from; i < to; i++) ruler(rows, L, cell, cell, cls).dataset.key = 'r' + i;
    return g;
  };
  if (!S.cut) {
    // the whole rectangle is the thing to tap; the line follows the finger
    const c = make('div', 'cutter', board);
    c.id = 'cutter';
    c.tabIndex = 0;
    c.setAttribute('role', 'slider');
    c.setAttribute('aria-label', 'Where to cut. Arrow keys move the line.');
    c.setAttribute('aria-valuemin', 1);
    c.setAttribute('aria-valuemax', n - 1);
    c.setAttribute('aria-valuenow', k);
    c.setAttribute('aria-valuetext', `${rulers(k)} and ${rulers(n - k)}`);
    const g = block(c, 0, n, 'rw1');
    const line = make('i', 'cutLine', g.firstChild);
    line.style.top = k * cell + 'px';
    const side1 = make('div', 'label', g);
    make('span', 'ra1', side1, `${k} × ${L}`).style.height = k * cell + 'px';
    make('span', 'rb1', side1, `${n - k} × ${L}`).style.height = (n - k) * cell + 'px';
    c.addEventListener('pointerdown', e => followFinger(e, g.firstChild.getBoundingClientRect().top, cell));
    c.addEventListener('keydown', e => {
      const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
      if (d) { e.preventDefault(); moveCut(S.k + d); }
    });
  } else {
    board.classList.toggle('joined', S.joined);
    [[0, k, 'ra'], [k, n, 'rb']].forEach(([from, to, cls], i) => {
      const g = block(board, from, to, cls);
      const p = parts()[i];
      const label = make('div', 'label', g);
      if (!S.joined) make('span', cls + '1', label, `${p.rows} × ${L} = ${S.solved > i ? p.value : '?'}`);
      g.classList.toggle('asking', phase() === 'part' + (i + 1));
    });
  }
}

/* ---------- levels ---------- */
runGame({
  levels: {
    1: {                                             // [how many rulers, how long]
      first: [3, 4],
      valid: (n, L) => n >= 2 && n <= 5 && L >= 2 && L <= 10,
      random: () => [rand(2, 5), rand(2, 10)],
    },
    2: {
      first: [7, 8],
      valid: (n, L) => n >= 6 && n <= 9 && L >= 3 && L <= 9,
      random: () => [rand(6, 9), rand(3, 9)],
    },
  },
  start(n, L) {
    $('#stage').classList.remove('side');
    (level === 1 ? start1 : start2)(n, L);
  },
  render(stage, W, H) { (level === 1 ? render1 : render2)(stage, W, H); },
});
