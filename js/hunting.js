// Hunting rules: tracks, the stalk, the shot, charges, field dressing, snares, trophies and wildlife.
import { PLACES } from './data/world.js';
import { ITEMS } from './data/items.js';
import { ANIMALS, FAVORED, HIDDEN, WEAPONS, AMMO, QUALITY, GAME_XP, DANGER_XP, KILL_LOWERS, WILD_RECOVERY_MS, CARCASS_MIN, SNARE_MIN, MAX_SNARES, TROPHY_SPACE } from './data/game.js';
import { now, calendar, gameMinToMs } from './time.js';
import { weatherAt } from './weather.js';
import * as C from './combat.js';
import { PALE } from './data/combat.js';
import * as G from './game.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const roll = (p) => Math.random() < p;
const pickFrom = (pairs) => {
  let r = Math.random() * pairs.reduce((n, p) => n + p[1], 0);
  for (const [k, w] of pairs) if ((r -= w) < 0) return k;
  return pairs.length ? pairs[pairs.length - 1][0] : null;
};
const low = (id) => ANIMALS[id].name.toLowerCase();
const an = (id) => `${/^[aeiou]/.test(low(id)) ? 'an' : 'a'} ${low(id)}`;
const sk = (st, id) => G.skill(st, id) / 100;
const weather = (st) => weatherAt(G.regionOf(st.location));

// ───────── Where and with what ─────────
export const gameHere = (st) => !st.travel && !PLACES[st.location].town && !PLACES[st.location].plot && !G.openWater(st.location);
export const learning = (st) => !!st.hunt && !!st.hunt.lesson;
export const weaponsOf = (st) => Object.keys(WEAPONS).filter(k => G.has(st, k));
// The weapon in hand: your choice if you still carry it, otherwise the best one you have ammunition for.
export function weaponOf(st) {
  if (learning(st)) return 'hunting_bow';
  const mine = weaponsOf(st);
  return mine.includes(st.weapon) ? st.weapon : mine.find(k => st.ammo[WEAPONS[k].ammo]) || mine[0] || null;
}
const ammoLeft = (st) => learning(st) ? 9 : weaponOf(st) ? st.ammo[WEAPONS[weaponOf(st)].ammo] || 0 : 0;
const weaponSkill = (st) => sk(st, WEAPONS[weaponOf(st)].ammo === 'arrow' ? 'archery' : 'firearms');
const isGun = (st) => WEAPONS[weaponOf(st)].ammo === 'shot';
export function cantHunt(st) {
  if (learning(st)) return '';
  if (!weaponOf(st)) return 'You need a bow or a gun. General stores sell them.';
  if (!ammoLeft(st)) return `You're out of ${AMMO[WEAPONS[weaponOf(st)].ammo][1]} for your ${WEAPONS[weaponOf(st)].name}. General stores sell them.`;
  return '';
}
export function chooseWeapon(st, k) {
  if (!st.hunt || st.hunt.phase !== 'idle' || !G.has(st, k) || !WEAPONS[k]) return false;
  st.weapon = k;
  st.hunt.text = `You ready your ${WEAPONS[k].name}.`;
  return true;
}

// ───────── Wildlife ─────────
export function wild(st, id = st.location) {
  const s = st.wild[id];
  return s ? Math.min(1, s.v + (now() - s.t) / WILD_RECOVERY_MS) : 1;
}
const scarceWord = (v) => v < 0.3 ? 'There\'s hardly any game left here. Give it a day or two.' : v < 0.65 ? 'Game is getting scarce here.' : '';
export const scarceHere = (st) => scarceWord(wild(st));
function thin(st, size) {
  const before = wild(st), after = Math.max(0.02, before - KILL_LOWERS[size]);
  st.wild[st.location] = { v: after, t: now() };
  return scarceWord(after) !== scarceWord(before) ? ` ${scarceWord(after)}` : '';
}
// How likely each animal is here and now.
export function around(st) {
  const region = G.regionOf(st.location), c = calendar(), t = sk(st, 'tracking'), v = wild(st), fav = FAVORED[st.location];
  return Object.keys(ANIMALS).filter(id => ANIMALS[id].regions.includes(region)).map(id => {
    const a = ANIMALS[id];
    if (c.season === 'Winter' && (a.sleeps || a.migrates)) return [id, 0];
    let w = a.odds * (a.likes.includes(c.part) ? 2 : 1);
    if (a.size !== 'small') w *= 0.35 + 0.45 * t;   // big game takes a tracker's eye
    if (a.autumn && c.season === 'Autumn') w *= 2;
    if (a.predator) w *= 0.4 + 0.9 * v;
    if (fav && fav[0] === id) w *= fav[1];
    return [id, w];
  }).filter(x => x[1] > 0);
}

