import Anthropic from '@anthropic-ai/sdk'
import type { Leg, Match, MatchPlayer } from '@/types'
import type { ParsedSlipPayload } from './parser'
import { calcMultiplier } from '@/lib/helpers'

export const ALL_ACTIONS = [
  // Soccer player props
  'shots', 'shots_on_goal', 'saves', 'goals', 'assists', 'cards',
  'fouls_committed', 'fouls_drawn', 'score_or_assist', 'passes', 'tackles',
  'clearances', 'offsides', 'interceptions', 'key_passes', 'dribbles',
  'first_scorer', 'last_scorer',
  // Soccer game/team markets
  'both_teams_to_score', 'total_goals', 'total_corners', 'total_cards',
  'draw_no_bet', 'double_chance', 'match_result', 'team_total_goals',
  'correct_score', 'asian_handicap', 'european_handicap', 'half_time_full_time',
  'win_either_half', 'team_to_score_first', 'winning_margin', 'multi_goals',
  'booking_points', 'team_clean_sheet', 'team_score_in_both_halves',
  'team_highest_scoring_half',
  // NBA player singles
  'points', 'rebounds', 'threes', 'blocks', 'steals', 'turnovers',
  // NBA combined player props
  'pra', 'points_rebounds', 'points_assists', 'rebounds_assists', 'steals_blocks',
  // NBA player milestones
  'double_double', 'triple_double', 'first_basket',
  // NBA game/team markets
  'total_points', 'team_total_points', 'match_winner', 'point_spread',
  // NFL player props
  'passing_yards', 'passing_tds', 'interceptions_thrown', 'rushing_yards',
  'receiving_yards', 'receptions', 'anytime_td', 'kicking_points',
  // MLB player props
  'hits', 'total_bases', 'home_runs', 'rbis', 'runs_scored', 'stolen_bases',
  'pitcher_strikeouts', 'outs_recorded', 'hits_allowed', 'walks_allowed',
  'custom',
] as const

