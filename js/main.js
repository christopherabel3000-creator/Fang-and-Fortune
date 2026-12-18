// Screens, menus and the main loop.
import { PLACES, REGIONS, TOWNS, PEOPLE, WEATHER_LINES, RUMORS } from './data/world.js';
import { ITEMS, BACKGROUNDS, RECIPES, VEHICLES, MOVE_HOME_FEE } from './data/items.js';
import { calendar, dateText, durationText, realText, moneyText, gameMinToMs, now, clockText } from './time.js';
import { weatherAt, upcoming, msToNextPeriod, periodIndex, SLOWING } from './weather.js';
import { startAudio, playScene, sfx, creak, setAudioSettings } from './audio.js';
import { STEPS, LINES } from './tutorial.js';
import { SKILLS, TRADES, TRAINERS, ARRIVES, BUILT, MAX_LEVEL, MAX_SKILL, RESTED_MS, PACK_ROOM, xpToNext } from './data/skills.js';
import { FISH, SPOTS, LEGENDS, BAITS } from './data/fish.js';
import { ANIMALS, WEAPONS, AMMO } from './data/game.js';
import { NEWS } from './data/news.js';
import { ARMOR, SHIELDS, HAND } from './data/combat.js';
import * as W from './fishing.js';
import * as C from './combat.js';
import * as H from './hunting.js';
import * as G from './game.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const btn = (act, label, extra = '') => `<button data-act="${esc(act)}" ${extra}>${label}</button>`;
const li = (html) => `<li>${html}</li>`;

let st = null;          // the current character
let panel = null;       // open menu name
let panelArg = null;    // who you're training with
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
  for (const id of ['title-screen', 'news-screen', 'create-screen', 'game-screen']) $(id).hidden = id !== screen;
}

function titleScreen() {
  st = null; panel = null;
  show('title-screen');
  const rows = [1, 2, 3].map(n => {
    const s = G.loadSlot(n);
    if (!s) return li(`Slot ${n}: empty. ${btn(`new:${n}`, `New character in slot ${n}`)}`);
    const bg = BACKGROUNDS.find(b => b.id === s.background);
    const where = s.travel ? `traveling to ${PLACES[s.travel.to].name}` : PLACES[s.location].name;
    return li(`Slot ${n}: ${esc(s.name)}, level ${s.level} ${bg.name.toLowerCase()}, ${esc(where)}. ${btn(`play:${n}`, `Play as ${esc(s.name)}`)} ${btn(`del:${n}`, `Delete ${esc(s.name)}`)}`);
  });
  $('slots').innerHTML = rows.join('');
  $('title-screen').querySelector('h1').focus();
}

// ───────── What's new ─────────
const latestNews = NEWS[NEWS.length - 1].id;
let newsThen = null;   // what Continue leads to
// Shows updates after the given id, newest first.
function newsScreen(after, title, done, then) {
  newsThen = then;
  show('news-screen');
  $('news-title').textContent = title;
  $('news-done').textContent = done;
  $('news-body').innerHTML = NEWS.filter(n => n.id > after).reverse().map(n =>
    `<h2>${esc(n.title)}</h2><p>${esc(n.date)}</p><ul>${n.points.map(p => li(esc(p))).join('')}</ul>`).join('');
  $('news-title').focus();
}
function play(n) {
  const seen = G.newsSeen();
  const go = () => { G.markNews(latestNews); st = G.loadSlot(n); enterGame(false); };
  if (seen !== null && seen < latestNews) newsScreen(seen, 'What\'s new since you last played', 'Continue to the game', go);
  else go();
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
  const seen = G.newsSeen();
  G.markNews(seen === null ? latestNews : seen);   // a first-time player has nothing to catch up on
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
  st.lastTick = now();   // time away doesn't count as time played
  if (st.flags.wellRested) {
    st.flags.wellRested = false;
    st.restedMs = RESTED_MS;
    if (!fresh) G.say(st, 'You slept at home and feel well rested. You gain 25% more experience for the next hour.', { silent: true });
  }
  G.tick(st);
  if (st.upgradeXp !== undefined) {
    const xp = st.upgradeXp;
    delete st.upgradeXp;
    G.say(st, `Levels and skills have come to the Reach. You have ${st.practices} practices to spend with trainers in towns.`);
    if (xp) G.gainXp(st, xp, 'For the places you\'ve already found:');
  }
  st.justArrived = null;
  if (!fresh && away > gameMinToMs(60)) G.say(st, `Welcome back, ${st.name}. ${durationText(away / gameMinToMs(1))} have passed in the Reach.`, { silent: true });
  noteWeather(true);
  render();
  if (st.fight) openPanel('fight', null);
  else if (st.fishing) openPanel('fish', 'fish');
  else if (st.hunt) openPanel('hunt', 'hunt');
  else if (!st.tutorial.done) $('h-guide').focus(); else $('h-loc').focus();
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
  const warnAt = gameMinToMs(120 * (1 + G.skill(st, 'weather_sense') / 100));
  if (SLOWING.includes(next) && !SLOWING.includes(w) && msToNextPeriod() <= warnAt && st.flags.warned !== idx + 1) {
    st.flags.warned = idx + 1;
    if (!quiet) { G.say(st, `The sky darkens. A ${next} is coming, in about ${realText(msToNextPeriod())}.`); sfx('warn'); if (!G.sheltered(st)) G.useSkill(st, 'weather_sense'); }
  }
}

