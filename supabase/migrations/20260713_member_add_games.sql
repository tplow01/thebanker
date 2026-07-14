-- Any room member (not just the host) can ADD games to the room's tracked set —
-- needed so a predictor's "+ ADD GAME" and a non-host's cross-game slip upload
-- actually grow the room. Rooms UPDATE stays host-only ("host_can_update_room");
-- this security-definer function is the single member-scoped exception, and it
-- can only append games (dedup by fixtureId), never remove or rename anything.
--
-- Run this in the Supabase SQL editor.

create or replace function add_room_games(target_room_id uuid, new_games jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  merged jsonb;
begin
  if not is_room_member(target_room_id) then
    raise exception 'not a room member';
  end if;
  if new_games is null or jsonb_typeof(new_games) <> 'array' then
    raise exception 'new_games must be a json array';
  end if;

  select coalesce(r.games, jsonb_build_array(r.match)) into merged
  from rooms r
  where r.id = target_room_id
  for update;

  if merged is null then
    raise exception 'room not found';
  end if;

  select merged || coalesce(jsonb_agg(g), '[]'::jsonb) into merged
  from jsonb_array_elements(new_games) as g
  where g->>'fixtureId' is not null
    and not exists (
      select 1 from jsonb_array_elements(merged) as e
      where e->>'fixtureId' = g->>'fixtureId'
    );

  update rooms set games = merged where id = target_room_id;
  return merged;
end;
$$;

grant execute on function add_room_games(uuid, jsonb) to authenticated;
