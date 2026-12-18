// Game state and rules. Every change goes through an action function here, so later the same
// actions can be sent to a shared world.
import { PLACES, ROUTES, TOWNS, COACH_ROUTES, PASSAGE_ROUTES } from './data/world.js';
import { ITEMS, BACKGROUNDS, START_SILVER, START_ITEMS, STORE_STOCK, STORE_MARKUP, HIDE_BONUS, FINE_ARMS, FINE_ARMS_TOWNS, SELL_RATE, RECIPES, VEHICLES,
  STABLE_FEE_PER_DAY, MOVE_HOME_FEE, DEPARTURE_EVERY, HORSE_SPEED, CARRIAGE_SPEED } from './data/items.js';
import { now, gameMinutes, gameMinToMs, EPOCH, DAY_MIN } from './time.js';
import { weatherAt, SLOWING, NO_SAILING } from './weather.js';
import { boardJobs, distances, nearest } from './jobs.js';
import { fishTick } from './fishing.js';
import { huntTick } from './hunting.js';
import { fightTick, planAmbush } from './combat.js';
import { TROPHY_SPACE } from './data/game.js';
import { SKILLS, TRAINERS, BUILT, MAX_LEVEL, MAX_SKILL, START_PRACTICES, POINTS_PER_PRACTICE, HEAD_START, xpToNext, PRACTICES_PER_LEVEL, LESSON_PRICE,
  maxHealth, XP_TOWN_PLACE, XP_WILD_PLACE, XP_SKILL_USE, RESTED_BONUS, RESTED_MS, STORM_HARM, DEATH_XP_SHARE, DEATH_SAFE_BELOW,
  PACK_LASTS_MS, PACK_LASTS_LAWLESS_MS, PACK_ROOM, CARRIAGE_ROOM, SADDLE_ROOM } from './data/skills.js';

export const WATER = ['river', 'lake', 'coast'];
const SAVE_PREFIX = 'fangfortune_slot_';
const ONCE_KEY = 'fangfortune_tutorial_once';

// ───────── Saving ─────────
export function loadSlot(n) {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_PREFIX + n));
    return s && PLACES[s.location] && BACKGROUNDS.some(b => b.id === s.background) ? upgrade(s) : null;
  } catch (e) { return null; }
}
export function saveState(st) {
  if (!st) return;
  st.lastSeen = now();
  try { localStorage.setItem(SAVE_PREFIX + st.slot, JSON.stringify(st)); } catch (e) {}
}
// The last update this player has read about. Before that was remembered, their newest save tells us.
const NEWS_KEY = 'fangfortune_news';
export function newsSeen() {
  try {
    const n = parseInt(localStorage.getItem(NEWS_KEY), 10);
    if (n >= 0) return n;
    const versions = [1, 2, 3].map(i => { try { return JSON.parse(localStorage.getItem(SAVE_PREFIX + i)).version || 0; } catch (e) { return 0; } });
    return Math.max(...versions) || null;   // null: never played
  } catch (e) { return null; }
}
export function markNews(id) { try { localStorage.setItem(NEWS_KEY, String(id)); } catch (e) {} }
export function deleteSlot(n) { try { localStorage.removeItem(SAVE_PREFIX + n); } catch (e) {} }
export function tutorialDoneOnce() { try { return localStorage.getItem(ONCE_KEY) === '1'; } catch (e) { return false; } }
export function markTutorialOnce() { try { localStorage.setItem(ONCE_KEY, '1'); } catch (e) {} }

