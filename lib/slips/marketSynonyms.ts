export const MARKET_SYNONYMS: Record<string, string[]> = {
  shots: [
    'shots', 'total shots', 'attempts', 'player shots', 'shots attempted',
  ],
  shots_on_goal: [
    'shots on target', 'shots on goal', 'sot', 'on target',
    'player shots on target', 'to have shots on target',
    'player to have a shot on target', 'to have a shot on target',
  ],
  saves: [
    'saves', 'goalkeeper saves', 'keeper saves', 'gk saves',
    'to make saves', 'player saves', 'to make a save',
  ],
  goals: [
    'goals', 'goal scorer', 'anytime scorer', 'anytime goalscorer',
    'to score anytime', 'goalscorer', 'player goals', 'player to score',
    'to score a goal', 'scorer', 'to score at any time', 'player to score a goal',
    'to score', 'player to score 2', 'player to score a hat', 'hat-trick', 'brace',
  ],
  assists: [
    'assists', 'assist', 'to assist', 'player assists',
    'to provide an assist', 'to get an assist',
  ],
  cards: [
    'cards', 'bookings', 'yellow cards', 'red cards', 'to be carded',
    'to receive a card', 'to be booked', 'to get booked', 'booked',
    'player to be carded', 'player to receive a card',
    'to be shown a card', 'player shown a card', 'shown a card',
    'to receive a yellow', 'to be sent off',
    'red card', 'straight red', 'sent off',
  ],
  fouls_committed: [
    'fouls committed', 'fouls given', 'commits fouls', 'player to commit',
    'to commit a foul', 'to foul', 'fouls committed',
  ],
  fouls_drawn: [
    'fouls drawn', 'fouls received', 'to be fouled', 'player to be fouled',
    'fouls won', 'to win a foul',
  ],
  both_teams_to_score: [
    'both teams to score', 'btts', 'both score', 'both teams score',
    'g/g', 'btts - yes', 'btts yes', 'btts - no', 'btts no',
    'neither team to score', 'no goals', 'both teams to score - yes', 'both teams to score - no',
  ],
  total_goals: [
    'total goals', 'goals over', 'goals under', 'o/u goals',
    'match goals', 'number of goals', 'goals in match',
    'over/under goals', 'goal line', 'total match goals',
  ],
  total_corners: [
    'total corners', 'corners over', 'corners under', 'corner kicks',
    'number of corners', 'corners in match', 'match corners',
    'total match corners', 'multi corners', 'race to corners',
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
    'moneyline', 'match result', 'to win', 'match odds', '1x2', 'match winner',
    'full time result', 'home win', 'away win', 'to beat', 'win the match',
    'win the game', 'result', 'ft result', 'match betting', 'win only',
    'regular time result', '90 mins', 'full time', '1 x 2', 'to win (90 mins)', '1 x2',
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
    'asian handicap', 'asian h/cap', 'asian hcap', 'asian line',
  ],
  european_handicap: [
    'european handicap', 'handicap draw', 'eh -', 'eh +', 'handicap result',
  ],
  half_time_full_time: [
    'half time full time', 'ht/ft', 'ht ft', 'half-time/full-time',
    'half time / full time', 'halftime fulltime',
    'half-time full-time', 'ht / ft',
  ],
  win_either_half: [
    'win either half', 'to win either half', 'win a half',
    'to win a half', 'either half', 'win either',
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
    'first goalscorer', 'first scorer', 'to score first',
    'opening scorer', 'first to score', 'score first',
  ],
  last_scorer: [
    'last goalscorer', 'last scorer', 'to score last',
    'final goalscorer', 'score last',
  ],
  score_or_assist: [
    'to score or assist', 'score or assist', 'goal or assist',
    'to score or provide an assist', 'score/assist',
    'to score or get an assist',
  ],
  passes: [
    'passes', 'total passes', 'player passes', 'to make passes',
    'pass attempts',
  ],
  tackles: [
    'tackles', 'total tackles', 'player tackles', 'to make tackles',
    'successful tackles',
  ],
  clearances: [
    'clearances', 'total clearances', 'player clearances',
    'defensive clearances',
  ],
}

export const SPORTSBOOK_FILTERS: Record<string, string[]> = {
  commonNoise: [
    'cash out', 'open bets', 'my bets', 'placed', 'share slip',
    'bet builder', 'acca', 'accumulator', 'my account', 'balance',
    'odds boost', 'cashout available', 'early payout', 'best odds guaranteed',
    'bog', 'free bet', 'in-play', 'settled bets', 'request a bet',
    'request bet', 'live betting', 'promotions', 'view slip',
    'edit acca', 'each way terms', 'tap to',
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
