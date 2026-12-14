import { describe, it, expect } from 'vitest'
import { LocalSaveStore } from '../../src/storage/localStore'
import { SaveError } from '../../src/storage/types'
import { MemStorage, sampleSave } from '../helpers'

const KEY = 'fish-save-v1'

describe('LocalSaveStore', () => {
  it('round-trips a save, reports empty as null, and clears', async () => {
    const store = new LocalSaveStore(new MemStorage())
    expect(await store.load()).toBeNull()
    await store.save(sampleSave())
    expect(await store.load()).toEqual(sampleSave())
    await store.clear()
    expect(await store.load()).toBeNull()
  })

  it('treats a non-JSON save as missing and keeps the bad value in a backup key', async () => {
    const mem = new MemStorage()
    mem.setItem(KEY, '{not json')
    expect(await new LocalSaveStore(mem).load()).toBeNull()
    expect(mem.getItem(`${KEY}.corrupt-backup`)).toBe('{not json')
  })

  it('treats a save with missing fields the same way', async () => {
    const mem = new MemStorage()
    const bad = JSON.stringify({ version: 1, savedAt: 1 })
    mem.setItem(KEY, bad)
    expect(await new LocalSaveStore(mem).load()).toBeNull()
    expect(mem.getItem(`${KEY}.corrupt-backup`)).toBe(bad)
  })

  it('starts over from a version 1 save, keeping the old one as a backup', async () => {
    const mem = new MemStorage()
    const old = JSON.stringify({ ...sampleSave(), version: 1 })
    mem.setItem(KEY, old)
    expect(await new LocalSaveStore(mem).load()).toBeNull()
    expect(mem.getItem(`${KEY}.corrupt-backup`)).toBe(old)
  })

  it('refuses to load a save from a newer version and leaves it untouched', async () => {
    const mem = new MemStorage()
    const newer = JSON.stringify({ ...sampleSave(), version: 3 })
    mem.setItem(KEY, newer)
    await expect(new LocalSaveStore(mem).load()).rejects.toMatchObject({ code: 'newer-version' })
    expect(mem.getItem(KEY)).toBe(newer)
    expect(mem.getItem(`${KEY}.corrupt-backup`)).toBeNull()
  })

  it('rejects save() with storage-unavailable when writing throws (quota full)', async () => {
    const mem = new MemStorage()
    mem.setItem = () => { throw new Error('QuotaExceededError') }
    const err = await new LocalSaveStore(mem).save(sampleSave()).catch((e) => e)
    expect(err).toBeInstanceOf(SaveError)
    expect(err.code).toBe('storage-unavailable')
  })

  it('works without any storage: load is null and save is storage-unavailable', async () => {
    const store = new LocalSaveStore(null)
    expect(await store.load()).toBeNull()
    await expect(store.save(sampleSave())).rejects.toMatchObject({ code: 'storage-unavailable' })
  })

  it('load returns null instead of throwing when reading throws', async () => {
    const mem = new MemStorage()
    mem.getItem = () => { throw new Error('SecurityError') }
    expect(await new LocalSaveStore(mem).load()).toBeNull()
  })

  it('keeps each corrupt value in its own backup slot instead of overwriting the first', async () => {
    const mem = new MemStorage()
    const store = new LocalSaveStore(mem)
    mem.setItem(KEY, '{first bad')
    await store.load()
    mem.setItem(KEY, '{second bad')
    await store.load()
    expect(mem.getItem(`${KEY}.corrupt-backup`)).toBe('{first bad')
    expect(mem.getItem(`${KEY}.corrupt-backup.2`)).toBe('{second bad')
  })

  it('stops adding backups after five slots without throwing', async () => {
    const mem = new MemStorage()
    const store = new LocalSaveStore(mem)
    for (let i = 1; i <= 7; i++) {
      mem.setItem(KEY, `{bad ${i}`)
      await expect(store.load()).resolves.toBeNull()
    }
    expect(mem.getItem(`${KEY}.corrupt-backup.5`)).toBe('{bad 5')
    expect(mem.getItem(`${KEY}.corrupt-backup.6`)).toBeNull()
  })

  it('does not fill the backup slots with copies of the same corrupt value on repeated loads', async () => {
    const mem = new MemStorage()
    const store = new LocalSaveStore(mem)
    mem.setItem(KEY, '{same bad')
    await store.load()
    await store.load()
    await store.load()
    expect(mem.getItem(`${KEY}.corrupt-backup`)).toBe('{same bad')
    expect(mem.getItem(`${KEY}.corrupt-backup.2`)).toBeNull()
  })
})
