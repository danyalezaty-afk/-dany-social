begin;

alter table public.messages
  add column if not exists first_played_at timestamptz,
  add column if not exists delete_after timestamptz;

create index if not exists messages_expired_audio_idx
  on public.messages (delete_after)
  where message_type = 'audio' and delete_after is not null;

create or replace function public.mark_audio_message_played(p_message_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delete_after timestamptz;
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  update public.messages as m
     set first_played_at = coalesce(m.first_played_at, now()),
         delete_after = coalesce(m.delete_after, now() + interval '5 minutes')
    from public.conversations as c
   where m.id = p_message_id
     and m.conversation_id = c.id
     and m.message_type = 'audio'
     and m.attachment_path is not null
     and m.sender_id <> v_actor
     and (c.user_one = v_actor or c.user_two = v_actor)
  returning m.delete_after into v_delete_after;

  if v_delete_after is null then
    raise exception 'AUDIO_MESSAGE_NOT_AVAILABLE' using errcode = 'P0002';
  end if;

  return v_delete_after;
end;
$$;

revoke all on function public.mark_audio_message_played(uuid) from public, anon;
grant execute on function public.mark_audio_message_played(uuid) to authenticated;

grant select, delete on public.messages to service_role;

create extension if not exists pg_cron;
create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;

do $$
declare
  v_job record;
begin
  for v_job in
    select jobid from cron.job where jobname = 'dany-cleanup-expired-voice-messages'
  loop
    perform cron.unschedule(v_job.jobid);
  end loop;
end;
$$;

select cron.schedule(
  'dany-cleanup-expired-voice-messages',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://clnnvujgthwuprbisrpn.supabase.co/functions/v1/cleanup-expired-voice-messages',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := '{}'::jsonb
    );
  $job$
);

notify pgrst, 'reload schema';

commit;
