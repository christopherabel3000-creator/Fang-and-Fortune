// Fishing rules: casting, bites, the fight, nets, overfishing and the journal.
import { PLACES } from './data/world.js';
import { FISH, SPOTS, TIER_ODDS, TIER_XP, RELEASE_LEGEND_XP, LEGENDS, LEGEND_CHANCE, RODS, BAITS, CAUGHT_LOWERS, RECOVERY_MS, NET_FULL_MIN } from './data/fish.js';
import { now, calendar, gameMinToMs } from './time.js';
import { weatherAt, periodIndex } from './weather.js';
import { LESSONS_STEP } from './tutorial.js';
import * as G from './game.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pickFrom = (pairs) => {
  let r = Math.random() * pairs.reduce((n, p) => n + p[1], 0);
  for (const [k, w] of pairs) if ((r -= w) < 0) return k;
  return pairs.length ? pairs[pairs.length - 1][0] : null;
};

export const spotHere = (st) => st.travel ? null : SPOTS[st.location] || null;
export const frozen = (id) => SPOTS[id].ice === 'always' || (SPOTS[id].ice === 'winter' && calendar().season === 'Winter');
export const rodOf = (st) => (RODS.find(([k]) => G.has(st, k)) || [null])[0];
export const learning = (st) => !!st.lesson && st.location === 'hf_docks';
const fishSkill = (st) => G.skill(st, frozen(st.location) ? 'ice_fishing' : 'angling');

// Why you can't fish here right now, or ''.
export function cantFish(st) {
  if (!rodOf(st)) return 'You need a fishing rod. General stores sell them.';
  if (frozen(st.location) && !G.has(st, 'ice_auger')) return 'The water is frozen. You need an ice auger to fish through it. General stores sell them.';
  return '';
}
// Baits you can use here: [id, how many].
export function baitsHere(st) {
  const out = Object.keys(BAITS).filter(b => st.bait[b] > 0).map(b => [b, st.bait[b]]);
  if (st.location === 'bl_black_sink' && G.has(st, 'fish_cavefish')) out.push(['cavefish', st.pack.fish_cavefish]);
  return out;
}
const useBait = (st, b) => b === 'cavefish' ? G.addItem(st.pack, 'fish_cavefish', -1) : G.addItem(st.bait, b, -1);

// ───────── Overfishing ─────────
export function stock(st, id = st.location) {
  const s = st.stock[id];
  return s ? Math.min(1, s.v + (now() - s.t) / RECOVERY_MS) : 1;
}
const thinWord = (v) => v < 0.3 ? 'This spot is nearly fished out. Give it a couple of days.' : v < 0.65 ? 'The fish here are getting thin.' : '';
function thin(st, n = 1) {
  const before = stock(st), after = Math.max(0.02, before - CAUGHT_LOWERS * n);
  st.stock[st.location] = { v: after, t: now() };
  return thinWord(after) !== thinWord(before) ? ` ${thinWord(after)}` : '';
}
export const thinHere = (st) => thinWord(stock(st));

// ───────── Casting and bites ─────────
const idle = (text) => ({ phase: 'idle', text });
export function openFishing(st) { if (!st.fishing) st.fishing = idle('You look over the water.'); }
// Puts the rod away. Returns false if there's a fish to deal with first.
export function stopFishing(st) {
  if (st.fishing && ['fight', 'landed'].includes(st.fishing.phase)) return false;
  st.fishing = null;
  return true;
}

export function cast(st, bait) {
  if (!spotHere(st) || cantFish(st) || !baitsHere(st).some(([b]) => b === bait)) return false;
  if (st.fishing && st.fishing.phase !== 'idle') return false;
  st.fishing = { phase: 'wait', bait, at: now() + rnd(10, 40) * 1000, text: 'Your line is in the water.' };
  return true;
}

function likely(st, id, bait, c, w) {
  const f = FISH[id];
  let n = f.bait[bait] || 0;
  for (const k of f.likes) if (k === c.part || k === w || k === c.season) n *= 1.6;
  return n;
}
export function legendReady(st, bait) {
  const c = calendar(), region = PLACES[st.location].region, w = weatherAt(region);
  return Object.keys(LEGENDS).find(k => {
    const l = LEGENDS[k], q = l.when;
    return l.place === st.location && l.bait === bait && !st.legends[k] &&
      (!q.part || q.part === c.part) && (!q.night || c.isNight) && (!q.season || q.season === c.season) && (!q.weather || q.weather === w) &&
      (!q.after || (w !== q.after && weatherAt(region, periodIndex() - 1) === q.after));
  }) || null;
}

