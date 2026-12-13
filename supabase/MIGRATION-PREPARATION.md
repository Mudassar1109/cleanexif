# CleanExif Supabase migration preparation

## Target
New Supabase project: `obvbfgyxtegxvrdgyyil` (Singapore).

## Critical safety status
- Production Vercel still points to the original Tokyo project `rwhyvsxvsskchaihtmcn`.
- The new project's `public` schema was observed to have zero base tables.
- Do not change Vercel environment variables until schema, Auth identities, customer records, storage, RLS, functions, triggers, and application smoke tests are verified.
- This package does not copy Auth users/passwords, Storage objects, secrets, OAuth providers, SMTP settings, or customer data. Those require separate controlled migration and verification.
- Run only on the new project, after taking a backup/export of the original project. Never run against production original as a reset/replacement.

## Ordered SQL migrations
Run each existing file below in the listed order using the Supabase SQL Editor for the NEW project. The source files remain the canonical migration history. Do not paste this concatenated reference as a substitute for checking each migration result. In particular, the owner/admin bootstrap migration references a specific email; verify it matches the intended owner before running.

1. `supabase/migrations/202611260001_cleanexif_admin.sql`
2. `supabase/migrations/202611260002_customer_plan_access.sql`
3. `supabase/migrations/202611260003_daily_image_quotas.sql`
4. `supabase/migrations/202611260004_admin_customer_access_rpc.sql`
5. `supabase/migrations/202611270001_separate_tool_daily_quotas.sql`
6. `supabase/migrations/202611270002_admin_customer_list_rpc.sql`
7. `supabase/migrations/202611270003_preserve_current_day_usage.sql`
8. `supabase/migrations/202611270004_authorize_cleanexif_admin_owner.sql`
9. `supabase/migrations/202611270005_identity_history_entitlements.sql`
10. `supabase/migrations/202611270006_cleanexif_sponsor_ads.sql`
11. `supabase/migrations/202611290001_independent_daily_tool_credits.sql`
12. `supabase/migrations/202611290002_converter_daily_credits.sql`
13. `supabase/migrations/202611290003_separate_image_video_plan_limits.sql`
14. `supabase/migrations/202611300001_identity_expiry_privacy_hardening.sql`
15. `supabase/migrations/202611300002_allow_system_expiry_audit.sql`
16. `supabase/migrations/202612020001_image_size_reducer_daily_credits.sql`

## After schema migrations
1. Confirm all expected public tables, views, functions, triggers, indexes and RLS policies exist.
2. Export/import Auth users using a supported Supabase migration path; preserve user IDs where foreign keys rely on them. Do not attempt to copy password hashes manually.
3. Export/import customer access, subscriptions, admin audit, daily usage, and plans with ID preservation and FK order. Do not overwrite target rows blindly.
4. Reconcile Storage buckets and objects, Auth providers/redirect URLs, database extensions, secrets, scheduled jobs, and SMTP settings.
5. Compare source/target row counts and critical IDs; test sign-in, admin access, plan lookup, per-tool quota consumption, expiry, and payment/manual activation.
6. Only then update Vercel `VITE_SUPABASE_URL` and matching public anon key together, redeploy, and smoke-test production.

## Rollback
Keep the original project running and unchanged until all checks pass. If the new project fails validation, leave Vercel pointed at the original project. Do not delete or pause either project during migration.

---

# SQL reference (verbatim ordered source migrations)

-- ============================================================================
-- 202611260001_cleanexif_admin.sql
-- Source: supabase/migrations/202611260001_cleanexif_admin.sql
-- ============================================================================
-- CleanExif Admin: plans, manual customer activations and audit trail.
-- Apply in Supabase SQL Editor. No customer-facing access is granted by these tables.

create table if not exists public.cleanexif_admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_cleanexif_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.cleanexif_admin_users where user_id = auth.uid());
$$;

revoke all on function public.is_cleanexif_admin() from public;
grant execute on function public.is_cleanexif_admin() to authenticated;

