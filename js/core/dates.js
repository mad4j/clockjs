// Immutable list of labelled calendar dates ('YYYY-MM-DD'); `mainId` is the highlighted one.
// A `yearly` date recurs on the same month and day; its year only matters for the days elapsed.
// `manual` is set once the user arranges the list by hand.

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

const withMain = (items, mainId, manual) => ({
  items,
  mainId: items.some((item) => item.id === mainId) ? mainId : items[0]?.id ?? null,
  ...(manual && { manual: true }),
});

const toItem = ({
  id, label, date, yearly = false,
}) => ({
  id, label: label.trim(), date, yearly,
});

/** The first date added becomes the main one. Invalid entries are ignored. */
export function addDate(state, fields) {
  const item = toItem(fields);
  return isItem(item) ? withMain([...state.items, item], state.mainId, state.manual) : state;
}

/** Replaces the date with the same id, in place. Invalid changes are ignored. */
export function updateDate(state, fields) {
  const item = toItem(fields);
  if (!isItem(item)) return state;
  return { ...state, items: state.items.map((old) => (old.id === item.id ? item : old)) };
}

export const removeDate = (state, id) => withMain(
  state.items.filter((item) => item.id !== id),
  state.mainId,
  state.manual,
);

export const setMain = (state, id) => withMain(state.items, id, state.manual);

export function restoreDates(raw) {
  const items = Array.isArray(raw?.items) ? raw.items.filter(isItem) : [];
  return withMain(items, raw?.mainId, raw?.manual === true);
}

/** The dates other than the main one: by proximity until arranged by hand. */
export function listDates(state, today) {
  const others = state.items.filter((item) => item.id !== state.mainId);
  return state.manual ? others : sortByProximity(others, today);
}

/** Moves a listed date one place up (-1) or down (1), starting from the order shown. */
export function moveDate(state, id, step, today) {
  const list = listDates(state, today);
  const from = list.findIndex((item) => item.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= list.length) return state;
  [list[from], list[to]] = [list[to], list[from]];
  const main = state.items.filter((item) => item.id === state.mainId);
  return withMain([...main, ...list], state.mainId, true);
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

export function describeDays(days) {
  if (days === 0) return 'È oggi';
  const one = Math.abs(days) === 1;
  if (days > 0) return one ? 'rimanente' : 'rimanenti';
  return one ? 'trascorso' : 'trascorsi';
}