function choose(st, bait) {
  if (learning(st)) return { id: 'perch', lb: 0.8 };
  const legend = legendReady(st, bait);
  if (legend && Math.random() < LEGEND_CHANCE) return { legend, lb: LEGENDS[legend].lb };
  if (bait === 'cavefish') return null;   // ordinary fish don't touch it
  const list = SPOTS[st.location].fish, c = calendar(), w = weatherAt(PLACES[st.location].region), s = fishSkill(st) / 100, v = stock(st);
  if (Math.random() < (1 - v) * 0.8) return null;
  const odds = { common: TIER_ODDS.common, good: TIER_ODDS.good * (1 + s), rare: TIER_ODDS.rare * (1 + 2 * s) };
  const share = (f) => odds[FISH[f].tier] / list.filter(x => FISH[x].tier === FISH[f].tier).length;
  // The wrong bait for a spot means fewer bites.
  const all = list.reduce((n, f) => n + share(f), 0), keen = list.reduce((n, f) => n + share(f) * FISH[f].bait[bait] / 3, 0);
  if (Math.random() > 1.4 * keen / all) return null;
  const id = pickFrom(list.map(f => [f, likely(st, f, bait, c, w) * share(f)]).filter(p => p[1] > 0));
  if (!id) return null;
  const [lo, hi] = FISH[id].lb, r = Math.random();
  return { id, lb: Math.round((lo + (hi - lo) * (0.1 * r + 0.9 * r ** 3.5)) * 10) / 10 || 0.1 };
}

const BITES = ['You feel a light nibble.', 'A firmer tug.', 'A hard pull.'];
const HOOK = [0.3, 0.7, 0.95];       // chance a strike hooks it
const GONE = [0.08, 0.2, 0.65];      // chance waiting longer loses it, and the bait

// Called every second. Returns true when something happens on the line.
export function fishTick(st, t) {
  const f = st.fishing;
  if (!f || f.phase !== 'wait' || t < f.at) return false;
  const fish = choose(st, f.bait);
  if (!fish) { st.fishing = idle(`Nothing bites. You reel in, and your bait is still there. ${thinHere(st)}`.trim()); return true; }
  const firm = Math.random() < 0.25 ? 1 : 0;
  st.fishing = { phase: 'nibble', bait: f.bait, fish, firm, text: BITES[firm] };
  return true;
}

export function waitLonger(st) {
  const f = st.fishing;
  if (!f || f.phase !== 'nibble') return false;
  if (Math.random() < GONE[f.firm] * (1 - 0.3 * fishSkill(st) / 100) * (learning(st) ? 0 : 1)) {
    if (f.bait !== 'lure') useBait(st, f.bait);
    st.fishing = idle(f.bait === 'lure' ? 'It loses interest and swims off.' : 'It slips away with your bait.');
    return true;
  }
  f.firm = Math.min(2, f.firm + 1);
  f.text = BITES[f.firm];
  return true;
}

export function strike(st) {
  const f = st.fishing;
  if (!f || f.phase !== 'nibble') return false;
  if (Math.random() > HOOK[f.firm] + 0.15 * fishSkill(st) / 100 && !(learning(st) && f.firm > 0)) {
    st.fishing = idle('You strike too early, and the fish is gone.');
    return true;
  }
  if (f.bait !== 'lure') useBait(st, f.bait);
  const tier = f.fish.legend ? 'legend' : FISH[f.fish.id].tier;
  const range = f.fish.legend ? [0, 1] : FISH[f.fish.id].lb;
  const rel = f.fish.legend ? 1 : (f.fish.lb - range[0]) / (range[1] - range[0]);
  const power = { common: 0.75, good: 1.25, rare: 1.9, legend: 2.4 }[tier] * (0.9 + 0.3 * rel);
  const far = { common: 4.5, good: 6, rare: 8, legend: 11 }[tier] * (0.9 + 0.25 * rel);
  st.fishing = { phase: 'fight', bait: f.bait, fish: f.fish, power, far, left: far, strain: 45, slack: 0, tired: 0, move: 'runs' };
  const feel = tier === 'legend' ? 'This is no ordinary fish.' : power > 1.6 ? 'It feels huge.' : power > 1 ? 'It feels strong.' : 'It feels small.';
  st.fishing.text = `It's hooked! ${feel} ${fightText(st.fishing)}`;
  return true;
}

