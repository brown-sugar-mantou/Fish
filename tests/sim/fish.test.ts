import { describe, it, expect } from 'vitest'
import { createFish, tickFish, feed, stageProgress, fishStatus, careCount } from '../../src/sim/fish'

const MIN = 60_000
const HOUR = 3_600_000
const NOW = 1_800_000_000_000

describe('createFish', () => {
  it('starts as a full, content egg by default', () => {
    expect(createFish('a', 3)).toEqual({
      id: 'a', speciesId: 3, stage: 'egg', stageElapsedMs: 0, ageMs: 0, satiety: 100, intimacy: 0, sickUntil: null, coinPool: 0, pearlPool: 0, shine: null, shown: false,
    })
  })
})

describe('tickFish growth', () => {
  it('keeps an egg an egg before 5 minutes and hatches it into fry at 5 minutes', () => {
    const early = tickFish(createFish('a', 1), 4 * MIN, NOW)
    expect(early.stage).toBe('egg')
    expect(early.stageElapsedMs).toBe(4 * MIN)
    const hatched = tickFish(createFish('a', 1), 5 * MIN, NOW)
    expect(hatched.stage).toBe('fry')
    expect(hatched.stageElapsedMs).toBe(0)
  })

  it('carries leftover time across several stages: egg to adult in 50 minutes', () => {
    const f = tickFish(createFish('a', 1), 50 * MIN, NOW)
    expect(f.stage).toBe('adult')
    expect(f.stageElapsedMs).toBe(0)
    expect(f.ageMs).toBe(50 * MIN)
  })

  it('carries a partial stage: 22 minutes is juvenile with 2 minutes elapsed', () => {
    const f = tickFish(createFish('a', 1), 22 * MIN, NOW)
    expect(f.stage).toBe('juvenile')
    expect(f.stageElapsedMs).toBe(2 * MIN)
  })

  it('treats negative elapsed time as zero and never mutates its input', () => {
    const input = Object.freeze(createFish('a', 1, 'fry'))
    expect(tickFish(input, -5 * MIN, NOW)).toEqual(input)
    expect(() => tickFish(input, 10 * MIN, NOW)).not.toThrow()
    expect(input.stageElapsedMs).toBe(0)
  })
})

describe('tickFish hunger', () => {
  it('drains satiety from 100 to 50 in 10 hours and to 0 in 20 hours', () => {
    const half = tickFish(createFish('a', 1, 'adult'), 10 * HOUR, NOW)
    expect(half.satiety).toBeCloseTo(50, 5)
    expect(half.sickUntil).toBeNull()
    const empty = tickFish(createFish('a', 1, 'adult'), 20 * HOUR, NOW)
    expect(empty.satiety).toBe(0)
    expect(empty.sickUntil).toBe(NOW + HOUR)
  })

  it('does not drain an egg while it is still an egg', () => {
    expect(tickFish(createFish('a', 1), 4 * MIN, NOW).satiety).toBe(100)
  })

  it('starts draining only after hatching', () => {
    const f = tickFish(createFish('a', 1), 5 * MIN + 10 * HOUR, NOW)
    expect(f.satiety).toBeCloseTo(50, 5)
  })

  it('keeps pushing the recovery timer forward while the fish is still starving', () => {
    const f = { ...createFish('a', 1, 'adult'), satiety: 0, sickUntil: NOW + HOUR }
    expect(tickFish(f, 5 * MIN, NOW).sickUntil).toBe(NOW + HOUR)
  })
})

describe('feed', () => {
  it('adds 40 satiety by default and caps at 100, but does not cure sickness by itself', () => {
    const hungry = { ...createFish('a', 1, 'adult'), satiety: 30, sickUntil: NOW }
    const fed = feed(hungry)
    expect(fed.satiety).toBe(70)
    expect(fed.sickUntil).toBe(NOW)
    expect(feed(createFish('a', 1, 'adult')).satiety).toBe(100)
    expect(feed({ ...hungry, satiety: 0 }, 15).satiety).toBe(15)
  })
})

describe('stageProgress', () => {
  it('is 0 at the start of a stage, 0.5 halfway, and 1 for adults', () => {
    expect(stageProgress(createFish('a', 1, 'fry'))).toBe(0)
    expect(stageProgress({ ...createFish('a', 1, 'fry'), stageElapsedMs: 7.5 * MIN })).toBe(0.5)
    expect(stageProgress(createFish('a', 1, 'adult'))).toBe(1)
  })
})

