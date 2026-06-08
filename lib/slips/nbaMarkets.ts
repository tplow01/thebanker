// NBA market definitions with bookmaker display name variants.
// Add labels here as you find mismatches in testing.
export interface NbaMarket {
  key: string
  labels: Record<string, string[]>  // sportsbook slug → display names
  combo?: string[]  // component keys for combo markets like pts_reb_ast
}

export const NBA_MARKETS: NbaMarket[] = [
  {
    key: 'points',
    labels: {
      draftkings: ['Points', 'PTS', 'Pts', 'Points Scored'],
      fanduel: ['Points', 'PTS', 'Pts'],
      betmgm: ['Points Scored', 'Points', 'PTS'],
      prizepicks: ['Points', 'Pts', 'PTS'],
      underdog: ['Points', 'PTS'],
      sky_bet: ['Points Scored', 'Points'],
      bet365: ['Points', 'Points Scored'],
    },
  },
  {
    key: 'rebounds',
    labels: {
      draftkings: ['Rebounds', 'Reb', 'REB', 'Total Rebounds'],
      fanduel: ['Rebounds', 'Reb', 'REB'],
      betmgm: ['Total Rebounds', 'Rebounds'],
      prizepicks: ['Rebounds', 'Reb', 'REB'],
      underdog: ['Rebounds', 'REB'],
      sky_bet: ['Rebounds'],
      bet365: ['Rebounds'],
    },
  },
  {
    key: 'assists',
    labels: {
      draftkings: ['Assists', 'Ast', 'AST'],
      fanduel: ['Assists', 'Ast', 'AST'],
      betmgm: ['Assists', 'AST'],
      prizepicks: ['Assists', 'Ast', 'AST'],
      underdog: ['Assists', 'AST'],
      sky_bet: ['Assists'],
      bet365: ['Assists'],
    },
  },
  {
    key: 'threes',
    labels: {
      draftkings: ['Threes', '3-Pointers', '3PT Made', 'Three Pointers Made', '3s Made'],
      fanduel: ['3-Point Field Goals Made', '3-Pointers', 'Threes'],
      betmgm: ['3 Pointers Made', 'Threes Made'],
      prizepicks: ['3-Pointers Made', '3 Pointers', 'Threes', '3PT'],
      underdog: ['3-Pointers', 'Threes'],
      sky_bet: ['3 Pointers Made'],
      bet365: ['3-Point Field Goals Made'],
    },
  },
  {
    key: 'blocks',
    labels: {
      draftkings: ['Blocks', 'Blk', 'BLK'],
      fanduel: ['Blocks', 'BLK'],
      betmgm: ['Blocks'],
      prizepicks: ['Blocks', 'Blk', 'BLK'],
      underdog: ['Blocks', 'BLK'],
    },
  },
  {
    key: 'steals',
    labels: {
      draftkings: ['Steals', 'Stl', 'STL'],
      fanduel: ['Steals', 'STL'],
      betmgm: ['Steals'],
      prizepicks: ['Steals', 'Stl', 'STL'],
      underdog: ['Steals', 'STL'],
    },
  },
  {
    key: 'turnovers',
    labels: {
      draftkings: ['Turnovers', 'TO', 'Tov'],
      fanduel: ['Turnovers', 'TO'],
      prizepicks: ['Turnovers', 'TO'],
      underdog: ['Turnovers'],
    },
  },
  {
    key: 'pra',
    combo: ['points', 'rebounds', 'assists'],
    labels: {
      draftkings: ['Pts+Reb+Ast', 'Pts + Reb + Ast', 'Points+Rebounds+Assists'],
      fanduel: ['Pts+Reb+Ast', 'Points + Rebounds + Assists'],
      prizepicks: ['Pts+Reb+Ast', 'PRA'],
      underdog: ['Pts+Reb+Ast', 'PRA'],
    },
  },
  {
    key: 'points_rebounds',
    combo: ['points', 'rebounds'],
    labels: {
      draftkings: ['Pts+Reb', 'Pts + Reb', 'Points+Rebounds'],
      fanduel: ['Pts+Reb'],
      prizepicks: ['Pts+Reb', 'PR'],
      underdog: ['Pts+Reb'],
    },
  },
  {
    key: 'points_assists',
    combo: ['points', 'assists'],
    labels: {
      draftkings: ['Pts+Ast', 'Pts + Ast', 'Points+Assists'],
      fanduel: ['Pts+Ast'],
      prizepicks: ['Pts+Ast', 'PA'],
      underdog: ['Pts+Ast'],
    },
  },
  {
    key: 'rebounds_assists',
    combo: ['rebounds', 'assists'],
    labels: {
      draftkings: ['Reb+Ast', 'Reb + Ast', 'Rebounds+Assists'],
      fanduel: ['Reb+Ast'],
      prizepicks: ['Reb+Ast', 'RA'],
      underdog: ['Reb+Ast'],
    },
  },
  {
    key: 'double_double',
    labels: {
      draftkings: ['Double Double', 'Double-Double'],
      fanduel: ['Double Double'],
      prizepicks: ['Double Double'],
    },
  },
  {
    key: 'triple_double',
    labels: {
      draftkings: ['Triple Double', 'Triple-Double'],
      fanduel: ['Triple Double'],
      prizepicks: ['Triple Double'],
    },
  },
  {
    key: 'fantasy_score',
    labels: {
      prizepicks: ['Fantasy Score', 'Fantasy Pts', 'Fantasy Points'],
      underdog: ['Fantasy Score'],
    },
  },
]

// All known labels flattened to a lookup map: lowercase label → market key
export const LABEL_TO_MARKET: Map<string, string> = new Map(
  NBA_MARKETS.flatMap(m =>
    Object.values(m.labels).flatMap(labels =>
      labels.map(l => [l.toLowerCase(), m.key])
    )
  )
)

// Sportsbook detection keywords
export const SPORTSBOOK_SIGNATURES: Record<string, string[]> = {
  draftkings: ['DraftKings', 'DRAFTKINGS', 'draftkings.com'],
  fanduel: ['FanDuel', 'FANDUEL', 'fanduel.com'],
  betmgm: ['BetMGM', 'BETMGM', 'betmgm.com'],
  prizepicks: ['PrizePicks', 'PRIZEPICKS', 'prizepicks.com'],
  underdog: ['Underdog', 'UNDERDOG', 'underdogfantasy.com'],
  bet365: ['bet365', 'BET365'],
  sky_bet: ['Sky Bet', 'SKYBET', 'skybet.com'],
  paddy_power: ['Paddy Power', 'PADDY POWER', 'paddypower.com'],
  betfair: ['Betfair', 'BETFAIR', 'betfair.com'],
}
