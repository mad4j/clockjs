// Immutable list of labelled calendar dates ('YYYY-MM-DD'); `mainId` is the highlighted one.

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
export function addDate(state, { id, label, date }) {
  const item = { id, label: label.trim(), date };
  return isItem(item) ? withMain([...state.items, item], state.mainId) : state;
}

export const removeDate = (state, id) => withMain(state.items.filter((item) => item.id !== id), state.mainId);

export const setMain = (state, id) => withMain(state.items, id);

export function restoreDates(raw) {
  return withMain(Array.isArray(raw?.items) ? raw.items.filter(isItem) : [], raw?.mainId);
}

/** Calendar days from `today` to `date`: negative when `date` is in the past. */
export const daysBetween = (today, date) => (Date.parse(date) - Date.parse(today)) / 86_400_000;

/** Upcoming dates first (nearest first), then past ones (most recent first). */
export function sortByProximity(items, today) {
  return [...items].sort((a, b) => {
    const x = daysBetween(today, a.date);
    const y = daysBetween(today, b.date);
    return (x < 0) - (y < 0) || Math.abs(x) - Math.abs(y);
  });
}

export function describeDays(days) {
  if (days === 0) return 'È oggi';
  const one = Math.abs(days) === 1;
  const unit = one ? 'giorno' : 'giorni';
  if (days > 0) return `${unit} ${one ? 'rimanente' : 'rimanenti'}`;
  return `${unit} ${one ? 'passato' : 'passati'}`;
}