// ───────── Looking for tracks ─────────
const idle = (st, text) => ({ phase: 'idle', text, lesson: learning(st) });
export function openHunt(st) { if (!st.hunt) st.hunt = { phase: 'idle', text: 'You study the ground around you.' }; }
// Ends the hunt. Returns false if it has turned into a fight.
export function stopHunt(st) {
  if (st.hunt && st.hunt.phase === 'fight') return false;
  st.hunt = null;
  return true;
}
export function lookForTracks(st) {
  const h = st.hunt;
  if (!h || !['idle', 'sign'].includes(h.phase) || cantHunt(st) || (!gameHere(st) && !h.lesson)) return false;
  st.hunt = { phase: 'search', at: now() + (h.lesson ? 3 : rnd(10, 22)) * 1000, text: 'You search for tracks.', lesson: !!h.lesson };
  return true;
}

const UNKNOWN = { hoof: 'a hoofed animal', small: 'something small', bird: 'some kind of bird', paw: 'an animal with paws', claw: 'something big, with claws' };
const SIGNS = {
  hoof: ['hoofprints', 'droppings', 'broken branches'], small: ['small prints', 'droppings', 'nibbled stems'], bird: ['scratched earth', 'a few dropped feathers', 'a call close by'],
  paw: ['paw prints', 'droppings', 'a tuft of fur on a branch'], claw: ['deep prints with claw marks', 'scratched bark', 'broken branches'],
};
// Called every second. Returns true when the search turns something up, or doesn't.
export function huntTick(st, t) {
  const h = st.hunt;
  for (const k of st.kills.filter(k => t >= k.expires && !(h && h.kill === k.id))) st.kills = st.kills.filter(x => x !== k);
  if (!h || h.phase !== 'search' || t < h.at) return false;
  const w = weather(st);
  if (h.pale) return findPale(st);
  if (!h.lesson && roll((1 - wild(st)) * 0.8 + (['storm', 'blizzard'].includes(w) ? 0.55 : 0.1))) {
    st.hunt = idle(st, `You find no fresh tracks. ${['storm', 'blizzard'].includes(w) ? `The animals are lying low in the ${w}.` : scarceHere(st)}`.trim());
    return true;
  }
  const id = h.lesson ? 'deer' : pickFrom(around(st)), a = ANIMALS[id], s = sk(st, 'tracking');
  const tell = (base) => h.lesson || roll(base + (1 - base) * s);
  const size = h.lesson ? 0.3 : Math.random() ** 1.6, fresh = Math.floor(rnd(0, 3)), known = tell(0.35), upwind = roll(0.5);
  let text = `You find ${SIGNS[a.print][Math.floor(Math.random() * 3)]}, from ${known ? an(id) : UNKNOWN[a.print]}.`;
  if (a.danger) text += ' It could be dangerous.';
  if (tell(0.25)) text += ` The trail is ${['very fresh', 'a few hours old', 'old'][fresh]}.`;
  if (tell(0.1)) text += upwind ? ' It\'s heading into the wind, so it won\'t smell you.' : ' It has the wind behind it, so it may smell you.';
  if (a.trophy && size > 0.6 && tell(0.1)) text += ' It\'s a big one.';
  st.hunt = { phase: 'sign', id, size, known, upwind, steps: 2 + fresh + (roll(0.3) ? 1 : 0), old: fresh, text, lesson: h.lesson };
  if (h.lesson) st.hunt.steps = 2;
  return true;
}

