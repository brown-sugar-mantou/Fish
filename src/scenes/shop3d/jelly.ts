/**
 * Squishy "jelly" motion for furniture: a piece set down drops in, squashes on landing and wobbles to rest; a piece
 * that is tapped gives a short squeeze. The whole model is scaled about its base (keeping its volume: wider when it
 * squashes, thinner when it stretches), so it works for every GLB without bones.
 */
export type JellyKind = 'drop' | 'poke'

/** Seconds each motion lasts. */
export const JELLY_DURATION: Record<JellyKind, number> = { drop: 0.75, poke: 0.45 }

/** How far above its spot a dropped piece starts (m), and how long the fall takes (s). */
const DROP_HEIGHT = 0.45
const FALL_TIME = 0.14

export interface JellyPose {
  /** Metres above the resting height. */
  lift: number
  /** Width and depth scale. */
  sxz: number
  /** Height scale. */
  sy: number
}

const REST: JellyPose = { lift: 0, sxz: 1, sy: 1 }

/** A damped wobble that starts at `-amp` (squashed) and settles at 0. */
function wobble(t: number, amp: number, decay: number, freq: number): number {
  return -amp * Math.exp(-decay * t) * Math.cos(freq * t)
}

/** Keep the volume: a piece that is `sy` tall is `1/sqrt(sy)` wide. */
function withVolume(sy: number, lift = 0): JellyPose {
  return { lift, sy, sxz: 1 / Math.sqrt(sy) }
}

/** The pose of a piece `t` seconds into a motion; the rest pose once it is over. */
export function jellyPose(kind: JellyKind, t: number): JellyPose {
  if (t <= 0 || t >= JELLY_DURATION[kind]) return t <= 0 && kind === 'drop' ? withVolume(1.08, DROP_HEIGHT) : REST
  if (kind === 'poke') return withVolume(1 + wobble(t, 0.12, 7, 22))
  if (t < FALL_TIME) {
    const k = t / FALL_TIME
    return withVolume(1.08, DROP_HEIGHT * (1 - k * k)) // falls faster and faster, a little stretched
  }
  const tau = t - FALL_TIME
  // fade the last part out so the motion ends exactly at rest
  const fade = Math.min(1, (JELLY_DURATION.drop - t) / 0.12)
  return withVolume(1 + wobble(tau, 0.22, 6, 16) * fade)
}
