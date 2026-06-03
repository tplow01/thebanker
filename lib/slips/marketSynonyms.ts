export const MARKET_SYNONYMS: Record<string, string[]> = {
  points: [
    'points', 'pts', 'player points', 'points scored', 'to score points',
    'pts+', 'points+', 'player pts',
  ],
  rebounds: [
    'rebounds', 'reb', 'trb', 'total rebounds', 'player rebounds',
    'boards', 'to grab rebounds',
  ],
  threes: [
    'threes', '3pm', '3-pointers', '3 pointers', 'three-pointers',
    'player threes', 'three point field goals made', '3pt made',
    'three pointers made', 'to make 3', '3-pt made',
  ],
  blocks: [
    'blocks', 'blk', 'player blocks', 'to block', 'blocked shots',
    'player to block',
  ],
  steals: [
    'steals', 'stl', 'player steals', 'to steal', 'steals recorded',
  ],
  turnovers: [
    'turnovers', 'player turnovers', 'to turn it over', 'turnovers committed',
  ],
  pra: [
    'pts+reb+ast', 'pts + reb + ast', 'points+rebounds+assists', 'points + rebounds + assists',
    'pts reb ast', 'p+r+a', 'pra', 'points rebounds assists',
  ],
  points_rebounds: [
    'pts+reb', 'pts + reb', 'points+rebounds', 'points + rebounds',
    'p+r', 'pts reb', 'points rebounds',
  ],
  points_assists: [
    'pts+ast', 'pts + ast', 'points+assists', 'points + assists',
    'p+a', 'pts ast', 'points assists',
  ],
  rebounds_assists: [
    'reb+ast', 'reb + ast', 'rebounds+assists', 'rebounds + assists',
    'r+a', 'reb ast', 'rebounds assists',
  ],
  steals_blocks: [
    'stl+blk', 'stl + blk', 'steals+blocks', 'steals + blocks',
    'steals and blocks', 'blocks and steals', 'defensive stats',
  ],
  double_double: [
    'double double', 'double-double', 'to record a double', 'to get a double',
    'to record double double', 'player to record a double-double',
    '10+ in two', 'double double yes', 'double double no',
  ],
  triple_double: [
    'triple double', 'triple-double', 'to record a triple', 'to get a triple double',
    'to record triple double', 'player to record a triple-double',
    '10+ in three', 'triple double yes', 'triple double no',
  ],
  first_basket: [
    'first basket', 'first field goal', 'first to score', 'first basket scorer',
    'first points', 'score first points', 'first two', 'to score the first basket',
    'first basket scorer of the game', 'first field goal scorer',
  ],
  point_spread: [
    'spread', 'ats', 'against the spread', 'point spread', 'handicap',
    'to win ats', 'cover the spread', '+points', '-points',
  ],
  match_winner: [
    'match winner', 'game winner', 'to win the game', 'winner', 'win outright',
    'outright winner', 'nba moneyline', 'nba winner',
  ],
  team_total_points: [
    'team total points', 'team points', 'team pts', 'team score',
    'team points o/u', 'team pts o/u',
  ],
  total_points: [
    'total points', 'game total', 'points total', 'combined points',
    'total score', 'over/under points', 'points o/u', 'pts o/u',
    'game points', 'match points total',
  ],
  shots: [
    'shots', 'total shots', 'attempts', 'player shots', 'shots attempted',
    'shot attempted', 'player shots taken', 'shots taken',
  ],
  shots_on_goal: [
    'shots on target', 'shots on goal', 'sot', 'on target',
    'player shots on target', 'player shots on goal',
    'to have shots on target',
    'player to have a shot on target', 'to have a shot on target',
  ],
  saves: [
    'saves', 'goalkeeper saves', 'goalie saves', 'keeper saves', 'gk saves',
    'to make saves', 'player saves', 'to make a save',
  ],
  goals: [
    'goals', 'goals scored', 'goal scorer', 'anytime scorer', 'anytime goalscorer',
    'anytime goal scorer', 'to score anytime', 'goalscorer', 'player goals',
    'player to score', 'to score a goal', 'scorer', 'to score at any time',
    'player to score a goal', 'to score', 'to net', 'player to score 2',
    'player to score a hat', 'hat-trick', 'brace',
  ],
  assists: [
    'assists', 'assist', 'to assist', 'player assists',
    'to provide an assist', 'to get an assist',
  ],
  cards: [
    'cards', 'bookings', 'yellow cards', 'red cards', 'player cards',
    'player yellow cards', 'player red cards', 'to be carded',
    'to receive a card', 'to be booked', 'to get booked', 'booked',
    'player to be carded', 'player to receive a card',
    'to be shown a card', 'player shown a card', 'shown a card',
    'to receive a yellow', 'to be sent off',
    'red card', 'straight red', 'sent off',
  ],
  fouls_committed: [
    'fouls committed', 'fouls given', 'commits fouls', 'player fouls',
    'player to commit', 'to commit a foul', 'to foul',
  ],
  fouls_drawn: [
    'fouls drawn', 'fouls received', 'to be fouled', 'player to be fouled',
    'fouls won', 'to win a foul',
  ],
  both_teams_to_score: [
    'both teams to score', 'btts', 'both score', 'both teams score',
    'both to score', 'g/g', 'gg', 'btts - yes', 'btts yes', 'btts - no', 'btts no',
    'neither team to score', 'no goals', 'both teams to score - yes', 'both teams to score - no',
  ],
  total_goals: [
    'total goals', 'goals over', 'goals under', 'o/u goals',
    'match goals', 'number of goals', 'goals in match', 'goals scored in match',
    'over/under goals', 'goal line', 'total match goals', 'match total goals',
    'total goals over', 'total goals under',
  ],
  total_corners: [
    'total corners', 'corners over', 'corners under', 'corner kicks',
    'number of corners', 'corners in match', 'match corners',
    'total match corners', 'multi corners', 'total corner kicks',
    'corner line', 'asian corners', 'race to corners',
    'first team to', 'corners race',
  ],
  total_cards: [
    'total cards', 'cards over', 'cards under', 'total bookings',
    'number of cards', 'cards in match', 'bookings over', 'bookings under',
    'total match cards',
  ],
  draw_no_bet: [
    'draw no bet', 'dnb', 'draw no bet -', 'draw no bet (dnb)',
  ],
  double_chance: [
    'double chance', 'dc -', '1x ', 'x2 ', '12 ',
  ],
  match_result: [
    'moneyline', 'money line', 'ml', 'match result', 'to win', 'to win match',
    'match odds', '1x2', 'match winner', 'full time result', 'home win', 'away win',
    'to beat', 'win the match', 'win the game', 'result', 'ft result', 'match betting',
    'win only', 'regular time result', '90 mins', 'full time', '1 x 2',
    'to win (90 mins)', '1 x2',
  ],
  team_total_goals: [
    'team total', 'team total goals', 'team goals',
    'to score over', 'to score under',
    'team to score', 'team goals over', 'team goals under',
    'team score over', 'team score under',
    'team total corners', 'team corners',
    'team total cards', 'team cards',
  ],
  // Section 1 — Match Legs (new)
  correct_score: [
    'correct score', 'exact score', 'scoreline', 'final score',
    'cs -', 'score to be',
  ],
  asian_handicap: [
    'asian handicap', 'asian h/cap', 'asian hcap', 'asian line', 'ah', 'spread',
  ],
  european_handicap: [
    'european handicap', 'handicap draw', 'eh -', 'eh +', 'handicap result',
    'eh', '3-way handicap',
  ],
  half_time_full_time: [
    'half time full time', 'ht/ft', 'ht ft', 'half-time/full-time',
    'half time / full time', 'halftime fulltime',
    'half-time full-time', 'ht / ft',
  ],
  win_either_half: [
    'win either half', 'to win either half', 'team to win either half',
    'win a half', 'to win a half', 'either half', 'win either',
  ],
  team_to_score_first: [
    'to score first', 'team to score first', 'score first goal',
    'first team to score', 'first goal scorer team',
    'team first scorer',
  ],
  winning_margin: [
    'winning margin', 'win by', 'to win by', 'margin of victory',
    'margin', 'victory margin',
  ],
  multi_goals: [
    'multi goals', 'goals 1-3', 'goals 2-4', 'goals 3-5', 'goals range',
    '1 - 3 goals', '2 - 4 goals', '1 or more goals',
  ],
  booking_points: [
    'booking points', 'total booking points', 'card points',
    'bookie points', 'bookings points',
  ],
  // Section 3 — Team Legs (new)
  team_clean_sheet: [
    'clean sheet', 'to keep a clean sheet', 'win to nil',
    'to win to nil', 'team clean sheet', 'keep a clean sheet',
    'clean sheets',
  ],
  team_score_in_both_halves: [
    'score in both halves', 'to score in both halves',
    'team to score in both halves', 'score in both',
    'both halves', 'team score both halves',
  ],
  team_highest_scoring_half: [
    'highest scoring half', 'most goals in', 'team highest',
    'more goals in first half', 'more goals in second half',
  ],
  // Section 4 — Player Props (new / refined)
  first_scorer: [
    'first goalscorer', 'first scorer', 'first goal scorer',
    'first player to score', 'to score first',
    'opening scorer', 'first to score', 'score first',
  ],
  last_scorer: [
    'last goalscorer', 'last scorer', 'to score last',
    'final goalscorer', 'score last',
  ],
  score_or_assist: [
    'to score or assist', 'score or assist', 'goal or assist',
    'to score or provide an assist', 'score/assist',
    'to score or get an assist', 'goals + assists', 'goals and assists', 'g+a',
  ],
  passes: [
    'passes', 'total passes', 'player passes', 'to make passes',
    'pass attempts', 'passes completed', 'pass completions', 'passes attempted',
  ],
  tackles: [
    'tackles', 'total tackles', 'player tackles', 'to make tackles',
    'successful tackles',
  ],
  clearances: [
    'clearances', 'total clearances', 'player clearances',
    'defensive clearances',
  ],
  offsides: [
    'offsides', 'offside', 'player offsides', 'caught offside',
    'to be caught offside', 'total offsides', 'player to be offside',
  ],
  interceptions: [
    'interceptions', 'player interceptions', 'to make an interception',
    'total interceptions', 'player to intercept',
  ],
  key_passes: [
    'key passes', 'player key passes', 'key pass',
  ],
  dribbles: [
    'dribbles', 'dribbles completed', 'player dribbles', 'successful dribbles',
  ],
}

