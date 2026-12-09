import assert from 'node:assert/strict';
import * as progress from '../src/utils/dailyPlanProgress.js';
import { notifyAuthSessionChanged } from '../src/utils/authSession.js';
import { readWorkoutResults, addWorkoutResult } from '../src/utils/workoutResults.js';

function storage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}
globalThis.sessionStorage = storage();
globalThis.localStorage = storage();
globalThis.CustomEvent = class { constructor(type) { this.type = type; } };
globalThis.window = { dispatchEvent() {} };
const day = new Date(2026, 11, 8);
function login(email, notify = true) {
  localStorage.setItem('token', 'authenticated-token');
  localStorage.setItem('user', JSON.stringify({ email }));
  if (notify) notifyAuthSessionChanged();
}
function finish() {
  progress.syncDailyPlanWorkouts(['W1'], day);
  progress.setActiveDailyWorkout('W1', ['E1', 'E2'], day);
  progress.completeActiveDailyWorkout(['E1', 'E2'], day);
}
login('a@example.com');
finish();
assert.equal(progress.isDailyPlanCompleted(day), true);
addWorkoutResult({ exerciseCode: 'E1', validCount: 10 });
sessionStorage.setItem('calishealth.tracking.completedSets', '[1]');
sessionStorage.setItem('calishealth_lang', 'vi');
localStorage.removeItem('token');
localStorage.removeItem('user');
notifyAuthSessionChanged();
assert.equal(sessionStorage.getItem('calishealth.tracking.completedSets'), null);
assert.deepEqual(readWorkoutResults(), []);
assert.equal(progress.isDailyPlanCompleted(day), false);
assert.equal(sessionStorage.getItem('calishealth_lang'), 'vi');
login('b@example.com');
progress.syncDailyPlanWorkouts(['W1'], day);
assert.equal(progress.isDailyPlanCompleted(day), false);
progress.setActiveDailyWorkout('W1', ['E1', 'E2'], day);
progress.completeActiveDailyWorkout(['E1'], day);
assert.equal(progress.isDailyPlanCompleted(day), false);
progress.completeActiveDailyWorkout(['E1', 'E2'], day);
assert.equal(progress.isDailyPlanCompleted(day), true);
assert.equal(progress.isDailyPlanCompleted(new Date(2026, 11, 9)), false);
login('a@example.com');
assert.equal(progress.isDailyPlanCompleted(day), true);
progress.syncDailyPlanWorkouts(['W2'], day);
assert.equal(progress.isDailyPlanCompleted(day), false);
sessionStorage.setItem('calishealth.daily.plan.progress', JSON.stringify({ date: '2026-12-08', total: ['W1'], completed: ['W1'] }));
login('new@example.com', false);
progress.syncDailyPlanWorkouts(['W1'], day);
assert.equal(progress.isDailyPlanCompleted(day), false);
assert.equal(sessionStorage.getItem('calishealth.daily.plan.progress'), null);
login('broken@example.com');
localStorage.setItem('user', '{bad json');
assert.equal(progress.isDailyPlanCompleted(day), false);
console.log('PASS: account isolation, logout cleanup, legacy data, partial completion, date rollover, plan changes and malformed identity');