// ───────── Following the trail ─────────
const trailText = (h) => h.faint ? 'The trail is faint here.' : 'The trail is clear.';
export function follow(st, how) {
  const h = st.hunt;
  if (!h || !['sign', 'trail'].includes(h.phase)) return false;
  const s = sk(st, 'tracking');
  if (h.phase === 'trail') {
    const keep = h.lesson ? 1 : h.faint ? (how === 'search' ? 0.87 : 0.6) + 0.12 * s : 0.98;
    if (!roll(keep)) {
      st.hunt = idle(st, 'The trail goes cold.');
      return true;
    }
    if (!(h.faint && how === 'search' && roll(0.35 * (1 - s)))) h.steps--;
  }
  if (h.steps <= 0) return startStalk(st);
  h.phase = 'trail';
  h.faint = !h.lesson && roll(0.25 + 0.13 * h.old);
  h.text = `You follow ${h.known ? `the ${low(h.id)}` : 'the trail'}. ${trailText(h)}`;
  G.useSkill(st, 'tracking');
  return true;
}

// ───────── The stalk ─────────
const ALERT = ['calm', 'listening', 'nervous', 'about to run'];
export const alertLevel = (n) => n < 25 ? 0 : n < 50 ? 1 : n < 78 ? 2 : 3;
const WIND = { toward: 'blowing toward it', across: 'blowing across you', away: 'in your face' };
const yards = (h) => h.far < 30 ? Math.max(5, Math.round(h.far)) : Math.round(h.far / 5) * 5;
const beastName = (h) => h.pale ? 'white elk' : low(h.id);
const stalkText = (h) => `The ${beastName(h)} is ${yards(h)} yards away, ${ALERT[alertLevel(h.alert)]}${h.feeding && h.alert < 50 ? ' and feeding' : ''}. The wind is ${WIND[h.wind]}.`;

function startStalk(st) {
  const h = st.hunt, a = ANIMALS[h.id];
  const wind = h.lesson ? 'toward' : h.upwind ? (roll(0.7) ? 'away' : 'across') : (roll(0.6) ? 'toward' : 'across');
  st.hunt = { phase: 'stalk', id: h.id, size: h.size, lesson: h.lesson, wind, far: a.size === 'small' ? rnd(40, 70) : rnd(90, 150), alert: rnd(0, 15), feeding: roll(0.5) };
  if (h.lesson) st.hunt.far = 80;
  st.hunt.text = `You spot ${an(h.id)}.${a.danger ? ' It could be dangerous.' : ''} ${stalkText(st.hunt)}`;
  return true;
}

// Your choices: creep, walk, wait or circle.
export function stalk(st, how) {
  const h = st.hunt;
  if (!h || h.phase !== 'stalk' || !['creep', 'walk', 'wait', 'circle'].includes(how)) return false;
  const a = ANIMALS[h.id], w = weather(st), s = sk(st, 'stalking'), dry = calendar().season === 'Autumn' && !['rain', 'storm'].includes(w);
  const hidden = HIDDEN.includes(st.location) ? 0.3 : 1, near = h.far < 30 ? 1.5 : h.far < 70 ? 1.1 : 0.7;
  const ears = ['rain', 'storm'].includes(w) ? 0.5 : ['snow', 'fog'].includes(w) ? 0.8 : dry ? 1.3 : 1;
  const ease = (1.1 - 0.75 * s) * (h.pale ? 7.5 - 1.5 * s : a.wary) * near * hidden * (h.lesson ? 0.5 : 1) * C.noise(st);
  const noise = { creep: 6, walk: 20, circle: 9, wait: 0 }[how] * ears * (h.feeding ? 0.6 : 1);
  const scent = { toward: 11, across: 2, away: 0 }[h.wind] * (how === 'circle' ? 0.5 : 1);
  h.alert = Math.max(0, h.alert + (noise + scent) * ease * rnd(0.6, 1.4) - (how === 'wait' ? (h.pale ? 9 : 16) : how === 'creep' ? 1 : 0));
  if (h.pale && how !== 'circle' && roll(0.16)) h.far = Math.min(160, h.far * 1.35);   // he never stays still for long
  if (h.pale) { h.wariness = (h.wariness || 0) + 2.5; h.alert = Math.max(h.alert, h.wariness); }   // and he grows more wary the longer you take
  if (how === 'creep') h.far *= 0.74;
  if (how === 'walk') h.far *= 0.52;
  if (how === 'circle') h.wind = h.wind === 'toward' ? (roll(0.6 + 0.3 * s) ? 'away' : 'across') : 'away';
  else if (!h.lesson && roll(0.08)) h.wind = pickFrom([['toward', 1], ['across', 1], ['away', 1]]);
  h.feeding = roll(h.alert < 50 ? 0.5 : 0.1);
  G.useSkill(st, 'stalking');
  if (h.alert >= 100) return flush(st);
  h.text = stalkText(h);
  return true;
}

