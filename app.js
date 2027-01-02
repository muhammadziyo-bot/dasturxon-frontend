import { API_URL } from './config.js';
import { t } from './i18n.js';
import { DISHES, dish, emptyPlate, envelope, isDrawn, teapot } from './art.js';
import { OPTIONS, PACKS, draw } from './bank.js';

const tg = window.Telegram?.WebApp;
const toRanking = tg?.initDataUnsafe?.start_param === 'reyting'; // the button under announcements
const start = toRanking ? '' : tg?.initDataUnsafe?.start_param ?? '';
const root = document.getElementById('app');
const state = { bot: '', channel: null, me: null, table: null, landed: false, viaRanking: false };

// ---------- helpers

/** h('div.a.b', { onclick }, child...). Text is always inserted as text, never as HTML. */
function h(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'svg') el.innerHTML = v; // only ever our own drawings from art.js
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && !k.includes('-')) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}
const QUIZ_LENGTH = 10;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (...nodes) => { root.replaceChildren(...nodes); scrollTo(0, 0); };
const dockBar = (...buttons) => h('div.dock', {}, h('div', {}, buttons));
const tick = () => tg.HapticFeedback?.selectionChanged();
const buzz = (kind = 'success') => tg.HapticFeedback?.notificationOccurred(kind);
/** 42 -> 0:42 */
const clock = (s) => [...(s >= 3600 ? [Math.floor(s / 3600)] : []), Math.floor(s / 60) % 60, s % 60]
  .map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':');
const result = (g) => `${g.score}/10 · ${clock(g.time)}`;
/** Telegram's back button: shown while there is somewhere to go back to. */
let goBack = null;
const backTo = (fn) => { goBack = fn; if (fn) tg.BackButton?.show(); else tg.BackButton?.hide(); };
const metres = (guests) => (1.2 + Math.ceil(guests / 2) * 0.6).toFixed(1);

function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = h('div.toast', { role: 'status', popover: 'manual' }, text);
  document.body.append(el);
  el.showPopover?.(); // sits above an open sheet
  setTimeout(() => el.remove(), 3500);
}

