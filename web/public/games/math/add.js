/* ============================================================
   Math Games · Addition — join little rulers to make a long one
   Level 1  8 + 5 on a 0–20 track; the 5 splits to fill the ten first.
   Level 2  47 + 35 in ten-rulers and unit pieces; ten ones snap into
            a new ten-ruler, then the tens join.
   ============================================================ */
'use strict';

let S = null;                                        // this round

/* ---------- level 1: make a ten ---------- */
function start1(a, b) {
  const split = a < 10 && a + b > 10;
  S = { a, b, sum: a + b, split, parts: split ? [10 - a, a + b - 10] : [b], cut: false, placed: 0, guess: null };
  // no answer longer than the 0–20 track
  S.opts = options(S.sum, [], [S.sum - 3, S.sum - 2, S.sum - 1, S.sum + 1, S.sum + 2].filter(v => v <= 20));
  setPhase('join');
  redraw();
  say(`Join ${b} on to ${a}. Tap the blue ruler!`);
}

async function join1() {
  if (phase() !== 'join') return;
  setPhase('moving');
  const my = token;
  if (S.split) {
    snip();
    morph(() => { S.cut = true; }, 250);
    say(`${S.a} needs ${10 - S.a} to make 10. So ${S.b} splits!`);
    await wait(1500);
    if (my !== token) return;
    popS();
    morph(() => { S.placed = 1; });
    say(`${S.a} and ${10 - S.a} make 10!`);
    await wait(1400);
    if (my !== token) return;
  }
  popS();
  morph(() => { S.placed = S.parts.length; });
  await wait(600);
  if (my !== token) return;
  ask1();
}

function ask1() {
  setPhase('pick');
  redraw();
  say(S.split ? `10 and ${S.sum - 10} more. How long is it now?` : 'How long is it now?');
  choices(S.opts, S.sum, async (v, right) => {
    const my = token;
    if (!right) { S.guess = v; redraw(); say(tryAgain(v, S.sum)); return; }
    S.guess = null;
    setPhase('moving');
    redraw();
    say(`Yes! ${S.a} + ${S.b} = ${S.sum}. You did it! 🎉`);
    await wait(500);
    if (my !== token) return;
    S.done = true;
    redraw();
    celebrate();
  });
}

function render1(stage, W, H) {
  const u = Math.min((W - 28) / 20, 48), h = Math.round(cl(34, H * .15, 96));
  const eq = make('div', 'eq', stage);
  eq.style.fontSize = cl(26, Math.min(H * .1, W * .085), 64) + 'px';
  const term = (cls, v) => make('span', cls, eq, String(v));
  const op = t => make('span', '', eq, t);
  term('na', S.a); op('+');
  if (S.done) {
    term('nb', S.b);
    if (S.split) { op('='); term('', 10); op('+'); term('nb', S.sum - 10); }
    op('='); term('sum', S.sum);
  } else if (S.cut) {
    term('nb', S.parts[0]); op('+'); term('nb', S.parts[1]); op('='); op('?');
  } else { term('nb', S.b); op('='); op('?'); }

  // the ruler(s) still to be joined; the room stays, so nothing jumps
  const tray = make('div', 'tray', stage);
  tray.style.height = Math.max(h, 48) + 14 + 'px';
  if (S.placed < S.parts.length) {
    const b = make('button', 'piece', tray);
    b.type = 'button';
    b.id = 'mover';
    b.setAttribute('aria-label', `Join the ${S.b} ruler`);
    if (phase() === 'join') { b.classList.add('go'); tapOrDrag(b, () => $('.lane'), join1); }
    (S.cut ? S.parts : [S.b]).forEach((len, i) => {
      if (i < S.placed) return;
      ruler(b, len, u, h, 'rb', len).dataset.key = 'p' + i;
    });
  }

  const track = make('div', 'track', stage);
  const lane = make('div', 'lane', track);
  lane.style.width = 20 * u + 'px';
  lane.style.height = h + 'px';
  ruler(lane, S.a, u, h, 'ra first', S.a).dataset.key = 'a';
  for (let i = 0; i < S.placed; i++) ruler(lane, S.parts[i], u, h, 'rb', S.parts[i]).dataset.key = 'p' + i;
  if (S.sum >= 10 && S.a <= 10) {
    const ten = make('i', 'ten' + (S.placed ? ' on' : ''), lane);
    ten.style.left = 10 * u + 'px';
  }
  scale(track, 20, u);
  const under = make('div', 'under', track);
  under.style.height = Math.max(24, h * .6) + 'px';
  if (S.guess !== null) {
    under.classList.add('look');
    ruler(under, S.guess, u, Math.max(24, h * .6), 'yours', S.guess);
    make('i', 'end', track).style.left = S.sum * u + 'px';
  }
}

