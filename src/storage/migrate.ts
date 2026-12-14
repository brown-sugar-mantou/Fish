import { ZONES, type Zone } from '../data/types'
import { BASE_DISPLAY_CAP } from '../data/economy'
import { RETILE_CELLS, RETILE_GROUNDS, cellKey, type Ground } from '../scenes/shop3d/plaza'
import { MAX_FURNITURE, furnitureById, type PlacedFurniture } from '../data/furniture'
import { SPECIES } from '../data/species'
import { STAGES, type FishState } from '../sim/fish'
import { SAVE_VERSION, SaveError, type MemorialPearl, type PlacedDecor, type SaveData } from './types'

const corrupt = (why: string) => new SaveError(`Corrupt save: ${why}`, 'corrupt')
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseFish(raw: unknown, i: number): FishState {
  if (!isObj(raw)) throw corrupt(`fish[${i}] is not an object`)
  const { id, speciesId, stage, stageElapsedMs, ageMs, satiety, intimacy, sickUntil } = raw
  if (typeof id !== 'string' || !id) throw corrupt(`fish[${i}].id`)
  if (!Number.isInteger(speciesId)) throw corrupt(`fish[${i}].speciesId`)
  if (!(STAGES as readonly unknown[]).includes(stage)) throw corrupt(`fish[${i}].stage`)
  if (![stageElapsedMs, ageMs, satiety, intimacy].every(isNum)) throw corrupt(`fish[${i}] numbers`)
  if (sickUntil !== null && !isNum(sickUntil)) throw corrupt(`fish[${i}].sickUntil`)
  if (raw.coinPool !== undefined && !isNum(raw.coinPool)) throw corrupt(`fish[${i}].coinPool`)
  if (raw.pearlPool !== undefined && !isNum(raw.pearlPool)) throw corrupt(`fish[${i}].pearlPool`)
  if (raw.shown !== undefined && typeof raw.shown !== 'boolean') throw corrupt(`fish[${i}].shown`)
  const shine = raw.shine ?? null
  if (shine !== null && (!isObj(shine) || !isNum(shine.mult) || !isNum(shine.until))) throw corrupt(`fish[${i}].shine`)
  return {
    ...(raw as unknown as FishState),
    shine: shine === null ? null : { mult: (shine as { mult: number }).mult, until: (shine as { until: number }).until },
    shown: raw.shown === undefined ? (undefined as unknown as boolean) : (raw.shown as boolean),
    coinPool: raw.coinPool === undefined ? 0 : (raw.coinPool as number),
    pearlPool: raw.pearlPool === undefined ? 0 : (raw.pearlPool as number),
  }
}

function parseInventory(raw: unknown): Record<string, number> {
  if (raw === undefined) return {}
  if (!isObj(raw)) throw corrupt('inventory')
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(raw)) {
    if (!isNum(n) || !Number.isInteger(n) || n < 0) throw corrupt(`inventory.${id}`)
    out[id] = n
  }
  return out
}

function parseDecor(raw: unknown): PlacedDecor[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw corrupt('decor')
  return raw.map((d, i) => {
    if (!isObj(d) || typeof d.uid !== 'string' || !d.uid || typeof d.itemId !== 'string') throw corrupt(`decor[${i}]`)
    if (!(ZONES as readonly unknown[]).includes(d.zone) || !isNum(d.x) || !isNum(d.y)) throw corrupt(`decor[${i}]`)
    return { uid: d.uid, itemId: d.itemId, zone: d.zone as Zone, x: d.x, y: d.y }
  })
}

function parseMemorial(raw: unknown): MemorialPearl[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw corrupt('memorial')
  return raw.map((m, i) => {
    if (!isObj(m) || typeof m.fishId !== 'string' || !Number.isInteger(m.speciesId) || !isNum(m.diedAt) || !isNum(m.livedMs)) {
      throw corrupt(`memorial[${i}]`)
    }
    return { fishId: m.fishId, speciesId: m.speciesId as number, diedAt: m.diedAt, livedMs: m.livedMs }
  })
}