// The animal knows you're there.
function flush(st) {
  const h = st.hunt, a = ANIMALS[h.id];
  if (h.pale) { st.hunt = idle(st, 'The white elk lifts his head, looks straight at you, and is gone between the trees.'); return true; }
  if (a.danger && h.far < 35 && roll(0.45)) return startCharge(st, false, `The ${low(h.id)} turns on you and charges!`);
  st.hunt = idle(st, `The ${low(h.id)} ${a.print === 'bird' ? 'takes off' : 'bolts'}, and it's gone.`);
  return true;
}

// ───────── The shot ─────────
export const AIMS = { chest: ['Chest', 1, 0], neck: ['Neck', 0.74, 0.2], head: ['Head', 0.5, 1] };
function odds(st, aim, snap = false) {
  const h = st.hunt, a = ANIMALS[h.id], w = WEAPONS[weaponOf(st)], s = weaponSkill(st);
  const f = h.far / w.range, reach = f <= 0.4 ? 1 : Math.max(0, 1 - (f - 0.4) * 0.8);
  let hit = w.aim * reach * (0.68 + 0.32 * s) * AIMS[aim][1] * [1, 0.93, 0.82, 0.72][alertLevel(h.alert || 0)] * { small: 0.82, medium: 1, large: 1.06 }[a.size] * (snap ? 0.85 : 1);
  let kill = a.size === 'small' ? 1 : Math.min(1, w.power + AIMS[aim][2] + 0.12 * s - (a.size === 'large' ? 0.12 : 0) - (a.danger ? 0.05 : 0));
  if (h.lesson) { hit = Math.max(hit, 0.9 * reach); kill = 1; }
  return { hit: Math.min(0.97, hit), kill };
}
export function chanceWord(st, aim) {
  const o = odds(st, aim), p = o.hit * o.kill;
  return p < 0.25 ? 'poor' : p < 0.5 ? 'fair' : p < 0.72 ? 'good' : 'excellent';
}
export function aim(st) {
  if (!st.hunt || st.hunt.phase !== 'stalk') return false;
  if (cantHunt(st)) { st.hunt.text = `${cantHunt(st)} ${stalkText(st.hunt)}`; return true; }
  st.hunt.phase = 'aim';
  st.hunt.text = `You take aim. ${stalkText(st.hunt)}`;
  return true;
}
export function lower(st) {
  if (!st.hunt || st.hunt.phase !== 'aim') return false;
  st.hunt.phase = 'stalk';
  st.hunt.text = `You hold your shot. ${stalkText(st.hunt)}`;
  return true;
}

// Uses up a shot. Returns what to say about it: an arrow you can pick up, or powder that didn't fire.
function spend(st) {
  if (learning(st)) return '';
  const w = WEAPONS[weaponOf(st)];
  if (w.ammo === 'arrow' && roll(0.6)) return ' You get your arrow back.';
  G.addItem(st.ammo, w.ammo, -1);
  return '';
}
const misfires = (st) => isGun(st) && ['rain', 'storm'].includes(weather(st)) && roll(0.25);