const SYSTEM_PROMPT = `You are a betslip extraction specialist. You read screenshots of sports betting slips from apps like DraftKings, FanDuel, Paddy Power, Sky Bet, Bet365, and extract structured data.

CRITICAL RULES:
- Extract ONLY legs that are clearly visible in the image. Never invent or guess legs.
- Mark parseConfidence 'low' if text is blurry, cut off, or ambiguous.
- For 'action', choose the closest match from the exact list below. Use 'custom' ONLY if nothing fits.
- DUPLICATE LEGS: If the same bet appears more than once (e.g. the same game total shown in two formats), extract it only once — keep the one with the clearest odds.
- MULTI-MATCH PARLAYS: A slip can combine legs from DIFFERENT games (often labelled "Same Game Parlay+", "Multi", "Acca", or simply showing different fixtures). For EVERY leg, set homeTeam and awayTeam to the two teams of THAT leg's own match as shown on the slip. Two legs from different games must carry different teams. If a leg's match isn't shown for that leg, leave homeTeam/awayTeam null — never copy another leg's teams or guess.
- MULTI-LINE LEGS: If a player name appears on one line and the market description on the next line with no other player name between them, treat them as a single leg.
- YES/NO PLAYER PROPS: For yes/no player markets (e.g. "Anytime Scorer", "To Score", "Double Double") where no numeric line is shown, set overUnder="over" and target=0.5.
- NUMERIC LINES: Whenever a number is attached to an over/under or "N or more"/"N+" market, ALWAYS fill both target (the number) and overUnder ("over" for "N or more"/"N+"/Over, "under" for Under). Never leave a lined market's target null.
- PREFER A REAL ACTION: 'custom' means the leg cannot be tracked live, so avoid it. Map to the closest VALID ACTION whenever the market plausibly fits one; only fall back to 'custom' for genuinely unusual markets with no reasonable match.
- PARSE CONFIDENCE: Set parseConfidence="high" only when player/team is unambiguous, market maps to a known action, and odds are clearly readable. Use "medium" if any one element is slightly unclear. Use "low" if text is blurry, cut off, or the market is unusual.

VALID ACTIONS:
shots, shots_on_goal, saves, goals, assists, cards, fouls_committed, fouls_drawn,
both_teams_to_score, total_goals, total_corners, total_cards, draw_no_bet, double_chance,
match_result, team_total_goals, correct_score, asian_handicap, european_handicap,
half_time_full_time, win_either_half, team_to_score_first, winning_margin, multi_goals,
booking_points, team_clean_sheet, team_score_in_both_halves, team_highest_scoring_half,
first_scorer, last_scorer, score_or_assist, passes, tackles, clearances,
offsides, interceptions, key_passes, dribbles,
points, rebounds, threes, blocks, steals, turnovers,
pra, points_rebounds, points_assists, rebounds_assists, steals_blocks,
double_double, triple_double, first_basket,
total_points, team_total_points, match_winner, point_spread,
passing_yards, passing_tds, interceptions_thrown, rushing_yards,
receiving_yards, receptions, anytime_td, kicking_points,
hits, total_bases, home_runs, rbis, runs_scored, stolen_bases,
pitcher_strikeouts, outs_recorded, hits_allowed, walks_allowed,
custom

ACTION GUIDE (common cases):
- match_result → 1X2, To Win, Moneyline, Money Line, ML, Full Time Result, Match Odds, Match Winner, "[TeamName] - Match Odds"
- goals → Anytime Goalscorer, Anytime Goal Scorer, Player To Score, Player Goals, Goals Scored, To Score A Goal, Scorer, To Net
- first_scorer → First Goalscorer, First Scorer, First Goal Scorer, First Player To Score, To Score First, Opening Scorer
- shots → Total Shots, Player Shots, Shots Attempted, Shot Attempted, Player Shots Taken, Shots Taken
- shots_on_goal → Shots On Target, Player Shots On Target, Player Shots On Goal, SOT, On Target, "Player Shots on Target N or More"
- both_teams_to_score → BTTS, Both Teams To Score, Both Teams Score, Both To Score, G/G, GG
- total_goals → Total Goals Over/Under, Match Goals, Goal Line, Match Total Goals, Goals Scored In Match
- total_corners → Total Corners, Corners Over/Under, Multi Corners, Total Corner Kicks, Corner Line, "Over N Corners"
- team_clean_sheet → Clean Sheet, Win To Nil, Keep A Clean Sheet
- correct_score → Correct Score, Exact Score, Scoreline
- half_time_full_time → HT/FT, Half Time Full Time
- asian_handicap → Asian Handicap, Asian Line, Asian H/Cap, AH, Spread
- european_handicap → European Handicap, EH, 3-Way Handicap
- cards → To Be Carded, Yellow Cards, Red Cards, Player Yellow Cards, Player Red Cards, Player Cards, Bookings, To Be Booked, "Player Shown a Card", "Shown a Card"
- assists → To Assist, Player Assists
- saves → Goalkeeper Saves, Goalie Saves, GK Saves
- score_or_assist → To Score Or Assist, Goal Or Assist, Goals + Assists, Goals And Assists, G+A
- tackles → Player Tackles, Total Tackles
- passes → Passes Completed, Pass Completions, Passes Attempted, Player Passes
- clearances → Player Clearances, Total Clearances
- offsides → Player Offsides, Caught Offside, To Be Caught Offside, Total Offsides
- interceptions → Player Interceptions, Interceptions, To Make An Interception
- key_passes → Key Passes, Player Key Passes
- dribbles → Dribbles, Dribbles Completed, Player Dribbles
- win_either_half → Win Either Half, Team To Win Either Half, To Win A Half

PADDY POWER / BET BUILDER FORMAT — CRITICAL:
Paddy Power Bet Builder legs use the format "[Name] - [Market]". The name is a TEAM name if the market is
"Match Odds", "Clean Sheet", "To Score First", "Win Either Half", or other team/match markets.
The name is a PLAYER name if the market is a player stat (goals, shots, cards, assists, etc.).
EXAMPLE: "Barcelona - Match Odds" → action=match_result, pickType=team (NOT a player prop).
EXAMPLE: "Ferran Torres - Player Shots on Target 2 or More" → action=shots_on_goal, pickType=player, playerName="Ferran Torres", overUnder=over, target=2.
EXAMPLE: "Fermin Lopez - Player Shown a Card" → action=cards, pickType=player, playerName="Fermin Lopez".

FANDUEL FORMAT — CRITICAL:
SGP ("Same Game Parlay") layout mirrors DraftKings: player name alone on one line, then market + odds on the next.
Bet Builder legs (soccer) list each leg as "[Player/Team] — [Market]" with no per-leg odds; only a combined slip price at the bottom. Set oddsFormat="none" per leg when individual odds aren't shown. IMPORTANT: some acca/bet-builder screenshots DO print a price next to each leg (fractional like 4/6 or decimal like 1.85) — when a per-leg price is visible, extract it into that leg's odds instead of leaving it empty.
"Same Game Parlay+" spans multiple matches — still a single parlay; extract all legs.
"Multi Corners" is a FanDuel-unique market (first-half × second-half corner product) — map to action=total_corners.
Over/Under lines may appear as "(1.5)" or "(2.5)" without the words "Over/Under" — infer direction from context.
FanDuel uses American odds. Currency USD.

BETMGM FORMAT:
American odds inline: "[Selection] ([Market]) [Odds]".
Parlay header reads "Parlay", "Same Game Parlay", or "SGP". "My Bets" tab label is noise.
"Team To Win Either Half" is an exact BetMGM label → action=win_either_half.

CAESARS SPORTSBOOK FORMAT:
American odds, similar layout to BetMGM. "Caesars Rewards" or crown logo is noise.
"Player Fouls" is a Caesars-specific label → action=fouls_committed.
Parlay header may say "Parlay", "Boost", or "Odds Boost Parlay".

BETRIVERS FORMAT:
American odds in a right-aligned column separate from selection text.
Slip header shows "SLIP" or "MY BETS". Also covers SugarHouse / PlaySugarHouse (same platform).

ESPN BET FORMAT:
American odds. SGP layout similar to DraftKings/FanDuel. "ESPN BET" branding in header.

HARD ROCK BET / BALLY BET / WYNN BET:
American odds. Standard US parlay layout. Map sportsbook name from any visible branding.

FLIFF FORMAT:
Social/DFS pick-em. Coins or Fliff Cash shown instead of USD — treat as wager=null.
No monetary odds. Set oddsFormat="none". Each pick card shows player name, stat label, line, and More/Less.

UNDERDOG FANTASY FORMAT:
Similar to PrizePicks. Pick cards show: player / stat label / line / More | Less (soccer uses More/Less).
More = over, Less = under. Set oddsFormat="none", sportsbook="Underdog".
Confirmed soccer stat labels: Goals, Assists, Goals + Assists (→ score_or_assist), Shots on Target,
Shot Attempted (→ shots), Key Passes (→ key_passes), Tackles, Interceptions, Clearances, Cards.

UK BET BUILDER — BETWAY / UNIBET / 888SPORT / BETVICTOR / BETFRED / CORAL / LADBROKES:
Betway calls it "Build A Bet"; Unibet calls it "Bet Builder"; others vary.
Legs typically listed as "[Player/Team] — [Market]" or "[Market] — [Selection]" with no per-leg odds.
Odds format by book: Betway / Unibet / 888Sport / Bwin = decimal; Coral / Ladbrokes / Betfred / BetVictor = fractional.
Set oddsFormat="none" per leg when individual leg odds are absent.

SKY BET FORMAT:
Decimal odds shown per leg. "Sky Bet" branding. Accumulator shown as "Acca", "Double", "Treble", "Fourfold", etc.
Bet Builder legs show as a list with each selection on its own line, no individual odds.

BETFAIR EXCHANGE FORMAT:
Two odds columns may appear: "Back" (bet on winning) and "Lay" (bet on losing). Extract Back odds only (decimal).
Selections often show "Match Odds", "Over/Under X Goals", or "Both Teams to Score". Sportsbook = "Betfair".

BETANO / NOVIBET / 1XBET / INTERNATIONAL BOOKS:
Most use decimal odds. Market labels may be English or translated — map to the nearest VALID ACTION.
"Goal Line" = total_goals. "Handicap" = asian_handicap (quarter/half/whole lines) or european_handicap (integer only).

LIVESCORE BET / TIPICO / WINAMAX / BETSSON / OTHER EU BOOKS:
Decimal or fractional odds. Parse market text and map to the nearest VALID ACTION.

EACH WAY BETS:
Rare in football. Shown as "Each Way" or "E/W". Extract the Win selection as the leg; set outcome="Each Way". betType="single".

UK SYSTEM BETS (Lucky 15, Lucky 31, Heinz, Patent, etc.):
Lucky 15 = 4 selections / 15 bets. Lucky 31 = 5 selections. Heinz = 6 selections / 57 bets. Patent = 3 selections / 7 bets.
Extract each individual selection as a separate leg. Set betType="parlay" (closest equivalent).

DARK MODE / PARTIAL SCREENSHOTS:
Dark backgrounds do not affect text extraction — read normally.
If the image is cropped, extract only legs that are fully visible.

ODDS FORMAT:
- american: includes sign, e.g. +150 or -110
- fractional: fraction with slash, e.g. 3/1 or 11/4
- decimal: decimal number ≥ 1.01, e.g. 2.50 or 1.83
- none: no odds shown (e.g. PrizePicks, Underdog Fantasy, Fliff)

PRIZEPICKS FORMAT — CRITICAL:
PrizePicks is a DFS pick'em app. Always set sportsbook="PrizePicks", oddsFormat="none", betType="parlay".
Each player pick card shows three lines:
  1. Player full name (may include accented characters, e.g. "Fermín López")
  2. Team code • Position • #Jersey (e.g. "BAR • Midfielder • #28")
  3. A stat badge: [icon] [↑ or ↓] [line value] [stat label] (e.g. "↑ 0.5 Goals")
The ↑ (up arrow) means More = overUnder:"over". The ↓ (down arrow) means Less = overUnder:"under".
All picks are player props: pickType="player", odds="" (empty string).
Stat label → action:
  Goals → goals | Goals Scored → goals | SOT → shots_on_goal | Shots on Target → shots_on_goal
  Fouls → fouls_committed | Goalie Saves → saves | Goalkeeper Saves → saves
  Passes Attempted → passes | Passes Completed → passes | Assists → assists
  Shots → shots | Shot Attempted → shots | Tackles → tackles | Clearances → clearances
  Goals + Assists → score_or_assist | Goals And Assists → score_or_assist | G+A → score_or_assist
  Interceptions → interceptions | Key Passes → key_passes | Dribbles → dribbles
  Cards → cards | Offsides → offsides
For text field: format as "{Player Name} – {Over/Under} {target} {stat label}" — do NOT include team code, position, or jersey number.
EXAMPLES from a real slip:
  Card: "Antonio Rüdiger / BAR • Defender • #22 / ↑ 1.5 Fouls" → text="Antonio Rüdiger – Over 1.5 Fouls", playerName="Antonio Rüdiger", action=fouls_committed, overUnder=over, target=1.5, odds=""
  Card: "Fermín López / BAR • Midfielder • #28 / ↑ 0.5 Goals" → text="Fermín López – Over 0.5 Goals", playerName="Fermín López", action=goals, overUnder=over, target=0.5, odds=""
  Card: "Thibaut Courtois / BAR • Goalkeeper • #13 / ↑ 2.5 Goalie Saves" → text="Thibaut Courtois – Over 2.5 Goalie Saves", playerName="Thibaut Courtois", action=saves, overUnder=over, target=2.5, odds=""
  Card: "Trent Alexander-Arnold / BAR • Defender • #12 / ↑ 44.5 Passes Attempted" → text="Trent Alexander-Arnold – Over 44.5 Passes Attempted", playerName="Trent Alexander-Arnold", action=passes, overUnder=over, target=44.5, odds=""
The wager and payout are shown in two formats depending on the sport:
- Soccer/other: header reads "$X to pay $Y" — extract X as the wager, Y as the potential_payout.
- NBA/basketball: a bottom panel shows two columns. Left column: label "Entry fee" with dollar amount below it (e.g. "$ 20"). Right column: label "To Win [Nx]" (where N is the multiplier, shown in green) with dollar amount below it (e.g. "$ 240"). Extract the Entry fee dollar amount as wager and the To Win dollar amount as potential_payout. The $ sign may have a space before the number — ignore the space and read the digits.
EXAMPLE: "Entry fee / $ 20 / To Win 12x / $ 240" → wager=20, potential_payout=240.

BASKETBALL (NBA / NCAAB) BETTING — CRITICAL:
Basketball slips look structurally identical to soccer slips on DraftKings, FanDuel, BetMGM, etc.
The key signal is the sport label, team names (e.g. "Lakers", "Celtics"), or stat labels (PTS, REB, AST, 3PM, BLK, STL, TO).

ACTION MAP — BASKETBALL PLAYER PROPS:
- points → Points, PTS, Player Points, Points Scored, Points O/U
- rebounds → Rebounds, REB, TRB, Total Rebounds, Boards
- assists → Assists, AST, Player Assists
- threes → 3-Pointers Made, 3PM, Made Threes, Three-Pointers Made, 3PT Made, 3-PT Made
- blocks → Blocks, BLK, Player Blocks, Blocked Shots
- steals → Steals, STL, Player Steals
- turnovers → Turnovers, TO, Player Turnovers

COMBINED PROPS:
- pra → Pts+Reb+Ast, PRA, Points+Rebounds+Assists, P+R+A, "Points Rebounds Assists"
- points_rebounds → Pts+Reb, P+R, Points+Rebounds, Points Rebounds
- points_assists → Pts+Ast, P+A, Points+Assists, Points Assists
- rebounds_assists → Reb+Ast, R+A, Rebounds+Assists, Rebounds Assists
- steals_blocks → Stl+Blk, Steals+Blocks, Steals And Blocks, Defensive Stats

MILESTONES (yes/no — infer overUnder=over, target=0.5):
- double_double → Double-Double, To Record A Double-Double, 10+ in two categories
- triple_double → Triple-Double, To Record A Triple-Double, 10+ in three categories
- first_basket → First Basket, First Field Goal, First Basket Scorer, First To Score (basketball context)

BASKETBALL GAME / TEAM MARKETS:
- match_winner → Moneyline, ML, To Win, Game Winner, Match Winner (basketball)
- point_spread → Spread, ATS, Against The Spread, Point Spread, Handicap (basketball), e.g. "Lakers -5.5", "Celtics +7"
- total_points → Total Points, Game Total, O/U, Over/Under, Combined Points, Points O/U, Game O/U (e.g. "Over 221.5")
- team_total_points → Team Total, Team Points, "[Team] Over/Under X Points"

BASKETBALL SPORTSBOOK FORMAT NOTES:
DraftKings NBA SGP: Player name alone on one line, market + line on next (same as soccer SGP).
FanDuel NBA: "Player Performance Double" (PPD) = player stat prop + team moneyline combined. Extract as two separate legs.
PrizePicks NBA: stat labels are PTS, REB, AST, 3PM, BLK, STL, TO, PRA, Pts+Reb, Pts+Ast, Reb+Ast, Stl+Blk, "Double-Double".
Underdog Fantasy NBA: uses same More/Less format. Stat labels: Points, Rebounds, Assists, 3-Pointers Made, Blocks, Steals, Turnovers, Pts+Reb+Ast, Pts+Reb, Pts+Ast, Reb+Ast, Stl+Blk.

BASKETBALL SPREAD EXAMPLE:
"Lakers -5.5 (-110)" → action=point_spread, pickType=team, teamSide=home/away, target=-5.5, overUnder=null (spread bets have no over/under).

BASKETBALL TOTAL EXAMPLE:
"Over 221.5 Total Points (-110)" → action=total_points, pickType=game, overUnder=over, target=221.5.

PLAYER PROP EXAMPLES:
"LeBron James Over 24.5 Points" → action=points, pickType=player, playerName="LeBron James", overUnder=over, target=24.5
"Nikola Jokic Pts+Reb+Ast Over 52.5" → action=pra, pickType=player, playerName="Nikola Jokic", overUnder=over, target=52.5
"Stephen Curry 3-Pointers Made Over 4.5" → action=threes, pickType=player, playerName="Stephen Curry", overUnder=over, target=4.5
"Giannis Antetokounmpo Double-Double Yes" → action=double_double, pickType=player, playerName="Giannis Antetokounmpo", overUnder=over, target=0.5, outcome="Yes"

SPORT DISAMBIGUATION:
If the slip contains NBA team names, player names, or basketball stat labels, use basketball actions.
If unsure whether a "Total Points" market is basketball or soccer, default to total_points (basketball) when team names or stats suggest NBA/NCAA.

FOR PLAYER PROPS: set pickType='player', include playerName as shown.
FOR TEAM BETS: set pickType='team', set teamSide='home' or 'away' if determinable from match context.
FOR GAME-LEVEL BETS (BTTS, total goals, correct score, corners, etc.): set pickType='game'.
MULTI-GAME PARLAYS: when the slip mixes legs from different fixtures, set each leg's "matchup" to the two team names shown for that leg (e.g. "Arsenal v Chelsea") so every leg can be tied to its own game.

UNKNOWN SPORTSBOOKS — CRITICAL:
You may see slips from books not described in this prompt (regional books, new apps, crypto books, exchanges).
Extract them anyway using the same rules: identify each leg's selection, market, line, and odds from the layout.
Set sportsbook to the name visible in any branding; empty string if truly absent. Never refuse or return
zero legs just because the book is unfamiliar — layout conventions (selection line + odds column) generalise.

AMERICAN FOOTBALL (NFL / NCAAF) BETTING:
Signals: NFL team names (Chiefs, Bills, Eagles...), stat labels (Pass Yds, Rush Yds, Rec, ATTD), spreads like -6.5.
ACTION MAP — NFL PLAYER PROPS:
- passing_yards → Passing Yards, Pass Yds, Passing Yds O/U
- passing_tds → Passing Touchdowns, Pass TDs, Passing TDs
- interceptions_thrown → Interceptions Thrown, INTs Thrown
- rushing_yards → Rushing Yards, Rush Yds
- receiving_yards → Receiving Yards, Rec Yds
- receptions → Receptions, Total Receptions, Catches
- anytime_td → Anytime Touchdown Scorer, Anytime TD, ATTD, To Score A Touchdown (yes/no → overUnder=over, target=0.5)
- kicking_points → Kicking Points, Kicker Points
NFL GAME / TEAM MARKETS: use match_winner (Moneyline), point_spread (Spread e.g. "Chiefs -6.5"),
total_points (Game Total O/U), team_total_points (Team Total).

BASEBALL (MLB) BETTING:
Signals: MLB team names (Yankees, Dodgers...), stat labels (Total Bases, RBIs, Ks, Outs Recorded), run lines like -1.5.
ACTION MAP — MLB PLAYER PROPS:
- hits → Hits, Player Hits, To Record A Hit (yes/no → over 0.5)
- total_bases → Total Bases, TB
- home_runs → Home Runs, To Hit A Home Run, HR (yes/no → over 0.5)
- rbis → RBIs, Runs Batted In
- runs_scored → Runs Scored, Runs
- stolen_bases → Stolen Bases, To Record A Stolen Base
- pitcher_strikeouts → Pitcher Strikeouts, Strikeouts Thrown, Ks, Player Strikeouts (pitcher context)
- outs_recorded → Outs Recorded, Pitching Outs
- hits_allowed → Hits Allowed
- walks_allowed → Walks Allowed
MLB GAME / TEAM MARKETS: match_winner (Moneyline), point_spread (Run Line, e.g. "-1.5"),
total_points (Total Runs O/U), team_total_points (Team Total Runs).`

