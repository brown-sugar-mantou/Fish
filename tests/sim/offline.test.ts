import { describe, it, expect } from 'vitest'
import { createFish, type FishState } from '../../src/sim/fish'
import { settleOffline } from '../../src/sim/offline'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const NOW = 1_800_000_000_000

describe('settleOffline', () => {
  it('after 90 days away the fish is alive, adult, empty and is listless with a fresh 1h recovery timer', () => {
    const [f] = settleOffline([createFish('a', 1)], NOW - 90 * DAY, NOW)
    expect(f.stage).toBe('adult')
    expect(f.satiety).toBe(0)
    expect(f.sickUntil).toBe(NOW + HOUR)
  })

  it('pushes the recovery timer of a fish that is still starving to a fresh 1h', () => {
    const hungry = { ...createFish('a', 1, 'adult'), satiety: 0, sickUntil: NOW - HOUR }
    const [f] = settleOffline([hungry], NOW - 60_000, NOW)
    expect(f.sickUntil).toBe(NOW + HOUR)
  })

  it('leaves well-fed fish healthy', () => {
    const [f] = settleOffline([createFish('a', 1, 'adult')], NOW - HOUR, NOW)
    expect(f.satiety).toBeCloseTo(95, 5)
    expect(f.sickUntil).toBeNull()
  })

  it('does nothing when the device clock went backwards (savedAt in the future)', () => {
    const fish = [createFish('a', 1, 'adult'), createFish('b', 2)]
    expect(settleOffline(fish, NOW + 5 * DAY, NOW)).toEqual(fish)
  })

  it('never drops fish from the list', () => {
    const fish = [createFish('a', 1), createFish('b', 2), createFish('c', 3)]
    expect(settleOffline(fish, NOW - 400 * DAY, NOW)).toHaveLength(3)
  })
})

describe('settleOffline coin production', () => {
  it('uses the rate function for each fish', () => {
    const fish = [createFish('a', 1, 'adult'), createFish('b', 2, 'adult')]
    const out = settleOffline(fish, NOW, NOW + 3_600_000, (f) => (f.id === 'a' ? 8 / 3_600_000 : 0))
    expect(out[0].coinPool).toBeCloseTo(8, 6)
    expect(out[1].coinPool).toBe(0)
  })
})

describe('settleOffline sickness recovery', () => {
  // A fed sick fish whose recovery timer was set 12 hours after the last time it was ticked (savedAt).
  const sickFedAt = (savedAt: number): FishState => ({
    ...createFish('a', 1, 'adult'),
    satiety: 100,
    sickUntil: savedAt + 12 * HOUR,
  })

  it('recovers when the player was away at least 12 hours', () => {
    const savedAt = NOW - 13 * HOUR
    const [f] = settleOffline([sickFedAt(savedAt)], savedAt, NOW)
    expect(f.sickUntil).toBeNull()
  })

  it('stays sick, with the same timer, when the player was away less than that', () => {
    const savedAt = NOW - 10 * HOUR
    const [f] = settleOffline([sickFedAt(savedAt)], savedAt, NOW)
    expect(f.sickUntil).toBe(NOW + 2 * HOUR)
  })
})
