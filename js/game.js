// Game state and rules. Every change goes through an action function here, so later the same
// actions can be sent to a shared world.
import { PLACES, ROUTES, TOWNS, COACH_ROUTES, PASSAGE_ROUTES } from './data/world.js';
import { ITEMS, BACKGROUNDS, START_SILVER, START_ITEMS, STORE_STOCK, STORE_MARKUP, SELL_RATE, RECIPES, VEHICLES,
  STABLE_FEE_PER_DAY, MOVE_HOME_FEE, COACH_FARE_PER_HOUR, PASSAGE_FARE_PER_HOUR } from './data/items.js';
import { now, gameMinutes, gameMinToMs, EPOCH, DAY_MIN } from './time.js';
import { weatherAt, SLOWING, NO_SAILING } from './weather.js';

export const WATER = ['river', 'lake', 'coast'];
const SAVE_PREFIX = 'fangfortune_slot_';
const ONCE_KEY = 'fangfortune_tutorial_once';

// ───────── Saving ─────────
export function loadSlot(n) {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_PREFIX + n));
    return s && PLACES[s.location] && BACKGROUNDS.some(b => b.id === s.background) ? s : null;
  } catch (e) { return null; }
}
export function saveState(st) {
  if (!st) return;
  st.lastSeen = now();
  try { localStorage.setItem(SAVE_PREFIX + st.slot, JSON.stringify(st)); } catch (e) {}
}
export function deleteSlot(n) { try { localStorage.removeItem(SAVE_PREFIX + n); } catch (e) {} }
export function tutorialDoneOnce() { try { return localStorage.getItem(ONCE_KEY) === '1'; } catch (e) { return false; } }
export function markTutorialOnce() { try { localStorage.setItem(ONCE_KEY, '1'); } catch (e) {} }

// ───────── New character ─────────
export function newCharacter(slot, name, gender, bgId, skipTutorial) {
  const bg = BACKGROUNDS.find(b => b.id === bgId);
  const pack = { ...START_ITEMS };
  for (const [k, v] of Object.entries(bg.items)) pack[k] = (pack[k] || 0) + v;
  return {
    version: 1, slot, name, gender, background: bg.id, headStart: bg.skills,
    silver: START_SILVER + bg.silver, pack,
    location: 'hf_docks', visited: ['hf_docks'],
    home: { plot: null, tent: false, lockbox: false, storage: {} },
    vehicles: {},
    travel: null, waiting: null, crafting: null,
    tutorial: { step: skipTutorial ? 99 : 0, done: !!skipTutorial },
    flags: {},
    log: [],
    created: now(), lastSeen: now(), weatherSeen: {},
  };
}

// ───────── Messages ─────────
let announcer = () => {};
export function setAnnouncer(fn) { announcer = fn; }
export function say(st, text, opts = {}) {
  st.log.push({ t: now(), text });
  if (st.log.length > 150) st.log.splice(0, st.log.length - 150);
  announcer(text, opts);
}

// ───────── Lookups ─────────
export const place = (id) => PLACES[id];
export const regionOf = (id) => PLACES[id].region;
export const townOf = (id) => PLACES[id].town ? TOWNS[PLACES[id].town] : null;
export const has = (st, item, n = 1) => (st.pack[item] || 0) >= n;
export function addItem(bag, item, n = 1) { bag[item] = (bag[item] || 0) + n; if (bag[item] <= 0) delete bag[item]; }
export const weatherHere = (st) => weatherAt(regionOf(st.location));
export const isHome = (st) => st.home.plot && st.location === st.home.plot;

export function townDock(townId) {
  return Object.keys(PLACES).find(id => PLACES[id].town === townId && (PLACES[id].services || []).includes('passage'));
}

// Places you know about: visited, plus every town's main places (Brannoc and the coach boards tell you of them),
// plus anywhere you've seen a route to.
export function knownPlaces(st) {
  const known = new Set(st.visited);
  for (const t of Object.values(TOWNS)) { if (t.stable) known.add(t.stable); }
  for (const v of st.visited) for (const r of routesFrom(v)) known.add(r.to);
  return known;
}

export function routesFrom(id) {
  const out = [];
  for (const [a, b, min, kind] of ROUTES) {
    if (a === id) out.push({ to: b, min, kind });
    else if (b === id) out.push({ to: a, min, kind });
  }
  return out;
}

// ───────── Vehicles ─────────
const v = (st, k) => st.vehicles[k];
export const withYou = (st, k) => v(st, k) && v(st, k).at === 'with';
export function boatHere(st, kind) {
  for (const k of ['sloop', 'canoe']) {
    const b = v(st, k);
    if (b && b.at === st.location && VEHICLES[k].water.includes(kind)) return k;
  }
  return null;
}