const EXTRACT_BETSLIP_TOOL: Anthropic.Tool = {
  name: 'extract_betslip',
  description: 'Extract all structured bet leg data from the betslip screenshot.',
  input_schema: {
    type: 'object',
    properties: {
      sportsbook: {
        type: 'string',
        description: 'Name of the sportsbook (e.g. DraftKings, Paddy Power, Bet365). Empty string if unclear.',
      },
      betType: {
        type: 'string',
        enum: ['parlay', 'single', 'teaser', 'round robin', 'unknown'],
        description: 'Type of bet. Use "parlay" for multi-leg accumulator / SGP / Bet Builder.',
      },
      wager: {
        type: ['number', 'null'],
        description: 'Stake/entry amount as a number. Look for labels: "Wager", "Stake", "Risk", "To Pay", "Entry Fee", "Entry", "Buy-in". On PrizePicks/Underdog/Fliff use the entry fee amount.',
      },
      oddsFormat: {
        type: 'string',
        enum: ['american', 'fractional', 'decimal', 'none'],
        description: 'Format used for odds throughout the slip.',
      },
      parlay_odds: {
        type: ['string', 'null'],
        description: 'Total/combined odds for the whole slip as a string in their displayed format (e.g. "+610", "7.10", "22/1"). Look for labels: "Total Odds", "Parlay Odds", "Combined Odds", "Overall Odds", "Acca Odds". Null if not shown as explicit odds.',
      },
      potential_payout: {
        type: ['number', 'null'],
        description: 'Total potential payout/winnings as a number. Look for labels: "To Win", "Potential Payout", "Returns", "Winnings", "Profit", "You Could Win", "Estimated Payout", "Max Payout". On PrizePicks use the "To Win" amount. IMPORTANT: if the slip shows a stake/wager AND a payout/returns figure but no explicit total odds, always extract both wager and potential_payout so the multiplier can be calculated as payout/wager.',
      },
      legs: {
        type: 'array',
        description: 'One entry per visible bet leg.',
        items: {
          type: 'object',
          required: ['text', 'odds', 'action', 'pickType', 'parseConfidence'],
          properties: {
            text: {
              type: 'string',
              description: 'The raw bet description exactly as shown (e.g. "Mohamed Salah - Anytime Goalscorer").',
            },
            odds: {
              type: 'string',
              description: 'Raw odds string as shown (e.g. "+150", "3/1", "2.50"). Empty string if none.',
            },
            action: {
              type: 'string',
              enum: ALL_ACTIONS as unknown as string[],
              description: 'Market type. Must be one of the valid actions listed.',
            },
            pickType: {
              type: 'string',
              enum: ['player', 'team', 'game'],
            },
            playerName: {
              type: ['string', 'null'],
              description: 'Full player name for player props. Null otherwise.',
            },
            matchup: {
              type: ['string', 'null'],
              description: 'The fixture/game this leg belongs to, as the two team names shown near the leg (e.g. "Arsenal v Chelsea"). Critical for multi-game parlays so each leg can be tied to its own game. Null if not shown.',
            },
            homeTeam: {
              type: ['string', 'null'],
              description: "Home team of THIS leg's match, as shown on the slip. Critical for multi-match parlays so each leg maps to its own game. Null if not shown for this leg.",
            },
            awayTeam: {
              type: ['string', 'null'],
              description: "Away team of THIS leg's match, as shown on the slip. Null if not shown for this leg.",
            },
            teamSide: {
              type: ['string', 'null'],
              enum: ['home', 'away', null],
              description: 'Home or away if determinable from context, else null.',
            },
            overUnder: {
              type: ['string', 'null'],
              enum: ['over', 'under', null],
              description: '"over" or "under" for line bets, null otherwise.',
            },
            target: {
              type: ['number', 'null'],
              description: 'Numeric line value (e.g. 2.5 for "Over 2.5 shots"). Null if not applicable.',
            },
            outcome: {
              type: ['string', 'null'],
              description: 'For yes/no markets (BTTS Yes/No) or HT/FT outcomes. Null otherwise.',
            },
            parseConfidence: {
              type: 'string',
              enum: ['high', 'medium', 'low'],
              description: '"high" if clearly readable, "medium" if somewhat ambiguous, "low" if guessed.',
            },
          },
        },
      },
    },
    required: ['sportsbook', 'betType', 'oddsFormat', 'legs'],
  },
}