async function call(name, body = {}, timeout = 20_000) {
  const res = await fetch(`${API_URL}/api/${name}`, {
    method: 'POST',
    headers: { authorization: `tma ${tg.initData}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout?.(timeout),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), { refused: res.status < 500 });
  return data;
}

/** Runs a button's action once at a time and shows any failure. */
const act = (fn) => async (event) => {
  const btn = event.currentTarget;
  if (btn.disabled) return;
  btn.disabled = true;
  try { await fn(); } catch (e) {
    buzz('error');
    toast(t.errors[e.message] ?? t.errors.other);
    if (e.message === 'closed') {
      // Removed while this screen was open: show the table as it is now.
      document.querySelectorAll('dialog').forEach((d) => d.close());
      openTable(state.table.code).catch(() => {});
    }
  } finally { btn.disabled = false; }
};

// ---------- questions

/** An option as { name, art }: from the bank, or in the host's own words. */
function option(question, side) {
  const value = question[side ? 'b' : 'a'];
  if (!question.custom) {
    const [emoji, name] = OPTIONS[value] ?? ['🍽️', value];
    return { name, art: isDrawn(value) ? h('div', { svg: dish(value) }) : onPlate(emoji) };
  }
  const first = [...new Intl.Segmenter().segment(value)][0].segment;
  const isEmoji = /\p{Extended_Pictographic}/u.test(first);
  const name = (isEmoji && value.slice(first.length).trim()) || value;
  return { name, art: onPlate(isEmoji ? first : first.toUpperCase()) };
}
function onPlate(text) {
  const el = h('div', { svg: emptyPlate });
  const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  for (const [k, v] of Object.entries({ x: 50, y: 52, 'font-size': 36, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#a3162f' })) label.setAttribute(k, v);
  label.textContent = text;
  el.firstElementChild.append(label);
  return el;
}
const bar = (marks, now) => h('div.bar', { role: 'img', 'aria-label': `${now + 1} / ${QUIZ_LENGTH}` },
  Array.from({ length: QUIZ_LENGTH }, (_, i) => h('i', { className: marks[i] ?? (i === now ? 'now' : '') })));

/** A link to the news channel, where there is one. */
const newsLink = () => state.channel && h('div.tools', {}, h('button.tool.news', { onclick: () => tg.openTelegramLink(state.channel) }, t.news));

// ---------- making a quiz

function welcome() {
  document.body.dataset.cloth = 'atlas';
  backTo(null);
  show(
    h('div.screen', {},
      h('div.spread', {}, ['anor', 'osh', 'non'].map((d) => h('div', { svg: dish(d) }))),
      h('h1', {}, t.welcome),
      h('ol.steps', {}, t.steps.map((s) => h('li', {}, s))),
      h('div.tools', {}, h('button.tool.trophy', { onclick: act(() => openRanking()) }, t.rank.open)),
      newsLink()),
    dockBar(h('button.btn', { onclick: packs }, t.create)));
}

function packs() {
  const cover = { aralash: 'osh', milliy: 'manti', shirin: 'muzqaymoq', meva: 'gilos' };
  show(h('div.screen', {}, h('h1', {}, t.pickPack), h('div.packs', {}, Object.keys(PACKS).map((id) =>
    h('button.pack', { onclick: () => { tick(); build({ pack: id, quiz: draw(id, QUIZ_LENGTH), cloth: 'atlas' }, 0); } },
      h('div.art', {}, option({ a: cover[id] }, 0).art),
      h('div', {}, h('b', {}, t.packs[id][0]), h('span', {}, t.packs[id][1])))))));
}

/** One question of the quiz being made. The host taps the one they prefer. */
function build(draft, i) {
  const { quiz, pack } = draft;
  const question = quiz[i];
  const next = () => {
    const open = quiz.findIndex((q) => q.pick === undefined);
    if (open < 0) review(draft); else build(draft, open);
  };
  const replace = (q) => { quiz[i] = q; build(draft, i); };
  show(h('div.screen', {},
    bar(quiz.map((q, k) => (k !== i && q.pick !== undefined ? 'set' : undefined)), i),
    h('div.ask', {}, h('h1', {}, question.q || t.youLike)),
    h('div.duel', {}, [0, 1].map((side) => {
      const { name, art } = option(question, side);
      return h(`button.opt${question.pick === side ? '.chosen' : ''}`, {
        onclick: async (e) => {
          e.currentTarget.parentNode.querySelectorAll('.opt').forEach((o) => { o.disabled = true; o.classList.remove('chosen'); });
          e.currentTarget.classList.add('chosen');
          question.pick = side;
          tick();
          await wait(220);
          next();
        },
      }, art, name);
    })),
    h('div.tools', {},
      i > 0 && h('button.tool', { onclick: () => build(draft, i - 1) }, t.back),
      // Falls back to every pack once this one has no unused pairs left.
      h('button.tool', { onclick: () => replace(draw(pack, 1, quiz)[0] ?? draw('aralash', 1, quiz)[0]) }, t.swap),
      h('button.tool', { onclick: () => writeOwn(question, replace) }, t.own))));
}

function writeOwn(question, onDone) {
  const old = question.custom ? question : {};
  const field = (label, value, max, placeholder = '') => {
    const input = h('input', { maxLength: max, value: value ?? '', placeholder, oninput: () => check() });
    return [input, h('label', {}, label, input)];
  };
  const [q, qBox] = field(t.ownQ, old.q, 90, t.ownQHint);
  const [a, aBox] = field(t.ownA, old.a, 28);
  const [b, bBox] = field(t.ownB, old.b, 28);
  const add = h('button.btn', { onclick: () => {
    dialog.close();
    onDone({ custom: true, q: q.value.trim(), a: a.value.trim(), b: b.value.trim() });
  } }, t.use);
  const check = () => { add.disabled = ![q, a, b].every((x) => x.value.trim()); };
  check();
  const dialog = sheet(h('h2', {}, t.ownTitle), qBox, aBox, bBox, h('small', {}, t.ownHint), add);
}

function review(draft) {
  document.body.dataset.cloth = draft.cloth;
  const swatches = Object.entries(t.cloths).map(([id, name]) => h('button.swatch', {
    role: 'radio', 'aria-checked': String(id === draft.cloth),
    onclick: (e) => {
      draft.cloth = id;
      tick();
      swatches.forEach((s) => s.setAttribute('aria-checked', String(s === e.currentTarget)));
    },
  }, h('div.ikat', { 'data-cloth': id }), name));
  show(
    h('div.screen', {}, h('h1', {}, t.review), h('p.lead', {}, t.reviewText),
      h('ol.review', {}, draft.quiz.map((q, i) => h('li', {}, h('button', { onclick: () => build(draft, i) },
        h('span.n', {}, String(i + 1)),
        h('span', {}, h('b', {}, option(q, q.pick).name), ' ', h('s', {}, `/ ${option(q, 1 - q.pick).name}`)))))),
      h('h2', {}, t.pickCloth), h('div.cloths', { role: 'radiogroup' }, swatches)),
    dockBar(h('button.btn', {
      onclick: act(async () => {
        const first = !state.me.hosting;
        Object.assign(state, await call('host', { cloth: draft.cloth, quiz: draft.quiz }), { landed: false });
        buzz();
        render();
        if (first) { // creating and inviting are one step
          await offerMessages('host');
          render(); // the bot button may no longer be needed
          shareSheet();
        }
      }),
    }, t.publish)));
}

// ---------- messages from the bot

const remembered = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key) => { try { localStorage.setItem(key, '1'); } catch { /* then we ask again next time */ } };

/**
 * Offers messages from the bot, once per phone for each `kind` ('guest' or 'host'). Telegram's own window
 * opens only after a yes here. Resolves to false if the card was closed without choosing.
 */
function offerMessages(kind) {
  if (state.me.canWrite || remembered(`asked-${kind}`) || !tg.isVersionAtLeast('6.9')) return Promise.resolve(true);
  return new Promise((resolve) => {
    const { title, text, yes, no } = t.offer[kind];
    let chosen = false;
    const choose = (then) => () => { chosen = true; remember(`asked-${kind}`); dialog.close(); then(); };
    const dialog = sheet(h('div.bigbell', { 'aria-hidden': 'true' }, '🔔'), h('h2', {}, title), h('p.meta', {}, text),
      h('div.actions', {},
        h('button.btn', { onclick: choose(() => {
          try {
            tg.requestWriteAccess((allowed) => {
              if (allowed) {
                state.me.canWrite = true;
                call('writable').catch(() => {});
              }
              resolve(true);
            });
          } catch { resolve(true); }
        }) }, yes),
        h('button.btn.quiet', { onclick: choose(() => resolve(true)) }, no)));
    dialog.addEventListener('close', () => { if (!chosen) resolve(false); });
  });
}

/** Starting a quiz for the first time: the offer comes before the clock starts. */
async function begin(again = false) {
  if (again || state.table.play || await offerMessages('guest')) await play(again);
}

// ---------- playing

async function play(again = false) {
  const { table } = state;
  let game = await call('play', { code: table.code, again });
  if (game.done) return openTable(table.code);
  backTo(null);
  document.body.dataset.cloth = table.cloth;
  // After a resume we know how many were right, but not which; show them first.
  const marks = Array.from({ length: game.step }, (_, i) => (i < game.score ? 'yes' : 'no'));
  const plates = marks.map((m) => (m === 'yes' ? h('div', { svg: emptyPlate }) : h('div.miss', { svg: emptyPlate })));
  let streak = 0;
  // The server keeps the real time; this only shows it.
  const began = Date.now() - game.time * 1000;
  const timer = h('p.timer', { role: 'timer' });
  const showTime = () => { timer.textContent = `⏱ ${clock(Math.floor((Date.now() - began) / 1000))}`; };
  showTime();
  const ticking = setInterval(() => (timer.isConnected ? showTime() : clearInterval(ticking)), 1000);

  const ask = () => {
    const { step, question } = game;
    const cheer = h('p.cheer', { 'aria-live': 'polite' });
    const tray = h('div.tray', {}, Array.from({ length: QUIZ_LENGTH }, (_, i) => plates[i] ?? h('div.gap')));
    const progress = bar(marks, step);
    const choose = async (choice) => {
      cards.forEach((c) => { c.disabled = true; });
      cards[choice].classList.add('chosen');
      let result;
      try {
        result = await call('answer', { code: table.code, step, choice });
      } catch (e) {
        // Perhaps the answer arrived but the reply was lost: ask the server where we are.
        toast(t.errors[e.message] ?? t.errors.other);
        if (e.message === 'stale') return play().catch(() => toast(t.errors.other));
        cards.forEach((c) => { c.disabled = false; c.classList.remove('chosen'); });
        return;
      }
      cards.forEach((c, i) => {
        c.classList.remove('chosen');
        c.classList.add(i === result.pick ? 'yes' : i === choice ? 'no' : 'dim');
      });
      streak = result.right ? streak + 1 : 0;
      marks[step] = result.right ? 'yes' : 'no';
      progress.children[step].className = marks[step];
      plates[step] = option(question, result.pick).art;
      plates[step].className = result.right ? 'new' : 'miss';
      tray.children[step].replaceWith(plates[step]);
      cheer.textContent = !result.right ? t.wrong : streak > 1 ? t.streak(streak) : t.right;
      buzz(result.right ? 'success' : 'error');
      await wait(1100); // the same for everyone, so it never affects who was faster
      plates[step].classList.remove('new');
      game = result;
      if (result.done) finish(result); else ask();
    };
    const cards = [0, 1].map((side) => {
      const { name, art } = option(question, side);
      return h('button.opt', { onclick: () => choose(side) }, art, name);
    });
    show(h('div.screen', {}, progress, timer, h('div.ask', {}, question.q && h('p.lead', {}, `${table.name}:`), h('h1', {}, question.q || t.likes(table.name))),
      h('div.duel', {}, cards), cheer, tray));
  };
  ask();
}

function finish({ score, table }) {
  Object.assign(state, { table, landed: false });
  const me = table.guests.find((g) => g.mine);
  const tier = score === 10 ? 3 : score >= 8 ? 2 : score >= 5 ? 1 : 0;
  show(
    h('div.screen', {},
      h('div.score', { svg: emptyPlate }, h('b', {}, `${score}/10`)),
      h('h1', {}, me.seat === 1 ? t.seatedTor : t.seated(me.seat)),
      h('p.lead', {}, t.tiers[tier]),
      h('p.lead', {}, t.took(clock(me.time))),
      table.total > 1 && h('p.lead', {}, t.seatOf(me.seat, table.total))),
    dockBar(h('button.btn', { onclick: () => { render(); showMySeat(); sitSheet(me); } }, t.bring)));
}

// ---------- the table

const showMySeat = () => root.querySelector('.mine')?.scrollIntoView({ block: 'center' });

function render() {
  const { table } = state;
  if (!table) return welcome();
  backTo(state.viaRanking ? () => openRanking() : table.own || !state.me.hosting ? null : () => openTable());
  document.body.dataset.cloth = table.cloth;
  const { guests, total, own } = table;
  const [tor, ...rest] = guests;
  const mine = guests.find((g) => g.mine);
  const sides = Math.max(4, rest.length + 1 + ((rest.length + 1) % 2)); // always leave a free seat
  const rows = [];
  for (let i = 0; i < sides; i += 2) rows.push(h('div.row', {}, seat(rest[i], 'left', i + 1), seat(rest[i + 1], 'right', i + 2)));

  const size = total > 0 && t.size(total, metres(total));
  const lines = own ? [size || t.empty]
    : mine ? [`${mine.seat === 1 ? t.seatedTor : t.seated(mine.seat)} · ${result(mine)}`, size]
    : [t.dare(table.name), tor ? t.beat(tor.name, result(tor)) : t.first, t.tie];
  show(
    h('div.page', {},
      h('header.head', {}, h('h1', {}, own ? t.mine : t.whose(table.name)), lines.map((l) => l && h('p', {}, l)),
        own && h('button.link', { onclick: copyLink }, h('span', {}, tableLink().replace('https://', '')), h('b', {}, t.copy)),
        h('div.tools', {}, h('button.tool.trophy', { onclick: act(() => openRanking(table.code)) }, t.rank.open)),
        // Only when the server runs in test mode.
        table.canReplay && mine && h('div.tools', {}, h('button.tool', { onclick: act(() => play(true)) }, t.again))),
      h('section.table', {},
        h('div.cloth'),
        h('div.row.end.tor', {}, seat(tor, 'top', 0, t.tor)),
        rows,
        h('div.row.end.host', {}, h('div.seat', {},
          h('div.who', {}, face(table), h('div.name', {}, table.name)), h('div.food', { svg: teapot })))),
      total > guests.length && h('p.more', {}, t.more(total - guests.length)),
      newsLink()),
    dockBar(dock(mine)));
  if (!state.landed) state.landed = true;
  else root.querySelectorAll('.food').forEach((el) => { el.style.animation = 'none'; });
}

function dock(mine) {
  const { table, me } = state;
  const bell = h('button.btn.quiet.bell', { onclick: openBot }, t.bell);
  if (table.own) {
    return [
      !me.canWrite && bell, // hosts need it only until the bot can write to them
      !table.locked && h('button.btn.quiet', {
        onclick: () => review({ pack: 'aralash', quiz: structuredClone(table.quiz), cloth: table.cloth }),
      }, t.edit),
      h('button.btn', { onclick: () => shareSheet() }, t.invite),
    ];
  }
  const own = h('button.btn', { onclick: act(async () => { if (me.hosting) await openTable(); else packs(); }) }, me.hosting ? t.goOwn : t.makeOwn);
  if (table.play?.closed) return own;
  if (mine) return [h('button.btn.quiet', { onclick: () => shareSheet() }, t.brag), bell, own];
  return h('button.btn', { onclick: act(() => begin()) }, table.play ? t.resume : t.begin);
}

const COLOURS = ['#177f86', '#1c4fa0', '#a3162f', '#3d7a45', '#73409a', '#b5561c'];
function face({ name, photo }) {
  const colour = COLOURS[[...name].reduce((s, c) => s + c.codePointAt(0), 0) % COLOURS.length];
  const el = h('div.face', { style: `--c:${colour}` }, [...name][0]?.toUpperCase());
  if (photo) {
    const img = h('img', { alt: '', referrerPolicy: 'no-referrer' });
    img.onload = () => el.replaceChildren(img);
    img.src = photo;
  }
  return el;
}

function seat(guest, side, i, label) {
  const tag = label && h('div.label', {}, label);
  if (!guest) {
    const { own, guests, play: started } = state.table;
    // A free seat is an invitation: to the visitor to play, or to the host's friends.
    const used = guests.some((g) => g.mine) || started?.closed;
    const tap = own ? () => shareSheet() : used && !state.table.canReplay ? null : act(() => begin(used));
    return h(`button.seat.free.${side}`, { onclick: tap, disabled: !tap },
      h('div.who', {}, h('div.face', {}, '+'), h('div.name', {}, t.free)), tag, h('div.food', { style: `--i:${i}` }));
  }
  return h(`button.seat.${side}${guest.mine ? '.mine' : ''}`, { onclick: () => guestSheet(guest) },
    h('div.who', {}, face(guest), h('div.name', {}, guest.name), side !== 'top' && h('div.time', {}, clock(guest.time))), tag,
    h('div.food', { svg: dish(guest.dish ?? 'non'), style: `--i:${i}` }),
    h('div.badges', {}, h('span.pts', {}, side === 'top' ? result(guest) : `${guest.score}/10`), guest.hasNote && h('span', {}, h('i', { svg: envelope }))));
}

function sheet(...children) {
  const dialog = h('dialog', {
    onclick: (e) => e.target === dialog && dialog.close(), // tap outside
    onclose: () => dialog.remove(),
  }, h('div.sheet', {}, children));
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

function sitSheet(current) {
  let choice = current.dish;
  const trait = h('p.trait', { 'aria-live': 'polite' }, choice && t.dishes[choice][1]);
  const note = h('textarea', { maxLength: 140, placeholder: t.notePlaceholder, value: current.note ?? '' });
  const picks = DISHES.map((id) => h('button.pick', {
    role: 'radio', 'aria-checked': String(id === choice),
    onclick: (e) => {
      choice = id;
      trait.textContent = t.dishes[id][1];
      done.disabled = false;
      tick();
      picks.forEach((p) => p.setAttribute('aria-checked', String(p === e.currentTarget)));
    },
  }, h('div', { svg: dish(id) }), t.dishes[id][0]));
  const done = h('button.btn', {
    disabled: !choice,
    onclick: act(async () => {
      const { table } = await call('sit', { code: state.table.code, dish: choice, note: note.value });
      state.table = table;
      dialog.close();
      buzz();
      render();
      showMySeat();
    }),
  }, t.save);
  const dialog = sheet(h('h2', {}, t.which), h('div.menu', { role: 'radiogroup' }, picks), trait,
    h('label', {}, t.noteLabel(state.table.name), note, h('small', {}, t.notePrivate)), done);
}

function guestSheet(guest) {
  const remove = act(async () => {
    state.table = (await call('remove', { guest: guest.id })).table;
    dialog.close();
    render();
  });
  const dialog = sheet(
    h('div.big', { svg: dish(guest.dish ?? 'non') }),
    h('h2', {}, guest.name), h('p.meta', {}, t.scored(guest.score, clock(guest.time))),
    guest.dish && h('p.trait', {}, `${t.dishes[guest.dish][0]}. ${t.dishes[guest.dish][1]}`),
    guest.hasNote && (guest.note ? h('p.note', {}, guest.note) : h('p.meta', {}, t.secret)),
    h('div.actions', {},
      state.table.own && guest.note && h('button.btn', { onclick: () => {
        dialog.close();
        tg.openTelegramLink(`https://t.me/${state.bot}?start=javob_${guest.id}`);
      } }, t.reply),
      guest.mine && h('button.btn', { onclick: () => { dialog.close(); sitSheet(guest); } }, t.change),
      h('button.btn.quiet', { onclick: () => dialog.close() }, t.close),
      state.table.own && h('button.btn.plain', { onclick: (e) => {
        const event = { currentTarget: e.currentTarget };
        tg.showConfirm(state.table.canReplay ? `${guest.name}: ${t.remove}?` : t.removeAsk(guest.name), (yes) => yes && remove(event));
      } }, t.remove)));
}

