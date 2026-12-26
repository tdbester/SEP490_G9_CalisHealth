import { describe, it, expect } from 'vitest'
import {
  normalizeSet,
  normalizeSets,
  removeSet,
  replaceSet,
  aggregateFormScore,
  aggregateCounts,
  plannedCompletion,
  averageSetAccuracy,
  aggregateCleanRate,
} from '../utils/setResults.js'

describe('setResults (tracking accuracy / redo-set fixes)', () => {
  it('normalises a raw set with sane defaults and clamps formScore to 0-100', () => {
    expect(normalizeSet({}, 3)).toEqual({
      setNumber: 3,
      totalReps: 0,
      cleanReps: 0,
      totalSeconds: 0,
      cleanSeconds: 0,
      formScore: null,
      elapsedSeconds: null,
      restSecondsBefore: null,
    })
    expect(normalizeSet({ setNumber: 2, totalReps: '10', cleanReps: 9, formScore: 150 }).formScore).toBe(100)
    expect(normalizeSet({ formScore: -5 }).formScore).toBe(0)
    expect(normalizeSet({ formScore: null }).formScore).toBeNull()
  })

  it('keeps only the latest attempt of each set number and drops empty sets', () => {
    const sets = normalizeSets([
      { setNumber: 1, totalReps: 10, cleanReps: 4 },
      { setNumber: 1, totalReps: 10, cleanReps: 10 },
      { setNumber: 2, totalReps: 0, cleanReps: 0 },
    ])
    expect(sets).toHaveLength(1)
    expect(sets[0].cleanReps).toBe(10)
    expect(sets[0].setNumber).toBe(1)
  })

  it('replaces a redone set in place without duplicating it', () => {
    const initial = normalizeSets([
      { setNumber: 1, totalReps: 10, cleanReps: 5, formScore: 50 },
      { setNumber: 2, totalReps: 10, cleanReps: 10, formScore: 100 },
    ])
    const updated = replaceSet(initial, { setNumber: 1, totalReps: 10, cleanReps: 10, formScore: 100 })
    expect(updated).toHaveLength(2)
    expect(updated[0].cleanReps).toBe(10)
    expect(updated[0].formScore).toBe(100)
    expect(removeSet(updated, 2).map((s) => s.setNumber)).toEqual([1])
  })

  it('computes clean rate as clean / total (not 0 or 100 only)', () => {
    const sets = [
      { setNumber: 1, totalReps: 10, cleanReps: 8 },
      { setNumber: 2, totalReps: 10, cleanReps: 4 },
      { setNumber: 3, totalReps: 10, cleanReps: 9 },
    ]
    expect(aggregateCounts(sets)).toEqual({
      totalReps: 30,
      cleanReps: 21,
      totalSeconds: 0,
      cleanSeconds: 0,
    })
    expect(aggregateCleanRate(sets, false)).toBe(70)
    expect(aggregateFormScore([{ formScore: 60 }, { formScore: null }, { formScore: 80 }])).toBe(70)
  })

  it('plannedCompletion caps extra reps per set and ignores skipped sets', () => {
    expect(plannedCompletion({
      sets: 2,
      reps: 10,
      setResults: [
        { setNumber: 1, cleanReps: 15 },
        { setNumber: 2, cleanReps: 5 },
      ],
    })).toBe(75)
    expect(plannedCompletion({ sets: 2, reps: 10, setResults: [{ setNumber: 1, cleanReps: 10 }] })).toBe(50)
  })

  it('averageSetAccuracy weights every set equally and uses the last attempt per set', () => {
    const sets = [
      { setNumber: 1, cleanReps: 5 },
      { setNumber: 1, cleanReps: 10 },
      { setNumber: 2, cleanReps: 5 },
    ]
    expect(averageSetAccuracy(sets, false, 10, 2)).toBe(75)
  })
})