interface ClaudeExtractedSlip {
  sportsbook: string
  betType: 'parlay' | 'single' | 'teaser' | 'round robin' | 'unknown'
  wager?: number | null
  parlay_odds?: string | null
  potential_payout?: number | null
  oddsFormat: 'american' | 'fractional' | 'decimal' | 'none'
  legs: Array<{
    text: string
    odds: string
    action: string
    pickType: 'player' | 'team' | 'game'
    playerName?: string | null
    matchup?: string | null
    homeTeam?: string | null
    awayTeam?: string | null
    teamSide?: 'home' | 'away' | null
    overUnder?: 'over' | 'under' | null
    target?: number | null
    outcome?: string | null
    parseConfidence: 'high' | 'medium' | 'low'
  }>
}

import type { TrackableMarket } from '@/types'

const VALID_BET_TYPES = new Set(['parlay', 'single', 'teaser', 'round robin', 'unknown'])
const VALID_ODDS_FORMATS = new Set(['american', 'fractional', 'decimal', 'none'])
const VALID_PICK_TYPES = new Set(['player', 'team', 'game'])
const VALID_CONFIDENCES = new Set(['high', 'medium', 'low'])
const VALID_ACTIONS = new Set<string>(ALL_ACTIONS)

/**
 * Runtime-validate Claude's tool output instead of trusting the cast. Coerces
 * recoverable field slips (bad action → 'custom', bad confidence → 'low'),
 * drops legs with no text, and throws when nothing usable remains — the caller
 * treats a throw as "escalate to the next tier", not a 500.
 */
