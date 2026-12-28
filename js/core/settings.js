import { canonicalId, isCityId } from './cities.js';
import { read, write } from './storage.js';

export const ACCENTS = {
  indigo: { label: 'Indaco', hue: 270 },
  violet: { label: 'Viola', hue: 305 },
  rose: { label: 'Rosa', hue: 10 },
  orange: { label: 'Arancio', hue: 55 },
  green: { label: 'Verde', hue: 150 },
  teal: { label: 'Ottanio', hue: 205 },
};

export const DEFAULTS = Object.freeze({
  theme: 'system',
  accent: 'indigo',
  clockStyle: 'digital',
  hour12: false,
  showSeconds: true,
  showDate: true,
  keepAwake: false,
  sound: true,
  notifications: false,
  zones: Object.freeze(['Europe/London', 'America/New_York', 'Asia/Tokyo']),
});

const CHOICES = {
  theme: ['system', 'light', 'dark'],
  accent: Object.keys(ACCENTS),
  clockStyle: ['digital', 'analog'],
};

export function isTimeZone(zone) {
  if (typeof zone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Returns a complete settings object, replacing missing or invalid values with defaults. */
export function sanitize(raw) {
  const result = {};
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    const value = raw?.[key];
    if (key === 'zones') {
      // City ids: a time zone, or 'zone#name' for the other cities of the catalogue.
      result.zones = Array.isArray(value)
        ? [...new Set(value.filter((id) => isCityId(id) || isTimeZone(id)).map(canonicalId))]
        : [...fallback];
    } else if (CHOICES[key]) {
      result[key] = CHOICES[key].includes(value) ? value : fallback;
    } else {
      result[key] = typeof value === 'boolean' ? value : fallback;
    }
  }
  return result;
}

export function createSettings() {
  let state = sanitize(read('settings'));
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      state = sanitize({ ...state, ...patch });
      write('settings', state);
      listeners.forEach((listener) => listener(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