// ---------- the rankings

const CROWN = '<svg viewBox="0 0 64 44" aria-hidden="true"><path d="M6 38 2 10l16 12L32 3l14 19 16-12-4 28z" fill="#f0b94a" stroke="#b97a14" stroke-width="2.5" stroke-linejoin="round"/><path d="M7 34h50v6H7z" fill="#d9962a"/><circle cx="32" cy="27" r="4" fill="#d42a5b"/><circle cx="17" cy="30" r="2.6" fill="#177f86"/><circle cx="47" cy="30" r="2.6" fill="#177f86"/><circle cx="2.8" cy="9" r="2.8" fill="#f3d48a"/><circle cx="32" cy="3.4" r="3.2" fill="#f3d48a"/><circle cx="61.2" cy="9" r="2.8" fill="#f3d48a"/></svg>';
let cameFrom; // the table to go back to from the rankings

async function openRanking(from = cameFrom, tab = state.tab ?? 'big') {
  cameFrom = from;
  const data = await call('ranking');
  showRanking(data, tab);
}

function showRanking(data, tab) {
  state.tab = tab;
  document.body.dataset.cloth = 'atlas';
  backTo(async () => openTable(cameFrom));
  const { list, place, gap } = data[tab];
  const { own } = data;
  const value = (x) => (tab === 'big' ? t.rank.guests(x.guests) : `${t.rank.average(x.average)} · ${clock(x.pace)}`);
  const visit = (x) => act(() => (x.mine ? openTable() : openTable(x.code, true)));
  const pillar = (x, i) => h(`button.pillar.p${i + 1}${x.mine ? '.me' : ''}`, { onclick: visit(x) },
    i === 0 && h('div.crown', { svg: CROWN }), face(x), h('div.name', {}, x.name), h('div.step', {}, h('b', {}, String(i + 1)), h('span', {}, value(x))));
  const row = (x, i) => h('li', {}, h(`button${x.mine ? '.me' : ''}`, { onclick: visit(x) },
    h('span.n', {}, String(i + 1)), face(x), h('span.name', {}, x.name), h('b', {}, value(x))));
  const join = async (yes) => { showRanking(await call('rank', { join: yes }), tab); buzz(); if (!yes) toast(t.rank.left); };

  // Ten at a time, so the page stays short.
  const rows = h('ol.ranks');
  const more = h('button.tool.next', { onclick: () => { tick(); grow(); } }, t.rank.next);
  let count = 0;
  const grow = () => {
    rows.append(...list.slice(Math.max(3, count), count + 10).map((x, i) => row(x, Math.max(3, count) + i)));
    count += 10;
    more.hidden = count >= list.length;
  };
  grow();

  const mine = own && h('div.standing', {},
    place ? h('h2', {}, own.joined ? `${t.rank.you}: ${t.rank.place(place)}` : t.rank.would(place)) : h('h2', {}, t.rank.need(own.need || 1)),
    place === 1 && own.joined ? h('p', {}, t.rank.first) : gap && h('p', {}, t.rank.gap(gap)),
    own.joined
      ? h('button.leave', { onclick: act(() => join(false)) }, t.rank.leave)
      : [h('p', {}, t.rank.askText), h('button.btn', { onclick: act(() => join(true)) }, t.rank.yes)]);

  show(
    h('div.screen', {}, h('h1', {}, t.rank.title),
      h('div.tabs', { role: 'tablist' }, ['big', 'close'].map((id) => h('button', {
        role: 'tab', 'aria-selected': String(id === tab), onclick: () => { tick(); showRanking(data, id); },
      }, t.rank[id]))),
      h('p.lead', {}, t.rank[`${tab}Text`]),
      h('p.tie', {}, t.rank[`${tab}Tie`]),
      own?.joined && place && h('p.yours', {}, `${t.rank.you}: ${t.rank.place(place)}`),
      list.length ? h('div.podium', {}, list.slice(0, 3).map(pillar)) : h('p.lead', {}, t.rank.empty),
      rows, more,
      mine, newsLink()),
    dockBar(own
      ? h('button.btn', { onclick: act(() => openTable()) }, t.goOwn)
      : h('button.btn', { onclick: packs }, t.rank.make)));
}

