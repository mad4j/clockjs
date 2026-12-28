import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';

import * as activity from '../js/core/activity.js';
import { APP_INFO } from '../js/core/appInfo.js';
import {
  CITIES, cityCatalogue, cityName, cityZone,
} from '../js/core/cities.js';
import * as dates from '../js/core/dates.js';
import { anchor, visit } from '../js/core/router.js';
import { DEFAULTS, isTimeZone, sanitize } from '../js/core/settings.js';
import * as stopwatch from '../js/core/stopwatch.js';
import { swipeStep } from '../js/core/swipe.js';
import {
  clockText, describeDay, describeDifference, formatDuration, isDaylightSaving, isoDay, sortByOffset,
  zoneDifference,
} from '../js/core/time.js';
import * as timer from '../js/core/timer.js';

test('12-hour clock handles midnight and noon', () => {
  const at = (hour) => clockText({ hour, minute: 0, second: 0 }, { hour12: true });
  assert.deepEqual([at(0).hours, at(0).period], ['12', 'AM']);
  assert.deepEqual([at(12).hours, at(12).period], ['12', 'PM']);
});

test('zone difference follows DST and half-hour offsets, and detects day changes', () => {
  const winter = new Date('2026-01-15T23:30:00Z');
  const summer = new Date('2026-07-15T12:00:00Z');
  assert.equal(zoneDifference(winter, 'America/New_York', 'Europe/Rome'), -360);
  assert.equal(zoneDifference(summer, 'Asia/Tokyo', 'Europe/Rome'), 420);
  assert.equal(zoneDifference(summer, 'Asia/Kolkata', 'Europe/Rome'), 210);
  assert.equal(describeDifference(-210), '−3 h 30 min');
  assert.equal(describeDay(winter, 'Asia/Tokyo', 'Europe/London'), 'Domani');
  assert.equal(describeDay(winter, 'Europe/London', 'Asia/Tokyo'), 'Ieri');
});

test('daylight saving time is detected in both hemispheres', () => {
  const dst = (date, zone) => isDaylightSaving(new Date(date), zone);
  assert.equal(dst('2026-07-15T12:00:00Z', 'Europe/Rome'), true);
  assert.equal(dst('2026-01-15T12:00:00Z', 'Europe/Rome'), false);
  assert.equal(dst('2026-01-15T12:00:00Z', 'Australia/Sydney'), true);
  assert.equal(dst('2026-07-15T12:00:00Z', 'Asia/Tokyo'), false);
  // +1 all year except during Ramadan: not a summer time.
  assert.equal(dst('2026-07-15T12:00:00Z', 'Africa/Casablanca'), false);
  // Turned back for the last time in 2022: daylight time before, not after.
  assert.equal(dst('2022-07-15T12:00:00Z', 'America/Mexico_City'), true);
  assert.equal(dst('2023-07-15T12:00:00Z', 'America/Mexico_City'), false);
});

test('city catalogue has valid unique entries, sorted by time difference', () => {
  assert.equal(new Set(CITIES.map((city) => city.id)).size, CITIES.length);
  assert.equal(new Set(CITIES.map((city) => city.name)).size, CITIES.length);
  for (const { zone } of CITIES) assert.ok(isTimeZone(zone), zone);
  const ids = ['Asia/Tokyo', 'Europe/Rome#Milano', 'America/New_York#Washington', 'Europe/Rome'];
  const entries = ids.map((id) => ({ id, name: cityName(id), zone: cityZone(id) }));
  assert.deepEqual(
    sortByOffset(new Date('2026-01-15T12:00:00Z'), entries).map((city) => city.name),
    ['Washington', 'Milano', 'Roma', 'Tokyo'],
  );
});

test('saved cities accept catalogue ids and legacy time zones', () => {
  const saved = ['Asia/Calcutta', 'Asia/Kolkata', 'Europe/Rome#Milano', 'Europe/Rome#Nowhere'];
  assert.deepEqual(sanitize({ zones: saved }).zones, ['Asia/Kolkata', 'Europe/Rome#Milano']);
  assert.ok(!cityCatalogue(['Asia/Calcutta', 'Europe/Kyiv']).some((city) => city.id.startsWith('Asia/Calcutta')));
});

test('durations: countdowns round up, stopwatch truncates', () => {
  assert.equal(formatDuration(59_001, { roundUp: true }), '01:00');
  assert.equal(formatDuration(3_723_456, { centis: true }), '01:02:03,45');
});