describe('tickFish coin production', () => {
  const RATE = 8 / HOUR // 8 coins per hour
  const adult = () => createFish('a', 1, 'adult')

  it('adds coins for adult time and keeps fractions', () => {
    const t = tickFish(adult(), HOUR, NOW, RATE)
    expect(t.coinPool).toBeCloseTo(8, 6)
    expect(tickFish(adult(), 15 * MIN, NOW, RATE).coinPool).toBeCloseTo(2, 6)
  })

  it('does nothing extra when the rate is zero or omitted', () => {
    expect(tickFish(adult(), HOUR, NOW).coinPool).toBe(0)
    expect(tickFish(adult(), HOUR, NOW, 0).coinPool).toBe(0)
  })

  it('does not pay while the fish is still growing', () => {
    const juvenile = { ...createFish('a', 1, 'juvenile'), stageElapsedMs: 0 }
    expect(tickFish(juvenile, 29 * MIN, NOW, RATE).coinPool).toBe(0)
  })

  it('pays only for the time after it became an adult', () => {
    const juvenile = { ...createFish('a', 1, 'juvenile'), stageElapsedMs: 0 }
    const t = tickFish(juvenile, 30 * MIN + HOUR, NOW, RATE)
    expect(t.stage).toBe('adult')
    expect(t.coinPool).toBeCloseTo(8, 6)
  })

  it('does not pay for time the fish was already starving', () => {
    const hungry = { ...adult(), satiety: 0 }
    expect(tickFish(hungry, HOUR, NOW, RATE).coinPool).toBe(0)
  })

  it('pays only for the fed part of a long absence, and never above the 8-hour cap', () => {
    const half = { ...adult(), satiety: 5 } // empty after 1 hour
    expect(tickFish(half, 10 * HOUR, NOW, RATE).coinPool).toBeCloseTo(8, 6)
    const t = tickFish(adult(), 100 * HOUR, NOW, RATE)
    expect(t.coinPool).toBeCloseTo(64, 6) // 8 coins/hour x 8 hours, even though 20 fed hours were earned
  })

  it('never lowers a pool that is already above a smaller cap', () => {
    const full = { ...adult(), coinPool: 100 }
    expect(tickFish(full, HOUR, NOW, RATE).coinPool).toBe(100)
  })
})


describe('sickness and recovery', () => {
  const sick = (until: number) => ({ ...createFish('a', 1, 'adult'), satiety: 50, sickUntil: until })

  it('a fed sick fish recovers once its timer has passed, and not before', () => {
    expect(tickFish(sick(NOW - 1), 1000, NOW).sickUntil).toBeNull()
    expect(tickFish(sick(NOW), 1000, NOW).sickUntil).toBeNull()
    expect(tickFish(sick(NOW + 1), 1000, NOW).sickUntil).toBe(NOW + 1)
  })

  it('a listless fish that is fed and left alone for an hour perks up again', () => {
    const fed = feed({ ...createFish('a', 1, 'adult'), satiety: 0, sickUntil: NOW + HOUR }, 100)
    const later = tickFish(fed, HOUR, NOW + HOUR)
    expect(later.satiety).toBeGreaterThan(0)
    expect(later.sickUntil).toBeNull()
  })
})

describe('fishStatus', () => {
  const fish = (satiety: number, sickUntil: number | null = null) => ({ ...createFish('a', 1, 'adult'), satiety, sickUntil })

  it('is ok, warning below 25 satiety, and sick whenever sickUntil is set', () => {
    expect(fishStatus(fish(100))).toBe('ok')
    expect(fishStatus(fish(25))).toBe('ok')
    expect(fishStatus(fish(24.9))).toBe('warning')
    expect(fishStatus(fish(0, NOW))).toBe('sick')
    expect(fishStatus(fish(90, NOW))).toBe('sick')
  })
})

describe('careCount', () => {
  it('counts the fish that are hungry or sick, not the healthy ones', () => {
    const f = (satiety: number, sickUntil: number | null) => ({ ...createFish('a', 1, 'adult'), satiety, sickUntil })
    expect(careCount([f(100, null), f(10, null), f(50, NOW), f(0, NOW)])).toBe(3)
    expect(careCount([])).toBe(0)
    expect(careCount([f(100, null)])).toBe(0)
  })
})