/** Asked when hosts open their own table, until they answer. Closing the card asks again on another phone. */
function askToRank() {
  if (state.table.ranked !== null || !state.table.total || remembered('asked-rank')) return;
  remember('asked-rank');
  const answer = (yes) => act(async () => {
    const data = await call('rank', { join: yes });
    state.table.ranked = yes;
    dialog.close();
    if (yes) { buzz(); cameFrom = state.table.code; showRanking(data, 'big'); }
  });
  const dialog = sheet(h('div.crown', { svg: CROWN }), h('h2', {}, t.rank.askTitle), h('p.meta', {}, t.rank.askText),
    h('div.actions', {}, h('button.btn', { onclick: answer(true) }, t.rank.yes), h('button.btn.quiet', { onclick: answer(false) }, t.rank.no)));
}

// ---------- actions

/** Opens this person's dasturxon directly inside Telegram. */
const tableLink = () => `https://t.me/${state.bot}?startapp=${state.table.code}`;

async function copyLink() {
  try {
    await navigator.clipboard.writeText(tableLink());
    toast(t.copied);
  } catch { toast(tableLink()); }
}

/** "Come to my table" from the host, "beat my score" from a guest. */
function shareText() {
  const { table, me } = state;
  return table.own ? t.inviteText(me.name) : t.bragText(table.guests.find((g) => g.mine).score, table.name);
}

