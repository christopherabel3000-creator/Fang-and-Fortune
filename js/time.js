// The world clock is tied to real time and is the same for every player.
// 1 game minute = 2.5 real seconds, so a day takes 1 real hour and a season three and a half real days.

// The clock ran at half this speed until Dec 18 2026, 6 PM Eastern. This start date keeps the calendar where it was then.
export const EPOCH = Date.UTC(2026, 11, 16, 14, 0, 0);
export const REAL_MS_PER_GAME_MIN = 2500;
export const DAY_MIN = 1440;
export const SEASON_DAYS = 84;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const now = () => Date.now();
export const gameMinutes = (t = now()) => (t - EPOCH) / REAL_MS_PER_GAME_MIN;
export const gameMinToMs = (m) => m * REAL_MS_PER_GAME_MIN;

export function calendar(t = now()) {
  const gm = Math.max(0, gameMinutes(t));
  const dayIndex = Math.floor(gm / DAY_MIN);
  const minOfDay = gm - dayIndex * DAY_MIN;
  const hour = Math.floor(minOfDay / 60);
  const minute = Math.floor(minOfDay % 60);
  const seasonIndex = Math.floor(dayIndex / SEASON_DAYS) % 4;
  return {
    dayIndex, hour, minute,
    season: SEASONS[seasonIndex], seasonIndex,
    dayOfSeason: (dayIndex % SEASON_DAYS) + 1,
    year: Math.floor(dayIndex / (SEASON_DAYS * 4)) + 1,
    part: partOfDay(hour),
    isNight: hour < 5 || hour >= 20,
  };
}

export function partOfDay(h) {
  if (h < 5) return 'Night';
  if (h < 7) return 'Dawn';
  if (h < 12) return 'Morning';
  if (h < 14) return 'Midday';
  if (h < 18) return 'Afternoon';
  if (h < 20) return 'Dusk';
  if (h < 23) return 'Evening';
  return 'Night';
}

export function clockText(c) {
  const h12 = ((c.hour + 11) % 12) + 1;
  const ampm = c.hour < 12 ? 'AM' : 'PM';
  return `${h12}:${String(c.minute).padStart(2, '0')} ${ampm}`;
}

export function dateText(c = calendar()) {
  return `${c.part}, ${clockText(c)}, day ${c.dayOfSeason} of ${c.season}, year ${c.year}`;
}

// Game minutes as words: "8 minutes", "2 hours 10 minutes".
export function durationText(min) {
  min = Math.round(min);
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'}`;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h} hour${h === 1 ? '' : 's'}${m ? ` ${m} minute${m === 1 ? '' : 's'}` : ''}`;
}

// Real seconds as words, for "about 40 seconds" style hints.
export function realText(ms) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`;
  const m = Math.round(s / 60), h = Math.round(m / 60);
  if (m >= 90) return `${h} hours`;
  return `${m} minute${m === 1 ? '' : 's'}`;
}

// Money: silver total shown as gold and silver.
export function moneyText(silver) {
  const g = Math.floor(silver / 100), s = silver % 100;
  if (g && s) return `${g} gold ${s} silver`;
  if (g) return `${g} gold`;
  return `${s} silver`;
}