// ───────── The fight ─────────
export const LINE = ['slack', 'easy', 'tight', 'straining', 'about to snap'];
export const lineLevel = (strain) => Math.max(0, Math.min(4, Math.floor(strain / 20)));
const MOVES = { runs: 'The fish runs.', dives: 'The fish dives.', jumps: 'The fish jumps.', circles: 'The fish circles.', rests: 'The fish rests.' };
const PULL = { runs: 24, dives: 17, jumps: 10, circles: 4, rests: -10 };
const GAIN = { runs: 0.5, dives: 0.7, jumps: 0.8, circles: 1.3, rests: 1.9 };   // line won by reeling
const fightText = (f) => `${MOVES[f.move]} The line is ${LINE[lineLevel(f.strain)]}.${f.left <= 1.5 ? ' It\'s close now.' : ''}`;

// The fish does what it was last seen doing, against your choice: reel, hold or give.
export function fight(st, choice) {
  const f = st.fishing;
  if (!f || f.phase !== 'fight' || !['reel', 'hold', 'give'].includes(choice)) return false;
  const gear = (RODS.find(([k]) => k === rodOf(st)) || [0, 1])[1] * (1 - 0.4 * fishSkill(st) / 100) * (learning(st) ? 0.6 : 1);
  const ease = f.strain >= 40 ? gear : Math.max(gear, 0.9);   // skill and gear ease a tight line, never a loose one
  const energy = Math.max(0.35, 1 - f.tired / (f.far * 1.6));
  const pull = PULL[f.move] > 0 ? PULL[f.move] * f.power * energy * ease : PULL[f.move];
  const own = { reel: 16 * ease, hold: 1, give: -27 }[choice];
  if (f.move === 'jumps' && choice !== 'give' && f.strain >= 60 && Math.random() < 0.3) return lose(st, 'It leaps, shakes its head and throws the hook.', false);
  f.strain = Math.max(0, f.strain + pull + own);
  f.left += choice === 'reel' ? -GAIN[f.move] : choice === 'hold' ? -0.2 : PULL[f.move] > 5 ? 0.5 : 0.2;
  f.left = Math.min(f.far * 1.3, f.left);
  f.tired += choice === 'give' ? 0.6 : 1;
  if (f.strain >= 100) return lose(st, 'The line snaps!', true);
  f.slack = f.strain < 20 ? f.slack + 1 : 0;
  if (f.slack >= 2) return lose(st, 'The line stays slack too long, and the fish throws the hook.', false);
  if (f.left <= 0) return land(st);
  const t = Math.min(1, f.tired / (f.far * 1.4));
  f.move = pickFrom([['runs', 3 - 2 * t], ['dives', 2 - t], ['jumps', 1], ['circles', 1.5 + t], ['rests', 1 + 2.5 * t]].filter(m => m[0] !== f.move || m[0] === 'rests'));
  f.text = fightText(f);
  return true;
}
function lose(st, text, snapped) {
  const f = st.fishing;
  if (snapped && f.bait === 'lure') { useBait(st, 'lure'); text += ' Your lure is gone with it.'; }
  st.fishing = idle(text);
  st.fishing.lost = true;
  return true;
}
export function cutLine(st) {
  if (!st.fishing || st.fishing.phase !== 'fight') return false;
  st.fishing = idle('You let the fish go.');
  return true;
}

export const weightText = (lb) => `${lb} pound${lb === 1 ? '' : 's'}`;
const a = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`;

function land(st) {
  const { fish } = st.fishing;
  G.useSkill(st, frozen(st.location) ? 'ice_fishing' : 'angling');
  if (fish.legend) {
    const l = LEGENDS[fish.legend];
    st.legends[fish.legend] = { t: now(), kept: null };
    const xp = G.gainXp(st, TIER_XP.legend);
    st.fishing = { phase: 'landed', fish, text: `You've caught ${l.name.replace(/^The/, 'the')}! It weighs ${weightText(l.lb)}. You gain ${xp} experience.` };
    return true;
  }
  const note = record(st, fish.id, fish.lb, 1);
  const xp = G.gainXp(st, TIER_XP[FISH[fish.id].tier]);
  st.fishing = { phase: 'landed', fish, text: `You land ${a(FISH[fish.id].name)}, ${weightText(fish.lb)}.${note} ${xp} experience.` };
  return true;
}

function record(st, id, lb, n) {
  const j = st.journal[id], best = !j || lb > j.best;
  st.journal[id] = { n: (j ? j.n : 0) + n, best: best ? lb : j.best, at: best ? st.location : j.at };
  return !j ? ' That\'s a new one for your journal.' : best ? ' It\'s your heaviest yet.' : '';
}

