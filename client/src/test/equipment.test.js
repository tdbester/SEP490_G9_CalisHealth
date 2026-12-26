import { describe, it, expect, beforeEach } from 'vitest'
import {
  EQUIPMENT_CODES,
  EQUIPMENT_NONE,
  EQUIPMENT_ALL,
  normaliseEquipment,
  requiresEquipment,
  normaliseEquipmentFilter,
} from '../utils/equipment.js'

describe('equipment normalisation (V97-V113 survey/profile integration)', () => {
  it('keeps canonical equipment codes unchanged', () => {
    for (const code of EQUIPMENT_CODES) {
      expect(normaliseEquipment(code)).toBe(code)
      expect(normaliseEquipment(`  ${code.toLowerCase()}  `)).toBe(code)
    }
  })

  it('maps free-text aliases and falls back to BODYWEIGHT_ONLY', () => {
    expect(normaliseEquipment('Pull-up bar')).toBe('PULL_UP_BAR')
    expect(normaliseEquipment('Parallel bars')).toBe('DIP_BARS')
    expect(normaliseEquipment('Gymnastic rings')).toBe('RINGS')
    expect(normaliseEquipment('Resistance band')).toBe('RESISTANCE_BAND')
    expect(normaliseEquipment('Dumbbell')).toBe('DUMBBELLS')
    expect(normaliseEquipment('Table')).toBe('BENCH')
    expect(normaliseEquipment('Bodyweight')).toBe('BODYWEIGHT_ONLY')
    expect(normaliseEquipment(null)).toBe('BODYWEIGHT_ONLY')
    expect(normaliseEquipment('')).toBe('BODYWEIGHT_ONLY')
    expect(normaliseEquipment('Unknown gear')).toBe('BODYWEIGHT_ONLY')
  })

  it('detects whether an exercise actually requires equipment', () => {
    expect(requiresEquipment('BODYWEIGHT_ONLY')).toBe(false)
    expect(requiresEquipment('Wall')).toBe(false)
    expect(requiresEquipment('PULL_UP_BAR')).toBe(true)
    expect(requiresEquipment('Resistance band')).toBe(true)
  })

  it('normalises equipment filters to ALL, NONE or a known code', () => {
    expect(normaliseEquipmentFilter(null)).toBe(EQUIPMENT_ALL)
    expect(normaliseEquipmentFilter('')).toBe(EQUIPMENT_ALL)
    expect(normaliseEquipmentFilter(EQUIPMENT_NONE)).toBe(EQUIPMENT_NONE)
    expect(normaliseEquipmentFilter('rings')).toBe('RINGS')
    expect(normaliseEquipmentFilter('mystery')).toBe(EQUIPMENT_ALL)
  })
})
