-- CleanExif hardening follow-up (2026-11-30).
-- This migration does not delete customer records or automatically relink
-- legacy email-only subscriptions. Existing Admin relinking remains available.

-- Resolve plan entitlements exclusively through the immutable Supabase Auth user ID.
-- Email addresses may change or be reused and must never grant an old account's plan.
create or replace function public.cleanexif_get_my_access()
returns table(
  plan_code text,
  plan_name text,
  watermark_images_per_batch integer,
  watermark_total_mb integer,
  max_file_mb integer,
  max_image_file_mb integer,
  max_video_file_mb integer,
  daily_images_limit integer,
  expires_at timestamptz
)
language sql stable security definer
set search_path=public,auth
as $$
  select p.code,p.name,p.watermark_images_per_batch,p.watermark_total_mb,
         p.max_file_mb,p.max_image_file_mb,p.max_video_file_mb,
         p.daily_images_limit,a.expires_at
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id=a.plan_id
  where auth.uid() is not null
    and a.user_id=auth.uid()
    and a.status='active'
    and p.active=true
    and a.starts_at<=now()
    and (a.expires_at is null or a.expires_at>now())
  order by a.created_at desc
  limit 1;
$$;
revoke all on function public.cleanexif_get_my_access() from public,anon;
grant execute on function public.cleanexif_get_my_access() to authenticated;

-- Keep the six-tool daily quota RPCs, but resolve plan lookup by auth.uid().
-- Add an independent daily credit counter for the Image & Video Converter.
-- Existing Metadata Cleaner and Watermark Maker usage rows are preserved.
-- The Converter tool uses its own independent key after this migration.

alter table public.cleanexif_tool_daily_usage
  drop constraint if exists cleanexif_tool_daily_usage_tool_key_check;

alter table public.cleanexif_tool_daily_usage
  add constraint cleanexif_tool_daily_usage_tool_key_check
  check (tool_key in ('metadata','watermark','gps','scanner','editor','converter'));

create or replace function public.cleanexif_get_my_daily_usage(p_tool text default 'metadata')
returns table(used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
begin
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter') then
    raise exception 'Invalid CleanExif tool.';
  end if;
  if v_user_id is null then
    raise exception 'Sign in is required to use daily image credits.';
  end if;

  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.user_id = v_user_id and a.status = 'active' and p.active = true
    and a.starts_at <= now() and (a.expires_at is null or a.expires_at > now())
  order by a.created_at desc limit 1;

  if v_limit is null then
    select p.daily_images_limit into v_limit
    from public.cleanexif_plans p
    where p.code = 'free' and p.active = true limit 1;
  end if;

  select coalesce(u.used_count,0) into v_used
  from (select 1) seed
  left join public.cleanexif_tool_daily_usage u
    on u.user_id = v_user_id and u.usage_date = v_today and u.tool_key = p_tool;

  return query select coalesce(v_used,0), coalesce(v_limit,10),
    greatest(coalesce(v_limit,10)-coalesce(v_used,0),0),
    ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

create or replace function public.cleanexif_consume_daily_image(p_tool text default 'metadata')
returns table(allowed boolean, used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
  v_allowed boolean := false;
begin
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter') then
    raise exception 'Invalid CleanExif tool.';
  end if;
  if v_user_id is null then
    raise exception 'Sign in is required to use daily image credits.';
  end if;

  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.user_id = v_user_id and a.status = 'active' and p.active = true
    and a.starts_at <= now() and (a.expires_at is null or a.expires_at > now())
  order by a.created_at desc limit 1;

  if v_limit is null then
    select p.daily_images_limit into v_limit
    from public.cleanexif_plans p
    where p.code = 'free' and p.active = true limit 1;
  end if;
  v_limit := coalesce(v_limit,10);

  -- The user/date/tool composite key makes every tool's allowance independent.
  -- The conditional upsert atomically enforces the per-tool daily limit.
  insert into public.cleanexif_tool_daily_usage(user_id,usage_date,tool_key,used_count)
  values(v_user_id,v_today,p_tool,1)
  on conflict(user_id,usage_date,tool_key) do update
    set used_count = public.cleanexif_tool_daily_usage.used_count + 1,
        updated_at = now()
    where public.cleanexif_tool_daily_usage.used_count < v_limit
  returning cleanexif_tool_daily_usage.used_count into v_used;

  if found then
    v_allowed := true;
  else
    select u.used_count into v_used
    from public.cleanexif_tool_daily_usage u
    where u.user_id = v_user_id and u.usage_date = v_today and u.tool_key = p_tool;
  end if;

  return query select v_allowed, coalesce(v_used,0), v_limit,
    greatest(v_limit-coalesce(v_used,0),0),
    ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

revoke all on function public.cleanexif_get_my_daily_usage(text) from public, anon;
revoke all on function public.cleanexif_consume_daily_image(text) from public, anon;
grant execute on function public.cleanexif_get_my_daily_usage(text) to authenticated;
grant execute on function public.cleanexif_consume_daily_image(text) to authenticated;


-- Persist expiry state and subscription history. Entitlements are already denied
-- immediately by expires_at checks in the access and quota RPCs.
create or replace function public.cleanexif_expire_due_customer_access()
returns integer
language plpgsql
security definer
set search_path=public,auth,pg_temp
as $$
declare
  v_expired_count integer:=0;
begin
  with expired as (
    update public.cleanexif_customer_access
    set status='expired',updated_at=now()
    where status='active'
      and expires_at is not null
      and expires_at<=now()
    returning id,user_id,email,plan_id,starts_at,expires_at,notes
  )
  insert into public.cleanexif_subscriptions
    (access_id,user_id,email,plan_id,status,starts_at,expires_at,event,changed_by,notes)
  select id,user_id,email,plan_id,'expired',starts_at,expires_at,'expired',null,notes
  from expired;

  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$;
revoke all on function public.cleanexif_expire_due_customer_access() from public,anon,authenticated;
grant execute on function public.cleanexif_expire_due_customer_access() to service_role;

-- Enable pg_cron when the database package is available and the migration
-- owner has permission. A missing package or restricted project leaves the
-- Admin-list lazy-expiry path as the fallback; entitlement checks still expire on time.
do $do$
begin
  if not exists (select 1 from pg_extension where extname='pg_cron') then
    begin
      execute 'create extension pg_cron';
    exception
      when undefined_file or insufficient_privilege then
        raise notice 'pg_cron is unavailable or cannot be enabled in this project.';
    end;
  end if;
end;
$do$;

-- Schedule synchronization every five minutes when pg_cron is available.
do $do$
declare
  v_job_id bigint;
begin
  if exists (select 1 from pg_extension where extname='pg_cron') then
    for v_job_id in execute
      'select jobid from cron.job where jobname = ''cleanexif-expire-due-customer-access'''
    loop
      execute format('select cron.unschedule(%s)',v_job_id);
    end loop;
    perform cron.schedule(
      'cleanexif-expire-due-customer-access',
      '*/5 * * * *',
      'select public.cleanexif_expire_due_customer_access();'
    );
  end if;
exception
  when undefined_table or undefined_function or insufficient_privilege then
    raise notice 'CleanExif expiry cron was not scheduled; pg_cron or scheduling permission is unavailable.';
end;
$do$;