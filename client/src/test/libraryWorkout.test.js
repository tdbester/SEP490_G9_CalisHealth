import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  toWorkoutQueueItem,
  toWorkoutQueue,
  startLibraryWorkout,
  startLibraryExercise,
  normalizeExercisePayload,
  resolveExerciseCategory,
  LIBRARY_DEFAULT_REST_SECONDS,
} from '../utils/libraryWorkout.js'
import { readSessionProgress, writeSessionProgress, libraryWorkoutScope } from '../utils/sessionProgress.js'

describe('libraryWorkout (system workout queue + resume/restart)', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('token', 'test-jwt')
    localStorage.setItem('user', JSON.stringify({ email: 'member@calishealth.test' }))
  })

  it('normalises server and API exercise shapes into a workout queue', () => {
    expect(toWorkoutQueueItem({})).toBeNull()
    expect(toWorkoutQueueItem({ exerciseCode: 'PUSH_UP', category: 'REPS', reps: 12 })).toMatchObject({
      exerciseCode: 'PUSH_UP',
      category: 'REPS',
      reps: 12,
      sets: 3,
      restSeconds: LIBRARY_DEFAULT_REST_SECONDS,
    })
    expect(toWorkoutQueueItem({ code: 'PLANK', countBy: 'SECONDS', durationSeconds: 45, restSec: 30 })).toMatchObject({
      exerciseCode: 'PLANK',
      category: 'HOLD',
      durationSeconds: 45,
      restSeconds: 30,
    })
    expect(toWorkoutQueue([{ code: 'A' }, {}, { exerciseCode: 'B' }]).map((i) => i.exerciseCode)).toEqual(['A', 'B'])
  })

  it('resumes at the saved exercise on the same day instead of restarting', () => {
    const exercises = [{ exerciseCode: 'A', category: 'REPS' }, { exerciseCode: 'B', category: 'REPS' }]
    const day = new Date()
    const scope = libraryWorkoutScope('system', 99)
    writeSessionProgress(scope, { exerciseCode: 'A', setNumber: 2, completedSets: [{ setNumber: 1 }] }, day)
    localStorage.setItem('calishealth.workout.session', JSON.stringify({ id: 'w-1', scope, results: [] }))

    const navigate = vi.fn()
    expect(startLibraryWorkout(navigate, exercises, { scope })).toBe(true)
    expect(navigate).toHaveBeenCalledTimes(1)
    const [path, options] = navigate.mock.calls[0]
    expect(path).toBe('/exercises/A')
    expect(options.state.index).toBe(1)
    expect(options.state.nextExercises.map((i) => i.exerciseCode)).toEqual(['B'])
    expect(options.state.nextSetNumber).toBe(2)
    expect(options.state.resumeCompletedSets).toHaveLength(1)
    expect(options.state.preserveWorkout).toBe(true)
    expect(readSessionProgress(scope, day)).not.toBeNull()
  })

  it('restart resets to the first exercise with no resume state', () => {
    const exercises = [{ exerciseCode: 'A', category: 'REPS' }, { exerciseCode: 'B', category: 'REPS' }]
    const scope = libraryWorkoutScope('system', 99)
    writeSessionProgress(scope, { exerciseCode: 'B', setNumber: 2, completedSets: [{ setNumber: 1 }] })

    const navigate = vi.fn()
    expect(startLibraryWorkout(navigate, exercises, { scope, restart: true })).toBe(true)
    const [path, options] = navigate.mock.calls[0]
    expect(path).toBe('/exercises/A')
    expect(options.state.index).toBe(1)
    expect(options.state.resumeCompletedSets).toBeUndefined()
    expect(readSessionProgress(scope)).toBeNull()
  })

  it('startLibraryExercise preserves Vietnamese translation fields and category', () => {
    const navigate = vi.fn()
    expect(startLibraryExercise(navigate, null)).toBe(false)
    expect(startLibraryExercise(navigate, {
      code: 'ARM_CIRCLES',
      name: 'Arm Circles',
      nameVi: 'Xoay tay',
      instructionsVi: 'Xoay tròn hai tay',
      defaultDuration: 30,
    })).toBe(true)

    const [path, options] = navigate.mock.calls[0]
    expect(path).toBe('/exercises/ARM_CIRCLES')
    expect(options.state.category).toBe('HOLD')
    expect(options.state.exercise.nameVi).toBe('Xoay tay')
    expect(options.state.exercise.guideVi).toBeNull()
    expect(normalizeExercisePayload({ exerciseCode: 'X', guideVi: 'Hướng dẫn' })).toMatchObject({
      code: 'X',
      guideVi: 'Hướng dẫn',
    })
    expect(resolveExerciseCategory({ category: 'REPS' })).toBe('REPS')
    expect(resolveExerciseCategory({ defaultReps: null, defaultDuration: 30 })).toBe('HOLD')
  })
})
