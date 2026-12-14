import { describe, it, expect } from 'vitest'
import { CharacterError, createCharacter, describeCharacterError } from '../../src/game/character'
import { sampleSave } from '../helpers'

function codeOf(fn: () => unknown): string | undefined {
  try { fn() } catch (e) { return e instanceof CharacterError ? e.code : `other:${String(e)}` }
  return undefined
}
const fresh = () => ({ ...sampleSave(), player: { ...sampleSave().player, avatar: null as string | null } })

describe('createCharacter', () => {
  it('sets the name and the avatar and leaves the rest of the player alone', () => {
    const out = createCharacter(fresh(), '小魚', 'keeper_03')
    expect(out.player).toEqual({ name: '小魚', coins: 120, avatar: 'keeper_03' })
  })

  it('trims spaces around the name', () => {
    expect(createCharacter(fresh(), '  小魚  ', 'keeper_01').player.name).toBe('小魚')
  })

  it('accepts 10 characters and refuses empty, blank or 11 characters', () => {
    expect(createCharacter(fresh(), '一二三四五六七八九十', 'keeper_01').player.name).toHaveLength(10)
    expect(codeOf(() => createCharacter(fresh(), '', 'keeper_01'))).toBe('bad-name')
    expect(codeOf(() => createCharacter(fresh(), '   ', 'keeper_01'))).toBe('bad-name')
    expect(codeOf(() => createCharacter(fresh(), '一二三四五六七八九十一', 'keeper_01'))).toBe('bad-name')
  })

  it('counts characters, not bytes, so ten emoji are fine and eleven are not', () => {
    expect(createCharacter(fresh(), '🐟'.repeat(10), 'keeper_01').player.name).toBe('🐟'.repeat(10))
    expect(codeOf(() => createCharacter(fresh(), '🐟'.repeat(11), 'keeper_01'))).toBe('bad-name')
  })

  it('refuses an avatar that is not one of the keepers', () => {
    expect(codeOf(() => createCharacter(fresh(), '小魚', 'keeper_99'))).toBe('bad-avatar')
    expect(codeOf(() => createCharacter(fresh(), '小魚', ''))).toBe('bad-avatar')
  })

  it('does not modify the save it was given, including when it fails', () => {
    const s = fresh()
    const before = JSON.stringify(s)
    createCharacter(s, '小魚', 'keeper_02')
    codeOf(() => createCharacter(s, '', 'keeper_02'))
    expect(JSON.stringify(s)).toBe(before)
  })
})

describe('describeCharacterError', () => {
  it('explains each problem in plain Chinese', () => {
    expect(describeCharacterError(new CharacterError('bad-name'))).toBe('名字要 1 到 10 個字')
    expect(describeCharacterError(new CharacterError('bad-avatar'))).toBe('請選一位館長')
    expect(describeCharacterError(new Error('x'))).toBe('發生錯誤，請再試一次')
  })
})
