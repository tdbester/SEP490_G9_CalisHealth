import { describe, it, expect, beforeEach } from 'vitest'
import {
  progressDayKey,
  exerciseScope,
  libraryWorkoutScope,
  planScope,
  readSessionProgress,
  hasSessionProgress,
  writeSessionProgress,
  clearSessionProgress,
} from '../utils/sessionProgress.js'

function loginAs(email) {
  localStorage.setItem('token', 'test-jwt')
  localStorage.setItem('user', JSON.stringify({ email }))
}

describe('sessionProgress (continue / restart workout fixes)', () => {
  beforeEach(() => {
    localStorage.clear()
    loginAs('member@calishealth.test')
  })

  it('uses local YYYY-MM-DD day keys (UTC+7 friendly)', () => {
    expect(progressDayKey(new Date(2026, 11, 26, 23, 30))).toBe('2026-12-26')
    expect(exerciseScope(' PUSH_UP ')).toBe('exercise:PUSH_UP')
    expect(libraryWorkoutScope('system', 12)).toBe('workout:system:12')
    expect(planScope('DAILY_A')).toBe('plan:DAILY_A')
  })

  it('saves and resumes progress within the same day', () => {
    const day = new Date(2026, 11, 26)
    const scope = libraryWorkoutScope('system', 7)
    expect(hasSessionProgress(scope, day)).toBe(false)

    writeSessionProgress(scope, {
      exerciseCode: 'PUSH_UP',
      exerciseIndex: 1,
      setNumber: 3,
      completedSets: [{ setNumber: 1, cleanReps: 10 }, { setNumber: 2, cleanReps: 9 }],
      mode: 'camera',
    }, day)

    expect(hasSessionProgress(scope, day)).toBe(true)
    expect(readSessionProgress(scope, day)).toMatchObject({
      exerciseCode: 'PUSH_UP',
      exerciseIndex: 1,
      setNumber: 3,
      mode: 'camera',
    })
    expect(readSessionProgress(scope, day).completedSets).toHaveLength(2)
  })

  it('resets on a new day and purges stale day keys', () => {
    const scope = exerciseScope('SQUAT')
    writeSessionProgress(scope, { setNumber: 2, completedSets: [{ setNumber: 1 }] }, new Date(2026, 11, 25))
    expect(hasSessionProgress(scope, new Date(2026, 11, 25))).toBe(true)

    expect(hasSessionProgress(scope, new Date(2026, 11, 26))).toBe(false)
    const staleKeys = Object.keys(localStorage).filter((key) => key.includes('2026-12-25'))
    expect(staleKeys).toHaveLength(0)
  })

  it('clearSessionProgress removes only the requested scope', () => {
    const day = new Date(2026, 11, 26)
    const a = exerciseScope('A')
    const b = exerciseScope('B')
    writeSessionProgress(a, { completedSets: [{ setNumber: 1 }] }, day)
    writeSessionProgress(b, { completedSets: [{ setNumber: 1 }] }, day)

    clearSessionProgress(a, day)
    expect(hasSessionProgress(a, day)).toBe(false)
    expect(hasSessionProgress(b, day)).toBe(true)
  })

  it('isolates progress between different member accounts', () => {
    const day = new Date(2026, 11, 26)
    const scope = exerciseScope('A')
    writeSessionProgress(scope, { completedSets: [{ setNumber: 1 }] }, day)

    loginAs('other@calishealth.test')
    expect(hasSessionProgress(scope, day)).toBe(false)
  })
})
