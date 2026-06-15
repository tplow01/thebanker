-- Cross-game parlays: a room tracks a SET of games, not just one.
-- Run this in the Supabase SQL editor before deploying the multi-game build.
--
-- `games` holds the full set of Match objects the room tracks (games[0] is the
-- anchor and always mirrors `match`). Backfill existing rooms with [match] so
-- single-game rooms are unchanged.

alter table rooms add column if not exists games jsonb;

update rooms
set games = jsonb_build_array(match)
where games is null;