export function keepFish(st) {
  const f = st.fishing;
  if (!f || f.phase !== 'landed') return false;
  if (f.fish.legend) {
    st.legends[f.fish.legend].kept = true;
    st.fishing = idle(`You keep ${LEGENDS[f.fish.legend].name.replace(/^The/, 'the')} as a trophy. It will hang in your home.`);
    return true;
  }
  if (!G.room(st)) return false;
  G.addItem(st.pack, `fish_${f.fish.id}`);
  st.fishing = idle(`You keep the ${FISH[f.fish.id].name.toLowerCase()}.${thin(st)}`);
  endLesson(st);
  return true;
}
export function releaseFish(st) {
  const f = st.fishing;
  if (!f || f.phase !== 'landed') return false;
  if (f.fish.legend) {
    st.legends[f.fish.legend].kept = false;
    const xp = G.gainXp(st, RELEASE_LEGEND_XP);
    st.fishing = idle(`You let ${LEGENDS[f.fish.legend].name.replace(/^The/, 'the')} go, and watch it sink out of sight. You gain ${xp} more experience.`);
    return true;
  }
  st.fishing = idle(`You let the ${FISH[f.fish.id].name.toLowerCase()} go.`);
  endLesson(st);
  return true;
}

// ───────── Brannoc's lesson ─────────
export const canLearn = (st) => (st.tutorial.done || st.tutorial.step >= LESSONS_STEP) && !st.flags.fishingLesson && st.location === 'hf_docks' && !st.travel;
export function startLesson(st) {
  if (!canLearn(st)) return '';
  st.flags.fishingLesson = true;
  st.lesson = true;
  const got = [];
  if (!rodOf(st)) { G.addItem(st.pack, 'fishing_rod'); got.push('a cane rod'); }
  G.addItem(st.bait, 'worm', 10); got.push('ten worms');
  openFishing(st);
  return got.join(' and ');
}
function endLesson(st) {
  if (!learning(st)) return;
  st.lesson = false;
  st.fishing.text += ' Brannoc nods. "That\'s all there is to it. The rest is patience. Any store will buy what you catch."';
}

// ───────── Nets ─────────
export const netHere = (st) => st.travel ? null : st.nets.find(n => n.place === st.location) || null;
export const canNet = (st) => !!spotHere(st) && !frozen(st.location) && !netHere(st) && G.has(st, 'net');
export function setNet(st) {
  if (!canNet(st)) return false;
  G.addItem(st.pack, 'net', -1);
  st.nets.push({ place: st.location, t: now() });
  return true;
}
const netShare = (n) => Math.min(1, (now() - n.t) / gameMinToMs(NET_FULL_MIN));
export const netWord = (n) => { const s = netShare(n); return s >= 1 ? 'It\'s full.' : s > 0.5 ? 'It\'s filling up.' : 'It hasn\'t been in long.'; };
// Hauls in the net. Returns the message, or '' if nothing was done.
export function haulNet(st) {
  const net = netHere(st);
  if (!net) return '';
  const n = Math.floor((5 + 13 * G.skill(st, 'netting') / 100) * netShare(net) * Math.sqrt(stock(st)));
  if (G.room(st) < n + 1) return `You need room for ${n + 1} items to haul in your net and its catch.`;
  const small = SPOTS[st.location].fish.filter(f => FISH[f].tier === 'common'), got = {};
  for (let i = 0; i < n; i++) { const f = small[Math.floor(Math.random() * small.length)]; got[f] = (got[f] || 0) + 1; }
  st.nets = st.nets.filter(x => x !== net);
  G.addItem(st.pack, 'net');
  let fresh = '';
  for (const [f, k] of Object.entries(got)) {
    G.addItem(st.pack, `fish_${f}`, k);
    if (!st.journal[f]) fresh = ' There\'s something new for your journal.';
    const lo = FISH[f].lb;
    record(st, f, Math.round((lo[0] + (lo[1] - lo[0]) * 0.15 * Math.random()) * 10) / 10 || 0.1, k);
  }
  const word = n ? thin(st, n * 0.5) : '';
  G.useSkill(st, 'netting');
  const list = Object.entries(got).map(([f, k]) => `${k} ${FISH[f].name.toLowerCase()}`).join(' and ');
  if (n) G.gainXp(st, 3 * n);
  return n ? `You haul in your net. It holds ${list}.${fresh}${word}` : 'You haul in your net. It\'s empty.';
}

// ───────── Rumors ─────────
// A clue about this region's legendary fish, some of the time, until it's caught.
export function hearClue(st) {
  const k = Object.keys(LEGENDS).find(x => LEGENDS[x].region === PLACES[st.location].region);
  if (!k || st.legends[k] || Math.random() > (st.clues.includes(k) ? 0.15 : 0.5)) return '';
  if (!st.clues.includes(k)) st.clues.push(k);
  return `"${LEGENDS[k].clue}"`;
}