/* ---------- level 2: tens and ones ---------- */
function start2(a, b) {
  S = { a, b, sum: a + b, at: Math.floor(a / 10), ao: a % 10, bt: Math.floor(b / 10), bo: b % 10,
    moved: 0, carried: false, tens: false, guess: null };
  S.regroup = S.ao + S.bo >= 10;
  S.opts = S.regroup
    ? options(S.sum, [S.sum - 10], [S.sum - 1, S.sum + 1, S.sum + 10])
    : options(S.sum, [], [S.sum - 1, S.sum + 1, S.sum - 10, S.sum + 10]);
  setPhase(S.bo ? 'ones' : 'tens');
  redraw();
  say(S.bo ? 'Ones first! Tap the blue ones.' : 'No blue ones. Tap the blue tens!');
}

async function joinOnes() {
  if (phase() !== 'ones') return;
  setPhase('moving');
  const my = token;
  popS();
  morph(() => { S.moved = Math.min(S.bo, 10 - S.ao); });
  await wait(600);
  if (my !== token) return;
  if (S.regroup) {
    say('10 ones! They snap into a new ten.');
    document.querySelector('.frame.first').classList.add('full');
    blip();
    await wait(1400);
    if (my !== token) return;
    snip(); popS();
    morph(() => { S.carried = true; }, 650);
    await wait(1100);
    if (my !== token) return;
  }
  setPhase('tens');
  redraw();
  say('Now tap the blue tens to join them.');
  focusNext();
}

async function joinTens() {
  if (phase() !== 'tens') return;
  setPhase('moving');
  const my = token;
  popS();
  morph(() => { S.tens = true; });
  await wait(700);
  if (my !== token) return;
  setPhase('pick');
  redraw();
  say('How many altogether?');
  choices(S.opts, S.sum, async (v, right) => {
    if (!right) { S.guess = v; redraw(); say(tryAgain(v, S.sum, COUNT)); return; }
    S.guess = null;
    S.done = true;
    setPhase('moving');
    redraw();
    say(`Yes! ${S.a} + ${S.b} = ${S.sum}. You did it! 🎉`);
    await wait(500);
    if (my !== token) return;
    celebrate();
  });
}

