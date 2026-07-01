-- Live Moments Feed: a real-time squad feed of game events (leg hits, busts,
-- one-leg-away near-misses, lead changes, kickoff/final). Any polling client can
-- emit; a deterministic dedupe_key + unique index collapses the N concurrent
-- inserts to a single row, so realtime broadcasts each real event exactly once.
create table if not exists moments (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references rooms(id) on delete cascade,
  dedupe_key  text not null,
  type        text not null,
  member_id   uuid references members(id) on delete set null,
  title       text not null,
  body        text not null default '',
  created_at  timestamptz not null default now(),
  unique (dedupe_key)
);

create index if not exists moments_room_id_idx on moments (room_id);

create table if not exists moment_reactions (
  id          uuid primary key default gen_random_uuid(),
  moment_id   uuid not null references moments(id) on delete cascade,
  room_id     uuid not null references rooms(id) on delete cascade,
  member_id   uuid not null references members(id) on delete cascade,
  emoji       text not null check (char_length(emoji) <= 10),
  created_at  timestamptz not null default now(),
  unique (moment_id, member_id, emoji)
);

create index if not exists moment_reactions_room_id_idx on moment_reactions (room_id);
create index if not exists moment_reactions_moment_id_idx on moment_reactions (moment_id);

alter table moments enable row level security;
alter table moment_reactions enable row level security;

-- Anyone in the room can read moments; any room member can emit them.
create policy "room members read moments"
  on moments for select
  using (is_room_member(room_id));

create policy "room members insert moments"
  on moments for insert
  with check (is_room_member(room_id));

create policy "room members read moment_reactions"
  on moment_reactions for select
  using (is_room_member(room_id));

create policy "room members insert moment_reactions"
  on moment_reactions for insert
  with check (
    is_room_member(room_id) and
    member_id = (
      select id from members
      where user_id = auth.uid() and room_id = moment_reactions.room_id
      limit 1
    )
  );

create policy "room members delete moment_reactions"
  on moment_reactions for delete
  using (
    member_id = (
      select id from members
      where user_id = auth.uid() and room_id = moment_reactions.room_id
      limit 1
    )
  );

alter publication supabase_realtime add table moments;
alter publication supabase_realtime add table moment_reactions;

-- Required for Realtime to apply RLS on delivery.
alter table moments replica identity full;
alter table moment_reactions replica identity full;