function parseClaimed(raw: unknown): string[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw) || raw.some((id) => typeof id !== 'string')) throw corrupt('claimed')
  return [...new Set(raw as string[])]
}

function parseReputation(raw: unknown): number {
  if (raw === undefined) return 0
  if (!isNum(raw) || raw < 0) throw corrupt('reputation')
  return raw
}

/** Only a real `true` opens the market; anything else (or nothing) leaves it closed. */
function parseMarket(raw: unknown): boolean {
  return raw === true
}

/** The tunnel's fish room: only a known zone counts; anything else leaves the tunnel unbought. */
function parseTunnel(raw: unknown): Zone | null {
  return typeof raw === 'string' && (ZONES as readonly string[]).includes(raw) ? (raw as Zone) : null
}

/** Placed furniture: bad entries (unknown item, odd position or turn, repeated uid) are dropped one by one. */
function parseFurniture(raw: unknown): PlacedFurniture[] {
  if (!Array.isArray(raw)) return []
  const out: PlacedFurniture[] = []
  const uids = new Set<string>()
  for (const d of raw) {
    if (out.length >= MAX_FURNITURE) break
    if (!isObj(d) || typeof d.uid !== 'string' || !d.uid || uids.has(d.uid)) continue
    if (typeof d.itemId !== 'string' || !furnitureById(d.itemId)) continue
    if (!isNum(d.x) || !isNum(d.z) || (d.rot !== 0 && d.rot !== 1 && d.rot !== 2 && d.rot !== 3)) continue
    uids.add(d.uid)
    out.push({
      uid: d.uid,
      itemId: d.itemId,
      x: d.x,
      z: d.z,
      rot: d.rot,
      ...(typeof d.mount === 'string' ? { mount: d.mount } : {}),
      // a display tank always belongs to a fish room (an old or damaged entry without one goes to the freshwater room)
      ...((ZONES as readonly unknown[]).includes(d.zone) ? { zone: d.zone as Zone } : furnitureById(d.itemId)?.tank ? { zone: 'freshwater' as Zone } : {}),
    })
  }
  return out
}

function parseFurnitureStock(raw: unknown): Record<string, number> {
  if (!isObj(raw)) return {}
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(raw)) if (furnitureById(id) && Number.isInteger(n) && (n as number) > 0) out[id] = n as number
  return out
}

function parseGround(raw: unknown): Record<string, Ground> {
  if (!isObj(raw)) return {}
  const cells = new Set(RETILE_CELLS.map(cellKey))
  const out: Record<string, Ground> = {}
  for (const [key, g] of Object.entries(raw)) if (cells.has(key) && (RETILE_GROUNDS as readonly unknown[]).includes(g)) out[key] = g as Ground
  return out
}

function parseOrderDoneAt(raw: unknown): Record<string, number> {
  if (raw === undefined) return {}
  if (!isObj(raw)) throw corrupt('orderDoneAt')
  const out: Record<string, number> = {}
  for (const [id, at] of Object.entries(raw)) {
    if (!isNum(at)) throw corrupt(`orderDoneAt.${id}`)
    out[id] = at
  }
  return out
}

function parseDirt(raw: unknown): Record<Zone, number> {
  if (raw === undefined) return { freshwater: 0, coral: 0, deepsea: 0 }
  if (!isObj(raw)) throw corrupt('dirt')
  const out = {} as Record<Zone, number>
  for (const z of ZONES) {
    const v = raw[z]
    if (!isNum(v)) throw corrupt(`dirt.${z}`)
    out[z] = Math.min(100, Math.max(0, v))
  }
  return out
}

/** A save from before the hall showed chosen fish: the first fish of each tank go on display, up to what the hall holds. */
function markDisplay(fish: FishState[]): FishState[] {
  const used: Record<Zone, number> = { freshwater: 0, coral: 0, deepsea: 0 }
  const zoneOf = new Map(SPECIES.map((s) => [s.id, s.zone]))
  return fish.map((f) => {
    if (typeof f.shown === 'boolean') return f
    const zone = zoneOf.get(f.speciesId)
    const room = zone !== undefined && f.stage !== 'egg' && used[zone] < BASE_DISPLAY_CAP[zone]
    if (room) used[zone as Zone]++
    return { ...f, shown: room }
  })
}

