import { describe, it, expect } from 'vitest'
import { charFiles, legacyFile, walkFrame, WALK_FRAMES, STEP_METRES } from '../../src/scenes/shop3d/characters'

describe('charFiles', () => {
  it('names the standing picture and the walking frames of a character', () => {
    const f = charFiles('keeper_01')
    expect(f.idle).toBe('characters/keeper_01.webp')
    expect(f.walk).toEqual(['characters/keeper_01_walk_1.webp', 'characters/keeper_01_walk_2.webp'])
    expect(f.walk).toHaveLength(WALK_FRAMES)
  })
  it('works for customers and the penguin helper', () => {
    expect(charFiles('customer_dessert').idle).toBe('characters/customer_dessert.webp')
    expect(charFiles('helper_penguin').idle).toBe('characters/helper_penguin.webp')
  })
})

describe('legacyFile', () => {
  it('is the old single portrait used until full-body pictures exist', () => {
    expect(legacyFile('keeper_01')).toBe('keeper_01.webp')
    expect(legacyFile('customer_dessert')).toBe('customer_dessert.webp')
  })
})

describe('walkFrame', () => {
  it('starts on the first frame and alternates every half step', () => {
    expect(walkFrame(0, 2)).toBe(0)
    expect(walkFrame(STEP_METRES * 0.99, 2)).toBe(0)
    expect(walkFrame(STEP_METRES * 1.01, 2)).toBe(1)
    expect(walkFrame(STEP_METRES * 2.01, 2)).toBe(0)
  })
  it('handles one frame, a negative distance and huge distances', () => {
    expect(walkFrame(5, 1)).toBe(0)
    expect(walkFrame(-3, 2)).toBe(0)
    expect(walkFrame(1e9, 2)).toBeGreaterThanOrEqual(0)
    expect(walkFrame(1e9, 2)).toBeLessThan(2)
  })
})

describe('charFiles without walk pictures', () => {
  it('asks for no walk frames for the penguin, which has only a standing picture', () => {
    expect(charFiles('helper_penguin').walk).toEqual([])
  })
})