function render2(stage, W, H) {
  const side = W > H * 1.7;                           // a phone on its side: words left, pieces right
  stage.classList.toggle('side', side);
  const info = make('div', 'info', stage);
  const boardW = side ? W * .58 : W;
  const eqSize = cl(24, side ? Math.min(W * .05, H * .14) : Math.min(H * .075, W * .08), 56);
  const slot = Math.max(58, H * .14);
  const boardH = side ? H : H - eqSize * 2.4 - slot - 16;
  const head = 22;
  const t = Math.min((boardW - 30) / 17, (boardW - 30) * .062, 34);      // one cell of a ten-ruler
  const c = Math.floor(Math.min(t * 1.4, (boardH - head - 26) / 4, (boardW - 10 * t - 26) / 5, 52));
  const bh = Math.floor(Math.max(12, Math.min((boardH - head - 20) / 9 - 3, t * 1.7)));

  const eq = make('div', 'eq', info);
  eq.style.fontSize = eqSize + 'px';
  const term = (cls, v) => make('span', cls, eq, String(v));
  const op = s => make('span', '', eq, s);
  term('na', S.a); op('+'); term('nb', S.b); op('=');
  if (S.done) {                                       // too long for one line? it breaks before "="
    const left = make('span', 'grp');
    left.append(...eq.childNodes);
    left.lastChild.remove();
    const right = make('span', 'grp', eq);
    eq.prepend(left);
    const add = (cls, v) => make('span', cls, right, String(v));
    add('', '='); add('', (S.at + S.bt) * 10); add('', '+'); add('', S.ao + S.bo); add('', '='); add('sum', S.sum);
  } else op('?');

  const notes = make('div', 'slot', info);
  notes.style.minHeight = slot + 'px';
  if (S.guess !== null) compare(notes, S.sum, S.guess, side ? W - boardW - 8 : Math.min(W, 560), COUNT);
  else if (!S.done) {
    const hint = make('div', 'hint', notes);
    const onesDone = S.moved === Math.min(S.bo, 10 - S.ao) && phase() !== 'ones';
    if (onesDone) make('div', '', hint, `Ones: ${S.ao} + ${S.bo} = ${S.ao + S.bo}`);
    if (S.tens) make('div', '', hint, `Tens: ${S.at * 10} + ${S.bt * 10} = ${(S.at + S.bt) * 10}`);
  }

  const board = make('div', 'board', stage);

  const tens = make('div', 'col tens', board);
  tens.style.width = 10 * t + 'px';
  make('div', 'colName', tens, 'Tens');
  const bars = make('div', 'bars' + (S.tens ? ' joined' : ''), tens);
  const bar = (parent, cls, key) => { const r = ruler(parent, 10, t, bh, cls); r.dataset.key = key; return r; };
  const first = make('div', 'group', bars);
  for (let i = 0; i < S.at; i++) bar(first, 'ra', 'A' + i);
  const canTens = phase() === 'tens';
  const second = make(S.tens ? 'div' : 'button', 'group' + (S.tens ? '' : ' piece'), bars);
  if (!S.tens) {
    second.type = 'button';
    second.id = 'moveTens';
    second.disabled = !canTens;
    second.setAttribute('aria-label', `Join the ${S.bt} blue tens`);
    if (canTens) { second.classList.add('go'); tapOrDrag(second, () => first, joinTens); }
  }
  for (let i = 0; i < S.bt; i++) bar(second, 'rb', 'B' + i);

  // a cell is one unit: coral from the first number, blue from the second
  const cell = (parent, cls, key, w, h) => {
    const e = make('span', 'cube ' + cls, parent);
    e.dataset.key = key;
    e.style.width = w + 'px';
    e.style.height = h + 'px';
    return e;
  };
  const units = [...Array(S.ao)].map((_, i) => ['ra', 'a' + i]).concat([...Array(S.bo)].map((_, i) => ['rb', 'b' + i]));
  if (S.carried) {                                    // the new ten-ruler still shows where its ones came from
    const fresh = make('div', 'group', bars);
    const r = make('div', 'newten', fresh);
    units.slice(0, 10).forEach(([cls, key]) => cell(r, cls, key, t, bh));
  }

  const ones = make('div', 'col ones', board);
  ones.style.width = 5 * c + 8 + 'px';
  make('div', 'colName', ones, 'Ones');
  const frame = (parent, list, cls) => {
    const f = make('div', 'frame ' + cls, parent);
    f.style.gridTemplateColumns = `repeat(5,${c}px)`;
    f.style.gridAutoRows = c + 'px';
    for (let i = 0; i < 10; i++) {
      const s = make('span', 'spot', f);
      if (list[i]) cell(s, list[i][0], list[i][1], c - 4, c - 4);
    }
    return f;
  };
  const inFirst = S.carried ? units.slice(10) : units.slice(0, S.ao + S.moved);
  const inSecond = S.carried ? [] : units.slice(S.ao + S.moved);
  frame(ones, inFirst, 'first');
  if (inSecond.length) {
    const can = phase() === 'ones';
    const b = make(can ? 'button' : 'div', 'piece', ones);
    if (can) {
      b.type = 'button';
      b.id = 'moveOnes';
      b.classList.add('go');
      b.setAttribute('aria-label', `Join the ${S.bo} blue ones`);
      tapOrDrag(b, () => ones.querySelector('.frame'), joinOnes);
    }
    frame(b, inSecond, 'second');
  }
}

/* ---------- levels ---------- */
runGame({
  levels: {
    1: {
      first: [8, 5],
      valid: (a, b) => a >= 1 && b >= 1 && a + b <= 20,
      random() {                                     // sums 5–20, mostly crossing ten
        if (Math.random() < .8) { const a = rand(2, 9); return [a, rand(11 - a, 9)]; }
        const sum = rand(5, 10), a = rand(1, sum - 1);
        return [a, sum - a];
      },
    },
    2: {
      first: [47, 35],
      valid: (a, b) => a >= 10 && b >= 10 && a + b <= 99,
      random() {                                     // two digits each, mostly with a new ten
        const regroup = Math.random() < .8;
        const ao = regroup ? rand(2, 9) : rand(1, 8);
        const bo = regroup ? rand(10 - ao, 9) : rand(1, 9 - ao);
        const spare = regroup ? 8 : 9;
        const at = rand(1, spare - 1), bt = rand(1, spare - at);
        return [at * 10 + ao, bt * 10 + bo];
      },
    },
  },
  start(a, b) {
    $('#stage').classList.remove('side');
    (level === 1 ? start1 : start2)(a, b);
  },
  render(stage, W, H) { (level === 1 ? render1 : render2)(stage, W, H); },
});
