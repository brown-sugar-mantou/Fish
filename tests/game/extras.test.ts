import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS, awardAchievements } from '../../src/game/extras'
import { seenSpecies } from '../../src/game/goals'
import { createFish } from '../../src/sim/fish'
import { NOW, sampleSave } from '../helpers'

describe('badges are given out by themselves', () => {
  it('has unique ids and no emoji in titles', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    for (const a of ACHIEVEMENTS) expect(a.title).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  it('gives nothing when nothing is met', () => {
    const s = sampleSave()
    const res = awardAchievements(s)
    expect(res.awarded).toEqual([])
    expect(res.save).toBe(s)
  })

  it('awards a met badge once, with its coins', () => {
    const s = { ...sampleSave(), fish: Array.from({ length: 5 }, (_, i) => createFish(`f${i}`, 1, 'adult')) }
    const first = awardAchievements(s)
    expect(first.awarded.map((a) => a.id)).toEqual(['fish_5'])
    expect(first.save.player.coins).toBe(s.player.coins + 100)
    expect(first.save.achievementsClaimed).toEqual(['fish_5'])
    const again = awardAchievements(first.save)
    expect(again.awarded).toEqual([])
    expect(again.save).toBe(first.save)
  })

  it('pays every badge met at the same time', () => {
    const s = { ...sampleSave(), player: { ...sampleSave().player, coins: 1000 }, staffUnlocked: ['staff_guide'] }
    const res = awardAchievements(s)
    expect(res.awarded.map((a) => a.id).sort()).toEqual(['coins_1000', 'staff_1'])
    expect(res.save.player.coins).toBe(1000 + 200 + 150)
  })
})

describe('seenSpecies', () => {
  it('counts fish kept now and in the memorial', () => {
    const s = { ...sampleSave(), memorial: [{ fishId: 'old', speciesId: 7, diedAt: NOW, livedMs: 1 }] }
    expect([...seenSpecies(s)].sort()).toEqual([1, 2, 7])
  })
})
