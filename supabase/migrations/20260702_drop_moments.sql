-- Remove the Live Moments feed. The feature was cut from the room UI; drop its
-- tables (and their realtime publication membership goes with them). Reactions
-- cascade away via the FK, but drop explicitly for clarity.
alter publication supabase_realtime drop table if exists moment_reactions;
alter publication supabase_realtime drop table if exists moments;

drop table if exists moment_reactions;
drop table if exists moments;