function shareSheet() {
  const preview = h('div.preview');
  const story = h('button.btn.quiet', { hidden: true }, t.story);
  const dialog = sheet(
    h('h2', {}, state.table.own ? t.invite : t.brag),
    preview,
    h('p.note', {}, shareText(), h('br'), h('b', {}, tableLink())),
    h('div.actions', {},
      h('button.btn', { onclick: act(shareInTelegram) }, t.viaTelegram),
      h('button.btn.insta', { onclick: () => { dialog.close(); instagramSheet(); } }, h('i', { svg: INSTAGRAM }), t.insta),
      story,
      h('button.btn.quiet', { onclick: copyLink }, t.copyLink),
      // The phone's own share menu (Instagram, WhatsApp, SMS...), where the device offers one.
      navigator.share && h('button.btn.quiet', {
        onclick: () => navigator.share({ text: shareText(), url: tableLink() }).catch((e) => {
          if (e.name !== 'AbortError') copyLink(); // AbortError: they closed the menu themselves
        }),
      }, t.viaOther),
      h('button.btn.plain', { onclick: () => dialog.close() }, t.close)));
  // The picture appears when it is ready. Without one, sharing still works as text.
  call('card', { code: state.table.code }).then(({ url }) => {
    if (!url) return;
    const img = h('img', { alt: t.picture });
    img.onload = () => {
      preview.replaceChildren(img);
      if (!tg.isVersionAtLeast('7.8')) return;
      story.onclick = () => shareToStory(url);
      story.hidden = false;
    };
    img.src = url;
  }).catch(() => {});
}

