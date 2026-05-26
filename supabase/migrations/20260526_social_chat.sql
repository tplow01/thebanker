-- messages
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  sender_member_id uuid not null references members(id) on delete cascade,
  recipient_member_id uuid references members(id) on delete cascade,
  content text not null check (char_length(content) <= 500),
  created_at timestamptz not null default now()
);
create index on messages (room_id, created_at);
create index on messages (room_id, sender_member_id, recipient_member_id);
create index on messages (room_id, recipient_member_id);

-- message_reactions
create table if not exists message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references messages(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 10),
  created_at timestamptz not null default now(),
  unique (message_id, member_id, emoji)
);
create index on message_reactions (room_id);

-- Realtime
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table message_reactions;

-- RLS: messages
alter table messages enable row level security;

create policy "room members read messages" on messages for select
  using (
    is_room_member(room_id) and (
      recipient_member_id is null
      or sender_member_id   = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
      or recipient_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
    )
  );

create policy "room members send messages" on messages for insert
  with check (
    is_room_member(room_id) and
    sender_member_id = (select id from members where user_id = auth.uid() and room_id = messages.room_id limit 1)
  );

-- RLS: message_reactions
alter table message_reactions enable row level security;

create policy "room members read reactions" on message_reactions for select
  using (is_room_member(room_id));

create policy "members manage own reactions" on message_reactions for all
  using (
    is_room_member(room_id) and
    member_id = (select id from members where user_id = auth.uid() and room_id = message_reactions.room_id limit 1)
  )
  with check (
    is_room_member(room_id) and
    member_id = (select id from members where user_id = auth.uid() and room_id = message_reactions.room_id limit 1)
  );
