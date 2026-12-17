// Screens, menus and the main loop.
import { PLACES, REGIONS, TOWNS, PEOPLE, WEATHER_LINES, RUMORS } from './data/world.js';
import { ITEMS, BACKGROUNDS, RECIPES, VEHICLES, MOVE_HOME_FEE } from './data/items.js';
import { calendar, dateText, durationText, realText, moneyText, gameMinToMs, now, clockText } from './time.js';
import { weatherAt, upcoming, msToNextPeriod, periodIndex, SLOWING } from './weather.js';
import { startAudio, playScene, sfx, setAudioSettings } from './audio.js';
import { STEPS, LINES } from './tutorial.js';
import * as G from './game.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const btn = (act, label, extra = '') => `<button data-act="${esc(act)}" ${extra}>${label}</button>`;
const li = (html) => `<li>${html}</li>`;

let st = null;          // the current character
let panel = null;       // open menu name
let panelOpener = null;
let settings = loadSettings();

// ───────── Settings ─────────
function loadSettings() {
  const d = { brief: false, soundOn: true, bgVol: 0.35, fxVol: 0.6 };
  try { return { ...d, ...JSON.parse(localStorage.getItem('fangfortune_settings') || '{}') }; } catch (e) { return d; }
}
function saveSettings() {
  try { localStorage.setItem('fangfortune_settings', JSON.stringify(settings)); } catch (e) {}
  setAudioSettings(settings);
}
setAudioSettings(settings);

// ───────── Announcements ─────────
// Messages that come together are spoken together, in order, so none is lost.
const pending = { live: [], alert: [] };
function announce(text, opts = {}) {
  if (opts.silent || !text) return;
  const id = opts.urgent ? 'alert' : 'live';
  pending[id].push(text);
  if (pending[id].length > 1) return;
  $(id).textContent = '';
  setTimeout(() => { $(id).textContent = pending[id].join(' '); pending[id] = []; }, 60);
}
G.setAnnouncer(announce);

// ───────── Screens ─────────
function show(screen) {
  for (const id of ['title-screen', 'create-screen', 'game-screen']) $(id).hidden = id !== screen;
}

function titleScreen() {
  st = null; panel = null;
  show('title-screen');
  const rows = [1, 2, 3].map(n => {
    const s = G.loadSlot(n);
    if (!s) return li(`Slot ${n}: empty. ${btn(`new:${n}`, `New character in slot ${n}`)}`);
    const bg = BACKGROUNDS.find(b => b.id === s.background);
    const where = s.travel ? `traveling to ${PLACES[s.travel.to].name}` : PLACES[s.location].name;
    return li(`Slot ${n}: ${esc(s.name)}, ${bg.name.toLowerCase()}, ${esc(where)}. ${btn(`play:${n}`, `Play as ${esc(s.name)}`)} ${btn(`del:${n}`, `Delete ${esc(s.name)}`)}`);
  });
  $('slots').innerHTML = rows.join('');
  $('title-screen').querySelector('h1').focus();
}

let createSlot = 1;
function createScreen(n) {
  createSlot = n;
  show('create-screen');
  $('char-name').value = '';
  for (const r of document.querySelectorAll('input[name=gender]')) r.checked = false;
  $('backgrounds').innerHTML = BACKGROUNDS.map((b, i) => {
    const items = Object.keys(b.items).map(k => ITEMS[k].name.toLowerCase()).join(', ');
    const gives = `Gives you: ${items}${b.silver ? `, and ${b.silver} extra silver` : ''}. Head start in ${b.skills.join(' and ')}.`;
    return `<div class="bg-option"><label><input type="radio" name="bg" value="${b.id}" ${i === 0 ? 'checked' : ''}> <strong>${b.name}.</strong> ${gives} ${esc(b.blurb)}</label></div>`;
  }).join('');
  $('skip-wrap').hidden = !G.tutorialDoneOnce();
  $('skip-tutorial').checked = false;
  $('create-screen').querySelector('h1').focus();
}