// Warns you as you set off if there's a storm where you're going.
function tellStormAhead() {
  const to = G.regionOf(st.travel.to), w = weatherAt(to);
  if (to !== G.regionOf(st.travel.from) && SLOWING.includes(w)) { G.say(st, `A ${w} is blowing in ${REGIONS[to].name}.`); sfx('warn'); }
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
  setText($('status'), `${dateText()}. ${REGIONS[region].name}: ${w}. Level ${st.level}. Health ${Math.ceil(st.health)} of ${G.healthMax(st)}. ${moneyText(st.silver)}.`);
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
  for (const who of p.people || []) if (TRAINERS[who]) here.push(li(btn(`train:${who}`, `Train with ${esc(PEOPLE[who].name)}`)));
  for (const j of G.jobsFor(st)) here.push(li(btn(`deliver:${j.id}`, `Deliver the parcel from ${esc(PLACES[j.from].name)}`)));
  for (const _ of G.packsHere(st).slice(0, 1)) here.push(li(btn('pickup', 'Pick up the pack you dropped')));
  const svcLabel = { board: 'Notice board', store: p.town === 'blackwater' ? "Silk's store" : 'General store', landoffice: 'Land office', inn: 'Sit by the hearth',
    stable: 'Stable', coach: 'Catch the coach', boatwright: 'Boatwright', passage: 'Book passage on a boat' };
  for (const s of p.services || []) here.push(li(btn(s === 'inn' ? 'hearth' : `svc:${s}`, svcLabel[s])));
  for (const k of ['canoe', 'sloop']) if (st.vehicles[k] && st.vehicles[k].at === st.location) here.push(li(`Your ${k} is tied up here.`));
  if (W.canLearn(st)) here.push(li(btn('lesson-fish', 'Take Brannoc\'s fishing lesson')));
  if (W.spotHere(st)) {
    here.push(li(btn('fish', W.frozen(st.location) ? 'Fish through the ice' : 'Fish here')));
    const net = W.netHere(st);
    if (net) here.push(li(`Your net is in the water. ${W.netWord(net)} ${btn('haulnet', 'Haul in your net')}`));
    else if (W.canNet(st)) here.push(li(btn('setnet', 'Set your net')));
  }
  if (C.canSpar(st)) here.push(li(btn('lesson-fight', 'Take Garrick\'s sparring lesson')));
  for (const b of C.bountiesHere(st)) here.push(li(btn(`outlaw:${b.id}`, `Look for ${esc(b.name)}`)));
  if (C.campHere(st)) here.push(li(btn('raid', 'Watch the bandit camp')));
  if (C.beastHere(st)) here.push(li(btn('beast', `Look for ${esc(C.beastInfo(C.beastHere(st)).name.replace(/^The /, 'the '))}`)));
  if (H.paleHere(st)) here.push(li(btn('pale', 'Look for the white elk')));
  if (H.canLearn(st)) here.push(li(btn('lesson-hunt', 'Take Jory\'s hunting lesson')));
  if (H.gameHere(st)) {
    here.push(li(btn('hunt', 'Hunt here')));
    const snare = H.snareHere(st);
    if (snare) here.push(li(H.snareReady(snare) ? btn('checksnare', 'Check your snare') : 'Your snare is set here. It needs more time.'));
    else if (H.canSnare(st)) here.push(li(btn('setsnare', 'Set a snare')));
  }
  for (const k of H.killsHere(st)) here.push(li(`Your ${ANIMALS[k.animal].name.toLowerCase()} is still here, for about ${countdown(k.expires)}. ${btn(`tokill:${k.id}`, `Go back to your ${ANIMALS[k.animal].name.toLowerCase()}`)}`));
  if (p.plot) {
    if (G.isHome(st)) {
      if (st.home.tent) here.push(li('Your tent stands here.'));
      else here.push(li(btn('menu:crafting', 'Pitch your tent (opens Crafting)')));
      if (st.home.tent && !st.home.lockbox && G.has(st, 'lockbox')) here.push(li(btn('setdown', 'Set your lockbox down in the tent')));
      if (st.home.lockbox) here.push(li(btn('menu:lockbox', 'Open your lockbox')));
      here.push(li(btn('menu:hitch', 'Hitching post')));
      if (st.home.tent) here.push(li(btn('rest', 'Rest in your tent')));
      if (st.home.tent && (st.trophies.length || Object.values(st.legends).some(l => l.kept) || Object.keys(st.beasts).length)) here.push(li(btn('menu:trophies', 'Your trophies')));
    } else {
      const town = Object.values(TOWNS).find(t => t.plots.includes(st.location));
      here.push(li(`This plot is ${st.home.plot === st.location ? 'yours' : `unclaimed. Claim it at the ${town ? town.name : ''} land office`}.`));
    }
  }
  if (G.canCamp(st)) {
    if (st.camping) here.push(li('You\'re making camp.'));
    else if (st.camp) here.push(li('Your camp is set up here.'));
    else here.push(li(btn('camp', 'Make camp')));
  }
  if (st.camp && G.hurt(st)) here.push(li(now() < st.campRestReady ? `You can rest here again in about ${countdown(st.campRestReady)}.` : btn('restcamp', 'Rest at your camp')));
  if (G.hurt(st) && !(G.isHome(st) && st.home.tent)) here.push(li(now() < st.aidReady ? `You can treat your wounds again in about ${countdown(st.aidReady)}.` : btn('aid', 'Treat your wounds')));
  if (G.holdHere(st, 'carriage')) here.push(li(btn('menu:carriage', 'Open your carriage')));
  if (G.holdHere(st, 'saddle')) here.push(li(btn('menu:saddle', 'Open your saddlebags')));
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
function openPanel(name, opener, arg = null) {
  panel = name; panelArg = arg; panelOpener = opener || null;
  if (name === 'inventory') st.flags.packOpened = true;
  if (name === 'settings') st.flags.settingsSeen = true;
  $('game-main').hidden = true; $('panel').hidden = false;
  renderPanel();
  sfx('menu');
  $('panel-title').focus();
  afterAction();
}
function closePanel() {
  if (panel === 'fish' && !W.stopFishing(st)) { announce(st.fishing.phase === 'fight' ? 'There\'s a fish on your line.' : 'Keep your catch or let it go first.'); return; }
  if (panel === 'fight' && !C.leaveFight(st)) { announce(st.fight.phase === 'fight' ? 'You\'re in a fight.' : 'They\'re blocking your way.'); return; }
  if (panel === 'hunt') H.stopHunt(st);
  panel = null;
  $('panel').hidden = true; $('game-main').hidden = false;
  sfx('close');
  G.saveState(st);
  render();
  const el = panelOpener && document.querySelector(`[data-act="${CSS.escape(panelOpener)}"]`);
  (el || $('h-loc')).focus();
}

const TITLES = { fight: 'Fight', hunt: 'Hunting', hunts: 'Hunting journal', trophies: 'Your trophies', saddle: 'Your saddlebags', fish: 'Fishing', journal: 'Fish journal', board: 'Notice board', carriage: 'Your carriage', inventory: 'Inventory', crafting: 'Crafting', map: 'Map', character: 'Character', settings: 'Settings', log: 'Message log',
  store: 'General store', landoffice: 'Land office', stable: 'Stable', coach: 'The coach', boatwright: 'Boatwright', passage: 'Boat passage',
  lockbox: 'Your lockbox', hitch: 'Hitching post' };

function renderPanel() { keepFocus(drawPanel); }

function drawPanel() {
  setText($('panel-title'), panel === 'train' ? `Train with ${PEOPLE[panelArg].name}` : TITLES[panel] || panel);
  const f = PANELS[panel];
  setHTML($('panel-body'), f ? f() : '');
  bindSettings();
}

const itemList = (bag, actFn) => {
  const keys = Object.keys(bag).filter(k => bag[k] > 0);
  if (!keys.length) return '<p>Empty.</p>';
  return `<ul class="plain">${keys.map(k => li(`${esc(ITEMS[k].name)}${bag[k] > 1 ? `, ${bag[k]}` : ''}. ${esc(ITEMS[k].desc)}${ITEMS[k].space > 1 ? ` Takes ${ITEMS[k].space} spaces.` : ''} ${actFn ? actFn(k) : ''}`)).join('')}</ul>`;
};

// One button to move or sell a single item, and another for the whole stack.
const stackBtns = (n, one, all) => btn(...one) + (n > 1 ? ' ' + btn(...all) : '');
const moveBtns = (cmd, verb, where, k, n) => {
  const name = ITEMS[k].name.toLowerCase();
  return stackBtns(n, [`${cmd}:${k}:1`, `${verb} ${n > 1 ? 'one ' : ''}${name}${where}`], [`${cmd}:${k}:all`, `${verb} all ${name}${where}`]);
};
const holdPanel = (h) => {
  const x = G.HOLDS[h];
  return `<h3>In your ${x.name}, ${x.room - G.holdRoom(st, h)} of ${x.room} spaces</h3>${itemList(st[x.bag], k => moveBtns(`unload:${h}`, 'Take out', '', k, st[x.bag][k]))}
    <h3>In your pack, ${G.carried(st)} of ${PACK_ROOM} spaces</h3>${itemList(Object.fromEntries(Object.entries(st.pack).filter(([k]) => k !== 'clothes' && k !== 'lockbox')), k => moveBtns(`load:${h}`, 'Put', ` in your ${x.name}`, k, st.pack[k]))}`;
};

function lessonButtons(id) {
  const name = SKILLS[id].name.toLowerCase(), one = G.lessonCost(st, id, 1), five = G.lessonCost(st, id, 5);
  if (st.silver < one.cost) return ` The next ${name} lesson costs ${moneyText(one.cost)}.`;
  return ' ' + btn(`lesson:${id}:1`, `Buy a ${name} lesson for ${moneyText(one.cost)}`) +
    (five.lessons > 1 && st.silver >= five.cost ? ' ' + btn(`lesson:${id}:5`, `Buy ${five.lessons} ${name} lessons for ${moneyText(five.cost)}`) : '');
}

const baitText = () => Object.keys(BAITS).filter(b => st.bait[b] > 0).map(b => `${st.bait[b]} ${BAITS[b][st.bait[b] === 1 ? 0 : 1]}`).join(', ') || 'None.';

// What Brannoc says at each stage of his lesson.
const LESSON = {
  idle: '"Pick your bait and cast. Then you wait. Fishing\'s mostly waiting."',
  wait: '"Let it sit. You\'ll feel it when something comes."',
  nibble: '"Don\'t jerk at the first nibble. Wait until it pulls harder, then strike. Wait too long, and it\'ll have your bait."',
  fight: '"Watch what the fish does. When it rests or circles, reel. When it runs or the line gets too tight, give it some. Keep the line from going slack, and don\'t let it snap."',
  landed: '"Nicely done. Keep it or let it go, that\'s up to you."',
};

function fishPanel() {
  const f = st.fishing;
  if (!f) return '<p>You\'ve put your line away.</p>';
  let html = `<p id="fish-line" tabindex="-1">${esc(f.text)}</p>`;
  if (W.learning(st)) html += `<p>Brannoc: ${esc(LESSON[f.phase])}</p>`;
  const row = (...b) => `<p>${b.join(' ')}</p>`;
  if (f.phase === 'idle') {
    const why = W.cantFish(st), baits = W.baitsHere(st);
    if (why) return html + `<p>${why}</p>`;
    html += baits.length ? row(...baits.map(([b, n]) => btn(`cast:${b}`, `Cast with a ${b === 'cavefish' ? 'blind cavefish' : b}, ${n} left`))) : '<p>You have no bait. General stores sell worms, minnows and lures.</p>';
    html += `<p>You're using your ${ITEMS[W.rodOf(st)].name.toLowerCase()}.${G.room(st) ? '' : ' Your pack is full, so you\'d have to let your catch go.'}${W.thinHere(st) ? ` ${W.thinHere(st)}` : ''}</p>`;
  }
  if (f.phase === 'nibble') html += row(btn('strike', 'Strike'), btn('waitbite', 'Wait'));
  if (f.phase === 'fight') html += row(btn('fight:reel', 'Reel in'), btn('fight:hold', 'Hold'), btn('fight:give', 'Give line')) + row(btn('cutline', 'Let the fish go'));
  if (f.phase === 'landed') html += row(f.fish.legend ? btn('keep', 'Keep it as a trophy') : G.room(st) ? btn('keep', 'Keep it') : 'Your pack is full, so you can\'t keep it.', btn('release', 'Let it go'));
  return html;
}

// After something happens on the line. A new stage moves focus to what happened; within a stage it's just spoken.
function fishHappened(before) {
  const f = st.fishing, moved = f.phase !== before || f.phase === 'idle';
  if (f.phase === 'fight' && !moved) announce(f.text);
  else if (f.phase === 'nibble' && !moved) announce(f.text);
  else if (f.phase !== 'wait' && f.phase !== 'fight') G.say(st, f.text, { silent: true });
  afterAction();
  if (moved && panel === 'fish') $('fish-line').focus();
}

function gearHTML() {
  const hand = C.handOf(st), { armor, shield } = st.gear, name = (k) => ITEMS[k].name.toLowerCase();
  return `<ul class="plain">${li(hand === 'fists' ? 'In your hand: nothing.' : `In your hand: ${name(hand)}.`)}
    ${li(armor ? `Armor: ${name(armor)}. ${btn('takeoff:armor', `Take off ${name(armor)}`)}` : 'Armor: none.')}
    ${li(shield ? `Shield: ${name(shield)}.${C.shieldOf(st) ? '' : ' It\'s on your back, since your weapon takes both hands.'} ${btn('takeoff:shield', `Take off ${name(shield)}`)}` : 'Shield: none.')}</ul>`;
}

function wantedHTML() {
  const list = C.wanted(st), due = st.caught.reduce((n, c) => n + c.pay, 0), where = (b) => `${esc(PLACES[b.place].name)} in ${esc(REGIONS[PLACES[b.place].region].name)}`;
  let html = '<h3>Wanted</h3>';
  if (due) html += `<p>${btn('collect', `Collect ${moneyText(due)} in bounties`)}</p>`;
  html += list.length ? `<ul class="plain">${list.map(b => li(`${esc(b.name)}, for ${b.crime}. Last seen at ${where(b)}. Pays ${moneyText(b.pay)}, or ${moneyText(Math.round(b.pay * 1.5))} alive. ${btn(`bounty:${b.id}`, `Take the bounty on ${esc(b.name)}`)}`)).join('')}</ul>` : '<p>Nobody new is wanted here today.</p>';
  if (st.bounties.length) html += `<h3>Bounties you've taken</h3><ul class="plain">${st.bounties.map(b => li(`${esc(b.name)}, last seen at ${where(b)}. ${btn(`dropbounty:${b.id}`, `Give up on ${esc(b.name)}`)}`)).join('')}</ul>`;
  const regions = [...new Set(C.camps(st).map(c => REGIONS[c.region].name))];
  return html + (regions.length ? `<h3>Bandit camps</h3><p>Travelers report camps in ${regions.length > 1 ? `${regions.slice(0, -1).map(esc).join(', ')} and ${esc(regions[regions.length - 1])}` : esc(regions[0])}.</p>` : '');
}

const ammoText = () => Object.keys(AMMO).filter(a => st.ammo[a] > 0).map(a => `${st.ammo[a]} ${AMMO[a][st.ammo[a] === 1 ? 0 : 1]}`).join(', ') || 'None.';

// What Jory says at each stage of his lesson.
const HUNT_LESSON = {
  idle: '"Start with the ground. Look for tracks."',
  search: '"Hush now. Let your eyes do the work."',
  sign: '"There. Read what it tells you, then follow. If you don\'t like a trail, look for another."',
  trail: '"When the trail\'s clear, just follow it. When it\'s faint, slow down and search the ground."',
  stalk: '"Mind the wind first. If it\'s blowing toward him, circle around. Creep when he\'s close, and if he gets nervous, hold still until he settles. With this bow, you want to be inside 25 yards."',
  aim: '"The chest is the safest shot. Don\'t get fancy."',
  blood: '"Follow the blood. You finish what you start."',
  dress: '"Good, clean work. Use my knife, and take what you can carry."',
};

function huntPanel() {
  const h = st.hunt;
  if (!h) return '<p>You\'ve given up the hunt.</p>';
  let html = `<p id="hunt-line" tabindex="-1">${esc(h.text)}</p>`;
  if (h.lesson && HUNT_LESSON[h.phase]) html += `<p>Jory: ${esc(HUNT_LESSON[h.phase])}</p>`;
  const row = (...b) => `<p>${b.filter(Boolean).join(' ')}</p>`;
  const w = H.weaponOf(st);
  if (h.phase === 'idle' && !h.done) {
    const why = H.cantHunt(st), others = h.lesson ? [] : H.weaponsOf(st).filter(k => k !== w);
    html += why ? `<p>${why}</p>` : row(btn('look', 'Look for tracks'));
    if (others.length) html += row(...others.map(k => btn(`weapon:${k}`, `Switch to your ${WEAPONS[k].name}`)));
    if (w && !h.lesson) html += `<p>You're using your ${WEAPONS[w].name}. ${ammoText()}${/\.$/.test(ammoText()) ? '' : '.'}${H.scarceHere(st) ? ` ${H.scarceHere(st)}` : ''}</p>`;
  }
  if (h.phase === 'sign') html += row(btn('track:follow', 'Follow it'), btn('look', 'Look for another'));
  if (h.phase === 'trail') html += row(btn('track:follow', 'Follow the trail'), h.faint && btn('track:search', 'Search the ground carefully'));
  if (h.phase === 'stalk') html += row(btn('stalk:creep', 'Creep closer'), btn('stalk:walk', 'Walk closer'), btn('stalk:wait', 'Wait'), btn('stalk:circle', 'Circle around the wind')) + row(w && btn('aim', 'Take aim'), H.canSpare(st) && btn('spare', 'Let him go'));
  if (h.phase === 'aim') html += row(...Object.keys(H.AIMS).map(a => btn(`shoot:${a}`, `${H.AIMS[a][0]}, ${H.chanceWord(st, a)} chance`)), btn('lower', 'Don\'t shoot yet'), H.canSpare(st) && btn('spare', 'Let him go'));
  if (h.phase === 'blood') html += row(btn('blood:follow', 'Follow the blood'), !h.waited && btn('blood:wait', 'Wait a while first'));
  if (h.phase === 'dress') {
    const k = H.currentKill(st);
    if (!k) return html + '<p>There\'s nothing left of it.</p>';
    if (H.needsKnife(st, k)) html += '<p>You need a skinning knife to dress it. General stores sell them.</p>';
    else {
      const sp = (what) => { const n = H.spaceFor(k, what); return `${n} space${n === 1 ? '' : 's'}`; };
      const parts = [k.hide && ['hide', 'Take the hide'], k.meat && ['meat', 'Take the meat'], k.trophy && ['trophy', 'Take the trophy']].filter(Boolean);
      html += row(parts.length > 1 && btn('dress:all', `Take everything, ${sp('all')}`), ...parts.map(([p, label]) => btn(`dress:${p}`, `${label}, ${sp(p)}`)));
    }
    const saddle = G.holdHere(st, 'saddle') ? ` and ${G.holdRoom(st, 'saddle')} in your saddlebags` : '';
    html += `<p>You have ${G.room(st)} spaces left in your pack${saddle}.</p>` + row(btn('leavekill', 'Leave the rest'));
  }
  return html;
}

// What Garrick says, by what he's about to do.
const FIGHT_LESSON = {
  closing: '"I\'m coming at you. Strike, or get ready to block."', heavy: '"Big swing coming. Don\'t stand there and take it. Dodge, and I\'ll be off balance."',
  quick: '"That\'s a quick one. Block it."', guard: '"I\'m covered up. Quick strikes won\'t get through. Hit me hard."', open: '"Now! I\'m off balance. Give me a heavy strike."',
};

function fightPanel() {
  const f = st.fight;
  if (!f) return '<p>It\'s over.</p>';
  let html = `<p id="fight-line" tabindex="-1">${esc(f.text)}</p>`;
  const row = (...b) => `<p>${b.filter(Boolean).join(' ')}</p>`;
  if (f.phase === 'search') html += row(btn('close', 'Stop looking'));
  if (f.phase === 'over') html += row(btn('close', 'Go on'));
  if (f.phase === 'meet') {
    html += f.why === 'ambush' ? row(btn('meet:fight', 'Fight'), st.silver >= 4 && btn('meet:pay', `Pay them ${C.payoff(st)} silver`), btn('meet:run', 'Run'))
      : row(btn('meet:sneak', 'Sneak up and strike first'), btn('meet:fight', 'Walk in and fight'), btn('close', 'Leave'));
  }
  if (f.phase === 'fight') {
    const foe = f.foes[f.target] && f.foes[f.target].hp > 0 ? f.foes[f.target] : C.standing(f)[0], many = C.standing(f).length > 1, at = many ? ` at ${esc(foe.name)}` : '';
    if (f.why === 'spar') html += `<p>Garrick: ${esc(FIGHT_LESSON[foe.intent] || FIGHT_LESSON.guard)}</p>`;
    html += row(btn('strike2:quick', `Quick strike${at}`), btn('strike2:heavy', `Heavy strike${at}`), btn('strike2:block', 'Block'), btn('strike2:dodge', 'Dodge'));
    const shots = C.shotsNow(st), cures = C.curesNow(st);
    if (shots.length) html += row(...shots.map(k => btn(`strike2:shoot:${k}`, `Shoot your ${ITEMS[k].name.toLowerCase().replace('brannoc', 'Brannoc')}${at}`)));
    if (cures.length) html += row(...cures.map(k => btn(`strike2:cure:${k}`, `Use a ${k}, ${st.pack[k]} left`)));
    html += row(btn('strike2:retreat', f.why === 'spar' ? 'Stop the lesson' : 'Retreat'));
    html += `<h3>How it stands</h3><ul class="plain">${li(`You: ${Math.ceil(st.health)} of ${G.healthMax(st)} health, ${C.tiredWord(f)}.`)}${f.foes.map((x, i) => x.hp > 0 ? li(`${esc(x.name[0].toUpperCase() + x.name.slice(1))}: ${C.condition(x)}. ${many ? (x === foe ? 'Your target.' : btn(`target:${i}`, `Attack ${esc(x.name)} instead`)) : ''}`) : '').join('')}</ul>`;
  }
  return html;
}

// Shows whatever the last action led to: the fight, the hunt it came from, or the same stage again.
function fightHappened(before) {
  if (!st.fight) {
    if (st.hunt) { openPanel('hunt', 'hunt'); G.say(st, st.hunt.text, { silent: true }); $('hunt-line').focus(); } else closePanel();
    return;
  }
  const f = st.fight, moved = f.phase !== before;
  if (panel !== 'fight') openPanel('fight', null);
  if (f.phase === 'over') G.say(st, f.text, { silent: true });
  else if (!moved) announce(f.said || f.text);
  afterAction();
  if (moved) $('fight-line').focus();
}

// Like fishHappened: a new stage moves focus to what happened, and within a stage it's just spoken.
function huntHappened(before) {
  if (st.fight) {
    const shot = { gun: 'gun', bow: 'bow' }[st.hunt.last];
    if (shot) sfx(shot);
    st.hunt.last = null;
    return fightHappened(before);
  }
  const h = st.hunt, moved = h.phase !== before || ['idle', 'sign'].includes(h.phase);
  const snd = { gun: 'gun', bow: 'bow', click: 'click' }[h.last];
  if (snd) { sfx(snd); h.last = null; }
  if (['idle', 'dress'].includes(h.phase)) G.say(st, h.text, { silent: moved });
  else if (!moved) announce(h.text);
  afterAction();
  if (moved && panel === 'hunt') $('hunt-line').focus();
}

// You died: close whatever was open and start again where you wake.
function youDied() {
  sfx('warn');
  panel = null; $('panel').hidden = true; $('game-main').hidden = false;
  afterAction();
  $('h-loc').focus();
}

const PANELS = {
  fight: fightPanel,
  hunt: huntPanel,

  hunts: () => {
    const ids = Object.keys(ANIMALS), got = ids.filter(id => st.hunted[id]).length;
    let html = `<p>You've taken ${got} of ${ids.length} kinds of animal.</p>`;
    for (const [rid, r] of Object.entries(REGIONS)) {
      html += `<h3>${esc(r.name)}</h3><ul>` + ids.filter(id => ANIMALS[id].regions.includes(rid)).map(id => {
        const j = st.hunted[id];
        return li(j ? `${ANIMALS[id].name}: ${j.n} taken.${j.best ? ` Best trophy score ${j.best}.` : ''}` : `${ANIMALS[id].name}: undiscovered.`);
      }).join('') + C.beastsIn(rid).map(k => {
        const b = C.beastInfo(k), done = st.beasts[k];
        return li(done ? `${esc(b.name)}: ${done.spared ? 'found, and let go' : 'beaten'}.` : st.beastClues.includes(k) ? `${esc(b.name)}: you've heard this. "${esc(b.clue)}"` : 'A legendary beast: you haven\'t heard of it yet.');
      }).join('') + '</ul>';
    }
    return html;
  },

  trophies: () => {
    const fish = Object.keys(st.legends).filter(k => st.legends[k].kept).map(k => li(`${LEGENDS[k].name}, ${W.weightText(LEGENDS[k].lb)}.`));
    const beasts = Object.keys(st.beasts).filter(k => !st.beasts[k].spared).map(C.beastInfo);
    const row = (t, i) => li(`${H.trophyName(t)}. ${t.home ? btn(`unhang:${i}`, `Take down the ${H.trophyName(t).toLowerCase()}`) : btn(`hang:${i}`, `Hang the ${H.trophyName(t).toLowerCase()}`)}`);
    const up = st.trophies.map((t, i) => t.home ? row(t, i) : '').join('') + fish.join('') + beasts.map(b => li(`${esc(b.name)}.`)).join(''), down = st.trophies.map((t, i) => t.home ? '' : row(t, i)).join('');
    return `<h3>On show in your tent</h3>${up ? `<ul class="plain">${up}</ul>` : '<p>None yet.</p>'}<h3>With you</h3>${down ? `<ul class="plain">${down}</ul>` : '<p>None.</p>'}${beasts.length ? `<h3>Kept for crafting</h3><ul>${beasts.map(b => li(`${esc(b.relic[0])}. ${esc(b.relic[1])}`)).join('')}</ul>` : ''}`;
  },

  saddle: () => holdPanel('saddle'),
  fish: fishPanel,

  journal: () => {
    const names = Object.keys(FISH), got = names.filter(id => st.journal[id]).length;
    let html = `<p>You've caught ${got} of ${names.length} kinds of fish, and ${Object.keys(st.legends).length} of ${Object.keys(LEGENDS).length} legendary fish.</p>`;
    for (const [rid, r] of Object.entries(REGIONS)) {
      html += `<h3>${esc(r.name)}</h3><ul>` + names.filter(id => FISH[id].region === rid).map(id => {
        const j = st.journal[id];
        return li(j ? `${FISH[id].name}: ${j.n} caught. Heaviest ${W.weightText(j.best)}, at ${esc(PLACES[j.at].name)}.` : `${FISH[id].name}: undiscovered.`);
      }).join('');
      const k = Object.keys(LEGENDS).find(x => LEGENDS[x].region === rid), l = LEGENDS[k], c = st.legends[k];
      html += li(c ? `${l.name}, ${W.weightText(l.lb)}: caught at ${esc(PLACES[l.place].name)}${c.kept === null ? '' : c.kept ? ', and kept as a trophy' : ', and released'}.` :
        st.clues.includes(k) ? `${l.name}: you've heard this. "${esc(l.clue)}"` : 'A legendary fish: you haven\'t heard of it yet.') + '</ul>';
    }
    return html;
  },

  inventory: () => `<p>Money: ${moneyText(st.silver)}.</p><h3>Worn and held</h3>${gearHTML()}<h3>Your pack, ${G.carried(st)} of ${PACK_ROOM} spaces</h3>${itemList(st.pack, k => ARMOR[k] || SHIELDS[k] ? btn(`wear:${k}`, `Put on ${ITEMS[k].name.toLowerCase()}`) : HAND[k] && C.handOf(st) !== k ? btn(`hold:${k}`, `Hold ${ITEMS[k].name.toLowerCase()}`) : '')}
    ${st.trophies.some(t => !t.home) ? `<h3>Trophies, 2 spaces each</h3><ul>${st.trophies.filter(t => !t.home).map(t => li(`${H.trophyName(t)}.`)).join('')}</ul>` : ''}
    <h3>Bait</h3><p>${baitText()}</p><h3>Ammunition</h3><p>${ammoText()}</p>
    <h3>Parcels to deliver</h3>${st.jobs.length ? `<ul class="plain">${st.jobs.map(j => li(`For ${esc(PLACES[j.to].name)} in ${esc(REGIONS[PLACES[j.to].region].name)}, pays ${j.pay} silver. ${btn(`dropjob:${j.id}`, `Give up the job for ${esc(PLACES[j.to].name)}`)}`)).join('')}</ul>` : '<p>None.</p>'}`,

  board: () => {
    const jobs = G.jobsOnBoard(st);
    return `<h3>Deliveries</h3><p>New jobs go up every game day. Your pack has ${G.carried(st)} of ${PACK_ROOM} spaces filled.</p>` + (jobs.length ? `<ul class="plain">${jobs.map(j =>
      li(`Take a parcel to ${esc(PLACES[j.to].name)} in ${esc(REGIONS[PLACES[j.to].region].name)}. Pays ${j.pay} silver and ${j.xp} experience. ${btn(`job:${j.id}`, `Take the job to ${esc(PLACES[j.to].name)}`)}`)).join('')}</ul>` : '<p>No jobs left today.</p>') + wantedHTML();
  },

  train: () => `<p>You have ${st.practices} practice${st.practices === 1 ? '' : 's'}. You have ${moneyText(st.silver)}. A practice or a bought lesson adds 2 points to a skill.</p>` + TRAINERS[panelArg].map(id => {
    const s = SKILLS[id], have = G.skill(st, id);
    if (s.from > BUILT) return `<h3>${s.name}</h3><p>Can be trained once ${ARRIVES[s.from]} arrives.</p>`;
    const most = Math.min(5, st.practices, Math.ceil((MAX_SKILL - have) / 2));
    return `<h3>${s.name}, ${have} of 100</h3><p>${s.desc}</p><p>${have >= MAX_SKILL ? 'You\'ve mastered this.' : (!st.practices ? '' :
      btn(`learn:${id}:1`, `Spend 1 practice on ${s.name.toLowerCase()}`) + (most > 1 ? ' ' + btn(`learn:${id}:5`, `Spend ${most} practices on ${s.name.toLowerCase()}`) : '')) + lessonButtons(id)}</p>`;
  }).join(''),

  carriage: () => holdPanel('carriage'),

  crafting: () => Object.entries(RECIPES).map(([id, r]) => {
    const needs = Object.entries(r.needs).map(([k, n]) => `${ITEMS[k].name.toLowerCase()} (${st.pack[k] || 0} of ${n})`).join(', ');
    if (st.crafting) return `<p>Crafting ${esc(RECIPES[st.crafting.id].name.toLowerCase())}, about ${countdown(st.crafting.end)} left.</p>`;
    const why = G.canCraft(st, id);
    return `<h3>${esc(r.name)}</h3><p>${esc(r.desc)} Needs ${needs}.</p><p>${why ? btn(`craft:${id}`, `Craft ${r.name.toLowerCase()}: ${esc(why)}`, 'aria-disabled="true"') : btn(`craft:${id}`, `Craft ${r.name.toLowerCase()}`)}</p>`;
  }).join(''),

  map: () => {
    const known = G.knownPlaces(st);
    let html = `<p>You are ${st.travel ? `traveling to ${esc(PLACES[st.travel.to].name)}` : `at ${esc(PLACES[st.location].name)}`}. ${st.home.plot ? `Your home is ${esc(PLACES[st.home.plot].name)}.` : 'You have no home yet.'}</p>`;
    for (const p of st.packs) html += `<p>You dropped a pack at ${esc(PLACES[p.place].name)}, ${esc(REGIONS[PLACES[p.place].region].name)}. It lasts about ${countdown(p.expires)} more.</p>`;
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
      <p>Level ${st.level}. ${st.level < MAX_LEVEL ? `${st.xp} of ${xpToNext(st.level)} experience to the next level.` : 'You have reached the highest level.'} Health ${Math.ceil(st.health)} of ${G.healthMax(st)}.${st.restedMs > 0 ? ' You\'re well rested, and gain 25% more experience.' : ''}</p>
      <p>Money: ${moneyText(st.silver)}. Home: ${st.home.plot ? esc(PLACES[st.home.plot].name) : 'none yet'}.</p>
      <h3>Skills</h3><p>You have ${st.practices} practice${st.practices === 1 ? '' : 's'}. Spend them with trainers in towns, who also sell extra lessons.</p>
      <ul>${Object.entries(SKILLS).filter(([, s]) => s.from <= BUILT).map(([id, s]) => li(`${s.name}: ${G.skill(st, id)} of 100. ${s.desc}`)).join('')}</ul>
      <h3>Skills still to come</h3><ul>${Object.entries(ARRIVES).map(([m, word]) => {
        const l = Object.entries({ ...SKILLS, ...TRADES }).filter(([, s]) => s.from === +m && s.from > BUILT);
        return l.length ? li(`With ${word}: ${l.map(([id, s]) => s.name.toLowerCase() + (G.skill(st, id) ? ` (you start at ${G.skill(st, id)})` : '')).join(', ')}.`) : '';
      }).join('')}</ul>
      <h3>What you own</h3>${veh ? `<ul>${veh}</ul>` : '<p>No horse, carriage or boat yet.</p>'}`;
  },

  settings: () => `<p><label><input type="checkbox" id="set-brief" ${settings.brief ? 'checked' : ''}> Brief descriptions (first sentence only)</label></p>
    <p><label><input type="checkbox" id="set-sound" ${settings.soundOn ? 'checked' : ''}> Sound on</label></p>
    <p><label for="set-bg">Background volume</label><br><input type="range" id="set-bg" min="0" max="100" step="5" value="${Math.round(settings.bgVol * 100)}"></p>
    <p><label for="set-fx">Effects volume</label><br><input type="range" id="set-fx" min="0" max="100" step="5" value="${Math.round(settings.fxVol * 100)}"></p>
    <h3>Leaving the world</h3><p>The game saves after everything you do. Leaving at home gives you a well-rested start next time, with 25% more experience for an hour.</p>
    <p>${btn('quit', 'Save and return to the title screen')}</p>`,

  log: () => `<ul>${st.log.slice().reverse().map(m => li(`${clockText(calendar(m.t))}: ${esc(m.text)}`)).join('')}</ul>`,

  store: () => {
    const buy = Object.entries(G.storeStock(st)).map(([group, keys]) => `<h3>Buy ${group}</h3><ul class="plain">` + keys.map(k => li(`${esc(ITEMS[k].name)}, ${G.storePrice(st, k)} silver. ${esc(ITEMS[k].desc)} ${btn(`buy:${k}`, `Buy ${ITEMS[k].name.toLowerCase()}`)}`)).join('') + '</ul>').join('');
    const sellable = Object.fromEntries(Object.entries(st.pack).filter(([k]) => !ITEMS[k].noSell && G.sellPrice(st, k) > 0));
    return `<p>You have ${moneyText(st.silver)}.</p>${buy}<h3>Sell</h3>` +
      (G.allValue(st, 'fish') ? `<p>${btn('sellall:fish', `Sell all your fish for ${moneyText(G.allValue(st, 'fish'))}`)}</p>` : '') +
      (G.allValue(st, 'game') ? `<p>${btn('sellall:game', `Sell all your meat and hides for ${moneyText(G.allValue(st, 'game'))}`)}</p>` : '') +
      (st.trophies.some(t => !t.home) ? `<ul class="plain">${st.trophies.map((t, i) => t.home ? '' : li(`${H.trophyName(t)}. ${btn(`selltrophy:${i}`, `Sell the ${H.trophyName(t).toLowerCase()} for ${moneyText(H.trophyPrice(st, t))}`)}`)).join('')}</ul>` : '') +
      itemList(sellable, k => stackBtns(st.pack[k], [`sell:${k}:1`, `Sell ${st.pack[k] > 1 ? 'one ' : ''}${ITEMS[k].name.toLowerCase()} for ${G.sellPrice(st, k)} silver`], [`sell:${k}:all`, `Sell all ${ITEMS[k].name.toLowerCase()} for ${G.sellPrice(st, k, st.pack[k])} silver`]));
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
      return li(own ? `Your ${k} is at ${esc(PLACES[own.at].name)}.` : `${info.name}, ${moneyText(G.vehiclePrice(st, k))}, for ${where}. ${btn(`buyveh:${k}`, `Buy a ${k}`)}`);
    }).join('');
    return `<p>You have ${moneyText(st.silver)}. New boats are tied up at the town dock.</p><ul class="plain">${html}</ul>`;
  },
  coach: () => ridePanel('coach'),
  passage: () => ridePanel('passage'),

  lockbox: () => `<h3>Silver</h3><p>In the lockbox: ${moneyText(st.home.silver)}. On you: ${moneyText(st.silver)}.</p>
    <p>${[[10, '10 silver'], [100, '1 gold'], [1e9, 'all your money']].filter(([n]) => n === 1e9 ? st.silver > 0 : st.silver >= n).map(([n, w]) => btn(`silver:${n}`, `Put in ${w}`)).join(' ')}
    ${[[10, '10 silver'], [100, '1 gold'], [1e9, 'all the money']].filter(([n]) => n === 1e9 ? st.home.silver > 0 : st.home.silver >= n).map(([n, w]) => btn(`silver:${-n}`, `Take out ${w}`)).join(' ')}</p>
    <h3>In your lockbox</h3>${itemList(st.home.storage, k => moveBtns('retrieve', 'Take out', '', k, st.home.storage[k]))}
    <h3>In your pack</h3>${itemList(Object.fromEntries(Object.entries(st.pack).filter(([k]) => k !== 'clothes')), k => moveBtns('store', 'Put', ' in the lockbox', k, st.pack[k]))}`,
};

function vehiclePanel(kinds, atHome) {
  let html = `<p>You have ${moneyText(st.silver)}.${atHome ? ' Keeping animals here is free.' : ' Keeping a horse or carriage here costs 1 silver every two days, paid when you collect it.'}</p><ul class="plain">`;
  for (const k of kinds) {
    const info = VEHICLES[k], own = st.vehicles[k], name = k === 'horse' ? 'horse' : 'carriage';
    if (!own) html += li(atHome ? `You don't own a ${name}.` : `${info.name}, ${moneyText(G.vehiclePrice(st, k))}. ${btn(`buyveh:${k}`, `Buy a ${name}`)}`);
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
  const [cmd, x, y, z] = a.split(':'), rest = a.slice(cmd.length + 1);
  if (cmd === 'new') return createScreen(+x);
  if (cmd === 'play') return play(+x);
  if (cmd === 'news') return newsScreen(0, 'What\'s new', 'Back to the title screen', titleScreen);
  if (cmd === 'newsdone') { if (newsThen) newsThen(); return; }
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
      if (G.startTravel(st, x)) { sfx('step'); G.say(st, `You set off for ${PLACES[x].name}.`, { silent: st.travel.end - st.travel.start < 3000 }); tellStormAhead(); $('h-loc').focus(); }
      else sfx('error');
      break;
    case 'why': { const e = G.exits(st).find(z => z.to === x); G.say(st, e ? e.reason : ''); sfx('error'); break; }
    case 'turnback': if (G.turnBack(st)) G.say(st, `You turn back toward ${PLACES[st.travel.to].name}.`); break;
    case 'gender': if (!st.gender && ['male', 'female'].includes(x)) { st.gender = x; G.say(st, `Your character is ${x}.`); } break;
    case 'talk': {
      const gift = x === 'brannoc' ? C.brannocGift(st) : '';
      if (gift) { G.say(st, gift); sfx('craft'); break; }
      const lines = LINES[x] || ['"..."']; G.say(st, `${PEOPLE[x].name}: ${lines[Math.floor(Math.random() * lines.length)]}`); break; }
    case 'hearth': G.say(st, `You sit by the hearth and listen. ${(Math.random() < 0.5 ? W.hearClue(st) || C.hearBeast(st) : C.hearBeast(st) || W.hearClue(st)) || RUMORS[Math.floor(Math.random() * RUMORS.length)]}`); break;
    case 'svc': return openPanel(x, a);
    case 'buy': if (G.buy(st, x)) { sfx('coin'); G.say(st, `You buy ${ITEMS[x].name.toLowerCase()}.`); } break;
    case 'sell': { const n = y === 'all' ? st.pack[x] || 0 : 1, got = G.sellPrice(st, x, n); if (G.sell(st, x, n)) { sfx('coin'); G.say(st, `You sell ${n > 1 ? `${n} ` : ''}${ITEMS[x].name.toLowerCase()} for ${got} silver.`); } break; }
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
    case 'store': if (G.store(st, x, y === 'all' ? st.pack[x] || 1 : 1)) G.say(st, `You put ${y === 'all' ? 'all your ' : ''}${ITEMS[x].name.toLowerCase()} in your lockbox.`); break;
    case 'retrieve': if (G.retrieve(st, x, y === 'all' ? st.home.storage[x] || 1 : 1)) G.say(st, `You take ${y === 'all' ? 'all your ' : ''}${ITEMS[x].name.toLowerCase()} out of your lockbox.`); break;
    case 'rest':
      if (G.restHome(st)) { st.flags.rested = true; G.say(st, 'You rest in your tent for a while, listening to the world outside. You\'re at full health and well rested.'); }
      break;
    case 'train': return openPanel('train', a, x);
    case 'learn': { const n = G.train(st, panelArg, x, +y); if (n) { sfx('craft'); G.say(st, `Your ${SKILLS[x].name.toLowerCase()} is now ${G.skill(st, x)}. You have ${st.practices} practice${st.practices === 1 ? '' : 's'} left.`); } break; }
    case 'lesson': { const paid = G.buyLessons(st, panelArg, x, +y); if (paid) { sfx('coin'); G.say(st, `You pay ${moneyText(paid)}. Your ${SKILLS[x].name.toLowerCase()} is now ${G.skill(st, x)}.`); } break; }
    case 'fish': W.openFishing(st); return openPanel('fish', a);
    case 'lesson-fish': {
      const got = W.startLesson(st);
      if (got) { G.say(st, `Brannoc waves you over to the edge of the pier and hands you ${got}.`); openPanel('fish', 'fish'); }
      return;
    }
    case 'cast': case 'strike': case 'waitbite': case 'fight': case 'cutline': case 'keep': case 'release': {
      if (!st.fishing) return;
      const before = st.fishing.phase;
      const done = cmd === 'cast' ? W.cast(st, x) : cmd === 'strike' ? W.strike(st) : cmd === 'waitbite' ? W.waitLonger(st) : cmd === 'fight' ? W.fight(st, x) :
        cmd === 'cutline' ? W.cutLine(st) : cmd === 'keep' ? W.keepFish(st) : W.releaseFish(st);
      if (!done) return;
      const f = st.fishing;
      if (cmd === 'cast') sfx('cast');
      else if (f.phase === 'landed') sfx('splash');
      else if (f.lost && f.text.startsWith('The line snaps')) sfx('snap');
      else if (cmd === 'fight') sfx(x === 'reel' ? 'reel' : 'line');
      else if (cmd === 'strike' && f.phase === 'fight') sfx('splash');
      if (f.phase === 'fight') creak(f.strain);
      return fishHappened(before);
    }
    case 'setnet': if (W.setNet(st)) { sfx('splash'); G.say(st, 'You set your net. It fills up over about half an hour.'); } break;
    case 'haulnet': { const text = W.haulNet(st); if (text) { sfx('splash'); G.say(st, text); } break; }
    case 'sellall': { const got = G.sellAll(st, x); if (got) { sfx('coin'); G.say(st, `You sell your ${x === 'fish' ? 'fish' : 'meat and hides'} for ${moneyText(got)}.`); } break; }
    case 'selltrophy': { const got = H.sellTrophy(st, +x); if (got) { sfx('coin'); G.say(st, `You sell the trophy for ${moneyText(got)}.`); } break; }
    case 'hang': { const t = H.hangTrophy(st, +x); if (t) G.say(st, `You hang the ${H.trophyName(t).toLowerCase()} in your tent.`); break; }
    case 'unhang': { const t = H.takeTrophy(st, +x); if (t) G.say(st, `You take down the ${H.trophyName(t).toLowerCase()}.`); break; }
    case 'setsnare': { const text = H.setSnare(st); if (text) G.say(st, text); break; }
    case 'checksnare': { const text = H.checkSnare(st); if (text) G.say(st, text); break; }
    case 'wear': if (C.wear(st, x)) G.say(st, `You put on the ${ITEMS[x].name.toLowerCase()}.`); break;
    case 'hold': if (C.holdWeapon(st, x)) G.say(st, `You hold the ${ITEMS[x].name.toLowerCase()}.`); break;
    case 'takeoff': { const k = C.takeOff(st, x); if (k) G.say(st, `You take off the ${ITEMS[k].name.toLowerCase()}.`); break; }
    case 'bounty': { const b = C.takeBounty(st, rest); if (b) G.say(st, `You take the bounty on ${b.name}. Go to ${PLACES[b.place].name} and look around.`); break; }
    case 'dropbounty': if (C.dropBounty(st, rest)) G.say(st, 'You give up the bounty.'); break;
    case 'collect': { const n = C.collect(st); if (n) { sfx('coin'); G.say(st, `You're paid ${moneyText(n)}.`); } break; }
    case 'lesson-fight': if (C.spar(st)) { openPanel('fight', a); $('fight-line').focus(); } return;
    case 'raid': if (C.raid(st)) { openPanel('fight', a); $('fight-line').focus(); } return;
    case 'outlaw': if (C.lookForOutlaw(st, rest)) { openPanel('fight', a); $('fight-line').focus(); } return;
    case 'beast': if (C.lookForBeast(st)) { openPanel('fight', a); $('fight-line').focus(); } return;
    case 'pale': if (H.lookForPale(st)) { openPanel('hunt', a); $('hunt-line').focus(); } return;
    case 'spare': { if (!st.hunt) return; const before = st.hunt.phase; if (H.spare(st)) huntHappened(before); return; }
    case 'target': if (C.aimAt(st, +x)) fightHappened('fight'); return;
    case 'meet': case 'strike2': {
      if (!st.fight) return;
      const before = st.fight.phase, hp = st.health, f = st.fight;
      const done = cmd === 'meet' ? C.approach(st, x) : C.fight(st, x, y);
      if (!done) return;
      if (cmd === 'strike2' && !f.said) sfx(x === 'shoot' ? (y.includes('bow') ? 'bow' : 'gun') : x === 'block' ? 'block' : x === 'quick' || x === 'heavy' ? 'steel' : 'swing');
      if (done === 'died') return youDied();
      if (st.health < hp) sfx('hurt');
      return fightHappened(before);
    }
    case 'hunt': H.openHunt(st); return openPanel('hunt', a);
    case 'tokill': if (H.backToKill(st, rest)) openPanel('hunt', 'hunt'); return;
    case 'lesson-hunt': if (H.startLesson(st)) openPanel('hunt', a); return;
    case 'look': case 'weapon': case 'track': case 'stalk': case 'aim': case 'lower': case 'shoot': case 'blood': case 'dress': case 'leavekill': {
      if (!st.hunt) return;
      const before = st.hunt.phase;
      const done = cmd === 'look' ? H.lookForTracks(st) : cmd === 'weapon' ? H.chooseWeapon(st, x) : cmd === 'track' ? H.follow(st, x) : cmd === 'stalk' ? H.stalk(st, x) :
        cmd === 'aim' ? H.aim(st) : cmd === 'lower' ? H.lower(st) : cmd === 'shoot' ? H.shoot(st, x) : cmd === 'blood' ? H.trailBlood(st, x) :
        cmd === 'dress' ? H.dress(st, x) : H.leaveKill(st);
      if (!done) return;
      if (cmd === 'track' || cmd === 'blood' || (cmd === 'stalk' && x === 'walk')) sfx('step');
      else if (cmd === 'stalk' && x !== 'wait') sfx('creep');
      if (st.hunt.phase === 'idle' && ['stalk', 'shoot'].includes(cmd)) sfx('brush');
      return huntHappened(before);
    }
    case 'camp': { const ms = G.makeCamp(st); if (ms) G.say(st, `You start making camp. It takes about ${realText(ms)}.`); break; }
    case 'restcamp': { const n = G.restCamp(st); if (n) { G.say(st, `You rest at your camp and recover ${n} health.`); G.useSkill(st, 'campcraft'); } break; }
    case 'aid': { const n = G.firstAid(st); if (n) { G.say(st, `You treat your wounds and recover ${n} health.`); G.useSkill(st, 'first_aid'); } break; }
    case 'pickup': { const left = G.pickUp(st); G.say(st, left ? 'You take what you can carry. The rest is still here.' : 'You pick up your pack. You have everything back.'); break; }
    case 'job': { const j = G.takeJob(st, rest); if (j) G.say(st, `You take the parcel for ${PLACES[j.to].name}.`); break; }
    case 'deliver': if (G.deliver(st, rest)) sfx('coin'); break;
    case 'dropjob': if (G.dropJob(st, rest)) G.say(st, 'You give up the job.'); break;
    case 'load': { const n = G.load(st, x, y, z === 'all' ? 999 : 1); if (n) G.say(st, `You put ${n > 1 ? `${n} ` : ''}${ITEMS[y].name.toLowerCase()} in your ${G.HOLDS[x].name}.`); break; }
    case 'unload': { const n = G.unload(st, x, y, z === 'all' ? 999 : 1); if (n) G.say(st, `You take ${n > 1 ? `${n} ` : ''}${ITEMS[y].name.toLowerCase()} out of your ${G.HOLDS[x].name}.`); break; }
    case 'silver': { const n = G.storeSilver(st, +x); if (n) { sfx('coin'); G.say(st, `You ${+x > 0 ? 'put in' : 'take out'} ${moneyText(n)}.`); } break; }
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
  if (ev.includes('died')) return youDied();
  if (ev.includes('ambush')) { sfx('warn'); openPanel('fight', null); G.say(st, st.fight.text, { silent: true }); $('fight-line').focus(); return; }
  if (ev.includes('met')) { fightHappened('search'); return; }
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
  if (ev.includes('bite')) {
    if (st.fishing.phase === 'nibble') sfx('nibble');
    fishHappened('wait');
    return;
  }
  if (ev.includes('found')) { huntHappened('search'); return; }
  if (ev.includes('departed') || ev.includes('changed')) { afterAction(); return; }
  noteWeather(false);
  const t = now();
  if (t - lastStatus > 5000) {
    lastStatus = t;
    renderStatus();
    if (!panel) render();
    else if (['coach', 'passage', 'crafting', 'map'].includes(panel)) renderPanel();
    updateSound();
    G.saveState(st);
  }
}, 1000);

titleScreen();