export function shoot(st, where) {
  const h = st.hunt;
  if (!h || h.phase !== 'aim' || !AIMS[where]) return false;
  const a = ANIMALS[h.id], name = low(h.id), gun = isGun(st), { hit, kill } = odds(st, where);
  h.last = gun ? 'gun' : 'bow';
  if (misfires(st)) {
    spend(st);
    h.alert += 25; h.phase = 'stalk'; h.last = 'click';
    if (h.alert >= 100) return flush(st);
    h.text = `Wet powder. Your ${WEAPONS[weaponOf(st)].name} clicks and doesn't fire. ${stalkText(h)}`;
    return true;
  }
  const arrow = spend(st);
  G.useSkill(st, gun ? 'firearms' : 'archery');
  if (!roll(hit)) {
    h.alert += gun || h.pale ? 100 : rnd(25, 80);
    if (h.alert >= 100) { flush(st); st.hunt.text = `You miss.${arrow} ${st.hunt.text}`; st.hunt.last = h.last; return true; }
    h.phase = 'stalk';
    h.text = `You miss, but it hasn't seen you.${arrow} ${stalkText(h)}`;
    return true;
  }
  if (h.pale) return endPale(st, true);
  if (roll(kill)) return killed(st, h.id, h.size, where === 'head', `A clean kill.${arrow}`);
  if (a.danger && h.far < 60 && roll(0.55)) { startCharge(st, true, `You wound the ${name}, and it charges!`); st.hunt.last = h.last; return true; }
  st.hunt = { phase: 'blood', id: h.id, size: h.size, steps: 1 + Math.floor(rnd(0, 2.5)), waited: 0, last: h.last, lesson: h.lesson,
    text: `You wound the ${name}, and it runs.${arrow} There's blood on the ground.` };
  return true;
}

// ───────── A wounded animal ─────────
export function trailBlood(st, how) {
  const h = st.hunt;
  if (!h || h.phase !== 'blood') return false;
  if (how === 'wait') {
    if (h.waited) return false;
    h.waited = 1;
    h.text = 'You give it time to lie down. The blood is drying.';
    return true;
  }
  if (!roll(0.66 + 0.28 * sk(st, 'tracking') + (h.waited ? 0.12 : 0))) { st.hunt = idle(st, `You lose the blood trail. The ${low(h.id)} is gone.`); return true; }
  G.useSkill(st, 'tracking');
  if (--h.steps > 0) { h.text = 'You follow the blood. There\'s more ahead.'; return true; }
  if (ANIMALS[h.id].danger && roll(h.waited ? 0.2 : 0.4)) return startCharge(st, true, `The wounded ${low(h.id)} is waiting for you, and it charges!`);
  return killed(st, h.id, h.size, false, `You find the ${low(h.id)} dead at the end of the trail.`);
}

// ───────── A charge ─────────
// The animal turns on you, and the hunt becomes a fight.
function startCharge(st, wounded, text) {
  const h = st.hunt;
  st.hunt = { phase: 'fight', id: h.id, size: h.size, last: h.last };
  C.animalFight(st, h.id, wounded, text);
  return true;
}
// Called when that fight ends.
export function fightOver(st, dead, said) {
  const h = st.hunt;
  if (dead && h) killed(st, h.id, h.size, false, said);
  else st.hunt = idle(st, said);
}

// ───────── The white elk ─────────
export const paleHere = (st) => !st.travel && st.location === PALE.place && st.beastClues.includes('pale') && !st.beasts.pale;
export function lookForPale(st) {
  if (!paleHere(st) || st.hunt) return false;
  st.hunt = { phase: 'search', pale: true, at: now() + rnd(10, 20) * 1000, text: 'You search the edge of the trees for a flash of white.' };
  return true;
}
function findPale(st) {
  if (!roll(0.5 + 0.45 * sk(st, 'tracking'))) { st.hunt = idle(st, 'You find one white hair caught on a thorn, and nothing else. Keep looking.'); return true; }
  st.hunt = { phase: 'stalk', pale: true, id: 'elk', size: 1, wind: roll(0.5) ? 'across' : 'away', far: 150, alert: rnd(0, 10), feeding: true };
  st.hunt.text = `There he is, white as snow against the pines. ${stalkText(st.hunt)}`;
  return true;
}
export const canSpare = (st) => !!st.hunt && !!st.hunt.pale && ['stalk', 'aim'].includes(st.hunt.phase) && st.hunt.far <= 30;
export const spare = (st) => canSpare(st) && endPale(st, false);
function endPale(st, shot) {
  const last = st.hunt.last;
  st.beasts.pale = { t: now(), spared: !shot };
  const xp = G.gainXp(st, shot ? PALE.xpShot : PALE.xpSpared);
  st.hunt = { ...idle(st, shot ? `Your shot is true. The Pale Crown falls without a sound. You take a trophy and his hide. ${xp} experience.` :
    `You lower your hands. The Pale Crown looks at you for a long moment, close enough to hear him breathe. Then he walks into the trees. ${xp} experience.`), last };
  return true;
}