create table if not exists public.cleanexif_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 60),
  description text,
  price_monthly numeric(10,2) not null default 0 check (price_monthly >= 0),
  watermark_images_per_batch integer not null default 10 check (watermark_images_per_batch > 0),
  watermark_total_mb integer not null default 100 check (watermark_total_mb > 0),
  max_file_mb integer not null default 25 check (max_file_mb > 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cleanexif_customer_access (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  whatsapp text,
  plan_id uuid not null references public.cleanexif_plans(id) on delete restrict,
  status text not null default 'active' check (status in ('active','pending','expired','cancelled')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or expires_at > starts_at)
);
create index if not exists cleanexif_customer_access_email_idx on public.cleanexif_customer_access(email);
create index if not exists cleanexif_customer_access_status_idx on public.cleanexif_customer_access(status, expires_at);
create index if not exists cleanexif_customer_access_plan_idx on public.cleanexif_customer_access(plan_id);

create table if not exists public.cleanexif_admin_audit (
  id bigint generated always as identity primary key,
  actor uuid not null default auth.uid() references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.cleanexif_admin_users enable row level security;
alter table public.cleanexif_plans enable row level security;
alter table public.cleanexif_customer_access enable row level security;
alter table public.cleanexif_admin_audit enable row level security;

drop policy if exists "Admins can read own admin record" on public.cleanexif_admin_users;
create policy "Admins can read own admin record" on public.cleanexif_admin_users
for select to authenticated using (user_id = auth.uid());

drop policy if exists "CleanExif admins manage plans" on public.cleanexif_plans;
create policy "CleanExif admins manage plans" on public.cleanexif_plans
for all to authenticated using (public.is_cleanexif_admin()) with check (public.is_cleanexif_admin());

drop policy if exists "CleanExif admins manage customer access" on public.cleanexif_customer_access;
create policy "CleanExif admins manage customer access" on public.cleanexif_customer_access
for all to authenticated using (public.is_cleanexif_admin()) with check (public.is_cleanexif_admin());

drop policy if exists "CleanExif admins read audit" on public.cleanexif_admin_audit;
create policy "CleanExif admins read audit" on public.cleanexif_admin_audit
for select to authenticated using (public.is_cleanexif_admin());

create or replace function public.cleanexif_admin_audit_trigger()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  row_id text;
  action_name text;
begin
  if tg_op = 'DELETE' then row_id := old.id::text; action_name := 'delete';
  elsif tg_op = 'UPDATE' then row_id := new.id::text; action_name := 'update';
  else row_id := new.id::text; action_name := 'insert'; end if;
  insert into public.cleanexif_admin_audit(action,entity_type,entity_id,details)
  values(action_name,tg_table_name,row_id,jsonb_build_object('changed_at',now()));
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;

drop trigger if exists cleanexif_plans_audit on public.cleanexif_plans;
create trigger cleanexif_plans_audit after insert or update or delete on public.cleanexif_plans
for each row execute function public.cleanexif_admin_audit_trigger();
drop trigger if exists cleanexif_customer_access_audit on public.cleanexif_customer_access;
create trigger cleanexif_customer_access_audit after insert or update or delete on public.cleanexif_customer_access
for each row execute function public.cleanexif_admin_audit_trigger();

insert into public.cleanexif_plans(code,name,description,price_monthly,watermark_images_per_batch,watermark_total_mb,max_file_mb,active,sort_order)
values ('free','Free','Starter watermark allowance',0,10,100,25,true,0)
on conflict (code) do nothing;

grant select, insert, update, delete on public.cleanexif_plans to authenticated;
grant select, insert, update, delete on public.cleanexif_customer_access to authenticated;
grant select on public.cleanexif_admin_audit to authenticated;
grant select on public.cleanexif_admin_users to authenticated;

-- Bootstrap: create an Auth user in Supabase Authentication, then run:
-- insert into public.cleanexif_admin_users(user_id)
-- select id from auth.users where email = 'YOUR_ADMIN_EMAIL';


-- ============================================================================
-- 202611260002_customer_plan_access.sql
-- Source: supabase/migrations/202611260002_customer_plan_access.sql
-- ============================================================================
-- Customer-facing plan catalog and authenticated plan entitlement lookup.
-- Apply after 202611260001_cleanexif_admin.sql in the Supabase SQL Editor.
drop policy if exists "Public can read active CleanExif plans" on public.cleanexif_plans;
create policy "Public can read active CleanExif plans" on public.cleanexif_plans
for select to anon, authenticated using (active = true);
grant select on public.cleanexif_plans to anon, authenticated;

insert into public.cleanexif_plans(code,name,description,price_monthly,watermark_images_per_batch,watermark_total_mb,max_file_mb,active,sort_order)
values
 ('free','Free','Starter watermark allowance',0,10,100,25,true,0),
 ('pro','Pro','For creators and regular workflows',4.99,100,500,50,true,1),
 ('business','Business','For teams and higher-volume workflows',12.99,200,1024,100,true,2)
on conflict (code) do update set name=excluded.name,description=excluded.description,
 watermark_images_per_batch=excluded.watermark_images_per_batch,
 watermark_total_mb=excluded.watermark_total_mb,max_file_mb=excluded.max_file_mb,
 active=true,sort_order=excluded.sort_order;

create or replace function public.cleanexif_get_my_access()
returns table(plan_code text,plan_name text,watermark_images_per_batch integer,watermark_total_mb integer,max_file_mb integer,expires_at timestamptz)
language sql stable security definer set search_path=public,auth
as $$
 select p.code,p.name,p.watermark_images_per_batch,p.watermark_total_mb,p.max_file_mb,a.expires_at
 from public.cleanexif_customer_access a
 join public.cleanexif_plans p on p.id=a.plan_id
 where auth.uid() is not null
   and a.email=lower(coalesce(auth.jwt()->>'email',''))
   and a.status='active' and p.active=true
   and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())
 order by a.created_at desc limit 1;
$$;
revoke all on function public.cleanexif_get_my_access() from public;
grant execute on function public.cleanexif_get_my_access() to authenticated;


-- ============================================================================
-- 202611260003_daily_image_quotas.sql
-- Source: supabase/migrations/202611260003_daily_image_quotas.sql
-- ============================================================================
-- Server-side daily image quotas for the EXIF cleaning tool.
-- Daily boundaries use Asia/Karachi. A successful image clean consumes one credit.

drop function if exists public.cleanexif_get_my_access();

alter table public.cleanexif_plans
  add column if not exists daily_images_limit integer not null default 10
  check (daily_images_limit > 0);

update public.cleanexif_plans
set daily_images_limit = case code when 'free' then 10 when 'pro' then 50 when 'business' then 200 else daily_images_limit end
where code in ('free','pro','business');

create function public.cleanexif_get_my_access()
returns table(plan_code text,plan_name text,watermark_images_per_batch integer,watermark_total_mb integer,max_file_mb integer,daily_images_limit integer,expires_at timestamptz)
language sql stable security definer set search_path=public,auth
as $$
 select p.code,p.name,p.watermark_images_per_batch,p.watermark_total_mb,p.max_file_mb,p.daily_images_limit,a.expires_at
 from public.cleanexif_customer_access a
 join public.cleanexif_plans p on p.id=a.plan_id
 where auth.uid() is not null
   and a.email=lower(coalesce(auth.jwt()->>'email',''))
   and a.status='active' and p.active=true
   and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())
 order by a.created_at desc limit 1;
$$;
revoke all on function public.cleanexif_get_my_access() from public,anon;
grant execute on function public.cleanexif_get_my_access() to authenticated;

create table if not exists public.cleanexif_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);
alter table public.cleanexif_daily_usage enable row level security;
revoke all on public.cleanexif_daily_usage from anon, authenticated;

