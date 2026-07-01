-- Shadow predictions: let non-bettors make a free, real-odds "paper" parlay that
-- tracks live alongside real slips. A prediction is just a slip row with
-- is_prediction = true and wager 0, so it reuses live resolution + realtime.
alter table slips add column if not exists is_prediction boolean not null default false;

-- A member may now hold one real slip AND one prediction. Relax the old
-- one-slip-per-member constraint to key on (room, member, is_prediction).
alter table slips drop constraint if exists slips_room_id_member_id_key;
create unique index if not exists slips_one_per_member_per_kind
  on slips (room_id, member_id, is_prediction);
