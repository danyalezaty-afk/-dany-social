begin;

create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.mark_audio_message_played(p_message_id uuid)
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

revoke all on function private.mark_audio_message_played(uuid) from public, anon;
grant execute on function private.mark_audio_message_played(uuid) to authenticated;

create or replace function public.mark_audio_message_played(p_message_id uuid)
returns timestamptz
language sql
security invoker
set search_path = ''
as $$
  select private.mark_audio_message_played(p_message_id);
$$;

revoke all on function public.mark_audio_message_played(uuid) from public, anon;
grant execute on function public.mark_audio_message_played(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