// ───────── Ways out ─────────
export function exits(st) {
  const w = weatherHere(st);
  const slow = SLOWING.includes(w) ? 1.5 : 1;
  const horse = withYou(st, 'horse'), carriage = withYou(st, 'carriage');
  return routesFrom(st.location).map(r => {
    const e = { ...r, ok: true, mode: 'foot', reason: '' };
    if (WATER.includes(r.kind)) {
      e.mode = 'boat';
      const boat = boatHere(st, r.kind);
      if (horse || carriage) { e.ok = false; e.reason = 'Leave your horse and carriage at a stable before taking to the water.'; }
      else if (!boat) { e.ok = false; e.reason = r.kind === 'coast' ? 'You need your own sloop here to sail this coast.' : 'You need your own canoe or sloop here to travel this water.'; }
      else if (NO_SAILING.includes(w)) { e.ok = false; e.reason = 'No boat should be on the water in this storm.'; }
      else e.boat = boat;
      e.eff = r.min;
    } else if (carriage) {
      if (r.kind === 'trail') { e.ok = false; e.reason = 'Your carriage can\'t take a trail. Leave it at a stable or your hitching post first.'; }
      e.mode = 'carriage'; e.eff = r.min * 0.5 * slow;
    } else if (horse) {
      e.mode = 'horse'; e.eff = r.min * 0.5 * slow;
    } else {
      e.eff = r.min * slow;
    }
    return e;
  });
}

export function startTravel(st, to) {
  const e = exits(st).find(x => x.to === to);
  if (!e || st.travel) return false;
  if (st.waiting) { say(st, 'You have a ticket and need to wait here. Cancel it first if you want to leave.'); return false; }
  if (st.crafting) { say(st, 'Finish what you\'re crafting first.'); return false; }
  if (!e.ok) { say(st, e.reason); return false; }
  const t = now();
  st.travel = { kind: e.mode, from: st.location, to, start: t, end: t + gameMinToMs(e.eff), minutes: e.eff, boat: e.boat || null, own: true };
  return true;
}

export function turnBack(st) {
  const tr = st.travel;
  if (!tr || !tr.own) return false;
  // Mirror the trip around this moment: the way back is as long as the way already covered, and the
  // full length of the trip stays the same, so turning around again never shortens it.
  const t = now(), covered = t - tr.start, left = tr.end - t;
  st.travel = { ...tr, from: tr.to, to: tr.from, start: t - left, end: t + covered, halfway: covered <= left, turned: !tr.turned };
  return true;
}

// Called every second. Returns a list of events for the screen to react to.
export function tick(st) {
  const ev = [];
  const t = now();
  if (st.waiting && t >= st.waiting.departs) {
    const w = st.waiting;
    const region = regionOf(st.location);
    if (w.kind === 'passage' && NO_SAILING.includes(weatherAt(region))) {
      w.departs = nextDeparture('passage', t);
      if (!w.delayNoted) { say(st, 'The boat stays tied up while the storm blows. It will try again at the next departure.'); w.delayNoted = true; }
    } else {
      leaveHorsesHere(st);
      const slow = w.kind === 'coach' && SLOWING.includes(weatherAt(region)) ? 1.5 : 1;
      const dur = gameMinToMs(w.minutes * slow);
      st.travel = { kind: w.kind, from: st.location, to: w.to, start: w.departs, end: w.departs + dur, minutes: w.minutes * slow, own: false };
      st.waiting = null;
      say(st, w.kind === 'coach' ? `The coach rolls out for ${place(st.travel.to).name}.` : `The boat casts off for ${place(st.travel.to).name}.`);
      ev.push('departed');
    }
  }
  if (st.travel) {
    const tr = st.travel;
    if (!tr.halfway && t >= tr.start + (tr.end - tr.start) / 2 && tr.end - tr.start > 20000) {
      tr.halfway = true;
      if (t < tr.end) say(st, `Halfway to ${place(tr.to).name}.`);
    }
    if (t >= tr.end) { arrive(st); ev.push('arrived'); }
  }
  if (st.crafting && t >= st.crafting.end) { finishCraft(st); ev.push('crafted'); }
  return ev;
}

function arrive(st) {
  const tr = st.travel;
  st.travel = null;
  st.location = tr.to;
  if (tr.boat) st.vehicles[tr.boat].at = tr.to;
  const first = !st.visited.includes(tr.to);
  if (first) st.visited.push(tr.to);
  st.justArrived = { first };
}

// ───────── Coach and passage ─────────
export function nextDeparture(kind, t = now()) {
  const offset = kind === 'coach' ? 0 : 60;
  const gm = gameMinutes(t);
  const next = Math.ceil((gm - offset) / 120) * 120 + offset;
  return EPOCH + gameMinToMs(next);
}

export function routesFor(kind, from) {
  const list = kind === 'coach' ? COACH_ROUTES : PASSAGE_ROUTES;
  const rate = kind === 'coach' ? COACH_FARE_PER_HOUR : PASSAGE_FARE_PER_HOUR;
  const out = [];
  for (const [a, b, min] of list) {
    const to = a === from ? b : b === from ? a : null;
    if (to) out.push({ to, min, fare: Math.ceil(min / 60 * rate) });
  }
  return out;
}

export function bookRide(st, kind, to) {
  const r = routesFor(kind, st.location).find(x => x.to === to);
  if (!r || st.waiting || st.travel) return false;
  if (st.silver < r.fare) { say(st, `The fare is ${r.fare} silver, and you don't have enough.`); return false; }
  st.silver -= r.fare;
  st.waiting = { kind, to, departs: nextDeparture(kind), minutes: r.min, fare: r.fare };
  return true;
}