create or replace function public.cleanexif_get_my_daily_usage()
returns table(used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
begin
  if v_user_id is null or v_email = '' then raise exception 'Sign in is required to use daily image credits.'; end if;
  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a join public.cleanexif_plans p on p.id=a.plan_id
  where a.email=v_email and a.status='active' and p.active=true and a.starts_at<=now()
    and (a.expires_at is null or a.expires_at>now())
  order by a.created_at desc limit 1;
  if v_limit is null then
    select daily_images_limit into v_limit from public.cleanexif_plans where code='free' and active=true limit 1;
  end if;
  select coalesce((select u.used_count from public.cleanexif_daily_usage u where u.user_id=v_user_id and u.usage_date=v_today),0) into v_used;
  return query select v_used,coalesce(v_limit,10),greatest(coalesce(v_limit,10)-v_used,0),
    ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

create or replace function public.cleanexif_consume_daily_image()
returns table(allowed boolean, used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer;
  v_allowed boolean := false;
begin
  if v_user_id is null or v_email = '' then raise exception 'Sign in is required to use daily image credits.'; end if;
  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a join public.cleanexif_plans p on p.id=a.plan_id
  where a.email=v_email and a.status='active' and p.active=true and a.starts_at<=now()
    and (a.expires_at is null or a.expires_at>now())
  order by a.created_at desc limit 1;
  if v_limit is null then
    select daily_images_limit into v_limit from public.cleanexif_plans where code='free' and active=true limit 1;
  end if;
  v_limit := coalesce(v_limit,10);

  insert into public.cleanexif_daily_usage(user_id,usage_date,used_count)
  values(v_user_id,v_today,1)
  on conflict(user_id,usage_date) do update
    set used_count=public.cleanexif_daily_usage.used_count+1,updated_at=now()
    where public.cleanexif_daily_usage.used_count<v_limit
  returning cleanexif_daily_usage.used_count into v_used;

  if found then v_allowed:=true;
  else
    select used_count into v_used from public.cleanexif_daily_usage
    where user_id=v_user_id and usage_date=v_today;
  end if;
  return query select v_allowed,coalesce(v_used,0),v_limit,greatest(v_limit-coalesce(v_used,0),0),
    ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

revoke all on function public.cleanexif_get_my_daily_usage() from public,anon;
revoke all on function public.cleanexif_consume_daily_image() from public,anon;
grant execute on function public.cleanexif_get_my_daily_usage() to authenticated;
grant execute on function public.cleanexif_consume_daily_image() to authenticated;


-- ============================================================================
-- 202611260004_admin_customer_access_rpc.sql
-- Source: supabase/migrations/202611260004_admin_customer_access_rpc.sql
-- ============================================================================
-- Admin-only customer activation/update RPC.
-- Keeps customer plan changes inside the Admin Panel and avoids direct table INSERT RLS failures.

create or replace function public.cleanexif_admin_save_customer_access(
  p_email text,
  p_whatsapp text,
  p_plan_id uuid,
  p_status text,
  p_starts_at timestamptz,
  p_expires_at timestamptz,
  p_notes text,
  p_access_id uuid default null
)
returns public.cleanexif_customer_access
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_customer public.cleanexif_customer_access%rowtype;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if not coalesce(public.is_cleanexif_admin(), false) then
    raise exception 'You are not authorized to manage customer plans.' using errcode = '42501';
  end if;

  if v_email = '' or position('@' in v_email) < 2 then
    raise exception 'Enter a valid customer email.';
  end if;
  if p_status not in ('active', 'pending', 'expired', 'cancelled') then
    raise exception 'Invalid customer status.';
  end if;
  if p_starts_at is null or (p_expires_at is not null and p_expires_at <= p_starts_at) then
    raise exception 'Expiry date must be later than the start date.';
  end if;
  if not exists (select 1 from public.cleanexif_plans where id = p_plan_id and active = true) then
    raise exception 'Select an active plan.';
  end if;
  if not exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'This customer has not created a CleanExif account yet. Ask them to sign up first.';
  end if;

  -- Serialize changes for the same email to prevent duplicate subscriptions.
  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));

  if p_access_id is not null then
    select * into v_customer
    from public.cleanexif_customer_access
    where id = p_access_id
    for update;

    if not found then
      raise exception 'Customer access record was not found.';
    end if;
  else
    select * into v_customer
    from public.cleanexif_customer_access
    where email = v_email
    order by created_at desc
    limit 1
    for update;
  end if;

  if v_customer.id is null then
    insert into public.cleanexif_customer_access
      (email, whatsapp, plan_id, status, starts_at, expires_at, notes, created_by)
    values
      (v_email, nullif(trim(coalesce(p_whatsapp, '')), ''), p_plan_id, p_status,
       p_starts_at, p_expires_at, nullif(trim(coalesce(p_notes, '')), ''), v_user_id)
    returning * into v_customer;
  else
    update public.cleanexif_customer_access
    set email = v_email,
        whatsapp = nullif(trim(coalesce(p_whatsapp, '')), ''),
        plan_id = p_plan_id,
        status = p_status,
        starts_at = p_starts_at,
        expires_at = p_expires_at,
        notes = nullif(trim(coalesce(p_notes, '')), ''),
        updated_at = now()
    where id = v_customer.id
    returning * into v_customer;
  end if;

  return v_customer;
end;
$$;

revoke all on function public.cleanexif_admin_save_customer_access(text,text,uuid,text,timestamptz,timestamptz,text,uuid) from public, anon;
grant execute on function public.cleanexif_admin_save_customer_access(text,text,uuid,text,timestamptz,timestamptz,text,uuid) to authenticated;


-- ============================================================================
-- 202611270001_separate_tool_daily_quotas.sql
-- Source: supabase/migrations/202611270001_separate_tool_daily_quotas.sql
-- ============================================================================
-- Separate daily image credits for Metadata Inspector and Watermark Maker.
create table if not exists public.cleanexif_tool_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  tool_key text not null check (tool_key in ('metadata','watermark')),
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date, tool_key)
);
alter table public.cleanexif_tool_daily_usage enable row level security;
revoke all on public.cleanexif_tool_daily_usage from anon, authenticated;