// ───────── New character ─────────
const skillId = (name) => name.replace(/ /g, '_');
function newProgress(headStart) {
  return {
    level: 1, bestLevel: 1, xp: 0, practices: START_PRACTICES, health: maxHealth(1),
    skills: Object.fromEntries(headStart.map(n => [skillId(n), HEAD_START])),
    lastUse: {}, restedMs: 0, camp: null, camping: null, aidReady: 0, campRestReady: 0,
    jobs: [], jobsTaken: [], packs: [], carriageBag: {},
  };
}
// Bait, nets, the fish journal, and how well stocked each fishing spot is.
const newFishing = () => ({ bait: {}, nets: [], stock: {}, journal: {}, legends: {}, clues: [], fishing: null, lesson: false });
// Ammunition, snares, the hunting journal, trophies, kills on the ground, and how much game is left in each place.
const newHunting = () => ({ ammo: {}, snares: [], wild: {}, hunted: {}, trophies: [], kills: [], hunt: null, weapon: null, saddleBag: {} });
// What you wear and hold, fights, cleared camps, bounties and legendary beasts.
const newCombat = () => ({ gear: { armor: null, shield: null, hand: null }, fight: null, lastAmbush: 0, campSlots: {}, bounties: [], bountiesTaken: [], caught: [], beasts: {}, beastClues: [] });
const wearJerkin = (s) => { if (s.pack.leather_jerkin && !s.gear.armor) { addItem(s.pack, 'leather_jerkin', -1); s.gear.armor = 'leather_jerkin'; } };

// Brings characters saved before later milestones up to date.
function upgrade(s) {
  if (s.version < 2) {
    Object.assign(s, newProgress(s.headStart || []), { version: 2 });
    s.home.silver = 0;
    s.upgradeXp = s.visited.slice(1).reduce((n, id) => n + placeXp(id), 0);
  }
  if (s.version < 3) {
    Object.assign(s, newFishing(), { version: 3 });
    for (const bag of [s.pack, s.home.storage, s.carriageBag, ...s.packs.map(p => p.items)]) {
      if (bag.bait_tin) { addItem(s.bait, 'worm', 10 * bag.bait_tin); delete bag.bait_tin; }
    }
  }
  if (s.version < 4) Object.assign(s, newHunting(), { version: 4 });
  if (s.version < 5) {
    Object.assign(s, newCombat(), { version: 5 });
    wearJerkin(s);
    if (s.hunt && s.hunt.phase === 'charge') s.hunt = null;
  }
  return s;
}
const placeXp = (id) => PLACES[id].town ? XP_TOWN_PLACE : XP_WILD_PLACE;

export function newCharacter(slot, name, gender, bgId, skipTutorial) {
  const bg = BACKGROUNDS.find(b => b.id === bgId);
  const pack = { ...START_ITEMS }, fishing = newFishing();
  for (const [k, v] of Object.entries(bg.items)) {
    if (ITEMS[k].bait) addItem(fishing.bait, ITEMS[k].bait[0], ITEMS[k].bait[1] * v);
    else addItem(pack, k, v);
  }
  const s = {
    version: 5, ...newProgress(bg.skills), ...fishing, ...newHunting(), ...newCombat(), slot, name, gender, background: bg.id, headStart: bg.skills,
    silver: START_SILVER + bg.silver, pack,
    location: 'hf_docks', visited: ['hf_docks'],
    home: { plot: null, tent: false, lockbox: false, storage: {}, silver: 0 },
    vehicles: {},
    travel: null, waiting: null, crafting: null,
    tutorial: { step: skipTutorial ? 99 : 0, done: !!skipTutorial },
    flags: {},
    log: [],
    created: now(), lastSeen: now(), weatherSeen: {},
  };
  wearJerkin(s);
  return s;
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
      else if (NO_SAILING.includes(w) && !openWater(st.location)) { e.ok = false; e.reason = 'No boat should be on the water in this storm.'; }
      else e.boat = boat;
      e.eff = r.min * (NO_SAILING.includes(w) ? 2 : 1);   // rowing for shore through a storm
    } else if (carriage) {
      if (r.kind === 'trail') { e.ok = false; e.reason = 'Your carriage can\'t take a trail. Leave it at a stable or your hitching post first.'; }
      e.mode = 'carriage'; e.eff = r.min / CARRIAGE_SPEED * slow;
    } else if (horse) {
      e.mode = 'horse'; e.eff = r.min / HORSE_SPEED * slow;
    } else {
      e.eff = r.min * slow / (r.kind === 'street' ? 1 : 1 + 0.2 * skill(st, 'navigation') / 100);
    }
    return e;
  });
}

