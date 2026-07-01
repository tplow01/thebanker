-- The Banker — Supabase schema
-- Run this in your Supabase SQL editor

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  code char(6) unique not null,
  name text not null,
  match jsonb not null,
  -- The set of games this room tracks (cross-game parlays). games[0] is the
  -- anchor and mirrors `match`. Defaults to [match] for single-game rooms.
  games jsonb,
  status text not null default 'pregame'
    check (status in ('pregame', 'live', 'settled')),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  name text not null,
  is_host boolean not null default false,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table members drop constraint if exists members_room_id_user_id_key;

create unique index if not exists members_one_host_per_room
on members(room_id)
where is_host;

create table if not exists slips (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  wager numeric(10, 2) not null,
  notes text not null default '',
  sportsbook text,
  legs jsonb not null default '[]',
  mult numeric(10, 4),
  is_prediction boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A member may hold one real slip AND one prediction (paper parlay).
  unique (room_id, member_id, is_prediction)
);

-- Enable realtime for all three tables
alter publication supabase_realtime add table rooms;
alter publication supabase_realtime add table members;
alter publication supabase_realtime add table slips;

alter table rooms enable row level security;
alter table members enable row level security;
alter table slips enable row level security;

drop policy if exists "public_read_rooms" on rooms;
drop policy if exists "public_insert_rooms" on rooms;
drop policy if exists "public_update_rooms" on rooms;
drop policy if exists "public_read_members" on members;
drop policy if exists "public_insert_members" on members;
drop policy if exists "public_read_slips" on slips;
drop policy if exists "public_insert_slips" on slips;
drop policy if exists "public_update_slips" on slips;
drop policy if exists "members_can_read_room" on rooms;
drop policy if exists "authenticated_can_read_all_rooms" on rooms;
drop policy if exists "host_can_insert_host_member" on members;

create or replace function is_room_member(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from members m
    where m.room_id = target_room_id
      and m.user_id = auth.uid()
  );
$$;

grant execute on function is_room_member(uuid) to anon, authenticated;

-- Any authenticated user can read rooms (needed for join-by-code flow).
-- Access is effectively restricted by the 6-digit code.
create policy "authenticated_can_read_all_rooms"
on rooms
for select
to authenticated
using (true);

create policy "authenticated_can_create_room"
on rooms
for insert
to authenticated
with check (host_user_id = auth.uid());

create policy "host_can_update_room"
on rooms
for update
to authenticated
using (host_user_id = auth.uid())
with check (host_user_id = auth.uid());

create policy "members_can_read_members"
on members
for select
using (is_room_member(room_id));

create policy "authenticated_can_join_room"
on members
for insert
to authenticated
with check (
  user_id = auth.uid()
  and is_host = false
);

create policy "host_can_insert_host_member"
on members
for insert
to authenticated
with check (
  user_id = auth.uid()
  and is_host = true
  and exists (
    select 1
    from rooms r
    where r.id = room_id
      and r.host_user_id = auth.uid()
  )
);

create policy "members_can_read_slips"
on slips
for select
using (is_room_member(room_id));

create policy "member_can_insert_own_slip"
on slips
for insert
to authenticated
with check (
  exists (
    select 1
    from members m
    where m.id = member_id
      and m.room_id = room_id
      and m.user_id = auth.uid()
  )
);

create policy "member_can_update_own_slip"
on slips
for update
to authenticated
using (
  exists (
    select 1
    from members m
    where m.id = member_id
      and m.room_id = room_id
      and m.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from members m
    where m.id = member_id
      and m.room_id = room_id
      and m.user_id = auth.uid()
  )
);
