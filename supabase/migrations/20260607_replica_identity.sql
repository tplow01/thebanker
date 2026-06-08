-- Required for Supabase Realtime to correctly apply RLS when delivering events
alter table slip_reactions replica identity full;
alter table messages replica identity full;
alter table message_reactions replica identity full;
alter table slips replica identity full;
