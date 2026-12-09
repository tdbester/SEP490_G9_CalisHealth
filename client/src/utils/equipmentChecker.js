import { normaliseEquipment } from './equipment';

/**
 * Returns the equipment missing for each displayed exercise. The displayed
 * `equipment` value is intentional: an adapted exercise must be checked as
 * adapted, not against its original requiredEquipment value.
 */
export function findMissingEquipment(exercises = [], availableEquipment = []) {
  const owned = new Set((Array.isArray(availableEquipment) ? availableEquipment : []).map(normaliseEquipment));
  return exercises
    .map((exercise) => {
      const required = normaliseEquipment(exercise?.equipment);
      if (required === 'BODYWEIGHT_ONLY' || owned.has(required)) return null;
      return {
        exerciseCode: exercise.exerciseCode,
        exerciseName: exercise.exerciseName,
        equipment: required,
      };
    })
    .filter(Boolean);
}

export function checkWorkoutEquipment(workout, availableEquipment) {
  return findMissingEquipment(workout?.exercises || [], availableEquipment);
}