/** Validate untrusted data as a save of the current version. */
export function parseSave(raw: unknown): SaveData {
  if (!isObj(raw)) throw corrupt('not an object')
  const { version } = raw
  if (!isNum(version) || !Number.isInteger(version) || version < 1) throw corrupt('version')
  // Saves from before the simplified economy are not converted: the player starts a new game.
  if (version < SAVE_VERSION) throw new SaveError(`Save version ${version} is older than supported ${SAVE_VERSION}`, 'old-version')
  if (version > SAVE_VERSION) {
    throw new SaveError(`Save version ${version} is newer than supported ${SAVE_VERSION}`, 'newer-version')
  }
  if (!isNum(raw.savedAt) || !isNum(raw.openedAt)) throw corrupt('timestamps')
  const player = raw.player
  if (!isObj(player) || typeof player.name !== 'string' || !isNum(player.coins)) {
    throw corrupt('player')
  }
  if (player.avatar !== undefined && player.avatar !== null && typeof player.avatar !== 'string') throw corrupt('player.avatar')
  if (player.outfit !== undefined && player.outfit !== null && typeof player.outfit !== 'string') throw corrupt('player.outfit')
  if (!Array.isArray(raw.fish)) throw corrupt('fish list')
  const ids = new Set<string>()
  const rawFish = raw.fish.map((f, i) => {
    const parsed = parseFish(f, i)
    if (ids.has(parsed.id)) throw corrupt(`fish[${i}].id is a duplicate`)
    ids.add(parsed.id)
    return parsed
  })
  const fish = markDisplay(rawFish)
  return {
    ...(raw as unknown as SaveData),
    player: {
      name: player.name,
      coins: player.coins,
      avatar: (player.avatar as string | null | undefined) ?? null,
      ...(typeof player.outfit === 'string' ? { outfit: player.outfit } : {}),
      ...(player.qChar && typeof player.qChar === 'object' ? { qChar: player.qChar as Record<string, unknown> } : {}),
      ...(typeof player.qPortrait === 'string' ? { qPortrait: player.qPortrait } : {}),
    },
    fish,
    inventory: parseInventory(raw.inventory),
    decor: parseDecor(raw.decor),
    dirt: parseDirt(raw.dirt),
    memorial: parseMemorial(raw.memorial),
    claimed: parseClaimed(raw.claimed),
    reputation: parseReputation(raw.reputation),
    orderDoneAt: parseOrderDoneAt(raw.orderDoneAt),
    market: parseMarket(raw.market),
    tunnel: parseTunnel(raw.tunnel),
    furniture: parseFurniture(raw.furniture),
    furnitureStock: parseFurnitureStock(raw.furnitureStock),
    ground: parseGround(raw.ground),
    ...(raw.tutorialStep === 'done' || typeof raw.tutorialStep === 'number' ? { tutorialStep: raw.tutorialStep } : {}),
    ...(typeof raw.worldMigrated === 'boolean' ? { worldMigrated: raw.worldMigrated } : {}),
    ...(Array.isArray(raw.staffUnlocked) ? { staffUnlocked: raw.staffUnlocked.filter((x): x is string => typeof x === 'string') } : {}),
    ...(raw.dailyCheckIn && typeof raw.dailyCheckIn === 'object' ? { dailyCheckIn: raw.dailyCheckIn as { lastDate: string; streak: number } } : {}),
    ...(Array.isArray(raw.achievementsClaimed) ? { achievementsClaimed: raw.achievementsClaimed.filter((x): x is string => typeof x === 'string') } : {}),
    ...(Array.isArray(raw.unlockedCosmetics) ? { unlockedCosmetics: raw.unlockedCosmetics.filter((x): x is string => typeof x === 'string') } : {}),
    ...(raw.interactiveResults && typeof raw.interactiveResults === 'object' ? { interactiveResults: raw.interactiveResults as SaveData['interactiveResults'] } : {}),
  }
}