const INSTAGRAM = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.4"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" stroke="none"/></svg>';

/** Instagram takes no links from other apps, so: copy the link, save the picture, and explain the rest. */
function instagramSheet() {
  const preview = h('div.preview.tall', {}, h('p.meta', {}, t.drawing));
  const copied = h('span.copied', { role: 'status' }, tableLink().replace('https://', ''));
  const copy = async () => {
    try { await navigator.clipboard.writeText(tableLink()); } catch { return; } // the link stays visible instead
    copied.textContent = `✓ ${t.copied}`;
    copied.classList.add('done');
  };
  let picture; // { url, file }
  const save = h('button.btn.insta', { disabled: true, onclick: act(() => savePicture(picture)) }, t.savePicture);
  const dialog = sheet(h('h2', {}, 'Instagram Story'), preview,
    h('div.copyrow', {}, copied, h('button.tool', { onclick: copy }, t.copy)),
    h('ol.steps.small', {}, t.instaSteps.map((s) => h('li', {}, s))),
    save, h('button.btn.plain', { onclick: () => dialog.close() }, t.close));
  copy(); // right away, while the tap still allows it
  (async () => {
    const { url } = await call('card', { code: state.table.code, tall: true });
    const blob = await (await fetch(url)).blob();
    picture = { url, file: new File([blob], 'dasturxon.jpg', { type: 'image/jpeg' }) };
    preview.replaceChildren(h('img', { alt: t.picture, src: url }));
    save.disabled = false;
  })().catch(() => preview.replaceChildren(h('p.meta', {}, t.errors.other)));
}

