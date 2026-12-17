// Notice board jobs. They are worked out from the town and the day, so they're the same for everyone.
import { PLACES, ROUTES, TOWNS } from './data/world.js';
import { calendar } from './time.js';
import { hash } from './weather.js';

const WATER = ['river', 'lake', 'coast'];
const cache = {};
// Game minutes from one place to every other, over land or over the given kinds of water.
export function distances(from, water = null) {
  const key = `${from}|${water || ''}`;
  if (cache[key]) return cache[key];
  const d = { [from]: 0 };
  for (let changed = true; changed;) {
    changed = false;
    for (const [a, b, m, kind] of ROUTES) {
      if (water ? !water.includes(kind) : WATER.includes(kind)) continue;
      for (const [x, y] of [[a, b], [b, a]]) {
        if (d[x] !== undefined && (d[y] === undefined || d[y] > d[x] + m)) { d[y] = d[x] + m; changed = true; }
      }
    }
  }
  return cache[key] = d;
}
export function nearest(from, ids, water = null) {
  const d = distances(from, water);
  return ids.filter(id => d[id] !== undefined).sort((a, b) => d[a] - d[b])[0] || null;
}

const storeOf = (town) => Object.keys(PLACES).find(id => PLACES[id].town === town && (PLACES[id].services || []).includes('store'));

export function boardJobs(town) {
  const day = calendar().dayIndex;
  const board = Object.keys(PLACES).find(id => PLACES[id].town === town && (PLACES[id].services || []).includes('board'));
  const d = distances(board);
  const roll = (slot, list) => list[Math.floor(hash(`job:${town}:${day}:${slot}`) * list.length)];
  const wild = Object.keys(PLACES).filter(id => !PLACES[id].town && !PLACES[id].plot && PLACES[id].region === TOWNS[town].region && d[id] && id !== 'tw_bear_hollow');
  const towns = Object.keys(TOWNS).filter(t => t !== town).map(storeOf).sort((a, b) => d[a] - d[b]);
  const picks = [roll(0, wild), roll(1, towns.slice(0, 2)), roll(2, towns.slice(2))];
  return picks.map((to, i) => ({
    id: `${town}:${day}:${i}`, to, from: board,
    pay: Math.max(5, Math.min(25, Math.round(5 + d[to] / 18))),
    xp: Math.max(15, Math.round(d[to] * 0.8)),
  }));
}