// ───────── The kill ─────────
function killed(st, id, size, spoiled, how) {
  const a = ANIMALS[id], lesson = learning(st), last = st.hunt.last;
  const score = a.trophy && !spoiled ? Math.max(1, Math.round(size * 100)) : 0;
  const j = st.hunted[id], first = !j;
  st.hunted[id] = { n: (j ? j.n : 0) + 1, best: Math.max(j ? j.best : 0, score) };
  const kill = { id: `${now()}:${Math.floor(Math.random() * 1e6)}`, animal: id, place: st.location, hide: !!a.hide, meat: a.meat ? a.meat[0] : 0, trophy: score, q: null, expires: now() + gameMinToMs(CARCASS_MIN) };
  st.kills.push(kill);
  const xp = G.gainXp(st, GAME_XP[a.size] + (a.danger ? DANGER_XP : 0));
  const word = lesson ? '' : thin(st, a.size);
  st.hunt = { phase: 'dress', kill: kill.id, lesson, last,
    text: `${how} You have ${an(id)}.${score ? ` Trophy score ${score}.` : ''}${first ? ' It\'s a new one for your hunting journal.' : ''} ${xp} experience.${word}` };
  return true;
}

export const killsHere = (st) => st.travel ? [] : st.kills.filter(k => k.place === st.location && now() < k.expires);
export function backToKill(st, id) {
  if (!killsHere(st).some(k => k.id === id) || (st.hunt && st.hunt.phase === 'fight')) return false;
  st.hunt = { phase: 'dress', kill: id, text: 'You come back to your kill.' };
  return true;
}
export const currentKill = (st) => st.hunt && st.hunt.phase === 'dress' ? st.kills.find(k => k.id === st.hunt.kill) || null : null;
export const needsKnife = (st, k) => ANIMALS[k.animal].size !== 'small' && !G.has(st, 'skinning_knife') && !learning(st);
// Pack spaces for part of a kill: all, hide, meat or trophy.
export function spaceFor(k, what) {
  const a = ANIMALS[k.animal];
  return (what !== 'meat' && what !== 'trophy' && k.hide ? a.hide[1] : 0) + (what === 'meat' || what === 'all' ? k.meat : 0) + (what === 'trophy' || what === 'all' ? (k.trophy ? TROPHY_SPACE : 0) : 0);
}

export function dress(st, what) {
  const k = currentKill(st);
  if (!k || needsKnife(st, k)) return false;
  const a = ANIMALS[k.animal];
  if (k.q === null) {
    const s = sk(st, 'field_dressing') + rnd(-0.25, 0.35);
    k.q = learning(st) ? 1 : s < 0.15 ? 0 : s < 0.5 ? 1 : s < 0.9 ? 2 : 3;
    G.useSkill(st, 'field_dressing');
  }
  const word = QUALITY[k.q][0].toLowerCase(), got = [];
  if (what !== 'meat' && what !== 'trophy' && k.hide && G.stow(st, `hide_${k.animal}_${k.q}`, 1)) { k.hide = false; got.push(`${word === 'poor' ? 'a poor' : `a ${word}`} hide`); }
  if ((what === 'trophy' || what === 'all') && k.trophy && G.room(st) >= TROPHY_SPACE) { st.trophies.push({ animal: k.animal, score: k.trophy, home: false }); k.trophy = 0; got.push('the trophy'); }
  if ((what === 'meat' || what === 'all') && k.meat) { const n = G.stow(st, `meat_${k.animal}_${k.q}`, k.meat); if (n) { k.meat -= n; got.push(`${n} ${word} meat`); } }
  const list = got.length > 1 ? `${got.slice(0, -1).join(', ')} and ${got[got.length - 1]}` : got[0];
  if (!k.hide && !k.meat && !k.trophy) {
    st.kills = st.kills.filter(x => x !== k);
    endKill(st, `You take ${list}.`);
  } else st.hunt.text = got.length ? `You take ${list}. The rest is still here.` : 'You don\'t have room for that.';
  return true;
}
export function leaveKill(st) {
  if (!currentKill(st)) return false;
  endKill(st, 'You leave the rest where it lies.');
  return true;
}
function endKill(st, text) {
  if (learning(st)) {
    st.flags.huntLesson = true;
    st.kills = st.kills.filter(k => k.id !== st.hunt.kill);
    st.hunt = { phase: 'idle', done: true, text: `${text} Jory takes back his bow. "You'll do. I sell bows, arrows and skinning knives right here. You'll need all three."` };
  } else st.hunt = idle(st, text);
}