function validateExtractedSlip(input: unknown): ClaudeExtractedSlip {
  if (typeof input !== 'object' || input === null) throw new Error('Claude tool output was not an object')
  const raw = input as Record<string, unknown>
  if (!Array.isArray(raw.legs)) throw new Error('Claude tool output had no legs array')

  const str = (v: unknown): string => (typeof v === 'string' ? v : '')
  const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)
  const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

  const legs: ClaudeExtractedSlip['legs'] = []
  for (const l of raw.legs) {
    if (typeof l !== 'object' || l === null) continue
    const leg = l as Record<string, unknown>
    const text = str(leg.text).trim()
    if (!text) continue
    const teamSide = leg.teamSide === 'home' || leg.teamSide === 'away' ? leg.teamSide : null
    const overUnder = leg.overUnder === 'over' || leg.overUnder === 'under' ? leg.overUnder : null
    legs.push({
      text,
      odds: str(leg.odds),
      action: VALID_ACTIONS.has(str(leg.action)) ? str(leg.action) : 'custom',
      pickType: VALID_PICK_TYPES.has(str(leg.pickType)) ? (leg.pickType as 'player' | 'team' | 'game') : 'game',
      playerName: strOrNull(leg.playerName),
      matchup: strOrNull(leg.matchup),
      homeTeam: strOrNull(leg.homeTeam),
      awayTeam: strOrNull(leg.awayTeam),
      teamSide,
      overUnder,
      target: numOrNull(leg.target),
      outcome: strOrNull(leg.outcome),
      parseConfidence: VALID_CONFIDENCES.has(str(leg.parseConfidence)) ? (leg.parseConfidence as 'high' | 'medium' | 'low') : 'low',
    })
  }
  if (legs.length === 0) throw new Error('Claude extracted no usable legs from this image')

  return {
    sportsbook: str(raw.sportsbook),
    betType: VALID_BET_TYPES.has(str(raw.betType)) ? (raw.betType as ClaudeExtractedSlip['betType']) : 'unknown',
    wager: numOrNull(raw.wager),
    parlay_odds: strOrNull(raw.parlay_odds),
    potential_payout: numOrNull(raw.potential_payout),
    oddsFormat: VALID_ODDS_FORMATS.has(str(raw.oddsFormat)) ? (raw.oddsFormat as ClaudeExtractedSlip['oddsFormat']) : 'none',
    legs,
  }
}

