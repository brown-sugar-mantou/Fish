import { parseSave } from './migrate'
import { SaveError, type SaveData } from './types'

const PREFIX = 'FISH1.'

export function encodeSaveCode(data: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return PREFIX + b64
}

export function decodeSaveCode(code: string): SaveData {
  const invalid = () => new SaveError('This is not a valid save code', 'invalid-code')
  if (typeof code !== 'string' || !code.startsWith(PREFIX)) throw invalid()
  let parsed: unknown
  try {
    const b64 = code.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(b64)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw invalid()
  }
  try {
    return parseSave(parsed)
  } catch (e) {
    if (e instanceof SaveError && (e.code === 'newer-version' || e.code === 'old-version')) throw e
    throw invalid()
  }
}