test('stopwatch accumulates across pauses and ranks laps', () => {
  let state = stopwatch.start(stopwatch.initialStopwatch(), 1000);
  state = stopwatch.lap(state, 3000);
  state = stopwatch.pause(state, 4000);
  state = stopwatch.start(state, 10_000);
  state = stopwatch.lap(state, 14_000);
  assert.equal(stopwatch.elapsed(state, 14_000), 7000);
  const [first, second] = stopwatch.lapDetails(state);
  assert.deepEqual([first.duration, first.best, second.duration, second.worst], [2000, true, 5000, true]);
});

test('timer pauses, resumes, extends and expires', () => {
  let state = timer.start(timer.createTimer(10_000), 0);
  state = timer.pause(state, 4000);
  state = timer.start(state, 100_000);
  assert.equal(timer.remaining(state, 101_000), 5000);
  state = timer.extend(state, 60_000, 101_000);
  assert.equal(timer.remaining(state, 101_000), 65_000);
  assert.equal(timer.settle(state, 165_999).status, 'running');
  assert.equal(timer.settle(state, 166_000).status, 'done');
});

test('stopwatch and timer report their state only while in use', () => {
  let watch = stopwatch.initialStopwatch();
  assert.equal(activity.stopwatchActivity(watch, 0), null);
  watch = stopwatch.start(watch, 1000);
  assert.deepEqual(activity.stopwatchActivity(watch, 13_900), { status: 'running', time: '00:12' });
  watch = stopwatch.pause(watch, 14_000);
  let countdown = timer.createTimer(300_000);
  assert.equal(activity.timerActivity(countdown, 0), null);
  assert.equal(activity.timerNotice(countdown, 0, String), null);
  countdown = timer.start(countdown, 0);
  const activities = {
    stopwatch: activity.stopwatchActivity(watch, 60_000),
    timer: activity.timerActivity(countdown, 500),
  };
  assert.equal(activity.windowTitle(activities, 'Date'), '⏱ 00:13 ⏸ · ⏳ 05:00 · Date · ClockJS');
  assert.equal(activity.windowTitle({ stopwatch: null, timer: null }, 'Date'), 'Date · ClockJS');
  assert.equal(activity.timerNotice(countdown, 500, String).body, 'Termina alle 300000');
  assert.equal(activity.timerNotice(timer.pause(countdown, 60_000), 0, String).body, '04:00 rimanenti');
  assert.equal(activity.timerNotice(timer.settle(countdown, 300_000), 0, String), null);
});

test('corrupted persisted data falls back to safe values', () => {
  assert.deepEqual(sanitize('garbage'), { ...DEFAULTS, zones: [...DEFAULTS.zones] });
  assert.deepEqual(
    sanitize({ theme: 'neon', hour12: 'yes', zones: ['Europe/Rome', 'Mars/Base', 5, 'Europe/Rome'] }).zones,
    ['Europe/Rome'],
  );
  assert.equal(timer.restoreTimer({ status: 'running' }).status, 'idle');
  assert.deepEqual(stopwatch.restoreStopwatch({ laps: 'x' }), stopwatch.initialStopwatch());
});