$('create-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('char-name').value.trim();
  if (!name) { announce('Please enter a name.'); $('char-name').focus(); return; }
  const bg = document.querySelector('input[name=bg]:checked').value;
  const gender = document.querySelector('input[name=gender]:checked').value;
  st = G.newCharacter(createSlot, name, gender, bg, $('skip-tutorial').checked);
  G.say(st, `You step off the riverboat onto the Hearthford docks.`, { silent: true });
  G.saveState(st);
  enterGame(true);
});
$('create-cancel').addEventListener('click', titleScreen);

function enterGame(fresh) {
  show('game-screen');
  panel = null;
  $('panel').hidden = true; $('game-main').hidden = false;
  const away = now() - st.lastSeen;
  G.tick(st);
  st.justArrived = null;
  if (!fresh && away > gameMinToMs(60)) G.say(st, `Welcome back, ${st.name}. ${durationText(away / gameMinToMs(1))} have passed in the Reach.`, { silent: true });
  noteWeather(true);
  render();
  if (!st.tutorial.done) $('h-guide').focus(); else $('h-loc').focus();
  G.saveState(st);
}

// ───────── Tutorial ─────────
function advanceTutorial() {
  if (st.tutorial.done) return;
  let moved = false;
  while (st.tutorial.step < STEPS.length && STEPS[st.tutorial.step].check && STEPS[st.tutorial.step].check(st)) {
    st.tutorial.step++; moved = true;
  }
  if (moved && st.tutorial.step < STEPS.length) G.say(st, `Brannoc: ${STEPS[st.tutorial.step].text}`);
}

// ───────── Weather notices ─────────
function noteWeather(quiet) {
  const region = G.regionOf(st.travel ? st.travel.to : st.location);
  const w = weatherAt(region), idx = periodIndex();
  const seen = st.weatherSeen[region];
  if (!seen || seen.w !== w) {
    if (seen && !quiet && !(PLACES[st.location].sound === 'indoor')) G.say(st, `The weather changes. ${WEATHER_LINES[w][calendar().isNight ? 'night' : 'day']}`);
    st.weatherSeen[region] = { w, idx };
  }
  const next = upcoming(region);
  if (SLOWING.includes(next) && !SLOWING.includes(w) && msToNextPeriod() <= gameMinToMs(60) && st.flags.warned !== idx + 1) {
    st.flags.warned = idx + 1;
    if (!quiet) { G.say(st, `The sky darkens. A ${next} is coming, within the hour.`); sfx('warn'); }
  }
}

