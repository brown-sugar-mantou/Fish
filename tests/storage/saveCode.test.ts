import { describe, it, expect } from 'vitest'
import { encodeSaveCode, decodeSaveCode } from '../../src/storage/saveCode'
import { sampleSave } from '../helpers'

function codeOf(fn: () => unknown): string | undefined {
  try { fn() } catch (e) { return (e as { code?: string }).code }
  return undefined
}

describe('save code', () => {
  it('round-trips a save including Chinese text', () => {
    const save = sampleSave()
    const code = encodeSaveCode(save)
    expect(code.startsWith('FISH1.')).toBe(true)
    expect(decodeSaveCode(code)).toEqual(save)
  })

  it('rejects garbage, a bad prefix and a bad body as invalid-code', () => {
    expect(codeOf(() => decodeSaveCode('hello'))).toBe('invalid-code')
    expect(codeOf(() => decodeSaveCode('FISH1.@@@'))).toBe('invalid-code')
    expect(codeOf(() => decodeSaveCode('FISH1.' + btoa('not json')))).toBe('invalid-code')
    expect(codeOf(() => decodeSaveCode(''))).toBe('invalid-code')
  })

  it('rejects a well-formed code whose content is not a save as invalid-code', () => {
    expect(codeOf(() => decodeSaveCode('FISH1.' + btoa('{"version":2}')))).toBe('invalid-code')
  })

  it('rejects a code from before the simplified economy as old-version', () => {
    const code = encodeSaveCode({ ...sampleSave(), version: 1 })
    expect(codeOf(() => decodeSaveCode(code))).toBe('old-version')
  })

  it('rejects a code from a newer version as newer-version', () => {
    const code = encodeSaveCode({ ...sampleSave(), version: 3 })
    expect(codeOf(() => decodeSaveCode(code))).toBe('newer-version')
  })
})