drop function if exists public.cleanexif_get_my_daily_usage();
create function public.cleanexif_get_my_daily_usage(p_tool text default 'metadata')
returns table(used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
begin
  if p_tool not in ('metadata','watermark') then raise exception 'Invalid CleanExif tool.'; end if;
  if v_user_id is null or v_email = '' then raise exception 'Sign in is required to use daily image credits.'; end if;
  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.email = v_email and a.status = 'active' and p.active = true
    and a.starts_at <= now() and (a.expires_at is null or a.expires_at > now())
  order by a.created_at desc limit 1;
  if v_limit is null then
    select p.daily_images_limit into v_limit from public.cleanexif_plans p
    where p.code = 'free' and p.active = true limit 1;
  end if;
  select coalesce(u.used_count,0) into v_used
  from (select 1) seed
  left join public.cleanexif_tool_daily_usage u
    on u.user_id = v_user_id and u.usage_date = v_today and u.tool_key = p_tool;
  return query select v_used, coalesce(v_limit,10), greatest(coalesce(v_limit,10)-v_used,0),
    ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

drop function if exists public.cleanexif_consume_daily_image();
create function public.cleanexif_consume_daily_image(p_tool text default 'metadata')
returns table(allowed boolean, used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
  v_allowed boolean := false;
begin
  if p_tool not in ('metadata','watermark') then raise exception 'Invalid CleanExif tool.'; end if;
  if v_user_id is null or v_email = '' then raise exception 'Sign in is required to use daily image credits.'; end if;
  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.email = v_email and a.status = 'active' and p.active = true
    and a.starts_at <= now() and (a.expires_at is null or a.expires_at > now())
  order by a.created_at desc limit 1;
  if v_limit is null then
    select p.daily_images_limit into v_limit from public.cleanexif_plans p
    where p.code = 'free' and p.active = true limit 1;
  end if;
  v_limit := coalesce(v_limit,10);
  insert into public.cleanexif_tool_daily_usage(user_id,usage_date,tool_key,used_count)
  values(v_user_id,v_today,p_tool,1)
  on conflict(user_id,usage_date,tool_key) do update
    set used_count = cleanexif_tool_daily_usage.used_count + 1, updated_at = now()
    where cleanexif_tool_daily_usage.used_count < v_limit
  returning cleanexif_tool_daily_usage.used_count into v_used;
  if found then v_allowed := true;
  else
    select u.used_count into v_used from public.cleanexif_tool_daily_usage u
    where u.user_id = v_user_id and u.usage_date = v_today and u.tool_key = p_tool;
  end if;
  return query select v_allowed, coalesce(v_used,0), v_limit, greatest(v_limit-coalesce(v_used,0),0),
    ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

revoke all on function public.cleanexif_get_my_daily_usage(text) from public, anon;
revoke all on function public.cleanexif_consume_daily_image(text) from public, anon;
grant execute on function public.cleanexif_get_my_daily_usage(text) to authenticated;
grant execute on function public.cleanexif_consume_daily_image(text) to authenticated;


-- ============================================================================
-- 202611270002_admin_customer_list_rpc.sql
-- Source: supabase/migrations/202611270002_admin_customer_list_rpc.sql
-- ============================================================================
-- Admin-only customer listing with effective expiry status.
-- The function checks the signed-in user's admin membership before returning any customer data.
create or replace function public.cleanexif_admin_list_customer_access()
returns table (
  id uuid,
  email text,
  whatsapp text,
  plan_id uuid,
  status text,
  starts_at timestamptz,
  expires_at timestamptz,
  notes text,
  created_at timestamptz,
  plan_name text,
  plan_code text
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;
  if not coalesce(public.is_cleanexif_admin(), false) then
    raise exception 'You are not authorized to view customer plans.' using errcode = '42501';
  end if;

  return query
  select
    a.id,
    a.email,
    a.whatsapp,
    a.plan_id,
    case
      when a.status = 'active' and a.expires_at is not null and a.expires_at <= now()
        then 'expired'
      else a.status
    end as status,
    a.starts_at,
    a.expires_at,
    a.notes,
    a.created_at,
    p.name,
    p.code
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  order by a.created_at desc;
end;
$$;

revoke all on function public.cleanexif_admin_list_customer_access() from public, anon;
grant execute on function public.cleanexif_admin_list_customer_access() to authenticated;


-- ============================================================================
-- 202611270003_preserve_current_day_usage.sql
-- Source: supabase/migrations/202611270003_preserve_current_day_usage.sql
-- ============================================================================
-- Preserve current Pakistan-day metadata usage when moving from the shared
-- daily counter to the new per-tool counters. Safe to run more than once.
insert into public.cleanexif_tool_daily_usage(user_id, usage_date, tool_key, used_count, updated_at)
select user_id, usage_date, 'metadata', used_count, now()
from public.cleanexif_daily_usage
where usage_date = (now() at time zone 'Asia/Karachi')::date
on conflict (user_id, usage_date, tool_key) do update
set used_count = greatest(public.cleanexif_tool_daily_usage.used_count, excluded.used_count),
    updated_at = now();


-- ============================================================================
-- 202611270004_authorize_cleanexif_admin_owner.sql
-- Source: supabase/migrations/202611270004_authorize_cleanexif_admin_owner.sql
-- ============================================================================
-- Grant CleanExif admin access to the explicitly confirmed owner account.
-- Safe to re-run: existing admin membership is left unchanged.
do $$
declare
  admin_user_id uuid;
begin
  select id into admin_user_id
  from auth.users
  where lower(email)=lower('elahimudassasr1@gmail.com')
  limit 1;

  if admin_user_id is null then
    raise exception 'No Supabase Auth user found for elahimudassasr1@gmail.com. Sign in with this email first.';
  end if;

  insert into public.cleanexif_admin_users(user_id)
  values(admin_user_id)
  on conflict(user_id) do nothing;
end
$$;


-- ============================================================================
-- 202611270005_identity_history_entitlements.sql
-- Source: supabase/migrations/202611270005_identity_history_entitlements.sql
-- ============================================================================
-- CleanExif subscription identity, history and entitlement hardening.
-- Existing customer_access rows are retained. Auth IDs are backfilled by normalized email.

alter table public.cleanexif_customer_access
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists cleanexif_customer_access_user_id_idx
  on public.cleanexif_customer_access(user_id);

update public.cleanexif_customer_access a
set user_id = u.id
from auth.users u
where a.user_id is null
  and lower(a.email) = lower(u.email);

create table if not exists public.cleanexif_subscriptions (
  id bigint generated always as identity primary key,
  access_id uuid,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  plan_id uuid not null references public.cleanexif_plans(id) on delete restrict,
  status text not null check (status in ('active','pending','expired','cancelled')),
  starts_at timestamptz not null,
  expires_at timestamptz,
  event text not null check (event in ('created','activated','upgraded','renewed','changed','cancelled','expired','replaced')),
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  notes text
);
create index if not exists cleanexif_subscriptions_user_history_idx
  on public.cleanexif_subscriptions(user_id, changed_at desc);
create index if not exists cleanexif_subscriptions_email_history_idx
  on public.cleanexif_subscriptions(lower(email), changed_at desc);

alter table public.cleanexif_subscriptions enable row level security;
revoke all on public.cleanexif_subscriptions from anon, authenticated;
grant select on public.cleanexif_subscriptions to authenticated;

-- Preserve the current state of every existing customer record before enforcing
-- a single current access row per Auth user.
insert into public.cleanexif_subscriptions
  (access_id,user_id,email,plan_id,status,starts_at,expires_at,event,changed_by,changed_at,notes)
select a.id,a.user_id,a.email,a.plan_id,
       case when a.status='active' and a.expires_at is not null and a.expires_at<=now()
            then 'expired' else a.status end,
       a.starts_at,a.expires_at,'created',a.created_by,a.created_at,a.notes
from public.cleanexif_customer_access a
where not exists (
  select 1 from public.cleanexif_subscriptions s
  where s.access_id=a.id and s.event='created'
);

-- Mark expired rows accurately and retire older duplicate active rows without
-- deleting their records. The newest valid active row remains current.
with ranked as (
  select id,user_id,email,expires_at,
         row_number() over (
           partition by coalesce(user_id, gen_random_uuid())
           order by created_at desc,id desc
         ) as rn
  from public.cleanexif_customer_access
  where status='active'
)
update public.cleanexif_customer_access a
set status=case
  when a.expires_at is not null and a.expires_at<=now() then 'expired'
  else 'cancelled'
end,
updated_at=now()
from ranked r
where a.id=r.id
  and (r.expires_at is not null and r.expires_at<=now()
       or (r.rn>1 and r.user_id is not null));

drop function if exists public.cleanexif_get_my_access();
create or replace function public.cleanexif_get_my_access()
returns table(
  plan_code text,
  plan_name text,
  watermark_images_per_batch integer,
  watermark_total_mb integer,
  max_file_mb integer,
  daily_images_limit integer,
  expires_at timestamptz
)
language sql stable security definer set search_path=public,auth
as $$
 select p.code,p.name,p.watermark_images_per_batch,p.watermark_total_mb,
        p.max_file_mb,p.daily_images_limit,a.expires_at
 from public.cleanexif_customer_access a
 join public.cleanexif_plans p on p.id=a.plan_id
 where auth.uid() is not null
   and a.user_id=auth.uid()
   and a.status='active' and p.active=true
   and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())
 order by a.created_at desc limit 1;
$$;
revoke all on function public.cleanexif_get_my_access() from public,anon;
grant execute on function public.cleanexif_get_my_access() to authenticated;

create or replace function public.cleanexif_admin_save_customer_access(
  p_email text,
  p_whatsapp text,
  p_plan_id uuid,
  p_status text,
  p_starts_at timestamptz,
  p_expires_at timestamptz,
  p_notes text,
  p_access_id uuid default null
)
returns public.cleanexif_customer_access
language plpgsql security definer
set search_path=public,auth,pg_temp
as $$
declare
  v_email text:=lower(trim(coalesce(p_email,'')));
  v_user_id uuid:=auth.uid();
  v_customer public.cleanexif_customer_access%rowtype;
  v_auth_user_id uuid;
  v_event text;
begin
  if v_user_id is null then raise exception 'Authentication required.' using errcode='42501'; end if;
  if not coalesce(public.is_cleanexif_admin(),false) then
    raise exception 'You are not authorized to manage customer plans.' using errcode='42501';
  end if;
  if v_email='' or position('@' in v_email)<2 then raise exception 'Enter a valid customer email.'; end if;
  if p_status not in ('active','pending','expired','cancelled') then raise exception 'Invalid customer status.'; end if;
  if p_starts_at is null or (p_expires_at is not null and p_expires_at<=p_starts_at) then
    raise exception 'Expiry date must be later than the start date.';
  end if;
  if not exists(select 1 from public.cleanexif_plans where id=p_plan_id and active=true) then
    raise exception 'Select an active plan.';
  end if;
  select id into v_auth_user_id from auth.users where lower(email)=v_email limit 1;
  if v_auth_user_id is null then
    raise exception 'This customer has not created a CleanExif account yet. Ask them to sign up first.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_auth_user_id::text,0));

  if p_access_id is not null then
    select * into v_customer from public.cleanexif_customer_access
    where id=p_access_id
      and (user_id=v_auth_user_id or (user_id is null and lower(email)=v_email))
    for update;
    if not found then raise exception 'Customer access record was not found for this account.'; end if;
  else
    select * into v_customer from public.cleanexif_customer_access
    where user_id=v_auth_user_id
    order by case when status='active' then 0 else 1 end,created_at desc
    limit 1 for update;
  end if;

  if v_customer.id is not null then
    v_event:=case
      when v_customer.status='pending' and p_status='active' then 'activated'
      when v_customer.plan_id<>p_plan_id and p_status='active' then 'upgraded'
      when v_customer.expires_at is not distinct from p_expires_at
           and v_customer.plan_id=p_plan_id and v_customer.status='active' then 'changed'
      when v_customer.expires_at is distinct from p_expires_at
           and v_customer.plan_id=p_plan_id and p_status='active' then 'renewed'
      when p_status='cancelled' then 'cancelled'
      else 'changed' end;
    insert into public.cleanexif_subscriptions
      (access_id,user_id,email,plan_id,status,starts_at,expires_at,event,changed_by,notes)
    values
      (v_customer.id,v_customer.user_id,v_customer.email,v_customer.plan_id,
       case when v_customer.status='active' and v_customer.expires_at is not null and v_customer.expires_at<=now()
            then 'expired' else v_customer.status end,
       v_customer.starts_at,v_customer.expires_at,'replaced',v_user_id,v_customer.notes);
  else
    v_event:=case when p_status='active' then 'activated' when p_status='pending' then 'created' else 'changed' end;
  end if;

  if p_status='active' then
    update public.cleanexif_customer_access
    set status='cancelled',updated_at=now()
    where user_id=v_auth_user_id and status='active'
      and (v_customer.id is null or id<>v_customer.id);
  end if;

  if v_customer.id is null then
    insert into public.cleanexif_customer_access
      (user_id,email,whatsapp,plan_id,status,starts_at,expires_at,notes,created_by)
    values
      (v_auth_user_id,v_email,nullif(trim(coalesce(p_whatsapp,'')),''),p_plan_id,p_status,
       p_starts_at,p_expires_at,nullif(trim(coalesce(p_notes,'')),''),v_user_id)
    returning * into v_customer;
  else
    update public.cleanexif_customer_access
    set user_id=v_auth_user_id,email=v_email,
        whatsapp=nullif(trim(coalesce(p_whatsapp,'')),''),plan_id=p_plan_id,status=p_status,
        starts_at=p_starts_at,expires_at=p_expires_at,
        notes=nullif(trim(coalesce(p_notes,'')),''),updated_at=now()
    where id=v_customer.id returning * into v_customer;
  end if;

  insert into public.cleanexif_subscriptions
    (access_id,user_id,email,plan_id,status,starts_at,expires_at,event,changed_by,notes)
  values
    (v_customer.id,v_auth_user_id,v_email,p_plan_id,p_status,p_starts_at,p_expires_at,
     v_event,v_user_id,v_customer.notes);

  return v_customer;
end;
$$;
revoke all on function public.cleanexif_admin_save_customer_access(text,text,uuid,text,timestamptz,timestamptz,text,uuid) from public,anon;
grant execute on function public.cleanexif_admin_save_customer_access(text,text,uuid,text,timestamptz,timestamptz,text,uuid) to authenticated;

drop function if exists public.cleanexif_admin_list_customer_access();
create function public.cleanexif_admin_list_customer_access()
returns table(
  id uuid,user_id uuid,email text,whatsapp text,plan_id uuid,status text,
  starts_at timestamptz,expires_at timestamptz,notes text,created_at timestamptz,
  plan_name text,plan_code text
)
language plpgsql volatile security definer
set search_path=public,auth,pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.' using errcode='42501'; end if;
  if not coalesce(public.is_cleanexif_admin(),false) then
    raise exception 'You are not authorized to view customer plans.' using errcode='42501';
  end if;

  -- Expire due subscriptions once and preserve the transition in history.
  with expired as (
    update public.cleanexif_customer_access
    set status='expired',updated_at=now()
    where status='active' and expires_at is not null and expires_at<=now()
    returning id,user_id,email,plan_id,starts_at,expires_at,notes
  )
  insert into public.cleanexif_subscriptions
    (access_id,user_id,email,plan_id,status,starts_at,expires_at,event,changed_by,notes)
  select id,user_id,email,plan_id,'expired',starts_at,expires_at,'expired',auth.uid(),notes
  from expired;

  -- One row per registered Auth account, including Free customers without a
  -- paid access row. The latest subscription remains visible for management.
  return query
  select a.id,u.id,lower(u.email),a.whatsapp,coalesce(a.plan_id,fp.id),
    case when a.id is null then 'free'
         when a.status='active' and a.expires_at is not null and a.expires_at<=now()
           then 'expired'
         else a.status end,
    coalesce(a.starts_at,u.created_at),a.expires_at,a.notes,u.created_at,
    coalesce(p.name,fp.name),coalesce(p.code,fp.code)
  from auth.users u
  cross join (select id,name,code from public.cleanexif_plans where code='free' limit 1) fp
  left join lateral (
    select x.* from public.cleanexif_customer_access x
    where x.user_id=u.id
    order by case when x.status='active' then 0 else 1 end,x.created_at desc
    limit 1
  ) a on true
  left join public.cleanexif_plans p on p.id=a.plan_id
  where u.email is not null
    and not exists (
      select 1 from public.cleanexif_admin_users au where au.user_id=u.id
    )

  union all

  -- Keep legacy records visible when they could not be linked to an Auth user.
  select a.id,null::uuid,a.email,a.whatsapp,a.plan_id,
    case when a.status='active' and a.expires_at is not null and a.expires_at<=now()
         then 'expired' else a.status end,
    a.starts_at,a.expires_at,a.notes,a.created_at,p.name,p.code
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id=a.plan_id
  where a.user_id is null
  order by 10 desc;
end;
$$;

revoke all on function public.cleanexif_admin_list_customer_access() from public,anon;
grant execute on function public.cleanexif_admin_list_customer_access() to authenticated;

create or replace function public.cleanexif_admin_list_subscription_history()
returns table(
 id bigint,access_id uuid,user_id uuid,email text,plan_id uuid,plan_name text,
 status text,starts_at timestamptz,expires_at timestamptz,event text,
 changed_at timestamptz,notes text
)
language plpgsql stable security definer set search_path=public,auth,pg_temp
as $$
begin
 if not coalesce(public.is_cleanexif_admin(),false) then
   raise exception 'Not authorized.' using errcode='42501';
 end if;
 return query
 select s.id,s.access_id,s.user_id,s.email,s.plan_id,p.name,s.status,
        s.starts_at,s.expires_at,s.event,s.changed_at,s.notes
 from public.cleanexif_subscriptions s
 join public.cleanexif_plans p on p.id=s.plan_id
 order by s.changed_at desc;
end;
$$;
revoke all on function public.cleanexif_admin_list_subscription_history() from public,anon;
grant execute on function public.cleanexif_admin_list_subscription_history() to authenticated;

create or replace function public.cleanexif_get_my_subscription_history()
returns table(
 plan_name text,plan_code text,status text,starts_at timestamptz,
 expires_at timestamptz,event text,changed_at timestamptz
)
language sql stable security definer set search_path=public,auth
as $$
 select p.name,p.code,s.status,s.starts_at,s.expires_at,s.event,s.changed_at
 from public.cleanexif_subscriptions s
 join public.cleanexif_plans p on p.id=s.plan_id
 where s.user_id=auth.uid()
 order by s.changed_at desc;
$$;
revoke all on function public.cleanexif_get_my_subscription_history() from public,anon;
grant execute on function public.cleanexif_get_my_subscription_history() to authenticated;

-- Admin-only read access to the history table is enforced by RPC; no direct table policy.

-- Daily quota plan lookup also uses immutable Auth user IDs, never email matching.
create or replace function public.cleanexif_get_my_daily_usage(p_tool text default 'metadata')
returns table(used_count integer,daily_limit integer,remaining integer,resets_at timestamptz)
language plpgsql stable security definer
set search_path=public,auth,pg_temp
as $$
declare
 v_user_id uuid:=auth.uid();
 v_today date:=(now() at time zone 'Asia/Karachi')::date;
 v_limit integer;
 v_used integer:=0;
begin
 if p_tool not in ('metadata','watermark') then raise exception 'Invalid CleanExif tool.'; end if;
 if v_user_id is null then raise exception 'Sign in is required to use daily image credits.'; end if;
 select p.daily_images_limit into v_limit
 from public.cleanexif_customer_access a
 join public.cleanexif_plans p on p.id=a.plan_id
 where a.user_id=v_user_id and a.status='active' and p.active=true
   and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())
 order by a.created_at desc limit 1;
 if v_limit is null then
   select p.daily_images_limit into v_limit from public.cleanexif_plans p
   where p.code='free' and p.active=true limit 1;
 end if;
 select coalesce(u.used_count,0) into v_used
 from (select 1) seed
 left join public.cleanexif_tool_daily_usage u
   on u.user_id=v_user_id and u.usage_date=v_today and u.tool_key=p_tool;
 return query select v_used,coalesce(v_limit,10),
   greatest(coalesce(v_limit,10)-v_used,0),
   ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;

create or replace function public.cleanexif_consume_daily_image(p_tool text default 'metadata')
returns table(allowed boolean,used_count integer,daily_limit integer,remaining integer,resets_at timestamptz)
language plpgsql security definer
set search_path=public,auth,pg_temp
as $$
declare
 v_user_id uuid:=auth.uid();
 v_today date:=(now() at time zone 'Asia/Karachi')::date;
 v_limit integer;
 v_used integer:=0;
 v_allowed boolean:=false;
begin
 if p_tool not in ('metadata','watermark') then raise exception 'Invalid CleanExif tool.'; end if;
 if v_user_id is null then raise exception 'Sign in is required to use daily image credits.'; end if;
 select p.daily_images_limit into v_limit
 from public.cleanexif_customer_access a
 join public.cleanexif_plans p on p.id=a.plan_id
 where a.user_id=v_user_id and a.status='active' and p.active=true
   and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now())
 order by a.created_at desc limit 1;
 if v_limit is null then
   select p.daily_images_limit into v_limit from public.cleanexif_plans p
   where p.code='free' and p.active=true limit 1;
 end if;
 v_limit:=coalesce(v_limit,10);
 insert into public.cleanexif_tool_daily_usage as usage(user_id,usage_date,tool_key,used_count)
 values(v_user_id,v_today,p_tool,1)
 on conflict(user_id,usage_date,tool_key) do update
   set used_count=usage.used_count+1,updated_at=now()
   where usage.used_count<v_limit
 returning usage.used_count into v_used;
 if found then v_allowed:=true;
 else
   select u.used_count into v_used from public.cleanexif_tool_daily_usage u
   where u.user_id=v_user_id and u.usage_date=v_today and u.tool_key=p_tool;
 end if;
 return query select v_allowed,coalesce(v_used,0),v_limit,
   greatest(v_limit-coalesce(v_used,0),0),
   ((v_today+1)::timestamp at time zone 'Asia/Karachi');
