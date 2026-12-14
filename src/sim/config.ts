export const SIM_CONFIG = {
  /** How long each growth stage lasts, in real milliseconds. */
  stageMs: { egg: 300_000, fry: 900_000, juvenile: 1_800_000 },
  /** Satiety (0-100) lost per millisecond once hatched: empty after 20 hours. */
  satietyDecayPerMs: 100 / (20 * 3_600_000),
  /** A starving fish goes listless (沒精神); once fed it perks up again after this long. It never dies. */
  sickRecoverMs: 3_600_000,
  /** Below this satiety a fish is shown as hungry, a warning before it goes listless. */
  warnSatiety: 25,
  /** How long a fish lives, counted from the egg. It then leaves as a memorial pearl; 45 days, so time away costs nothing real. */
  lifespanMs: 45 * 86_400_000,
  /** Dirt (0-100) a tank gains per millisecond: completely dirty after 12 hours. */
  dirtPerMs: 100 / (12 * 3_600_000),
  /** From this dirt level on, a tank's fish earn half as many coins. */
  dirtSlowThreshold: 70,
  /** The most coins a fish can have waiting, as hours of its own production. */
  /** A fed, healthy adult makes one pearl this often; at most pearlPoolCap wait to be collected. */
  pearlEveryMs: 12 * 3_600_000,
  pearlPoolCap: 2,
  coinPoolCapMs: 8 * 3_600_000,
} as const
