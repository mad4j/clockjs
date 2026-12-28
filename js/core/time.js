export const LOCALE = 'it-IT';

const CITY_NAMES = {
  'Europe/Rome': 'Roma',
  'Europe/London': 'Londra',
  'Europe/Paris': 'Parigi',
  'Europe/Berlin': 'Berlino',
  'Europe/Lisbon': 'Lisbona',
  'Europe/Athens': 'Atene',
  'Europe/Moscow': 'Mosca',
  'Europe/Zurich': 'Zurigo',
  'Europe/Brussels': 'Bruxelles',
  'Europe/Warsaw': 'Varsavia',
  'Europe/Prague': 'Praga',
  'Europe/Stockholm': 'Stoccolma',
  'Europe/Copenhagen': 'Copenaghen',
  'Africa/Cairo': 'Il Cairo',
  'Asia/Kolkata': 'Calcutta',
  'America/Mexico_City': 'Città del Messico',
  'America/Havana': "L'Avana",
  'America/Sao_Paulo': 'San Paolo',
};

const partsFormatters = new Map();

function partsFormatter(timeZone) {
  const key = timeZone ?? '';
  if (!partsFormatters.has(key)) {
    partsFormatters.set(key, new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    }));
  }
  return partsFormatters.get(key);
}

/** Wall-clock fields of `date` in `timeZone` (local zone when omitted). */
export function zonedParts(date, timeZone) {
  const parts = {};
  for (const { type, value } of partsFormatter(timeZone).formatToParts(date)) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return parts;
}

export const pad = (value) => String(value).padStart(2, '0');

export function clockText({ hour, minute, second }, { hour12 = false } = {}) {
  return {
    hours: pad(hour12 ? hour % 12 || 12 : hour),
    minutes: pad(minute),
    seconds: pad(second),
    period: hour12 ? (hour < 12 ? 'AM' : 'PM') : '',
  };
}

/** Calendar day of `date` in `timeZone` (local zone when omitted), as 'YYYY-MM-DD'. */
export function isoDay(date, timeZone) {
  const { year, month, day } = zonedParts(date, timeZone);
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function formatDate(date, timeZone) {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function asUtc(p) {
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** Difference in minutes between `timeZone` and `baseZone` at instant `date`. */
export function zoneDifference(date, timeZone, baseZone) {
  return Math.round((asUtc(zonedParts(date, timeZone)) - asUtc(zonedParts(date, baseZone))) / 60_000);
}

export function describeDifference(minutes) {
  if (minutes === 0) return 'Stessa ora';
  const sign = minutes > 0 ? '+' : '−';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return `${sign}${hours} h${rest ? ` ${rest} min` : ''}`;
}

export function describeDay(date, timeZone, baseZone) {
  const dayNumber = (zone) => {
    const { year, month, day } = zonedParts(date, zone);
    return Date.UTC(year, month - 1, day) / 86_400_000;
  };
  const delta = dayNumber(timeZone) - dayNumber(baseZone);
  if (delta === 0) return 'Oggi';
  return delta > 0 ? 'Domani' : 'Ieri';
}

export function cityName(timeZone) {
  return CITY_NAMES[timeZone] ?? timeZone.split('/').pop().replaceAll('_', ' ');
}

export function handAngles({ hour, minute, second }) {
  return {
    hour: (hour % 12) * 30 + minute * 0.5,
    minute: minute * 6 + second * 0.1,
    second: second * 6,
  };
}

/** Splits a duration for display. Countdowns round up so 0 means "expired". */
export function splitDuration(ms, { roundUp = false } = {}) {
  const safe = Math.max(0, ms);
  const totalSeconds = roundUp ? Math.ceil(safe / 1000) : Math.floor(safe / 1000);
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
    centis: Math.floor(safe / 10) % 100,
  };
}

export function formatDuration(ms, { centis = false, roundUp = false } = {}) {
  const d = splitDuration(ms, { roundUp });
  const base = `${d.hours ? `${pad(d.hours)}:` : ''}${pad(d.minutes)}:${pad(d.seconds)}`;
  return centis ? `${base},${pad(d.centis)}` : base;
}