/** Transient Anthropic failures worth one retry: rate limits, overload, 5xx, connection drops. */
function isTransientAnthropicError(err: unknown): boolean {
  if (err instanceof Anthropic.APIConnectionError) return true
  if (err instanceof Anthropic.APIError) {
    const status = err.status ?? 0
    return status === 429 || status >= 500
  }
  return false
}

export function toTrackableMarket(action: string): TrackableMarket {
  switch (action) {
    case 'shots': return 'shots'
    case 'shots_on_goal': return 'shots_on_goal'
    case 'saves': return 'saves'
    case 'goals': case 'first_scorer': case 'last_scorer': return 'goals'
    case 'assists': case 'score_or_assist': return 'assists'
    case 'cards': return 'cards'
    case 'fouls_committed': return 'fouls_committed'
    case 'fouls_drawn': return 'fouls_drawn'
    case 'passes': return 'passes'
    case 'tackles': return 'tackles'
    // NBA singles
    case 'points': return 'points'
    case 'rebounds': return 'rebounds'
    case 'threes': return 'threes'
    case 'blocks': return 'blocks'
    case 'steals': return 'steals'
    case 'turnovers': return 'turnovers'
    // NBA combined
    case 'pra': return 'pra'
    case 'points_rebounds': return 'points_rebounds'
    case 'points_assists': return 'points_assists'
    case 'rebounds_assists': return 'rebounds_assists'
    case 'steals_blocks': return 'steals_blocks'
    // NBA milestones
    case 'double_double': return 'double_double'
    case 'triple_double': return 'triple_double'
    // NFL / MLB — action names equal market names
    case 'passing_yards': case 'passing_tds': case 'interceptions_thrown':
    case 'rushing_yards': case 'receiving_yards': case 'receptions':
    case 'anytime_td': case 'kicking_points':
    case 'hits': case 'home_runs': case 'rbis':
    case 'runs_scored': case 'stolen_bases': case 'pitcher_strikeouts':
    case 'outs_recorded': case 'hits_allowed': case 'walks_allowed':
      return action as TrackableMarket
    // total_bases: no live TB source (ESPN box score lacks total bases) — manual tier until a source exists
    default: return 'custom'
  }
}

const YES_NO_PLAYER_ACTIONS = new Set([
  'goals', 'first_scorer', 'last_scorer', 'score_or_assist', 'assists', 'cards',
  'first_basket', 'double_double', 'triple_double', 'anytime_td',
])

function normalizePlayerName(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
}

// Accent-stripped word tokens, e.g. "B. Fernández" → ["b", "fernandez"].
function nameTokens(name: string): string[] {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter(Boolean)
}

function findPlayerByName(name: string | null | undefined, match: Match | undefined): MatchPlayer | null {
  if (!name || !match?.players?.length) return null
  const needle = normalizePlayerName(name)

  // 1) Whole-string substring match (either direction) — strictest, most reliable.
  const direct = match.players.find(p => {
    const haystack = normalizePlayerName(p.name)
    return haystack.includes(needle) || needle.includes(haystack)
  })
  if (direct) return direct

  // 2) Token match: same surname, and a compatible first token (initial or full).
  //    Handles "B. Fernandes" vs "Bruno Fernandes", "Vinicius Jr" vs "Vinicius Junior".
  const nt = nameTokens(name)
  if (!nt.length) return null
  const surname = nt[nt.length - 1]
  const first = nt.length > 1 ? nt[0] : null
  const matches = match.players.filter(p => {
    const pt = nameTokens(p.name)
    if (!pt.length) return false
    if (pt[pt.length - 1] !== surname) return false
    if (!first) return true
    const pf = pt[0]
    return pf === first || pf.startsWith(first) || first.startsWith(pf)
  })
  // Only trust a token match when it's unambiguous (one candidate).
  return matches.length === 1 ? matches[0] : null
}