export const SPORTSBOOK_FILTERS: Record<string, string[]> = {
  commonNoise: [
    'cash out', 'open bets', 'my bets', 'your bets', 'bet history', 'placed',
    'share slip', 'bet builder', 'build a bet', 'acca', 'accumulator',
    'my account', 'balance', 'odds boost', 'price boost', 'enhanced price',
    'power price', 'cashout available', 'partial cash out', 'early payout',
    'best odds guaranteed', 'bog', 'free bet', 'in-play', 'settled',
    'settled bets', 'void', 'voided', 'request a bet', 'request bet',
    'live betting', 'promotions', 'view slip', 'edit acca', 'each way terms',
    'tap to', 'place bet', 'add to betslip', 'betslip',
    'sign in', 'sign up', 'log in', 'deposit', 'withdraw',
    'refer a friend', 'terms apply', '18+', 'gamble responsibly',
    'begambleaware', 'insurance', '© 20',
    // Bet reference / receipt identifiers — never a leg
    'bet id', 'bet ref', 'bet reference', 'ticket id', 'ticket no',
    'receipt no', 'receipt number', 'booking ref', 'booking number',
    'reference no', 'reference number', 'serial no', 'serial number',
    'slip id', 'transaction id', 'transaction no',
    // Confirmation / UI messages — PP Bet Builder and similar
    'nice one', 'no bet receipt', 'good luck', 'bet placed', 'bet confirmed',
    'selections', 'receipt',
  ],
}
