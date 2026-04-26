# Live Soccer Stats Research

## Goal

The app needs two different data layers:

1. Betting markets and odds, now covered by ParlayAPI.
2. Live player stat progress for settlement, such as "player 3 shots" moving from 1 to 2 to 3 and marking a leg as hit.

ParlayAPI is useful for market discovery, odds comparison, and player prop availability, but its public docs do not expose live player stat progress for grading.

## Best Fit Providers

### API-Football

- Good startup fit: REST API, broad soccer coverage, simpler commercial path.
- Useful endpoints include live fixtures, fixture statistics, and fixture player statistics.
- Match statistics include shots on goal, total shots, blocked shots, corners, cards, possession, and related match stats.
- Main risk: confirm latency and whether player-level shot stats update live enough for in-room bet progress.
- Current key check: the provided API key responds, but the account is suspended and the free plan does not include current 2025/26 season data. The integration is in place, but live usage needs an active account/plan.

Docs: https://www.api-football.com/documentation-v3

### Sportmonks

- Strong developer product with live and historical football stats.
- Supports player statistics such as shots, passes, fouls, cards, goals, minutes, and xG depending on plan/coverage.
- More suitable than ParlayAPI for stat tracking, especially if the app grows beyond top leagues.
- Main risk: plan/coverage pricing for the exact leagues and live player stats needed.

Docs: https://www.sportmonks.com/football-api/football-stats-api/

### Sportradar

- Enterprise-grade and likely the most reliable for betting-grade live data.
- Offers live match retrieval, timelines, summaries, and player/team statistics.
- Best long-term option if automatic settlement needs high trust and low latency.
- Main risk: enterprise pricing and heavier integration.

Docs: https://developer.sportradar.com/soccer/docs/soccer-ig-live-match-retrieval

### Live-Score API

- Simple match statistics endpoint with real-time team-level stats.
- Includes team shots on target, shots off target, attempts on goal, corners, cards, and possession.
- Useful for team/stat display, but not enough for player prop auto-grading by itself.

Docs: https://live-score-api.com/documentation/reference/23/match-statistics

## Recommendation

Use ParlayAPI now for odds and prop market intelligence. For auto-ticking player legs, trial API-Football first because it is the most likely low-friction option for validating whether live player shot stats are available at the right latency and price. If API-Football is not reliable enough, evaluate Sportmonks next. Use Sportradar only when the app needs enterprise-grade settlement reliability.

## Added App Endpoints

- `GET /api/live-stats/fixtures?competition=Premier%20League` fetches live fixtures, or fixtures by `date` when provided.
- `GET /api/live-stats/fixture/:fixtureId` returns team match statistics and player statistics for a fixture.
- `GET /api/live-stats/progress?fixtureId=123&player=Bukayo%20Saka&market=shots&target=3` returns the player's current stat, target, and whether the leg has hit.

## Implementation Shape

```text
Slip OCR
  -> parsed leg: "Bukayo Saka 3+ shots"
  -> ParlayAPI: validate market, player, line, odds, book
  -> Live stats provider: poll player fixture stats
  -> app: progress 1/3, 2/3, 3/3
  -> mark leg hit when current >= target
```

Keep the settlement source separate from odds. Odds prove what was bet; live stats prove whether it hit.