test('countdown counts calendar days and lists upcoming dates first', () => {
  assert.equal(isoDay(new Date('2026-03-28T23:30:00Z'), 'Europe/Rome'), '2026-03-29');
  assert.equal(dates.daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.equal(dates.daysBetween('2026-03-30', '2026-03-28'), -2);
  const items = ['2025-01-01', '2027-05-01', '2026-12-01', '2026-12-28'].map((date) => ({ date }));
  assert.deepEqual(
    dates.sortByProximity(items, '2026-12-28').map((item) => item.date),
    ['2026-12-28', '2027-05-01', '2026-12-01', '2025-01-01'],
  );
  assert.deepEqual(
    [2, 1, 0, -1, -2].map(dates.describeDays),
    ['rimanenti', 'rimanente', 'È oggi', 'trascorso', 'trascorsi'],
  );
});

test('countdown keeps one main date and rejects invalid entries', () => {
  let state = dates.addDate(dates.initialDates(), { id: 'a', label: ' Ferie ', date: '2027-08-01' });
  state = dates.addDate(state, { id: 'b', label: 'Esame', date: '2027-01-15' });
  assert.deepEqual([state.mainId, state.items[0].label], ['a', 'Ferie']);
  assert.equal(dates.addDate(state, { id: 'c', label: 'X', date: '2027-02-30' }), state);
  assert.equal(dates.addDate(state, { id: 'c', label: '  ', date: '2027-02-01' }), state);
  state = dates.setMain(state, 'b');
  assert.equal(dates.removeDate(state, 'b').mainId, 'a');
  assert.deepEqual(dates.restoreDates({ items: 'x', mainId: 'a' }), dates.initialDates());
});

test('countdown dates can be edited and arranged by hand', () => {
  const today = '2026-12-28';
  let state = dates.initialDates();
  for (const [id, date] of [['main', '2027-01-01'], ['late', '2027-09-01'], ['soon', '2027-02-01']]) {
    state = dates.addDate(state, { id, label: id, date });
  }
  const order = (value) => dates.listDates(value, today).map((item) => item.id);
  assert.deepEqual(order(state), ['soon', 'late']);
  assert.equal(dates.moveDate(state, 'soon', -1, today), state);
  const moved = dates.moveDate(state, 'late', -1, today);
  assert.deepEqual(order(moved), ['late', 'soon']);
  const edited = dates.updateDate(moved, { id: 'late', label: ' Gita ', date: '2028-01-01' });
  assert.deepEqual(order(edited), ['late', 'soon']);
  assert.deepEqual(dates.restoreDates(edited), edited);
  assert.equal(dates.listDates(edited, today)[0].label, 'Gita');
  assert.equal(dates.updateDate(edited, { id: 'late', label: '', date: '2028-01-01' }), edited);
});

test('yearly dates count to their next occurrence', () => {
  const next = (date, today) => dates.targetDate({ date, yearly: true }, today);
  assert.equal(next('1990-12-28', '2026-12-28'), '2026-12-28');
  assert.equal(next('1990-12-27', '2026-12-28'), '2027-12-27');
  assert.equal(next('2030-03-12', '2026-12-28'), '2027-03-12');
  assert.equal(next('2024-02-29', '2027-01-01'), '2027-02-28');
  assert.equal(next('2024-02-29', '2027-03-01'), '2028-02-29');
  const elapsed = (date) => dates.elapsedDays({ date, yearly: true }, '2026-12-28');
  assert.equal(elapsed('2025-12-28'), 365);
  assert.equal(elapsed('2030-03-12'), 0);
  assert.deepEqual([4209, -13440, 74].map(dates.formatDays), ['4.209', '13.440', '74']);
  const items = [{ date: '2027-06-01' }, { date: '2000-01-01', yearly: true }];
  assert.equal(dates.sortByProximity(items, '2026-12-28')[0], items[1]);
});

test('only quick, mostly horizontal drags count as swipes', () => {
  const swipe = (x, y, time = 200) => swipeStep({ x: 0, y: 0, time: 0 }, { x, y, time });
  assert.equal(swipe(-100, 20), 1);
  assert.equal(swipe(100, -20), -1);
  assert.equal(swipe(40, 0), 0);
  assert.equal(swipe(100, 80), 0);
  assert.equal(swipe(-100, 0, 900), 0);
});

test('back returns to the clock and then leaves the app', () => {
  const stack = [{ state: null, url: './' }];
  let index = 0;
  const history = {
    get state() { return stack[index].state; },
    back() { index -= 1; },
    pushState(state, _, url) {
      stack.splice(index + 1, Infinity, { state, url });
      index += 1;
    },
    replaceState(state, _, url) { stack[index] = { state, url }; },
  };
  const urls = () => stack.slice(0, index + 1).map((entry) => entry.url);
  visit(history, 'clock', 'world');
  visit(history, 'world', 'timer');
  assert.deepEqual(urls(), ['./', '#timer']);
  visit(history, 'timer', 'clock');
  assert.deepEqual(urls(), ['./']);

  // Opened directly on a section.
  stack.splice(0, Infinity, { state: null, url: '#timer' });
  anchor(history, 'timer');
  anchor(history, 'timer');
  assert.deepEqual(urls(), ['#clock', '#timer']);
});

test('app info matches the package version and the service worker build', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.equal(APP_INFO.version, JSON.parse(read('package.json')).version);
  assert.equal(`v${APP_INFO.build}`, read('sw.js').match(/const VERSION = '([^']+)'/)[1]);
});

test('service worker precaches every shipped file', () => {
  const root = new URL('../', import.meta.url);
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const assets = [...sw.match(/const ASSETS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const asset of assets) assert.ok(existsSync(new URL(asset, root)), `missing ${asset}`);
  for (const dir of ['css', 'fonts', 'js', 'icons']) {
    for (const file of readdirSync(new URL(dir, root), { recursive: true })) {
      if (/\.\w+$/.test(file)) assert.ok(assets.includes(`${dir}/${file}`), `not cached: ${dir}/${file}`);
    }
  }
});