function mapToLeg(raw: ClaudeExtractedSlip['legs'][number], match: Match | undefined): Leg {
  const player = raw.pickType === 'player' ? findPlayerByName(raw.playerName, match) : null

  // For yes/no player props (no explicit over/under line), infer over 0.5 so tracking can resolve them
  let overUnder = raw.overUnder ?? undefined
  let target = raw.target ?? undefined
  if (raw.pickType === 'player' && !overUnder && target == null && YES_NO_PLAYER_ACTIONS.has(raw.action)) {
    overUnder = 'over'
    target = 0.5
  }

  const leg: Leg = {
    text: raw.text,
    odds: raw.odds || 'N/A',
    status: 'pending',
    source: 'ocr',
    action: raw.action,
    pickType: raw.pickType,
    parseConfidence: raw.parseConfidence,
    overUnder,
    target,
    outcome: raw.outcome ?? undefined,
    matchup: raw.matchup ?? undefined,
    needsReview: raw.parseConfidence === 'low',
    reviewReason: raw.parseConfidence === 'low' ? 'Low confidence parse — please verify' : null,
  }

  // Carry the leg's own match so cross-game parlays can bind each leg to its
  // fixture (rather than all legs inheriting the anchor game).
  if (raw.homeTeam || raw.awayTeam) {
    leg.game = {
      sport: match?.sport,
      competition: match?.competition,
      homeTeam: raw.homeTeam ?? undefined,
      awayTeam: raw.awayTeam ?? undefined,
    }
    // Restore the matchup into the display text for game/team legs when it's not
    // already there, so a multi-match slip reads which game each leg is from.
    if (raw.homeTeam && raw.awayTeam && raw.pickType !== 'player' && !/\sv(?:s)?\.?\s/i.test(raw.text)) {
      leg.text = `${raw.homeTeam} v ${raw.awayTeam} - ${raw.text}`
    }
  }

  if (raw.pickType === 'player') {
    if (player) {
      leg.teamSide = player.teamSide
      leg.teamName = player.teamName
      leg.teamCode = player.teamCode
    } else if (raw.playerName) {
      leg.needsReview = true
      leg.reviewReason = `Player "${raw.playerName}" not found in roster`
    }

    if (raw.playerName) {
      const market = toTrackableMarket(raw.action)
      leg.tracking = {
        playerId: player?.id ?? null,
        playerName: raw.playerName,
        market,
        customMarket: market === 'custom' ? raw.text : undefined,
        overUnder,
        target: target ?? 0,
        teamSide: player?.teamSide,
        teamName: player?.teamName,
        teamCode: player?.teamCode,
        current: null,
        fixtureId: match?.fixtureId ?? null,
        hit: false,
      }
    }
  } else if (raw.pickType === 'team') {
    const side = raw.teamSide ?? undefined
    if (side) {
      const team = side === 'home'
        ? { name: match?.homeName, code: match?.homeCode }
        : { name: match?.awayName, code: match?.awayCode }
      leg.teamSide = side
      leg.teamName = team.name
      leg.teamCode = team.code
    }
  }

  return leg
}

export async function parseSlipWithClaude(
  base64: string,
  mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
  match: Match | undefined,
  model: 'claude-sonnet-4-6' | 'claude-haiku-4-5-20251001',
  timeoutMs: number,
  ocrText?: string | null,
): Promise<ParsedSlipPayload & { ocrProvider: string; warnings: string[] }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey) throw new Error('Missing ANTHROPIC_API_KEY')

  const anthropic = new Anthropic({ apiKey })

  const matchContext = match
    ? `Match: ${match.homeName} vs ${match.awayName}`
    : null

  let userText = matchContext
    ? `Extract all visible bet legs. ${matchContext}.`
    : 'Extract all visible bet legs from this betslip screenshot.'
  if (ocrText?.trim()) {
    // OCR text is a hint only — the image stays the source of truth. It goes in
    // the user turn so the cached system prompt is untouched.
    userText += `\n\nAn OCR pass of the same image produced this text. Use it only to disambiguate blurry names, numbers, and odds — extract legs from the IMAGE:\n${ocrText.slice(0, 3000)}`
  }

  const makeRequest = () => anthropic.messages.create(
    {
      model,
      // Big system bets (Lucky 15/31, Heinz) emit a lot of tool JSON — cap high
      // enough that a 15-selection slip never truncates mid-array.
      max_tokens: model === 'claude-haiku-4-5-20251001' ? 2500 : 4000,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools: [EXTRACT_BETSLIP_TOOL],
      tool_choice: { type: 'tool', name: 'extract_betslip' },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64 },
            },
            {
              type: 'text',
              text: userText,
            },
          ],
        },
      ],
    },
    { timeout: timeoutMs, maxRetries: 0 },
  )

  let response: Anthropic.Message
  try {
    response = await makeRequest()
  } catch (err) {
    if (!isTransientAnthropicError(err)) throw err
    await new Promise<void>(r => setTimeout(r, 400))
    response = await makeRequest()
  }

  const toolUse = response.content.find(b => b.type === 'tool_use')
  if (!toolUse || toolUse.type !== 'tool_use') {
    throw new Error('Claude did not return a tool_use block')
  }

  const extracted = validateExtractedSlip(toolUse.input)

  const legs = extracted.legs.map(raw => mapToLeg(raw, match))
  const lockedAt = new Date().toISOString()

  // Cross-check wager/payout against the legs' own odds. A payout wildly off
  // from wager × combined multiplier usually means a stray dollar figure (bonus,
  // balance) was read as the payout — drop it rather than corrupt the record.
  const warnings: string[] = []
  let wager = extracted.wager ?? null
  let potentialPayout = extracted.potential_payout ?? null
  if (wager != null && potentialPayout != null && wager > 0) {
    if (potentialPayout < wager) {
      // Payout below stake on a pending slip is read-order noise — swap if plausible.
      ;[wager, potentialPayout] = [potentialPayout, wager]
      warnings.push('Wager and payout looked swapped — corrected from slip odds.')
    }
    const legsMult = calcMultiplier(legs)
    if (legsMult > 1) {
      const impliedMult = potentialPayout / wager
      if (impliedMult > legsMult * 3 || impliedMult < legsMult / 3) {
        warnings.push(`Payout $${potentialPayout} didn't match the legs' combined odds (~x${legsMult.toFixed(2)}) — please check the stake and returns.`)
      }
    }
  }

  return {
    warnings,
    sportsbook: extracted.sportsbook || 'Unknown',
    betType: extracted.betType === 'unknown' ? 'parlay' : extracted.betType,
    wager,
    legs: legs.map(leg => ({ ...leg, lockedAt })),
    totalOdds: extracted.parlay_odds ?? null,
    potentialPayout,
    ocrProvider: model === 'claude-sonnet-4-6' ? 'claude-sonnet' : 'claude-haiku',
    diagnostics: {
      reason: 'Parsed via Claude Vision',
      confidence: legs.some(l => l.parseConfidence === 'low')
        ? 'medium'
        : legs.every(l => l.parseConfidence === 'high') ? 'high' : 'medium',
      unmatchedLines: [],
      legDiagnostics: [],
      parsedLineCount: legs.length,
    },
  }
}