end;
$$;
revoke all on function public.cleanexif_get_my_daily_usage(text) from public,anon;
revoke all on function public.cleanexif_consume_daily_image(text) from public,anon;
grant execute on function public.cleanexif_get_my_daily_usage(text) to authenticated;
grant execute on function public.cleanexif_consume_daily_image(text) to authenticated;


-- ============================================================================
-- 202611270006_cleanexif_sponsor_ads.sql
-- Source: supabase/migrations/202611270006_cleanexif_sponsor_ads.sql
-- ============================================================================
-- CleanExif manually reviewed sponsor advertisements.
-- Visitors can read only approved ads within their active schedule.
-- Only authenticated CleanExif admins can manage or approve sponsor ads.
create table if not exists public.cleanexif_sponsor_ads (
 id uuid primary key default gen_random_uuid(),
 sponsor_name text not null check (char_length(trim(sponsor_name)) between 2 and 100),
 headline text not null check (char_length(trim(headline)) between 3 and 120),
 body text not null check (char_length(trim(body)) between 5 and 280),
 destination_url text not null check (destination_url ~ '^https://'),
 image_url text check (image_url is null or image_url ~ '^https://'),
 category text not null check (category in ('Software & SaaS','Hosting & Domains','Education','Design & Productivity','Other - review required')),
 placement text not null check (placement in ('blog_inline','blog_end','blog_sidebar')),
 status text not null default 'draft' check (status in ('draft','approved','paused')),
 starts_at timestamptz,
 ends_at timestamptz,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint cleanexif_sponsor_ads_schedule_check check (starts_at is null or ends_at is null or ends_at>starts_at)
);
create index if not exists cleanexif_sponsor_ads_public_idx on public.cleanexif_sponsor_ads(placement,status,starts_at,ends_at);
alter table public.cleanexif_sponsor_ads enable row level security;
revoke all on public.cleanexif_sponsor_ads from anon,authenticated;
grant select on public.cleanexif_sponsor_ads to anon,authenticated;
grant insert,update,delete on public.cleanexif_sponsor_ads to authenticated;
drop policy if exists "Public can view current approved sponsor ads" on public.cleanexif_sponsor_ads;
create policy "Public can view current approved sponsor ads" on public.cleanexif_sponsor_ads for select to anon,authenticated
 using (status='approved' and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()));