export function cancelRide(st) {
  if (!st.waiting) return false;
  st.silver += st.waiting.fare;
  st.waiting = null;
  return true;
}

function leaveHorsesHere(st) {
  const town = townOf(st.location);
  const stable = town && town.stable;
  for (const k of ['horse', 'carriage']) {
    if (withYou(st, k)) {
      st.vehicles[k].at = stable || st.location;
      st.vehicles[k].since = now();
      say(st, `Your ${VEHICLES[k].name.toLowerCase()} is left at the ${town ? town.name : ''} stable.`);
    }
  }
}

// ───────── Stables ─────────
export function stableFee(st, k) {
  const veh = v(st, k);
  if (!veh || veh.at === 'with' || PLACES[veh.at].plot) return 0;
  const days = Math.floor((now() - (veh.since || now())) / gameMinToMs(DAY_MIN));
  return days * STABLE_FEE_PER_DAY;
}

export function takeVehicle(st, k) {
  const veh = v(st, k);
  if (!veh || veh.at !== st.location) return false;
  const fee = stableFee(st, k);
  if (st.silver < fee) { say(st, `You owe ${fee} silver in stable fees and can't pay it yet.`); return false; }
  st.silver -= fee;
  veh.at = 'with';
  return fee;
}

export function leaveVehicle(st, k) {
  const veh = v(st, k);
  if (!veh || veh.at !== 'with') return false;
  veh.at = st.location; veh.since = now();
  return true;
}

export function buyVehicle(st, k) {
  const info = VEHICLES[k];
  if (v(st, k)) { say(st, `You already own a ${info.name.toLowerCase()}.`); return false; }
  if (st.silver < info.price) { say(st, `You can't afford that yet.`); return false; }
  st.silver -= info.price;
  const at = info.water ? townDock(place(st.location).town) : st.location;
  st.vehicles[k] = { at, since: now() };
  return at;
}

// ───────── Stores ─────────
export function storePrice(st, item) {
  const town = place(st.location).town;
  return Math.ceil(ITEMS[item].price * (STORE_MARKUP[town] || 1));
}
export const sellPrice = (item) => Math.floor(ITEMS[item].price * SELL_RATE);
export const storeStock = () => STORE_STOCK;

export function buy(st, item) {
  const p = storePrice(st, item);
  if (st.silver < p) { say(st, `That costs ${p} silver, and you don't have enough.`); return false; }
  st.silver -= p; addItem(st.pack, item);
  return true;
}
export function sell(st, item) {
  if (!has(st, item) || ITEMS[item].noSell) return false;
  st.silver += sellPrice(item); addItem(st.pack, item, -1);
  return true;
}

// ───────── Land and home ─────────
export function claimPlot(st, plot) {
  if (st.home.plot === plot) return false;
  if (st.home.plot) {
    if (st.silver < MOVE_HOME_FEE) { say(st, `Moving your home costs ${MOVE_HOME_FEE} silver.`); return false; }
    st.silver -= MOVE_HOME_FEE;
    for (const k of ['horse', 'carriage']) { const veh = v(st, k); if (veh && veh.at === st.home.plot) veh.at = plot; }
  }
  st.home.plot = plot;
  return true;
}

export function placeLockbox(st) {
  if (!isHome(st) || !st.home.tent || st.home.lockbox || !has(st, 'lockbox')) return false;
  addItem(st.pack, 'lockbox', -1); st.home.lockbox = true;
  return true;
}
export function store(st, item, n = 1) {
  if (!isHome(st) || !st.home.lockbox || !has(st, item, n) || item === 'clothes') return false;
  addItem(st.pack, item, -n); addItem(st.home.storage, item, n);
  return true;
}
export function retrieve(st, item, n = 1) {
  if (!isHome(st) || !st.home.lockbox || (st.home.storage[item] || 0) < n) return false;
  addItem(st.home.storage, item, -n); addItem(st.pack, item, n);
  return true;
}

// ───────── Crafting ─────────
export function canCraft(st, id) {
  const r = RECIPES[id];
  if (id === 'tent') {
    if (!isHome(st)) return 'You can only pitch a tent on your own plot.';
    if (st.home.tent) return 'Your tent is already up.';
  }
  for (const [item, n] of Object.entries(r.needs)) if (!has(st, item, n)) return `You need ${ITEMS[item].name.toLowerCase()}.`;
  if (st.crafting || st.travel) return 'You\'re busy.';
  return '';
}
export function startCraft(st, id) {
  const why = canCraft(st, id);
  if (why) { say(st, why); return false; }
  st.crafting = { id, end: now() + RECIPES[id].seconds * 1000 };
  return true;
}
function finishCraft(st) {
  const r = RECIPES[st.crafting.id];
  for (const [item, n] of Object.entries(r.needs)) addItem(st.pack, item, -n);
  if (st.crafting.id === 'tent') st.home.tent = true;
  st.crafting = null;
}