// ───────── Jory's lesson ─────────
export const canLearn = (st) => !st.flags.huntLesson && !st.travel && (PLACES[st.location].people || []).includes('jory');
export function startLesson(st) {
  if (!canLearn(st)) return false;
  st.hunt = { phase: 'idle', lesson: true, text: 'Jory lends you a bow and leads you into the trees behind the trading post.' };
  return true;
}

// ───────── Trophies ─────────
export const trophyName = (t) => `${ANIMALS[t.animal].name} trophy, score ${t.score}`;
export const trophyPrice = (st, t) => Math.floor((10 + (ANIMALS[t.animal].trophy - 10) * (t.score / 100) ** 1.5) * (1 + 0.2 * sk(st, 'haggling')));
export function hangTrophy(st, i) {
  const t = st.trophies[i];
  if (!t || t.home || !G.isHome(st) || !st.home.tent) return null;
  t.home = true;
  return t;
}
export function takeTrophy(st, i) {
  const t = st.trophies[i];
  if (!t || !t.home || !G.isHome(st)) return null;
  if (G.room(st) < TROPHY_SPACE) { G.say(st, G.FULL); return null; }
  t.home = false;
  return t;
}
export function sellTrophy(st, i) {
  const t = st.trophies[i];
  if (!t || t.home) return 0;
  const got = trophyPrice(st, t);
  st.trophies.splice(i, 1);
  st.silver += got;
  G.useSkill(st, 'haggling');
  return got;
}

// ───────── Snares ─────────
const snareGame = (st) => Object.keys(ANIMALS).find(id => ANIMALS[id].snare && ANIMALS[id].regions.includes(G.regionOf(st.location)));
export const snareHere = (st) => st.travel ? null : st.snares.find(s => s.place === st.location) || null;
export const canSnare = (st) => gameHere(st) && !!snareGame(st) && !snareHere(st) && G.has(st, 'snare_wire');
export function setSnare(st) {
  if (!canSnare(st)) return '';
  if (st.snares.length >= MAX_SNARES) return `You already have ${MAX_SNARES} snares set.`;
  G.addItem(st.pack, 'snare_wire', -1);
  st.snares.push({ place: st.location, t: now() });
  return 'You set a snare. Come back in about half an hour.';
}
export const snareReady = (s) => now() - s.t >= gameMinToMs(SNARE_MIN);
export function checkSnare(st) {
  const s = snareHere(st);
  if (!s) return '';
  if (!snareReady(s)) return 'Nothing in the snare yet.';
  const id = snareGame(st), a = ANIMALS[id];
  if (G.room(st) < a.hide[1] + a.meat[0] + 1) return `You need room for ${a.hide[1] + a.meat[0] + 1} items to check your snare.`;
  st.snares = st.snares.filter(x => x !== s);
  const kept = roll(0.75);
  if (kept) G.addItem(st.pack, 'snare_wire');
  const wire = kept ? ' You take back the wire.' : ' The wire is ruined.';
  if (!roll(0.85 * Math.sqrt(wild(st)) + 0.1 * sk(st, 'tracking'))) return `The snare is empty.${wire}`;
  const j = st.hunted[id];
  st.hunted[id] = { n: (j ? j.n : 0) + 1, best: 0 };
  G.addItem(st.pack, `hide_${id}_1`); G.addItem(st.pack, `meat_${id}_1`, a.meat[0]);
  G.gainXp(st, 8);
  return `You've snared ${an(id)}.${wire}${j ? '' : ' It\'s a new one for your hunting journal.'}${thin(st, 'small')}`;
}