export function startTravel(st, to) {
  const e = exits(st).find(x => x.to === to);
  if (!e || st.travel) return false;
  if (st.waiting) { say(st, 'You have a ticket and need to wait here. Cancel it first if you want to leave.'); return false; }
  if (st.crafting) { say(st, 'Finish what you\'re crafting first.'); return false; }
  if (st.camping) { say(st, 'Finish making camp first.'); return false; }
  if (!e.ok) { say(st, e.reason); return false; }
  st.camp = null;
  const t = now();
  st.travel = { kind: e.mode, from: st.location, to, start: t, end: t + gameMinToMs(e.eff), minutes: e.eff, boat: e.boat || null, own: true, street: e.kind === 'street' };
  planAmbush(st);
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
  const met = fightTick(st, t);
  if (met) ev.push(met === 'ambush' ? 'ambush' : 'met');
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
  if (st.travel && !st.fight) {
    const tr = st.travel;
    if (!tr.halfway && t >= tr.start + (tr.end - tr.start) / 2 && tr.end - tr.start > 20000) {
      tr.halfway = true;
      if (t < tr.end) say(st, `Halfway to ${place(tr.to).name}.`);
    }
    if (t >= tr.end) { arrive(st); ev.push('arrived'); }
  }
  if (st.crafting && t >= st.crafting.end) { finishCraft(st); ev.push('crafted'); }
  if (st.camping && t >= st.camping) {
    st.camping = null; st.camp = st.location;
    say(st, 'Your camp is ready. You\'re sheltered here.');
    useSkill(st, 'campcraft');
    ev.push('changed');
  }
  if (fishTick(st, t)) ev.push('bite');
  if (huntTick(st, t)) ev.push('found');
  // Only time spent playing counts here, so nothing hurts you while you're away.
  const dt = Math.max(0, Math.min(60000, t - (st.lastTick || t)));
  st.lastTick = t;
  st.restedMs = Math.max(0, st.restedMs - dt);
  if (weatherHarm(st, dt)) ev.push(st.health <= 0 ? 'died' : 'changed');
  if (st.health <= 0) die(st, weatherAt(regionOf(st.travel ? st.travel.to : st.location)));
  for (const p of st.packs.filter(p => t >= p.expires)) {
    say(st, `The pack you dropped at ${place(p.place).name} is gone. Someone took it.`);
    ev.push('changed');
  }
  st.packs = st.packs.filter(p => t < p.expires);
  return ev;
}

function arrive(st) {
  const tr = st.travel;
  st.travel = null;
  st.location = tr.to;
  if (tr.boat) st.vehicles[tr.boat].at = tr.to;
  const first = !st.visited.includes(tr.to);
  if (first) { st.visited.push(tr.to); gainXp(st, placeXp(tr.to), 'New place.'); }
  if (tr.kind === 'foot' && !tr.street) useSkill(st, 'navigation');
  st.justArrived = { first };
}

// ───────── Coach and passage ─────────
export function nextDeparture(kind, t = now()) {
  const offset = kind === 'coach' ? 0 : DEPARTURE_EVERY / 2;
  const gm = gameMinutes(t);
  const next = Math.ceil((gm - offset) / DEPARTURE_EVERY) * DEPARTURE_EVERY + offset;
  return EPOCH + gameMinToMs(next);
}