async function savePicture({ url, file }) {
  // On iPhones the share menu saves to Photos or opens Instagram; a plain download would go to Files.
  const canShare = navigator.canShare?.({ files: [file] });
  if (canShare && (tg.platform === 'ios' || !tg.isVersionAtLeast('8.0'))) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (tg.isVersionAtLeast('8.0')) tg.downloadFile({ url: `${url}?save`, file_name: 'dasturxon.jpg' }, (yes) => yes && toast(t.saving));
  else tg.openLink(`${url}?save`);
}

function shareToStory(url) {
  const premium = tg.initDataUnsafe.user?.is_premium; // only they may add a link
  tg.shareToStory(url, {
    text: shareText().slice(0, 200),
    ...(premium && { widget_link: { url: tableLink(), name: 'Dasturxon' } }),
  });
}

/** Telegram's own picker: people, groups, and channels where the user can post. */
async function shareInTelegram() {
  if (tg.isVersionAtLeast('8.0')) {
    try {
      const { id } = await call('share', { code: state.table.code });
      tg.shareMessage(id);
      return;
    } catch { /* fall through to the link, which works in every version */ }
  }
  tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(tableLink())}&text=${encodeURIComponent(shareText())}`);
}

/** Opens the table with this code, or the user's own. */
async function openTable(code, viaRanking = false) {
  Object.assign(state, await call('open', { code }), { landed: false, viaRanking });
  render();
}

/** Messages are only for those who start the bot themselves; nobody is asked for permission. */
function openBot() {
  tg.openTelegramLink(`https://t.me/${state.bot}?start=xabar_${state.table.code}`);
  state.me.canWrite = true; // hides the host's button; the server has the last word on the next opening
  render();
}