drop policy if exists "CleanExif admins manage sponsor ads" on public.cleanexif_sponsor_ads;
create policy "CleanExif admins manage sponsor ads" on public.cleanexif_sponsor_ads for all to authenticated
 using (coalesce(public.is_cleanexif_admin(),false)) with check (coalesce(public.is_cleanexif_admin(),false));


-- ============================================================================
-- 202611290001_independent_daily_tool_credits.sql
-- Source: supabase/migrations/202611290001_independent_daily_tool_credits.sql
-- ============================================================================
-- Give each CleanExif tool its own daily credit counter.
-- Existing Metadata Cleaner and Watermark Maker usage rows are preserved.
-- GPS, Scanner and Editor begin using independent keys after this migration.

alter table public.cleanexif_tool_daily_usage
  drop constraint if exists cleanexif_tool_daily_usage_tool_key_check;

alter table public.cleanexif_tool_daily_usage
  add constraint cleanexif_tool_daily_usage_tool_key_check
  check (tool_key in ('metadata','watermark','gps','scanner','editor'));

create or replace function public.cleanexif_get_my_daily_usage(p_tool text default 'metadata')
returns table(used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
begin
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor') then
    raise exception 'Invalid CleanExif tool.';
  end if;
  if v_user_id is null or v_email = '' then
    raise exception 'Sign in is required to use daily image credits.';
  end if;

  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.email = v_email and a.status = 'active' and p.active = true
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
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
  v_allowed boolean := false;
begin
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor') then
    raise exception 'Invalid CleanExif tool.';
  end if;
  if v_user_id is null or v_email = '' then
    raise exception 'Sign in is required to use daily image credits.';
  end if;

  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.email = v_email and a.status = 'active' and p.active = true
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


-- ============================================================================
-- 202611290002_converter_daily_credits.sql
-- Source: supabase/migrations/202611290002_converter_daily_credits.sql
-- ============================================================================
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
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
begin
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter') then
    raise exception 'Invalid CleanExif tool.';
  end if;
  if v_user_id is null or v_email = '' then
    raise exception 'Sign in is required to use daily image credits.';
  end if;

  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.email = v_email and a.status = 'active' and p.active = true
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
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_limit integer;
  v_used integer := 0;
  v_allowed boolean := false;
begin
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter') then
    raise exception 'Invalid CleanExif tool.';
  end if;
  if v_user_id is null or v_email = '' then
    raise exception 'Sign in is required to use daily image credits.';
  end if;

  select p.daily_images_limit into v_limit
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id = a.plan_id
  where a.email = v_email and a.status = 'active' and p.active = true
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


-- ============================================================================
-- 202611290003_separate_image_video_plan_limits.sql
-- Source: supabase/migrations/202611290003_separate_image_video_plan_limits.sql
-- ============================================================================
-- CleanExif plan media limits.
-- Keep the legacy max_file_mb column in sync for existing image tools.
-- Add separate Image & Video Converter file-size limits.

alter table public.cleanexif_plans
  add column if not exists max_image_file_mb integer not null default 25
    check (max_image_file_mb >= 1 and max_image_file_mb <= 1024),
  add column if not exists max_video_file_mb integer not null default 100
    check (max_video_file_mb >= 1 and max_video_file_mb <= 1024);

-- Approved plan limits:
-- Free:     10 credits/tool/day · 10 image batch · 100 MB batch · 25 MB image · 100 MB video
-- Pro:      50 credits/tool/day · 50 image batch · 500 MB batch · 50 MB image · 500 MB video
-- Business: 200 credits/tool/day · 100 image batch · 1000 MB batch · 100 MB image · 1 GB video
-- Existing prices are deliberately left unchanged.

update public.cleanexif_plans
set
  daily_images_limit = case code
    when 'free' then 10
    when 'pro' then 50
    when 'business' then 200
    else daily_images_limit
  end,
  watermark_images_per_batch = case code
    when 'free' then 10
    when 'pro' then 50
    when 'business' then 100
    else watermark_images_per_batch
  end,
  watermark_total_mb = case code
    when 'free' then 100
    when 'pro' then 500
    when 'business' then 1000
    else watermark_total_mb
  end,
  max_file_mb = case code
    when 'free' then 25
    when 'pro' then 50
    when 'business' then 100
    else max_file_mb
  end,
  max_image_file_mb = case code
    when 'free' then 25
    when 'pro' then 50
    when 'business' then 100
    else max_file_mb
  end,
  max_video_file_mb = case code
    when 'free' then 100
    when 'pro' then 500
    when 'business' then 1024
    else max_video_file_mb
  end,
  description = case code
    when 'free' then 'For personal image privacy and everyday media conversions.'
    when 'pro' then 'For creators who need more daily credits and larger media files.'
    when 'business' then 'For professional workflows with the highest available limits.'
    else description
  end,
  updated_at = now()
where code in ('free','pro','business');

-- Return the image and video limits to signed-in clients.
-- The current CleanExif access table identifies customers by their verified email.
drop function if exists public.cleanexif_get_my_access();

create function public.cleanexif_get_my_access()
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
language sql
stable
security definer
set search_path=public,auth
as $$
  select
    p.code,
    p.name,
    p.watermark_images_per_batch,
    p.watermark_total_mb,
    p.max_file_mb,
    p.max_image_file_mb,
    p.max_video_file_mb,
    p.daily_images_limit,
    a.expires_at
  from public.cleanexif_customer_access a
  join public.cleanexif_plans p on p.id=a.plan_id
  where auth.uid() is not null
    and a.email=lower(coalesce(auth.jwt()->>'email',''))
    and a.status='active'
    and p.active=true
    and a.starts_at<=now()
    and (a.expires_at is null or a.expires_at>now())
  order by a.created_at desc
  limit 1;
$$;

revoke all on function public.cleanexif_get_my_access() from public,anon;
grant execute on function public.cleanexif_get_my_access() to authenticated;


-- ============================================================================
-- 202611300001_identity_expiry_privacy_hardening.sql
-- Source: supabase/migrations/202611300001_identity_expiry_privacy_hardening.sql
-- ============================================================================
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


-- ============================================================================
-- 202611300002_allow_system_expiry_audit.sql
-- Source: supabase/migrations/202611300002_allow_system_expiry_audit.sql
-- ============================================================================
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


-- ============================================================================
-- 202612020001_image_size_reducer_daily_credits.sql
-- Source: supabase/migrations/202612020001_image_size_reducer_daily_credits.sql
-- ============================================================================
-- Add a dedicated daily credit key for the Image Size Reducer.
-- Existing tool usage rows and plan data are preserved.

alter table public.cleanexif_tool_daily_usage
  drop constraint if exists cleanexif_tool_daily_usage_tool_key_check;

alter table public.cleanexif_tool_daily_usage
  add constraint cleanexif_tool_daily_usage_tool_key_check
  check (tool_key in ('metadata','watermark','gps','scanner','editor','converter','compressor'));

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
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter','compressor') then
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
  if p_tool is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter','compressor') then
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

  -- User/date/tool key keeps the reducer allowance independent from every other tool.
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

