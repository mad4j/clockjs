import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';

import { DEFAULTS, sanitize } from '../js/core/settings.js';
import * as stopwatch from '../js/core/stopwatch.js';
import {
  clockText, describeDay, describeDifference, formatDuration, zoneDifference,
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

test('corrupted persisted data falls back to safe values', () => {
  assert.deepEqual(sanitize('garbage'), { ...DEFAULTS, zones: [...DEFAULTS.zones] });
  assert.deepEqual(
    sanitize({ theme: 'neon', hour12: 'yes', zones: ['Europe/Rome', 'Mars/Base', 5, 'Europe/Rome'] }).zones,
    ['Europe/Rome'],
  );
  assert.equal(timer.restoreTimer({ status: 'running' }).status, 'idle');
  assert.deepEqual(stopwatch.restoreStopwatch({ laps: 'x' }), stopwatch.initialStopwatch());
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