async function boot() {
  const status = h('p', { role: 'status' }, t.loading);
  show(h('div.center.busy', {}, h('div.art', { svg: teapot }), status));
  // Render's free servers sleep when idle and take about a minute to wake.
  const slow = setTimeout(() => { status.textContent = t.waking; }, 4000);
  const deadline = Date.now() + 90_000;
  try {
    for (;;) {
      try {
        const data = await call('open', { code: start }, 75_000);
        Object.assign(state, data);
        render();
        if (toRanking) { await openRanking(state.table?.code).catch(() => toast(t.errors.other)); return; }
        if (data.missing) toast(t.missing);
        else if (state.table?.own) askToRank();
        return;
      } catch (e) {
        if (e.refused || Date.now() > deadline) throw e;
        await wait(2500);
      }
    }
  } catch (e) {
    show(h('div.center', {}, h('div.art', { svg: teapot }), h('p', {}, t.errors[e.message] ?? t.failed),
      h('button.btn', { onclick: boot }, t.retry)));
  } finally { clearTimeout(slow); }
}

if (tg?.initData) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor('#4a1022');
  tg.setBackgroundColor('#4a1022');
  if (tg.isVersionAtLeast('7.10')) tg.setBottomBarColor('#4a1022');
  tg.BackButton?.onClick(() => goBack?.()?.catch(() => toast(t.errors.other)));
  boot();
} else {
  show(h('div.center', {}, h('div.art', { svg: teapot }), h('p', {}, t.outside)));
}