// ───────── Rendering ─────────
function firstSentence(text) {
  const m = text.match(/^.*?[.!?]["”]?(\s|$)/);
  return m ? m[0].trim() : text;
}

// The page is only touched where something really changed, so a screen reader's place isn't disturbed.
const lastHTML = new WeakMap();
function setHTML(el, html) {
  if (lastHTML.get(el) !== html) { lastHTML.set(el, html); el.innerHTML = html; }
  fillCountdowns(el);
}
function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

// A countdown is a small piece of text updated in place, so the buttons around it stay put.
const countdown = (end) => `<span data-end="${end}"></span>`;
function fillCountdowns(el) {
  for (const s of el.querySelectorAll('[data-end]')) setText(s, realText(Math.max(0, s.dataset.end - now())));
}

// Redraws, then puts focus back on the same control. If that control is gone, focus goes to the
// heading of the section it was in.
function keepFocus(draw) {
  const was = document.activeElement;
  const section = was && was.closest ? was.closest('#game-screen section') : null;
  const key = !section ? null : was.dataset.act ? `[data-act="${CSS.escape(was.dataset.act)}"]` : was.id ? `#${CSS.escape(was.id)}` : null;
  draw();
  if (!key || (was.isConnected && was.getClientRects().length)) return;
  const visible = (el) => el && el.getClientRects().length > 0;
  const target = [...section.querySelectorAll(key), ...document.querySelectorAll(key)].find(visible)
    || [section.querySelector('h2')].find(visible) || (panel ? $('panel-title') : $('h-loc'));
  target.focus();
}

function render() {
  if (st) keepFocus(draw);
}

function draw() {
  renderStatus();
  renderGuide();
  renderLocation();
  renderMessages();
  if (panel) drawPanel();
  updateSound();
}

function renderStatus() {
  const region = G.regionOf(st.travel ? st.travel.to : st.location);
  const w = weatherAt(region);
  setText($('status'), `${dateText()}. ${REGIONS[region].name}: ${w}. ${moneyText(st.silver)}.`);
}

// Brannoc's guidance stays on screen while a shop or menu is open, just under its heading.
function placeGuide() {
  const guide = $('guide'), before = panel ? $('panel-body') : $('h-loc').parentElement;
  if (guide.nextElementSibling !== before) before.before(guide);
}

function renderGuide() {
  placeGuide();
  const on = !st.tutorial.done && st.tutorial.step < STEPS.length;
  $('guide').hidden = !on;
  if (!on) return;
  const step = STEPS[st.tutorial.step];
  setText($('guide-text'), step.text);
  setHTML($('guide-buttons'), step.next ? btn('guide:next', step.next) : '');
}

function renderLocation() {
  const here = [], out = [];
  if (st.travel) {
    const tr = st.travel;
    const how = { foot: 'on foot', horse: 'on horseback', carriage: 'in your carriage', boat: `in your ${tr.boat || 'boat'}`, coach: 'by coach', passage: 'by boat' }[tr.kind];
    setText($('h-loc'), `Traveling to ${PLACES[tr.to].name}`);
    setHTML($('loc-desc'), `You're ${how}, ${tr.turned ? 'heading back' : `on your way from ${esc(PLACES[tr.from].name)}`}. About ${countdown(tr.end)} to go.`);
    setText($('loc-extra'), '');
    here.push(li('You\'re on the move.'));
    if (tr.own) out.push(li(btn('turnback', `Turn back to ${esc(PLACES[tr.from].name)}`)));
    else out.push(li('The driver won\'t turn back. Sit tight.'));
  } else {
    const p = PLACES[st.location];
    setText($('h-loc'), `Location: ${p.name}`);
    setHTML($('loc-desc'), esc(settings.brief ? firstSentence(p.desc) : p.desc));
    const c = calendar(), w = weatherAt(p.region);
    const indoors = ['inn', 'indoor'].includes(p.sound);
    setText($('loc-extra'), indoors ? `Outside: ${w}.` : WEATHER_LINES[w][c.isNight ? 'night' : 'day']);
    buildHere(here);
    for (const e of G.exits(st)) {
      const how = e.mode === 'foot' ? '' : e.mode === 'boat' ? ` by ${e.boat || 'boat'}` : e.mode === 'horse' ? ' on horseback' : ' by carriage';
      const label = `${esc(PLACES[e.to].name)}, ${e.kind}, ${durationText(e.eff)}${how} (about ${realText(gameMinToMs(e.eff))})`;
      out.push(li(e.ok ? btn(`go:${e.to}`, label) : btn(`why:${e.to}`, `${esc(PLACES[e.to].name)}, ${e.kind}, not available`, 'aria-disabled="true"')));
    }
  }
  setHTML($('here'), here.join('') || li('Nothing else here.'));
  setHTML($('exits'), out.join('') || li('No way out from here.'));
}

function buildHere(here) {
  const p = PLACES[st.location];
  for (const who of p.people || []) here.push(li(btn(`talk:${who}`, `Talk to ${esc(PEOPLE[who].name)}, ${PEOPLE[who].role}`)));
  const svcLabel = { store: p.town === 'blackwater' ? "Silk's store" : 'General store', landoffice: 'Land office', inn: 'Sit by the hearth',
    stable: 'Stable', coach: 'Catch the coach', boatwright: 'Boatwright', passage: 'Book passage on a boat' };
  for (const s of p.services || []) here.push(li(btn(s === 'inn' ? 'hearth' : `svc:${s}`, svcLabel[s])));
  for (const k of ['canoe', 'sloop']) if (st.vehicles[k] && st.vehicles[k].at === st.location) here.push(li(`Your ${k} is tied up here.`));
  if (p.plot) {
    if (G.isHome(st)) {
      if (st.home.tent) here.push(li('Your tent stands here.'));
      else here.push(li(btn('menu:crafting', 'Pitch your tent (opens Crafting)')));
      if (st.home.tent && !st.home.lockbox && G.has(st, 'lockbox')) here.push(li(btn('setdown', 'Set your lockbox down in the tent')));
      if (st.home.lockbox) here.push(li(btn('menu:lockbox', 'Open your lockbox')));
      here.push(li(btn('menu:hitch', 'Hitching post')));
      if (st.home.tent) here.push(li(btn('rest', 'Rest in your tent')));
    } else {
      const town = Object.values(TOWNS).find(t => t.plots.includes(st.location));
      here.push(li(`This plot is ${st.home.plot === st.location ? 'yours' : `unclaimed. Claim it at the ${town ? town.name : ''} land office`}.`));
    }
  }
  for (const k of ['horse', 'carriage']) if (G.withYou(st, k)) here.push(li(`Your ${k === 'horse' ? 'horse is' : 'carriage is'} with you.`));
  if (st.waiting) {
    const w = st.waiting;
    here.push(li(`You have a ${w.kind === 'coach' ? 'coach' : 'boat'} ticket to ${esc(PLACES[w.to].name)}. It leaves at ${clockText(calendar(w.departs))}, in about ${countdown(w.departs)}. ` + btn('cancelride', 'Cancel and get your fare back')));
  }
  if (st.crafting) here.push(li(`Crafting ${RECIPES[st.crafting.id].name.toLowerCase()}, about ${countdown(st.crafting.end)} left.`));
}

function renderMessages() {
  const last = st.log.slice(-5);
  setHTML($('msgs'), last.map(m => li(esc(m.text))).join('') || li('No messages yet.'));
}

// ───────── Panels ─────────
function openPanel(name, opener) {
  panel = name; panelOpener = opener || null;
  if (name === 'inventory') st.flags.packOpened = true;
  if (name === 'settings') st.flags.settingsSeen = true;
  $('game-main').hidden = true; $('panel').hidden = false;
  renderPanel();
  sfx('menu');
  $('panel-title').focus();
  afterAction();
}
function closePanel() {
  panel = null;
  $('panel').hidden = true; $('game-main').hidden = false;
  sfx('close');
  render();
  const el = panelOpener && document.querySelector(`[data-act="${CSS.escape(panelOpener)}"]`);
  (el || $('h-loc')).focus();
}

const TITLES = { inventory: 'Inventory', crafting: 'Crafting', map: 'Map', character: 'Character', settings: 'Settings', log: 'Message log',
  store: 'General store', landoffice: 'Land office', stable: 'Stable', coach: 'The coach', boatwright: 'Boatwright', passage: 'Boat passage',
  lockbox: 'Your lockbox', hitch: 'Hitching post' };

function renderPanel() { keepFocus(drawPanel); }

function drawPanel() {
  setText($('panel-title'), TITLES[panel] || panel);
  const f = PANELS[panel];
  setHTML($('panel-body'), f ? f() : '');
  bindSettings();
}

const itemList = (bag, actFn) => {
  const keys = Object.keys(bag).filter(k => bag[k] > 0);
  if (!keys.length) return '<p>Empty.</p>';
  return `<ul class="plain">${keys.map(k => li(`${esc(ITEMS[k].name)}${bag[k] > 1 ? `, ${bag[k]}` : ''}. ${esc(ITEMS[k].desc)} ${actFn ? actFn(k) : ''}`)).join('')}</ul>`;
};

const PANELS = {
  inventory: () => `<p>Money: ${moneyText(st.silver)}.</p><h3>Your pack</h3>${itemList(st.pack)}`,

  crafting: () => Object.entries(RECIPES).map(([id, r]) => {
    const needs = Object.entries(r.needs).map(([k, n]) => `${ITEMS[k].name.toLowerCase()} (${st.pack[k] || 0} of ${n})`).join(', ');
    if (st.crafting) return `<p>Crafting ${esc(RECIPES[st.crafting.id].name.toLowerCase())}, about ${countdown(st.crafting.end)} left.</p>`;
    const why = G.canCraft(st, id);
    return `<h3>${esc(r.name)}</h3><p>${esc(r.desc)} Needs ${needs}.</p><p>${why ? btn(`craft:${id}`, `Craft ${r.name.toLowerCase()}: ${esc(why)}`, 'aria-disabled="true"') : btn(`craft:${id}`, `Craft ${r.name.toLowerCase()}`)}</p>`;
  }).join(''),

  map: () => {
    const known = G.knownPlaces(st);
    let html = `<p>You are ${st.travel ? `traveling to ${esc(PLACES[st.travel.to].name)}` : `at ${esc(PLACES[st.location].name)}`}. ${st.home.plot ? `Your home is ${esc(PLACES[st.home.plot].name)}.` : 'You have no home yet.'}</p>`;
    for (const [rid, r] of Object.entries(REGIONS)) {
      const ids = Object.keys(PLACES).filter(id => PLACES[id].region === rid && known.has(id));
      html += `<h3>${esc(r.name)}, ${r.kind}. Weather: ${weatherAt(rid)}.</h3>`;
      html += ids.length ? `<ul>${ids.map(id => li(`${esc(PLACES[id].name)}${id === st.location ? ', you are here' : ''}${id === st.home.plot ? ', your home' : ''}${st.visited.includes(id) ? '' : ', not yet visited'}`)).join('')}</ul>` : '<p>Unknown country.</p>';
    }
    return html;
  },

  character: () => {
    const bg = BACKGROUNDS.find(b => b.id === st.background);
    const veh = Object.keys(st.vehicles).map(k => {
      const at = st.vehicles[k].at;
      return li(`${VEHICLES[k].name}: ${at === 'with' ? 'with you' : `at ${esc(PLACES[at].name)}`}.`);
    }).join('');
    const gender = st.gender ? '' : `<p>Choose your character's gender: ${btn('gender:male', 'Male')} ${btn('gender:female', 'Female')}</p>`;
    return `<p>${esc(st.name)}, ${st.gender ? `${st.gender}, ` : ''}${bg.name.toLowerCase()}. ${esc(bg.blurb)}</p>${gender}
      <p>Head start in ${bg.skills.join(' and ')}. Skills arrive in a later update.</p>
      <p>Money: ${moneyText(st.silver)}. Home: ${st.home.plot ? esc(PLACES[st.home.plot].name) : 'none yet'}.</p>
      <h3>What you own</h3>${veh ? `<ul>${veh}</ul>` : '<p>No horse, carriage or boat yet.</p>'}`;
  },

  settings: () => `<p><label><input type="checkbox" id="set-brief" ${settings.brief ? 'checked' : ''}> Brief descriptions (first sentence only)</label></p>
    <p><label><input type="checkbox" id="set-sound" ${settings.soundOn ? 'checked' : ''}> Sound on</label></p>
    <p><label for="set-bg">Background volume</label><br><input type="range" id="set-bg" min="0" max="100" step="5" value="${Math.round(settings.bgVol * 100)}"></p>
    <p><label for="set-fx">Effects volume</label><br><input type="range" id="set-fx" min="0" max="100" step="5" value="${Math.round(settings.fxVol * 100)}"></p>
    <h3>Leaving the world</h3><p>The game saves after everything you do. Leaving at home gives you a well-rested start next time.</p>
    <p>${btn('quit', 'Save and return to the title screen')}</p>`,

  log: () => `<ul>${st.log.slice().reverse().map(m => li(`${clockText(calendar(m.t))}: ${esc(m.text)}`)).join('')}</ul>`,

  store: () => {
    const buy = G.storeStock().map(k => li(`${esc(ITEMS[k].name)}, ${G.storePrice(st, k)} silver. ${esc(ITEMS[k].desc)} ${btn(`buy:${k}`, `Buy ${ITEMS[k].name.toLowerCase()}`)}`)).join('');
    const sellable = Object.fromEntries(Object.entries(st.pack).filter(([k]) => !ITEMS[k].noSell && G.sellPrice(k) > 0));
    return `<p>You have ${moneyText(st.silver)}.</p><h3>Buy</h3><ul class="plain">${buy}</ul><h3>Sell</h3>` +
      itemList(sellable, k => btn(`sell:${k}`, `Sell ${ITEMS[k].name.toLowerCase()} for ${G.sellPrice(k)} silver`));
  },

  landoffice: () => {
    const town = G.townOf(st.location);
    const first = !st.home.plot;
    let html = `<p>${first ? 'Your first claim is free.' : `Moving your home here costs ${MOVE_HOME_FEE} silver. Your tent, lockbox and everything in it move with you.`}</p>`;
    html += '<ul class="plain">' + town.plots.map(id => li(`<strong>${esc(PLACES[id].name)}.</strong> ${esc(PLACES[id].desc)} ` +
      (st.home.plot === id ? 'This is your home.' : btn(`claim:${id}`, `Claim ${esc(PLACES[id].name)}`)))).join('') + '</ul>';
    return html;
  },

  stable: () => vehiclePanel(['horse', 'carriage'], false),
  hitch: () => vehiclePanel(['horse', 'carriage'], true),
  boatwright: () => {
    const html = ['canoe', 'sloop'].map(k => {
      const info = VEHICLES[k], own = st.vehicles[k];
      const where = { canoe: 'rivers and lakes', sloop: 'rivers, lakes and the coast' }[k];
      return li(own ? `Your ${k} is at ${esc(PLACES[own.at].name)}.` : `${info.name}, ${moneyText(info.price)}, for ${where}. ${btn(`buyveh:${k}`, `Buy a ${k}`)}`);
    }).join('');
    return `<p>You have ${moneyText(st.silver)}. New boats are tied up at the town dock.</p><ul class="plain">${html}</ul>`;
  },
  coach: () => ridePanel('coach'),
  passage: () => ridePanel('passage'),

  lockbox: () => `<h3>In your lockbox</h3>${itemList(st.home.storage, k => btn(`retrieve:${k}`, `Take out ${ITEMS[k].name.toLowerCase()}`))}
    <h3>In your pack</h3>${itemList(Object.fromEntries(Object.entries(st.pack).filter(([k]) => k !== 'clothes')), k => btn(`store:${k}`, `Put ${ITEMS[k].name.toLowerCase()} in the lockbox`))}`,
};

function vehiclePanel(kinds, atHome) {
  let html = `<p>You have ${moneyText(st.silver)}.${atHome ? ' Keeping animals here is free.' : ' Keeping a horse or carriage here costs 1 silver a day, paid when you collect it.'}</p><ul class="plain">`;
  for (const k of kinds) {
    const info = VEHICLES[k], own = st.vehicles[k], name = k === 'horse' ? 'horse' : 'carriage';
    if (!own) html += li(atHome ? `You don't own a ${name}.` : `${info.name}, ${moneyText(info.price)}. ${btn(`buyveh:${k}`, `Buy a ${name}`)}`);
    else if (own.at === 'with') html += li(`Your ${name} is with you. ${btn(`leave:${k}`, `Leave your ${name} here`)}`);
    else if (own.at === st.location) { const fee = G.stableFee(st, k); html += li(`Your ${name} is here.${fee ? ` You owe ${fee} silver.` : ''} ${btn(`take:${k}`, fee ? `Pay ${fee} silver and take your ${name}` : `Take your ${name}`)}`); }
    else html += li(`Your ${name} is at ${esc(PLACES[own.at].name)}.`);
  }
  return html + '</ul>';
}

function ridePanel(kind) {
  const word = kind === 'coach' ? 'coach' : 'boat';
  if (st.waiting) return `<p>You have a ticket to ${esc(PLACES[st.waiting.to].name)}. It leaves at ${clockText(calendar(st.waiting.departs))}, in about ${countdown(st.waiting.departs)}.</p><p>${btn('cancelride', 'Cancel and get your fare back')}</p>`;
  const dep = G.nextDeparture(kind);
  const routes = G.routesFor(kind, st.location);
  const horseNote = (G.withYou(st, 'horse') || G.withYou(st, 'carriage')) ? ' Your horse and carriage will be left at this town\'s stable.' : '';
  return `<p>The next ${word} leaves at ${clockText(calendar(dep))}, in about ${countdown(dep)}. You have ${moneyText(st.silver)}.${horseNote}</p><ul class="plain">` +
    routes.map(r => li(`${esc(PLACES[r.to].name)}, ${durationText(r.min)}, ${r.fare} silver. ${btn(`book:${kind}:${r.to}`, `Buy a ticket to ${esc(PLACES[r.to].name)}`)}`)).join('') + '</ul>';
}

function bindSettings() {
  if (panel !== 'settings') return;
  $('set-brief').onchange = (e) => { settings.brief = e.target.checked; saveSettings(); };
  $('set-sound').onchange = (e) => { settings.soundOn = e.target.checked; saveSettings(); };
  $('set-bg').onchange = (e) => { settings.bgVol = e.target.value / 100; saveSettings(); };
  $('set-fx').onchange = (e) => { settings.fxVol = e.target.value / 100; saveSettings(); sfx('coin'); };
}

// ───────── Actions ─────────
function afterAction() {
  advanceTutorial();
  G.saveState(st);
  render();
}

function act(a, el) {
  const [cmd, x, y] = a.split(':');
  if (cmd === 'new') return createScreen(+x);
  if (cmd === 'play') { st = G.loadSlot(+x); return enterGame(false); }
  if (cmd === 'del') {
    if (confirmDelete(+x)) { G.deleteSlot(+x); announce('Character deleted.'); titleScreen(); }
    return;
  }
  if (!st) return;
  switch (cmd) {
    case 'menu': return openPanel(x, a);
    case 'close': return closePanel();
    case 'guide':
      st.tutorial.step++;
      if (st.tutorial.step >= STEPS.length) { st.tutorial.done = true; G.markTutorialOnce(); G.say(st, 'Brannoc leaves you to it. The Reach is yours.'); $(panel ? 'panel-title' : 'h-loc').focus(); }
      else { const before = st.tutorial.step; advanceTutorial(); if (st.tutorial.step === before) G.say(st, `Brannoc: ${STEPS[st.tutorial.step].text}`); }
      break;
    case 'go':
      if (G.startTravel(st, x)) { sfx('step'); G.say(st, `You set off for ${PLACES[x].name}.`, { silent: st.travel.end - st.travel.start < 3000 }); $('h-loc').focus(); }
      else sfx('error');
      break;
    case 'why': { const e = G.exits(st).find(z => z.to === x); G.say(st, e ? e.reason : ''); sfx('error'); break; }
    case 'turnback': if (G.turnBack(st)) G.say(st, `You turn back toward ${PLACES[st.travel.to].name}.`); break;
    case 'gender': if (!st.gender && ['male', 'female'].includes(x)) { st.gender = x; G.say(st, `Your character is ${x}.`); } break;
    case 'talk': { const lines = LINES[x] || ['"..."']; G.say(st, `${PEOPLE[x].name}: ${lines[Math.floor(Math.random() * lines.length)]}`); break; }
    case 'hearth': G.say(st, `You sit by the hearth and listen. ${RUMORS[Math.floor(Math.random() * RUMORS.length)]}`); break;
    case 'svc': return openPanel(x, a);
    case 'buy': if (G.buy(st, x)) { sfx('coin'); G.say(st, `You buy ${ITEMS[x].name.toLowerCase()}.`); } break;
    case 'sell': if (G.sell(st, x)) { sfx('coin'); G.say(st, `You sell ${ITEMS[x].name.toLowerCase()} for ${G.sellPrice(x)} silver.`); } break;
    case 'claim': if (G.claimPlot(st, x)) { sfx('coin'); G.say(st, `${PLACES[x].name} is now yours. Your home is there.`); } break;
    case 'buyveh': { const at = G.buyVehicle(st, x); if (at) { sfx('coin'); G.say(st, VEHICLES[x].water ? `Your new ${x} is tied up at ${PLACES[at].name}.` : `You buy a ${x === 'horse' ? 'horse' : 'carriage and team'}. It's in the stable here.`); } break; }
    case 'take': { const fee = G.takeVehicle(st, x); if (fee !== false) G.say(st, `You take your ${x}.${fee ? ` You pay ${fee} silver in stable fees.` : ''}`); break; }
    case 'leave': if (G.leaveVehicle(st, x)) G.say(st, `You leave your ${x} here.`); break;
    case 'book':
      if (G.bookRide(st, x, y)) { sfx('coin'); G.say(st, `You buy a ticket to ${PLACES[y].name}. It leaves at ${clockText(calendar(st.waiting.departs))}.`); }
      break;
    case 'cancelride': if (G.cancelRide(st)) G.say(st, 'You cancel your ticket and get your fare back.'); break;
    case 'craft':
      if (G.startCraft(st, x)) G.say(st, `You start work on the ${RECIPES[x].name.toLowerCase()}.`);
      else sfx('error');
      break;
    case 'setdown': if (G.placeLockbox(st)) G.say(st, 'You set your lockbox down inside the tent.'); break;
    case 'store': if (G.store(st, x)) G.say(st, `You put ${ITEMS[x].name.toLowerCase()} in your lockbox.`); break;
    case 'retrieve': if (G.retrieve(st, x)) G.say(st, `You take ${ITEMS[x].name.toLowerCase()} out of your lockbox.`); break;
    case 'rest': st.flags.rested = true; G.say(st, 'You rest in your tent for a while, listening to the world outside.'); break;
    case 'quit': leaveWorld(); return;
  }
  afterAction();
}

function confirmDelete(n) {
  const s = G.loadSlot(n);
  return window.confirm(`Delete ${s ? s.name : 'this character'} forever? This can't be undone.`);
}

function leaveWorld() {
  if (G.isHome(st) && !st.travel) st.flags.wellRested = true;
  G.saveState(st);
  titleScreen();
}

document.addEventListener('click', (e) => {
  startAudio();
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  act(a === 'guide:next' ? 'guide' : a, b);
});
document.addEventListener('keydown', (e) => {
  startAudio();
  if (e.key === 'Escape' && panel) closePanel();
});
window.addEventListener('pagehide', () => { if (st) { if (G.isHome(st) && !st.travel) st.flags.wellRested = true; G.saveState(st); } });

// ───────── Sound ─────────
function updateSound() {
  if (!st) return;
  let bed = PLACES[st.location].sound;
  if (st.travel) {
    const tr = st.travel;
    bed = tr.kind === 'boat' || tr.kind === 'passage' ? (PLACES[tr.to].region === 'stormcoast' ? 'coast' : 'river') : PLACES[tr.from].sound === 'indoor' ? 'town' : PLACES[tr.from].sound;
    if (bed === 'inn' || bed === 'indoor') bed = 'town';
  }
  playScene(bed, weatherAt(G.regionOf(st.travel ? st.travel.to : st.location)));
}

// ───────── Main loop ─────────
let lastStatus = 0;
setInterval(() => {
  if (!st) return;
  const ev = G.tick(st);
  if (ev.includes('arrived')) {
    sfx('arrive');
    G.say(st, `You arrive at ${PLACES[st.location].name}.`, { silent: true });
    st.justArrived = null;
    afterAction();
    if (!panel) $('h-loc').focus();
    return;
  }
  if (ev.includes('crafted')) {
    sfx('craft');
    G.say(st, 'Your tent is up. This plot is home now.');
    afterAction();
    return;
  }
  if (ev.includes('departed')) { afterAction(); return; }
  noteWeather(false);
  const t = now();
  if (t - lastStatus > 5000) {
    lastStatus = t;
    renderStatus();
    if (st.travel || st.waiting || st.crafting) {
      if (panel) { if (['coach', 'passage', 'crafting'].includes(panel)) renderPanel(); }
      else render();
    }
    updateSound();
    G.saveState(st);
  }
}, 1000);

titleScreen();