export function routesFor(kind, from) {
  const list = kind === 'coach' ? COACH_ROUTES : PASSAGE_ROUTES;
  const out = [];
  for (const [a, b, min, fare] of list) {
    const to = a === from ? b : b === from ? a : null;
    if (to) out.push({ to, min, fare });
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
  return Math.floor(days * STABLE_FEE_PER_DAY);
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
  const price = vehiclePrice(st, k);
  if (st.silver < price) { say(st, `You can't afford that yet.`); return false; }
  st.silver -= price;
  useSkill(st, 'haggling');
  const at = info.water ? townDock(place(st.location).town) : st.location;
  st.vehicles[k] = { at, since: now() };
  return at;
}

// ───────── Stores ─────────
export function storePrice(st, item) {
  const town = place(st.location).town;
  return Math.ceil(ITEMS[item].price * (STORE_MARKUP[town] || 1) * cheaper(st));
}
const cheaper = (st) => 1 - 0.2 * skill(st, 'haggling') / 100;
export const vehiclePrice = (st, k) => Math.ceil(VEHICLES[k].price * cheaper(st));
const payRate = (st, item) => ITEMS[item].price * SELL_RATE * (1 + 0.2 * skill(st, 'haggling') / 100) * (ITEMS[item].hide ? HIDE_BONUS[place(st.location).town] || 1 : 1);
export const sellPrice = (st, item, n = 1) => Math.floor(payRate(st, item) * n + 1e-9);
export const storeStock = (st) => FINE_ARMS_TOWNS.includes(place(st.location).town) ? { ...STORE_STOCK, 'fine weapons and armor': FINE_ARMS } : STORE_STOCK;

export function buy(st, item) {
  const p = storePrice(st, item);
  if (st.silver < p) { say(st, `That costs ${p} silver, and you don't have enough.`); return false; }
  const { bait, ammo } = ITEMS[item];
  if (!bait && !ammo && room(st) < space(item)) { say(st, FULL); return false; }
  st.silver -= p;
  if (bait) addItem(st.bait, bait[0], bait[1]);
  else if (ammo) addItem(st.ammo, ammo[0], ammo[1]);
  else addItem(st.pack, item);
  useSkill(st, 'haggling');
  return true;
}
export function sell(st, item, n = 1) {
  if (n < 1 || !has(st, item, n) || ITEMS[item].noSell) return false;
  st.silver += sellPrice(st, item, n); addItem(st.pack, item, -n);
  useSkill(st, 'haggling');
  return true;
}

// All your fish, or all your meat and hides, sold together. What's in your saddlebags counts if your horse is with you.
const sellBags = (st) => withYou(st, 'horse') ? [st.pack, st.saddleBag] : [st.pack];
export const allValue = (st, kind) => Math.floor(sellBags(st).reduce((sum, bag) => sum + Object.entries(bag).reduce((n, [k, q]) => n + (ITEMS[k][kind] ? payRate(st, k) * q : 0), 0), 0) + 1e-9);
export function sellAll(st, kind) {
  const got = allValue(st, kind);
  if (!got) return 0;
  for (const bag of sellBags(st)) for (const k of Object.keys(bag)) if (ITEMS[k][kind]) delete bag[k];
  st.silver += got;
  useSkill(st, 'haggling');
  return got;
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
  if (room(st) < n * space(item)) { say(st, FULL); return false; }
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

// Silver in the lockbox is safe if you die.
export function storeSilver(st, n) {
  if (!isHome(st) || !st.home.lockbox) return 0;
  const amt = n > 0 ? Math.min(n, st.silver) : -Math.min(-n, st.home.silver);
  st.silver -= amt; st.home.silver += amt;
  return Math.abs(amt);
}

// ───────── Carrying ─────────
export const FULL = 'Your pack is full.';
export const space = (item) => (ITEMS[item] && ITEMS[item].space) || 1;
const count = (bag) => Object.entries(bag).reduce((n, [k, q]) => n + (k === 'clothes' ? 0 : q * space(k)), 0);
export const carried = (st) => count(st.pack) + st.jobs.length + TROPHY_SPACE * st.trophies.filter(t => !t.home).length;
export const room = (st) => Math.max(0, PACK_ROOM - carried(st));
// Your carriage and your horse's saddlebags.
export const HOLDS = {
  carriage: { by: 'carriage', bag: 'carriageBag', room: CARRIAGE_ROOM, name: 'carriage', full: 'Your carriage is full.' },
  saddle:   { by: 'horse', bag: 'saddleBag', room: SADDLE_ROOM, name: 'saddlebags', full: 'Your saddlebags are full.' },
};
export const holdRoom = (st, h) => Math.max(0, HOLDS[h].room - count(st[HOLDS[h].bag]));
export const holdHere = (st, h) => { const x = v(st, HOLDS[h].by); return !st.travel && !!x && (x.at === 'with' || x.at === st.location); };
// Move up to n of something in or out. Returns how many were moved.
export function load(st, h, item, n = 1) {
  if (!holdHere(st, h) || item === 'clothes' || item === 'lockbox') return 0;
  const want = Math.min(n, st.pack[item] || 0), k = Math.min(want, Math.floor(holdRoom(st, h) / space(item)));
  if (want && k < 1) say(st, HOLDS[h].full);
  if (k < 1) return 0;
  addItem(st.pack, item, -k); addItem(st[HOLDS[h].bag], item, k);
  return k;
}
export function unload(st, h, item, n = 1) {
  if (!holdHere(st, h)) return 0;
  const bag = st[HOLDS[h].bag], want = Math.min(n, bag[item] || 0), k = Math.min(want, Math.floor(room(st) / space(item)));
  if (want && k < 1) say(st, FULL);
  if (k < 1) return 0;
  addItem(bag, item, -k); addItem(st.pack, item, k);
  return k;
}
// Puts something in your pack, then in your saddlebags if your horse is here. Returns how many fit.
export function stow(st, item, n) {
  const a = Math.min(n, Math.floor(room(st) / space(item)));
  if (a) addItem(st.pack, item, a);
  const b = holdHere(st, 'saddle') ? Math.min(n - a, Math.floor(holdRoom(st, 'saddle') / space(item))) : 0;
  if (b) addItem(st.saddleBag, item, b);
  return a + b;
}

// ───────── Levels and skills ─────────
export const skill = (st, id) => st.skills[id] || 0;
export const healthMax = (st) => maxHealth(st.level);

export function gainXp(st, base, why = '') {
  const n = Math.round(base * (st.restedMs > 0 ? RESTED_BONUS : 1));
  if (why) say(st, `${why} ${n} experience.`);
  if (st.level >= MAX_LEVEL) return n;
  st.xp += n;
  while (st.level < MAX_LEVEL && st.xp >= xpToNext(st.level)) {
    st.xp -= xpToNext(st.level);
    st.level++;
    st.health += 5;
    if (st.level > st.bestLevel) {
      st.bestLevel = st.level;
      const p = PRACTICES_PER_LEVEL;
      st.practices += p;
      say(st, `You reach level ${st.level}. You gain 5 health and ${p} practices to spend with trainers.`);
    } else say(st, `You're back to level ${st.level}.`);
  }
  if (st.level >= MAX_LEVEL) st.xp = 0;
  return n;
}

// Using a skill gives a little experience, and now and then a point. It counts at most once every 90 real seconds.
export function useSkill(st, id) {
  const t = now();
  if (t - (st.lastUse[id] || 0) < 90000) return;
  st.lastUse[id] = t;
  if (skill(st, id) < MAX_SKILL && Math.random() < 0.3) {
    st.skills[id] = skill(st, id) + 1;
    say(st, `Your ${SKILLS[id].name.toLowerCase()} improves to ${st.skills[id]}.`);
  }
  gainXp(st, XP_SKILL_USE);
}

const teaches = (st, who, id) => (PLACES[st.location].people || []).includes(who) && (TRAINERS[who] || []).includes(id) && SKILLS[id].from <= BUILT;

// The price of the next n lessons in a skill, or fewer if it would be mastered sooner.
export function lessonCost(st, id, n) {
  const lessons = Math.min(n, Math.ceil((MAX_SKILL - skill(st, id)) / POINTS_PER_PRACTICE));
  return { cost: lessons * LESSON_PRICE, lessons };
}
export function buyLessons(st, who, id, n) {
  if (!teaches(st, who, id)) return 0;
  const { cost, lessons } = lessonCost(st, id, n);
  if (!lessons) return 0;
  if (st.silver < cost) { say(st, 'You can\'t afford that yet.'); return 0; }
  st.silver -= cost;
  st.skills[id] = Math.min(MAX_SKILL, skill(st, id) + lessons * POINTS_PER_PRACTICE);
  return cost;
}

export function train(st, who, id, times) {
  if (!teaches(st, who, id)) return 0;
  const n = Math.min(times, st.practices, Math.ceil((MAX_SKILL - skill(st, id)) / POINTS_PER_PRACTICE));
  if (n <= 0) return 0;
  st.practices -= n;
  st.skills[id] = Math.min(MAX_SKILL, skill(st, id) + n * POINTS_PER_PRACTICE);
  return n;
}

// ───────── Health, camps and rest ─────────
export const openWater = (id) => routesFrom(id).every(r => WATER.includes(r.kind));
export const canCamp = (st) => !st.travel && !place(st.location).town && !isHome(st) && !openWater(st.location);
const campMs = (st) => (10 - 6 * skill(st, 'campcraft') / 100) * 1000;
export function makeCamp(st) {
  if (!canCamp(st) || st.camp || st.camping || st.crafting) return 0;
  st.camping = now() + campMs(st);
  return campMs(st);
}

export function sheltered(st) {
  if (st.travel) return !st.travel.own || !!st.travel.street;
  return !!place(st.location).town || (isHome(st) && st.home.tent) || st.camp === st.location;
}
function weatherHarm(st, dt) {
  const w = weatherAt(regionOf(st.travel ? st.travel.to : st.location));
  if (st.fight && st.fight.phase !== 'search') return false;   // fights have no timer, so the weather waits too
  if (!STORM_HARM[w] || sheltered(st)) { st.harmTold = 0; return false; }
  const before = st.health / healthMax(st);
  st.health = Math.max(0, st.health - STORM_HARM[w] * dt / gameMinToMs(60));
  const after = st.health / healthMax(st);
  if (!st.harmTold) { st.harmTold = 1; say(st, `The ${w} is hurting you. Find shelter or make camp.`); return true; }
  for (const mark of [0.5, 0.25]) if (before > mark && after <= mark && after > 0) { say(st, `Your health is down to ${Math.ceil(st.health)}. The ${w} is still hurting you.`); return true; }
  return st.health <= 0;
}

const heal = (st, share) => {
  const n = Math.ceil(Math.min(healthMax(st) - st.health, healthMax(st) * share));
  st.health = Math.min(healthMax(st), st.health + n);
  return n;
};
export function restHome(st) {
  if (!isHome(st) || !st.home.tent) return false;
  st.health = healthMax(st);
  st.restedMs = RESTED_MS;
  return true;
}
export const hurt = (st) => st.health < healthMax(st);
export function restCamp(st) {
  if (st.camp !== st.location || st.travel || now() < st.campRestReady || !hurt(st)) return 0;
  st.campRestReady = now() + gameMinToMs(60);
  return heal(st, 0.25 + 0.5 * skill(st, 'campcraft') / 100);
}
export function firstAid(st) {
  if (st.travel || now() < st.aidReady || !hurt(st)) return 0;
  st.aidReady = now() + gameMinToMs(60);
  const n = heal(st, 0.1 + 0.4 * skill(st, 'first_aid') / 100);
  return n;
}

// ───────── Death and the dropped pack ─────────
// cause: the weather or the animal that did it.
export function die(st, cause) {
  const t = now(), tr = st.travel;
  const where = tr ? ((t - tr.start) * 2 > tr.end - tr.start ? tr.to : tr.from) : st.location;
  const water = tr ? tr.kind === 'boat' : openWater(st.location);

  // Clothes and an unused lockbox stay with you; everything else drops.
  const items = { ...st.pack }, kept = {};
  for (const k of ['clothes', 'lockbox']) if (items[k]) { kept[k] = items[k]; delete items[k]; }
  const lawless = regionOf(where) === 'brokenlands';
  const trophies = st.trophies.filter(x => !x.home);
  const dropped = count(items) || st.silver || st.jobs.length || count(st.bait) || count(st.ammo) || trophies.length;
  if (dropped) {
    st.packs.push({ place: where, items, bait: st.bait, ammo: st.ammo, trophies, silver: st.silver, jobs: st.jobs, expires: t + (lawless ? PACK_LASTS_LAWLESS_MS : PACK_LASTS_MS) });
  }
  st.pack = kept; st.silver = 0; st.jobs = []; st.bait = {}; st.ammo = {}; st.trophies = st.trophies.filter(x => x.home); st.fishing = null; st.hunt = null; st.fight = null;

  // Horse, carriage and boat find their own way back.
  const stables = Object.values(TOWNS).map(x => x.stable);
  for (const k of ['horse', 'carriage']) if (withYou(st, k)) { st.vehicles[k].at = nearest(where, stables) || 'hf_stables'; st.vehicles[k].since = t; }
  if (water) {
    const docks = Object.keys(PLACES).filter(id => (PLACES[id].services || []).includes('passage'));
    for (const k of ['sloop', 'canoe']) {
      const b = v(st, k);
      if (b && (tr ? tr.boat === k : b.at === st.location)) b.at = nearest(where, docks, VEHICLES[k].water) || 'hf_docks';
    }
  }

  let lost = 0, down = false;
  if (st.level >= DEATH_SAFE_BELOW) {
    lost = Math.round(xpToNext(st.level) * DEATH_XP_SHARE);
    st.xp -= lost;
    if (st.xp < 0) { st.level--; st.xp += xpToNext(st.level); down = true; }
  }
  const home = st.home.plot && st.home.tent;
  Object.assign(st, { travel: null, waiting: null, crafting: null, camp: null, camping: null, harmTold: 0, health: 0 });
  st.location = home ? st.home.plot : 'hf_inn';
  if (!st.visited.includes(st.location)) st.visited.push(st.location);
  st.health = healthMax(st);
  say(st, `The ${cause} is too much for you, and everything goes dark. You wake ${home ? 'in your tent' : 'at the Antler and Oar in Hearthford'}.` +
    (lost ? ` You lost ${lost} experience${down ? ` and dropped to level ${st.level}` : ''}.` : '') +
    (dropped ? ` Your pack is at ${place(where).name}. It will last ${lawless ? '1 hour' : '24 hours'} in real time.` : ''));
}

export const packsHere = (st) => st.travel ? [] : st.packs.filter(p => p.place === st.location);
// Picks up as much as you have room for. Returns true if something is left behind.
export function pickUp(st) {
  let left = false;
  for (const p of packsHere(st)) {
    st.silver += p.silver; p.silver = 0;
    for (const [k, n] of Object.entries(p.bait || {})) addItem(st.bait, k, n);
    p.bait = {};
    for (const [k, n] of Object.entries(p.ammo || {})) addItem(st.ammo, k, n);
    p.ammo = {};
    p.trophies = p.trophies || [];
    while (p.trophies.length && room(st) >= TROPHY_SPACE) st.trophies.push(p.trophies.shift());
    while (p.jobs.length && room(st)) st.jobs.push(p.jobs.shift());
    for (const k of Object.keys(p.items)) {
      const n = Math.min(p.items[k], Math.floor(room(st) / space(k)));
      if (n) { addItem(st.pack, k, n); addItem(p.items, k, -n); }
    }
    if (p.jobs.length || p.trophies.length || count(p.items)) left = true; else p.expires = -1;
  }
  st.packs = st.packs.filter(p => p.expires !== -1);
  return left;
}

// ───────── Notice board jobs ─────────
export const jobsOnBoard = (st) => boardJobs(place(st.location).town).filter(j => !st.jobsTaken.includes(j.id));
export function takeJob(st, id) {
  const j = (place(st.location).services || []).includes('board') && jobsOnBoard(st).find(x => x.id === id);
  if (!j) { say(st, 'That job has been taken down.'); return false; }
  if (!room(st)) { say(st, FULL); return false; }
  st.jobs.push(j);
  st.jobsTaken.push(id);
  if (st.jobsTaken.length > 60) st.jobsTaken.shift();
  return j;
}
export const jobsFor = (st) => st.travel ? [] : st.jobs.filter(j => j.to === st.location);
export function deliver(st, id) {
  const j = jobsFor(st).find(x => x.id === id);
  if (!j) return false;
  st.jobs = st.jobs.filter(x => x !== j);
  st.silver += j.pay;
  gainXp(st, j.xp, `You deliver the parcel and earn ${j.pay} silver.`);
  return true;
}
export function dropJob(st, id) {
  const n = st.jobs.length;
  st.jobs = st.jobs.filter(j => j.id !== id);
  return st.jobs.length < n;
}