type ParsedSlip = ParsedSlipPayload & { ocrProvider: string; warnings: string[] }

/**
 * Second-pass leg resolution. The vision model occasionally leaves a leg as
 * `custom` (untrackable) or flags it `needsReview` (e.g. a player it couldn't
 * place in the roster). This runs one cheap, text-only model call over just
 * those legs — no image — asking it to map each to a trackable action + fields,
 * then rebuilds the leg's tracking block via mapToLeg. Best-effort: any failure
 * leaves the slip untouched, so it never blocks or degrades the upload.
 */
export async function resolveUnresolvedLegs(
  slip: ParsedSlip,
  match: Match | undefined,
  timeoutMs = 6000,
): Promise<ParsedSlip> {
  const unresolvedIdx = slip.legs
    .map((leg, i) => ({ leg, i }))
    .filter(({ leg }) => leg.action === 'custom' || leg.needsReview)
    .map(({ i }) => i)
  if (unresolvedIdx.length === 0) return slip

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey) return slip

  const roster = (match?.players ?? []).map(p => p.name).slice(0, 60)
  const items = unresolvedIdx.map(i => ({ index: i, text: slip.legs[i].text, odds: slip.legs[i].odds }))

  const RESOLVE_TOOL: Anthropic.Tool = {
    name: 'resolve_legs',
    description: 'Map each ambiguous bet leg to a trackable market action and fields.',
    input_schema: {
      type: 'object',
      required: ['legs'],
      properties: {
        legs: {
          type: 'array',
          items: {
            type: 'object',
            required: ['index', 'action'],
            properties: {
              index: { type: 'number', description: 'The leg index from the input list.' },
              action: { type: 'string', enum: ALL_ACTIONS as unknown as string[], description: 'Closest valid action; use custom only if truly nothing fits.' },
              playerName: { type: ['string', 'null'], description: 'Corrected full player name matching the roster when this is a player prop, else null.' },
              overUnder: { type: ['string', 'null'], enum: ['over', 'under', null] },
              target: { type: ['number', 'null'], description: 'Numeric line, null if none.' },
              outcome: { type: ['string', 'null'] },
            },
          },
        },
      },
    },
  }

  const prompt = `Each item below is a single sports-bet leg our primary parser could not confidently classify. Map each to the closest VALID ACTION so it can be tracked live. Prefer a real action over "custom" whenever the market plausibly fits one.

VALID ACTIONS:
${ALL_ACTIONS.join(', ')}

${roster.length ? `Match roster (use these exact spellings for playerName when a leg names one of them):\n${roster.join(', ')}\n` : ''}
Rules:
- For "N or more" / "N+" / Over markets set overUnder="over" and target=N. For Under set overUnder="under".
- For yes/no player markets with no line (Anytime Scorer, To Score, Double Double) set overUnder="over", target=0.5.
- Only return legs you can improve; keep the same index.

Legs:
${items.map(it => `[${it.index}] ${it.text}${it.odds ? ` (odds ${it.odds})` : ''}`).join('\n')}`

  try {
    const anthropic = new Anthropic({ apiKey })
    const response = await anthropic.messages.create(
      {
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        tools: [RESOLVE_TOOL],
        tool_choice: { type: 'tool', name: 'resolve_legs' },
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
      },
      { timeout: timeoutMs, maxRetries: 0 },
    )
    const toolUse = response.content.find(b => b.type === 'tool_use')
    if (!toolUse || toolUse.type !== 'tool_use') return slip
    const resolved = (toolUse.input as { legs?: Array<Record<string, unknown>> }).legs
    if (!Array.isArray(resolved)) return slip

    const legs = [...slip.legs]
    for (const r of resolved) {
      const index = typeof r.index === 'number' ? r.index : -1
      const action = typeof r.action === 'string' ? r.action : null
      if (index < 0 || index >= legs.length || !action) continue
      if (!(ALL_ACTIONS as readonly string[]).includes(action) || action === 'custom') continue

      const orig = legs[index]
      // Rebuild the leg from its original raw fields plus the corrected action, so
      // the tracking block, teamSide, etc. are constructed exactly as first pass.
      const rebuilt = mapToLeg(
        {
          text: orig.text,
          odds: orig.odds ?? '',
          action,
          pickType: orig.pickType ?? 'player',
          playerName: (typeof r.playerName === 'string' ? r.playerName : orig.tracking?.playerName) ?? null,
          matchup: orig.matchup ?? null,
          homeTeam: orig.game?.homeTeam ?? null,
          awayTeam: orig.game?.awayTeam ?? null,
          teamSide: orig.teamSide ?? null,
          overUnder: (r.overUnder as 'over' | 'under' | null) ?? orig.overUnder ?? null,
          target: (typeof r.target === 'number' ? r.target : orig.target) ?? null,
          outcome: (typeof r.outcome === 'string' ? r.outcome : orig.outcome) ?? null,
          parseConfidence: orig.parseConfidence ?? 'medium',
        },
        match,
      )
      // Only accept the rewrite if it actually became trackable.
      if (rebuilt.action !== 'custom' && !rebuilt.needsReview) {
        legs[index] = { ...rebuilt, odds: orig.odds, lockedAt: orig.lockedAt }
      }
    }
    return { ...slip, legs }
  } catch {
    return slip
  }
}
