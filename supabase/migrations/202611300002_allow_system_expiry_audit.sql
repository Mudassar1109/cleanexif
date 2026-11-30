-- Allow database-scheduled expiry to write an auditable system event.
-- Human admin changes continue to carry auth.uid() as the actor.
alter table public.cleanexif_admin_audit
  alter column actor drop not null;

create or replace function public.cleanexif_admin_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  row_id text;
  action_name text;
  actor_id uuid := auth.uid();
  actor_kind text;
begin
  if tg_op = 'DELETE' then
    row_id := old.id::text;
    action_name := 'delete';
  elsif tg_op = 'UPDATE' then
    row_id := new.id::text;
    action_name := 'update';
  else
    row_id := new.id::text;
    action_name := 'insert';
  end if;

  actor_kind := case when actor_id is null then 'system' else 'user' end;

  insert into public.cleanexif_admin_audit(actor,action,entity_type,entity_id,details)
  values(
    actor_id,
    action_name,
    tg_table_name,
    row_id,
    jsonb_build_object(
      'changed_at', now(),
      'actor_type', actor_kind
    )
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
