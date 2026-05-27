create table slip_reactions (
  id          uuid primary key default gen_random_uuid(),
  slip_id     uuid not null references slips(id) on delete cascade,
  room_id     uuid not null references rooms(id) on delete cascade,
  member_id   uuid not null references members(id) on delete cascade,
  emoji       text not null check (char_length(emoji) <= 10),
  created_at  timestamptz not null default now(),
  unique (slip_id, member_id, emoji)
);

create index on slip_reactions (room_id);
create index on slip_reactions (slip_id);

alter table slip_reactions enable row level security;

-- Anyone in the room can read reactions
create policy "room members read slip_reactions"
  on slip_reactions for select
  using (is_room_member(room_id));

-- Members can insert their own reactions
create policy "room members insert slip_reactions"
  on slip_reactions for insert
  with check (
    is_room_member(room_id) and
    member_id = (
      select id from members
      where user_id = auth.uid() and room_id = slip_reactions.room_id
      limit 1
    )
  );

-- Members can delete their own reactions
create policy "room members delete slip_reactions"
  on slip_reactions for delete
  using (
    member_id = (
      select id from members
      where user_id = auth.uid() and room_id = slip_reactions.room_id
      limit 1
    )
  );

alter publication supabase_realtime add table slip_reactions;
