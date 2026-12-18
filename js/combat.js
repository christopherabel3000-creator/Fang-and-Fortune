// Combat rules: turns, ambushes, bandit camps, bounties, legendary beasts and Garrick's lesson.
import { PLACES, TOWNS } from './data/world.js';
import { ANIMALS } from './data/game.js';
import { HAND, ARMOR, SHIELDS, SHOTS, CURES, FOES, GANGS, CAMPS, CAMP_LOOT, CAMP_SLOTS, CAMP_RETURN_MS, AMBUSH, AMBUSH_ELSEWHERE, AMBUSH_FROM_LEVEL, AMBUSH_REST_MS,
  BOUNTY_TIERS, OUTLAWS, CRIMES, MOVES, BEAST_FIGHT, BEASTS, BEAST_XP, PALE } from './data/combat.js';
import { now, calendar, EPOCH } from './time.js';
import { weatherAt, hash } from './weather.js';
import { distances } from './jobs.js';
import * as G from './game.js';
import * as H from './hunting.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const roll = (p) => Math.random() < p;
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
const pickFrom = (pairs) => {
  let r = Math.random() * pairs.reduce((n, p) => n + p[1], 0);
  for (const [k, w] of pairs) if ((r -= w) < 0) return k;
  return pairs[pairs.length - 1][0];
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const sk = (st, id) => G.skill(st, id) / 100;

// ───────── What you fight with ─────────
const worth = (k) => HAND[k].quick[1] + HAND[k].heavy[1];
export const handsOf = (st) => Object.keys(HAND).filter(k => G.has(st, k));
// What's in your hand: your choice if you still carry it, otherwise the best you have.
export function handOf(st) {
  if (st.fight && st.fight.why === 'spar') return 'short_sword';
  const mine = handsOf(st);
  return mine.includes(st.gear.hand) ? st.gear.hand : mine.sort((a, b) => worth(b) - worth(a))[0] || 'fists';
}
export const shieldOf = (st) => HAND[handOf(st)].hands === 2 ? null : st.gear.shield;
export function holdWeapon(st, k) {
  if (!HAND[k] || !G.has(st, k)) return false;
  st.gear.hand = k;
  return true;
}
// Puts on armor or a shield from your pack. What you had on goes back in the pack.
export function wear(st, k) {
  const slot = ARMOR[k] ? 'armor' : SHIELDS[k] ? 'shield' : null;
  if (!slot || !G.has(st, k)) return false;
  G.addItem(st.pack, k, -1);
  if (st.gear[slot]) G.addItem(st.pack, st.gear[slot]);
  st.gear[slot] = k;
  return true;
}
export function takeOff(st, slot) {
  const k = st.gear[slot];
  if (!['armor', 'shield'].includes(slot) || !k) return null;
  if (!G.room(st)) { G.say(st, G.FULL); return null; }
  G.addItem(st.pack, k);
  st.gear[slot] = null;
  return k;
}
export const noise = (st) => st.gear.armor ? ARMOR[st.gear.armor].noise : 1;

// Everything about you that matters in a fight, as plain numbers.
function fighter(st) {
  const a = st.gear.armor ? ARMOR[st.gear.armor] : null, w = HAND[handOf(st)], shield = shieldOf(st);
  return { hp: st.health, max: G.healthMax(st), w, melee: sk(st, 'melee'), defense: sk(st, 'defense'), soak: a ? a.soak : 0, nimble: a ? a.dodge : 0, shield: shield ? SHIELDS[shield] : 0 };
}

// ───────── Enemies ─────────
const LOOKS = ['tall', 'scarred', 'bearded', 'young', 'one-eyed', 'ragged', 'broad'];
function person(key, extra = {}) {
  const f = FOES[key];
  return { key, name: `the ${f.name}`, hp: f.hp, max: f.hp, quick: f.quick, heavy: f.heavy, soak: f.soak, gun: f.gun, moves: 'person', human: true, intent: 'closing', ...extra };
}
function gang(keys) {
  const looks = [...LOOKS].sort(() => Math.random() - 0.5);
  return keys.map((k, i) => person(k, keys.length > 1 ? { name: `the ${looks[i]} ${FOES[k].name}` } : {}));
}
function animal(id, wounded) {
  const b = BEAST_FIGHT[id], a = ANIMALS[id], hp = Math.round(b.hp * (wounded ? 0.6 : 1));
  return { key: id, name: `the ${a.name.toLowerCase()}`, hp, max: b.hp, quick: a.danger.map(x => x * 0.45), heavy: a.danger, soak: 0.05, gun: 0, moves: b.moves, wild: true, wounded, intent: 'closing' };
}
function beast(id) {
  const b = BEASTS[id];
  return { key: id, name: b.name.replace(/^The /, 'the '), hp: b.hp, max: b.hp, quick: b.quick, heavy: b.heavy, soak: b.soak, gun: 0, moves: b.moves, hidden: b.hidden, rage: b.rage, intent: 'closing' };
}
export const standing = (f) => f.foes.filter(x => x.hp > 0);
export const condition = (x) => { const s = x.hp / x.max; return s > 0.95 ? 'unhurt' : s > 0.6 ? 'hurt' : s > 0.3 ? 'badly hurt' : 'nearly beaten'; };
export const tiredWord = (f) => ['fresh', 'tired', 'spent'][tiredLevel(f)];
const tiredLevel = (f) => f.energy >= 4 ? 0 : f.energy >= 2 ? 1 : 2;

function nextIntents(f) {
  let attacking = 0;
  for (const x of standing(f)) {
    const was = x.intent;
    if (x.opened) { x.intent = 'open'; x.opened = false; } else {
      const rage = x.rage && x.hp < x.max * 0.4;
      x.intent = pickFrom([['heavy', rage ? 5 : 3], ['quick', 4], ['guard', was === 'guard' || rage ? 0.4 : 2]]);
      if (x.gun && !x.fired && roll(x.gun)) x.intent = 'aim';
      if (attacking && x.intent !== 'guard' && roll(0.55)) x.intent = 'wait';
    }
    if (['heavy', 'quick', 'aim'].includes(x.intent)) attacking++;
    x.unsure = !!x.hidden && x.intent !== 'open' && roll(x.hidden);
    x.says = oneOf(MOVES[x.moves][x.intent] || MOVES.person[x.intent]);
  }
}
const intentText = (f) => standing(f).map(x => x.unsure ? `You can't tell what ${x.name} will do.` : `${cap(x.name)} ${x.says}.`).join(' ');

// ───────── One turn ─────────
// p is you, f is the fight. act: quick, heavy, block, dodge, shoot, cure or retreat. Returns what to say.
function turn(p, f, act, extra = {}) {
  const out = [], tired = tiredLevel(f), tough = [1, 0.85, 0.65][tired];
  let x = f.foes[f.target];
  if (!x || x.hp <= 0) { f.target = f.foes.findIndex(y => y.hp > 0); x = f.foes[f.target]; }
  const harm = (y, n) => { const d = Math.max(1, Math.round(n)); y.hp = Math.max(0, y.hp - d); return d; };
  let stopped = null;

  if (act === 'quick' || act === 'heavy') {
    const open = x.intent;
    const mod = act === 'quick' ? { guard: 0.3, open: 1.2, closing: 0.6 }[open] || 1 : { guard: 1.1, open: 1.5, closing: 0.5, quick: 0.9 }[open] || 1;
    const reach = open === 'closing' && p.w.reach ? 2.4 : 1;
    const d = harm(x, rnd(...p.w[act]) * (0.8 + 0.7 * p.melee) * tough * (p.w.pierce ? 1 : 1 - x.soak) * mod * reach);
    out.push(open === 'guard' ? (act === 'quick' ? `Your strike glances off ${x.name}'s guard for ${d}.` : `You break through ${x.name}'s guard for ${d}.`) :
      open === 'closing' && p.w.reach ? `You meet ${x.name} with your ${p.w.name} for ${d}.` : `You hit ${x.name} for ${d}.`);
    if (act === 'heavy' && open === 'guard') x.opened = true;
    if (open === 'aim' && roll(act === 'heavy' ? 0.65 : 0.5)) { stopped = x; out.push('The shot goes wide.'); x.fired = true; }
    f.energy -= act === 'heavy' ? 2 : 0;
  }
  if (act === 'shoot') {
    if (extra.dud) out.push('Wet powder. It doesn\'t fire.');
    else if (roll(0.72 + 0.25 * extra.skill + (x.intent === 'closing' ? 0.1 : 0))) {
      const d = harm(x, rnd(...SHOTS[extra.gun]) * (0.8 + 0.4 * extra.skill) * (1 - x.soak / 2));
      out.push(`You shoot ${x.name} for ${d}.`);
    } else out.push(`You shoot at ${x.name} and miss.`);
    f.energy++;
  }
  if (act === 'cure') { const n = Math.ceil(Math.min(p.max - p.hp, extra.heals)); p.hp += n; out.push(`You recover ${n} health.`); f.energy++; }

  // People may give up and animals may run once they're badly hurt.
  for (const y of f.foes) {
    if (y.done || (y.hp > 0 && y.hp > y.max * 0.28)) continue;
    if (y.hp > 0) {
      if (y.outlaw && roll(0.5)) { y.done = 'alive'; y.hp = 0; out.push(`${cap(y.name)} drops the weapon and gives up.`); }
      else if (y.human && !y.outlaw && !y.spar && roll(0.35)) { y.done = 'ran'; y.hp = 0; out.push(`${cap(y.name)} has had enough, and runs.`); }
      else if (y.wild && roll(0.2)) { y.done = 'ran'; y.hp = 0; out.push(`${cap(y.name)} turns and runs.`); }
    } else { y.done = 'down'; out.push(y.spar ? `${cap(y.name)} steps back, laughing.` : `${cap(y.name)} goes down.`); }
  }

  let hurt = 0;
  for (const y of standing(f)) {
    if (y === stopped || !['heavy', 'quick', 'aim'].includes(y.intent)) continue;
    const kind = y.intent;
    if (kind === 'aim') y.fired = true;
    let d = kind === 'aim' ? rnd(24, 36) : rnd(...y[kind]);
    if (act === 'block') {
      if (kind === 'quick' && roll(0.68 + 0.2 * p.defense + p.shield)) { out.push(`You block ${y.name}.`); if (roll(0.4 + 0.3 * p.defense)) y.opened = true; f.good = true; continue; }
      d *= kind === 'quick' ? 0.5 : kind === 'heavy' ? 0.62 - 0.2 * p.defense - p.shield : p.shield ? 0.55 : 0.85;
    } else if (act === 'dodge') {
      const c = { heavy: 0.8 + 0.16 * p.defense, quick: 0.45 + 0.2 * p.defense, aim: 0.6 + 0.2 * p.defense }[kind] + p.nimble - [0, 0.1, 0.25][tired];
      if (roll(Math.min(0.97, c))) { out.push(kind === 'aim' ? `You throw yourself aside as ${y.name} fires.` : `You dodge ${y.name}.`); if (kind === 'heavy' && roll(0.8)) y.opened = true; f.good = true; continue; }
    } else {
      if (!roll(kind === 'heavy' ? 0.92 : kind === 'quick' ? 0.85 : 0.7)) { out.push(`${cap(y.name)} misses.`); continue; }
      if (act === 'heavy') d *= 1.2;
    }
    d = Math.max(1, Math.round(d * (1 - p.soak)));
    p.hp = Math.max(0, p.hp - d);
    hurt += d;
    out.push(kind === 'aim' ? `${cap(y.name)} shoots you for ${d}.` : `${cap(y.name)} hits you for ${d}.`);
  }
  if (act === 'dodge') f.energy--;
  if (act === 'block') f.energy += 2;
  f.energy = Math.max(0, Math.min(6, f.energy));
  f.turn++;
  f.hurt = hurt;
  if (standing(f).length && p.hp > 0) nextIntents(f);
  return out;
}

// The right answer to what an enemy is doing, used to judge the odds.
export function answer(f) {
  const x = standing(f).find(y => y.intent === 'heavy') || f.foes[f.target] || standing(f)[0], i = x.unsure ? 'quick' : x.intent, worn = tiredLevel(f) === 2;
  return i === 'heavy' ? 'dodge' : i === 'quick' ? 'block' : i === 'aim' ? 'dodge' : worn ? 'block' : i === 'guard' || i === 'open' ? 'heavy' : 'quick';
}
// How a fight looks: plays it out quickly many times, as someone who reads their enemy right most of the time.
export function oddsWord(st, foes) {
  let wins = 0, left = 0;
  for (let i = 0; i < 60; i++) {
    const p = fighter(st), f = { foes: JSON.parse(JSON.stringify(foes)), target: 0, energy: 6, turn: 0 };
    for (let n = 0; n < 80 && p.hp > 0 && standing(f).length; n++) turn(p, f, roll(0.7) ? answer(f) : oneOf(['quick', 'heavy', 'block']));
    if (p.hp > 0) { wins++; left += p.hp / p.max; }
  }
  const w = wins / 60, l = wins ? left / wins : 0;
  return w > 0.96 && l > 0.6 ? 'easy' : w > 0.8 ? 'even' : w > 0.4 ? 'hard' : 'deadly';
}

// ───────── Starting a fight ─────────
function meet(st, why, foes, text, o = {}) {
  st.fight = { phase: 'meet', why, foes, target: 0, energy: 6, turn: 0, used: [], odds: oddsWord(st, foes), ...o };
  st.fight.text = `${text} It looks ${st.fight.odds}.`;
}
// intent: 'closing' if they have to come to you, 'open' if you surprised them, or null if they strike at once.
function begin(st, text, intent) {
  const f = st.fight;
  f.phase = 'fight';
  if (intent) for (const x of f.foes) { x.intent = intent; x.says = oneOf(MOVES[x.moves][intent]); x.unsure = false; }
  else nextIntents(f);
  f.text = `${text ? `${text} ` : ''}${intentText(f)}`;
}
export function animalFight(st, id, wounded, text) {
  const foes = [animal(id, wounded)];
  st.fight = { phase: 'meet', why: 'animal', foes, target: 0, energy: 6, turn: 0, used: [], odds: oddsWord(st, foes) };
  begin(st, `${text} This looks ${st.fight.odds}.`, 'closing');
}

// What you can shoot with right now: guns once each, and your bow every turn.
export function shotsNow(st) {
  const f = st.fight;
  if (!f || f.phase !== 'fight' || f.why === 'spar') return [];
  return Object.keys(SHOTS).filter(k => G.has(st, k) && st.ammo[k.includes('bow') ? 'arrow' : 'shot'] > 0 && !f.used.includes(k))
    .sort((a, b) => SHOTS[b][1] - SHOTS[a][1]).filter((k, i, all) => !k.includes('bow') || all.findIndex(z => z.includes('bow')) === i);
}
export const curesNow = (st) => Object.keys(CURES).filter(k => G.has(st, k));
export function aimAt(st, i) {
  const f = st.fight;
  if (!f || f.phase !== 'fight' || !f.foes[i] || f.foes[i].hp <= 0) return false;
  f.target = i;
  f.said = `You turn to ${f.foes[i].name}.`;
  return true;
}

// Takes a turn. Returns 'died' if it kills you.
export function fight(st, act, arg) {
  const f = st.fight;
  if (!f || f.phase !== 'fight') return false;
  f.said = null; f.good = false;
  const extra = {}, p = fighter(st), before = tiredWord(f);
  if (act === 'heavy' && tiredLevel(f) === 2) { f.said = 'You\'re too spent for a heavy strike. Block to get your breath back.'; return true; }
  if (act === 'shoot') {
    if (!shotsNow(st).includes(arg)) return false;
    const bow = arg.includes('bow');
    Object.assign(extra, { gun: arg, skill: sk(st, bow ? 'archery' : 'firearms'), dud: !bow && ['rain', 'storm'].includes(weatherAt(G.regionOf(st.location))) && roll(0.25) });
    if (!bow || roll(0.4)) G.addItem(st.ammo, bow ? 'arrow' : 'shot', -1);
    if (!bow) f.used.push(arg);
    G.useSkill(st, bow ? 'archery' : 'firearms');
  } else if (act === 'cure') {
    if (!curesNow(st).includes(arg)) return false;
    if (!G.hurt(st)) { f.said = 'You\'re at full health.'; return true; }
    extra.heals = CURES[arg];
    G.addItem(st.pack, arg, -1);
  } else if (act === 'retreat') {
    if (f.why === 'spar') { st.fight = null; return true; }
    const easy = standing(f).some(x => ['open', 'closing'].includes(x.intent));
    if (roll(0.4 + (easy ? 0.2 : 0) + (G.withYou(st, 'horse') ? 0.25 : 0) + (f.foes[0].wild && !f.foes[0].wounded ? 0.15 : 0) - (tiredLevel(f) === 2 ? 0.15 : 0))) return away(st, 'You get away.');
  } else if (!['quick', 'heavy', 'block', 'dodge'].includes(act)) return false;

  const lines = turn(p, f, act, extra);
  if (act === 'retreat') lines.unshift('You can\'t get away.');
  if (f.why !== 'spar') st.health = p.hp;
  if (act === 'quick' || act === 'heavy') G.useSkill(st, 'melee');
  if (f.good) G.useSkill(st, 'defense');
  if (st.health <= 0) { G.die(st, (standing(f)[0] || f.foes[0]).name.replace(/^the /, '')); return 'died'; }
  if (!standing(f).length) return won(st, lines.join(' '));
  const now2 = tiredWord(f);
  if (f.hurt && f.why !== 'spar') lines.push(`You have ${Math.ceil(st.health)} health.`);
  if (f.hurt && f.why === 'spar') lines.push('It\'s only practice, so you\'re fine.');
  if (now2 !== before && now2 !== 'fresh') lines.push(`You're ${now2}.`);
  f.text = `${lines.join(' ')} ${intentText(f)}`;
  return true;
}

function over(st, text) { st.fight = { phase: 'over', why: st.fight.why, text }; return true; }
function away(st, text) {
  if (st.fight.why === 'animal') { st.fight = null; H.fightOver(st, false, text); return true; }
  return over(st, text);
}

function won(st, said) {
  const f = st.fight, xp = (n) => G.gainXp(st, n);
  if (f.why === 'animal') {
    st.fight = null;
    H.fightOver(st, f.foes[0].done === 'down', said);
    return true;
  }
  if (f.why === 'spar') {
    st.flags.fightLesson = true;
    return over(st, `${said} "That'll do," says Garrick. "Hester sells blades, and a coat worth wearing. Buy a bandage or two while you're there."`);
  }
  if (f.why === 'beast') {
    const b = BEASTS[f.id];
    st.beasts[f.id] = { t: now() };
    return over(st, `${said} You've beaten ${f.foes[0].name}. You take a trophy, and you keep ${b.relic[0].replace(/^The /, 'the ')}. ${xp(BEAST_XP)} experience.`);
  }
  let silver = 0, gain = 0;
  for (const x of f.foes) { const k = FOES[x.key]; gain += x.done === 'ran' ? k.xp * 0.7 : k.xp; if (x.done !== 'alive') silver += Math.round(rnd(...k.silver)); }
  let more = '';
  if (f.why === 'camp') {
    silver += Math.round(rnd(...CAMP_LOOT[f.region]));
    const found = [['bandage', 1 + Math.floor(rnd(0, 2.5))]];
    if (roll(0.4)) found.push(['tonic', 1]);
    if (roll(0.15)) found.push([oneOf(['hatchet', 'spear', 'padded_coat', 'pistol', 'wooden_shield']), 1]);
    const got = found.map(([k, n]) => [k, G.stow(st, k, n)]).filter(z => z[1]).map(([k, n]) => `${n > 1 ? `${n} ${k}s` : `a ${k.replace(/_/g, ' ')}`}`);
    if (got.length) more = ` In their chest you also find ${got.length > 1 ? `${got.slice(0, -1).join(', ')} and ${got[got.length - 1]}` : got[0]}.`;
    const s = st.campSlots[f.slot] || { n: 0 };
    st.campSlots[f.slot] = { n: s.n + 1, until: now() + CAMP_RETURN_MS };
  }
  if (f.why === 'bounty') {
    const b = st.bounties.find(z => z.id === f.id), alive = f.foes[0].done === 'alive';
    st.bounties = st.bounties.filter(z => z.id !== f.id);
    const pay = Math.round(b.pay * (alive ? 1.5 : 1));
    st.caught.push({ name: b.name, pay, alive });
    more = ` ${alive ? `You have ${b.name} alive.` : `You have proof that ${b.name} is dead.`} Any town's notice board will pay you ${pay} silver.`;
  }
  st.silver += silver;
  return over(st, `${said} ${silver ? `You find ${silver} silver.` : ''}${more} ${xp(gain)} experience.`.replace(/ +/g, ' '));
}

// Closes a fight that's over, or one you haven't started. Returns false if you can't walk away.
export function leaveFight(st) {
  const f = st.fight;
  if (f && (f.phase === 'fight' ? f.why !== 'spar' : f.phase === 'meet' && f.why === 'ambush')) return false;
  st.fight = null;
  return true;
}

// ───────── Meeting someone: your first choice ─────────
export const payoff = (st) => Math.ceil(st.silver / 4);
export function approach(st, how) {
  const f = st.fight;
  if (!f || f.phase !== 'meet') return false;
  if (how === 'fight') { begin(st, '', 'closing'); return true; }
  if (f.why === 'ambush') {
    if (how === 'pay' && st.silver >= 4) { const n = payoff(st); st.silver -= n; return over(st, `You hand over ${n} silver. They count it, and let you pass.`); }
    if (how === 'run') {
      if (roll({ horse: 0.8, carriage: 0.25 }[st.travel && st.travel.kind] || 0.45)) return over(st, 'You break away before they can stop you.');
      begin(st, 'They cut you off.', null);
      return true;
    }
    return false;
  }
  if (how === 'sneak') {
    const ok = roll((0.3 + 0.6 * sk(st, 'stalking')) / noise(st));
    G.useSkill(st, 'stalking');
    if (ok) begin(st, 'You get close without a sound, and strike first.', 'open'); else begin(st, 'You\'re seen.', null);
    return true;
  }
  return false;
}

// ───────── Ambushes ─────────
// Decides, as you set off, whether someone is waiting on the road.
export function planAmbush(st) {
  const tr = st.travel;
  if (!tr || !tr.own || tr.street || tr.kind === 'boat' || st.level < AMBUSH_FROM_LEVEL || now() - (st.lastAmbush || 0) < AMBUSH_REST_MS) return;
  if (PLACES[tr.from].plot || PLACES[tr.to].plot) return;
  const r = G.regionOf(tr.to), from = G.regionOf(tr.from);
  if (r === 'greenvale' || from === 'greenvale') return;
  if (roll((AMBUSH[r] ?? AMBUSH_ELSEWHERE) * (calendar().isNight ? 2 : 1))) tr.ambushAt = tr.start + (tr.end - tr.start) * rnd(0.25, 0.75);
}

// Called every second. Returns 'ambush', 'found', or ''.
export function fightTick(st, t) {
  const tr = st.travel, f = st.fight;
  if (f && f.hold && tr) { tr.start = t - f.hold.done; tr.end = t + f.hold.left; }   // the trip waits while you deal with them
  if (!f && tr && tr.ambushAt && t >= tr.ambushAt) {
    const done = tr.ambushAt - tr.start, left = tr.end - tr.ambushAt;
    delete tr.ambushAt;
    st.lastAmbush = t;
    const foes = gang(pickFrom(GANGS[G.regionOf(tr.to)]));
    meet(st, 'ambush', foes, `${foes.length > 1 ? `${cap(count(foes.length))} bandits step` : `${cap(a(FOES[foes[0].key].name))} steps`} out and ${foes.length > 1 ? 'block' : 'blocks'} your way. "Your silver, or your blood."`, { hold: { done, left } });
    tr.start = t - done; tr.end = t + left;
    return 'ambush';
  }
  if (f && f.phase === 'search' && t >= f.at) { found(st); return 'found'; }
  return '';
}
const a = (s) => `${/^[aeiou]/i.test(s) ? 'an' : 'a'} ${s}`;
const count = (n) => ['no', 'one', 'two', 'three'][n];

// ───────── Looking for someone ─────────
const search = (st, why, o, secs, text) => { st.fight = { phase: 'search', why, at: now() + rnd(...secs) * 1000, text, ...o }; return true; };
function found(st) {
  const f = st.fight, s = sk(st, 'tracking');
  G.useSkill(st, 'tracking');
  if (f.why === 'bounty') {
    const b = st.bounties.find(z => z.id === f.id);
    if (!b || !roll(0.6 + 0.37 * s)) return over(st, `You find no sign of ${b ? b.name : 'anyone'} this time. Keep looking.`);
    return meet(st, 'bounty', [person(BOUNTY_TIERS[b.tier][0], { name: b.name, outlaw: true, hp: Math.round(FOES[BOUNTY_TIERS[b.tier][0]].hp * 1.15), max: Math.round(FOES[BOUNTY_TIERS[b.tier][0]].hp * 1.15) })],
      `You find ${b.name}, wanted for ${b.crime}, sitting by a small fire.`, { id: f.id });
  }
  const b = BEASTS[f.id];
  if (!roll(0.5 + 0.45 * s)) return over(st, `You find huge tracks, but not ${b.name.replace(/^The /, 'the ')}. Keep looking.`);
  return meet(st, 'beast', [beast(f.id)], `There. ${b.name}.`, { id: f.id });
}

// ───────── Bandit camps ─────────
const campPlaces = (region) => Object.keys(PLACES).filter(id => { const p = PLACES[id]; return p.region === region && !p.town && !p.plot && !G.openWater(id) && !Object.values(BEASTS).some(b => b.place === id) && id !== 'tw_edge' && id !== 'bl_black_sink'; });
export function camps(st) {
  const used = [], out = [];
  CAMP_SLOTS.forEach((regions, slot) => {
    const s = st.campSlots[slot] || { n: 0, until: 0 };
    if (now() < (s.until || 0)) return;
    const region = regions[Math.floor(hash(`camp:${slot}:${s.n}:r`) * regions.length)], list = campPlaces(region).filter(id => !used.includes(id));
    const place = list[Math.floor(hash(`camp:${slot}:${s.n}:p`) * list.length)];
    used.push(place);
    out.push({ slot, region, place });
  });
  return out;
}
export const campHere = (st) => st.travel ? null : camps(st).find(c => c.place === st.location) || null;
export function raid(st) {
  const c = campHere(st);
  if (!c || st.fight) return false;
  const foes = gang(CAMPS[c.region]);
  meet(st, 'camp', foes, `You watch the bandit camp from cover. There are ${count(foes.length)} of them around the fire.`, { slot: c.slot, region: c.region });
  return true;
}

// ───────── Bounties ─────────
const BY_REGION = { greenvale: [0, 0, 1], thornwood: [0, 1], mirrorlakes: [0, 1], greyspine: [1, 2], stormcoast: [1, 2], whitereach: [2, 2, 3], brokenlands: [2, 3] };
export function wanted(st) {
  const town = PLACES[st.location].town;
  if (!town) return [];
  const day = Math.floor((now() - EPOCH) / 86400000), key = `bounty:${town}:${day}`, d = distances(st.location);
  const near = Object.keys(PLACES).filter(id => { const p = PLACES[id]; return !p.town && !p.plot && !G.openWater(id) && d[id] >= 10 && d[id] <= 170 && !Object.values(BEASTS).some(b => b.place === id); });
  const tiers = BY_REGION[TOWNS[town].region], out = [];
  for (let i = 0; i < (hash(`${key}:n`) < 0.5 ? 1 : 2); i++) {
    const h = (x) => hash(`${key}:${i}:${x}`), tier = tiers[Math.floor(h('tier') * tiers.length)], [, lo, hi] = BOUNTY_TIERS[tier];
    out.push({ id: `${town}:${day}:${i}`, name: OUTLAWS[(Object.keys(TOWNS).indexOf(town) * 2 + i + day * 3) % OUTLAWS.length], crime: CRIMES[Math.floor(h('crime') * CRIMES.length)], place: near[Math.floor(h('place') * near.length)], tier, pay: Math.round(lo + h('pay') * (hi - lo)) });
  }
  return out.filter(b => !st.bountiesTaken.includes(b.id));
}
export function takeBounty(st, id) {
  const b = wanted(st).find(x => x.id === id);
  if (!b) return null;
  st.bounties.push(b);
  st.bountiesTaken.push(id);
  if (st.bountiesTaken.length > 60) st.bountiesTaken.shift();
  return b;
}
export function dropBounty(st, id) {
  const n = st.bounties.length;
  st.bounties = st.bounties.filter(b => b.id !== id);
  return st.bounties.length < n;
}
export const bountiesHere = (st) => st.travel ? [] : st.bounties.filter(b => b.place === st.location);
export function lookForOutlaw(st, id) {
  const b = bountiesHere(st).find(x => x.id === id);
  return !!b && !st.fight && search(st, 'bounty', { id }, [10, 20], `You look for signs of ${b.name}.`);
}
export function collect(st) {
  const sum = st.caught.reduce((n, c) => n + c.pay, 0);
  if (!sum || !(PLACES[st.location].services || []).includes('board')) return 0;
  st.caught = [];
  st.silver += sum;
  return sum;
}

// ───────── Legendary beasts ─────────
export const beastHere = (st) => st.travel ? null : Object.keys(BEASTS).find(k => BEASTS[k].place === st.location && !st.beasts[k] && st.beastClues.includes(k)) || null;
export function lookForBeast(st) {
  const k = beastHere(st);
  return !!k && !st.fight && search(st, 'beast', { id: k }, [20, 40], `You search for ${BEASTS[k].name.replace(/^The /, 'the ')}.`);
}

// ───────── Garrick's lesson ─────────
export const canSpar = (st) => !st.flags.fightLesson && !st.travel && (PLACES[st.location].people || []).includes('garrick');
export function spar(st) {
  if (!canSpar(st)) return false;
  st.fight = { phase: 'meet', why: 'spar', foes: [{ key: 'spar', name: 'Garrick', hp: 60, max: 60, quick: [4, 7], heavy: [8, 12], soak: 0, gun: 0, moves: 'person', human: true, spar: true, intent: 'closing' }], target: 0, energy: 6, turn: 0, used: [] };
  begin(st, 'Garrick tosses you a wooden sword in the yard behind the inn.', 'closing');
  return true;
}

// ───────── Rumors and Brannoc's thanks ─────────
const beastOf = (region) => [...Object.keys(BEASTS).filter(k => BEASTS[k].region === region), ...(PALE.region === region ? ['pale'] : [])];
export const beastInfo = (k) => k === 'pale' ? PALE : BEASTS[k];
export const beastsIn = beastOf;
// Something about a legendary beast of this region, some of the time, until it's been dealt with.
export function hearBeast(st) {
  const list = beastOf(G.regionOf(st.location)).filter(k => !st.beasts[k]), fresh = list.filter(k => !st.beastClues.includes(k)), k = oneOf(fresh.length ? fresh : list);
  if (!k || !roll(fresh.length ? 0.5 : 0.15)) return '';
  if (!st.beastClues.includes(k)) st.beastClues.push(k);
  return `"${beastInfo(k).clue}"`;
}
export function brannocGift(st) {
  if (!st.beasts.debt || st.flags.brannocsBow) return '';
  if (!G.room(st)) return 'Brannoc looks at you, and at the hide. "Make some room in that pack and come back. There\'s something I want you to have."';
  st.flags.brannocsBow = true;
  G.addItem(st.pack, 'brannocs_bow');
  return 'Brannoc sees the old arrowhead in the hide and goes very still. "That\'s mine. I put that there." He goes into his hut and comes back with a long bundle of oilcloth. "Best bow I ever made. I can\'t draw it, and it\'s done enough waiting. Debt\'s paid." You have Brannoc\'s bow.';
}
