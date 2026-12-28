// Immutable list of labelled calendar dates ('YYYY-MM-DD'); `mainId` is the highlighted one.
// A `yearly` date recurs on the same month and day; its year only matters for the days elapsed.

import { LOCALE } from './time.js';

export const initialDates = () => ({ items: [], mainId: null });

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  // The round trip rejects days such as February 30th.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

const isItem = (item) => typeof item?.id === 'string'
  && typeof item.label === 'string' && item.label.trim() !== ''
  && isDate(item.date);

const withMain = (items, mainId) => ({
  items,
  mainId: items.some((item) => item.id === mainId) ? mainId : items[0]?.id ?? null,
});

/** The first date added becomes the main one. Invalid entries are ignored. */
export function addDate(state, {
  id, label, date, yearly = false,
}) {
  const item = {
    id, label: label.trim(), date, yearly,
  };
  return isItem(item) ? withMain([...state.items, item], state.mainId) : state;
}

export const removeDate = (state, id) => withMain(state.items.filter((item) => item.id !== id), state.mainId);

export const setMain = (state, id) => withMain(state.items, id);

export function restoreDates(raw) {
  return withMain(Array.isArray(raw?.items) ? raw.items.filter(isItem) : [], raw?.mainId);
}

/** Calendar days from `today` to `date`: negative when `date` is in the past. */
export const daysBetween = (today, date) => (Date.parse(date) - Date.parse(today)) / 86_400_000;

/** The day to count to: yearly dates move to their next occurrence, today included. */
export function targetDate({ date, yearly }, today) {
  if (!yearly) return date;
  const occurrence = (year) => {
    const candidate = `${year}${date.slice(4)}`;
    // February 29th falls on the 28th in common years.
    return isDate(candidate) ? candidate : `${year}-02-28`;
  };
  const year = Number(today.slice(0, 4));
  const thisYear = occurrence(year);
  return thisYear >= today ? thisYear : occurrence(year + 1);
}

/** Upcoming dates first (nearest first), then past ones (most recent first). */
export function sortByProximity(items, today) {
  return [...items].sort((a, b) => {
    const x = daysBetween(today, targetDate(a, today));
    const y = daysBetween(today, targetDate(b, today));
    return (x < 0) - (y < 0) || Math.abs(x) - Math.abs(y);
  });
}

/** Days elapsed since the original day of a yearly date; 0 if not yearly or not yet passed. */
export function elapsedDays({ date, yearly }, today) {
  return yearly ? Math.max(0, daysBetween(date, today)) : 0;
}

// Italian locale omits the separator in four-digit numbers unless forced.
const daysFormat = new Intl.NumberFormat(LOCALE, { useGrouping: 'always' });

export const formatDays = (days) => daysFormat.format(Math.abs(days));

export function describeDays(days, { yearly = false } = {}) {
  if (days === 0) return 'È oggi';
  const one = Math.abs(days) === 1;
  const unit = one ? 'giorno' : 'giorni';
  if (yearly) return `${unit} alla prossima ricorrenza`;
  if (days > 0) return `${unit} ${one ? 'rimanente' : 'rimanenti'}`;
  return `${unit} ${one ? 'passato' : 'passati'}`;
}
