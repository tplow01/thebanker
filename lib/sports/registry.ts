// Sport registry — one entry per ESPN-backed sport. Soccer (Sportmonks) and
// NBA (theStatsAPI) are NOT here; they keep their existing dedicated paths.
// Adding a sport = one entry here + PlayerMatchStats fields + getStatValue cases.

export interface SportStatDef {
  /** Display label in the STATS tab, UPPERCASE. */
  label: string
  /** ESPN boxscore team-statistics `name` keys, first match wins. */
  keys: string[]
}

export interface SportConfig {
  key: string
  label: string
  espnPath: string
  /** parlay.ts / Odds API sport key for market discovery. */
  oddsApiKey: string
  icon: string
  clockShape: 'quarters' | 'innings'
  pollMs: number
  statCatalog: SportStatDef[]
}

export const SPORT_REGISTRY: Record<string, SportConfig> = {
  nfl: {
    key: 'nfl',
    label: 'NFL',
    espnPath: 'football/nfl',
    oddsApiKey: 'americanfootball_nfl',
    icon: '🏈',
    clockShape: 'quarters',
    pollMs: 20_000,
    statCatalog: [
      { label: 'TOTAL YARDS', keys: ['totalYards'] },
      { label: 'PASS YDS', keys: ['netPassingYards', 'passingYards'] },
      { label: 'RUSH YDS', keys: ['rushingYards'] },
      { label: 'FIRST DOWNS', keys: ['firstDowns'] },
      { label: 'TURNOVERS', keys: ['turnovers'] },
      { label: 'SACKS', keys: ['sacksYardsLost', 'sacks'] },
      { label: 'POSS', keys: ['possessionTime'] },
      { label: 'PENALTIES', keys: ['totalPenaltiesYards'] },
    ],
  },
  mlb: {
    key: 'mlb',
    label: 'MLB',
    espnPath: 'baseball/mlb',
    oddsApiKey: 'baseball_mlb',
    icon: '⚾',
    clockShape: 'innings',
    pollMs: 20_000,
    statCatalog: [
      { label: 'HITS', keys: ['hits'] },
      { label: 'RUNS', keys: ['runs'] },
      { label: 'ERRORS', keys: ['errors'] },
      { label: 'HOME RUNS', keys: ['homeRuns'] },
      { label: 'STRIKEOUTS', keys: ['strikeouts'] },
      { label: 'WALKS', keys: ['walks'] },
      { label: 'LOB', keys: ['leftOnBase'] },
    ],
  },
}

export function getSportConfig(sport: string | undefined): SportConfig | null {
  if (!sport) return null
  return SPORT_REGISTRY[sport.toLowerCase()] ?? null
}

export function isRegistrySport(sport: string | undefined): boolean {
  return getSportConfig(sport) !== null
}
