create table if not exists public.cleanexif_guest_tool_daily_usage (
  guest_id uuid not null,
  usage_date date not null default (timezone('utc', now())::date),
  tool text not null check (tool in ('metadata','watermark','gps','scanner','editor','converter','compressor')),
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (guest_id, usage_date, tool)
);
alter table public.cleanexif_guest_tool_daily_usage enable row level security;
revoke all on public.cleanexif_guest_tool_daily_usage from anon, authenticated;

create or replace function public.cleanexif_get_guest_daily_usage(p_guest_id uuid, p_tool text)
returns table(used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql security definer set search_path = public
as $$
declare v_used integer;
begin
  if p_guest_id is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter','compressor') then raise exception 'Invalid guest quota request'; end if;
  select coalesce(g.used_count,0) into v_used from (select 1) seed
  left join public.cleanexif_guest_tool_daily_usage g on g.guest_id=p_guest_id and g.usage_date=timezone('utc',now())::date and g.tool=p_tool;
  return query select v_used,3,greatest(0,3-v_used),(date_trunc('day',timezone('utc',now())) + interval '1 day') at time zone 'utc';
end; $$;

create or replace function public.cleanexif_consume_guest_daily_image(p_guest_id uuid, p_tool text)
returns table(allowed boolean, used_count integer, daily_limit integer, remaining integer, resets_at timestamptz)
language plpgsql security definer set search_path = public
as $$
declare v_used integer;
begin
  if p_guest_id is null or p_tool not in ('metadata','watermark','gps','scanner','editor','converter','compressor') then raise exception 'Invalid guest quota request'; end if;
  insert into public.cleanexif_guest_tool_daily_usage(guest_id,usage_date,tool,used_count)
  values(p_guest_id,timezone('utc',now())::date,p_tool,1)
  on conflict (guest_id,usage_date,tool) do update
    set used_count=public.cleanexif_guest_tool_daily_usage.used_count+1, updated_at=now()
    where public.cleanexif_guest_tool_daily_usage.used_count < 3
  returning public.cleanexif_guest_tool_daily_usage.used_count into v_used;
  if v_used is null then
    select used_count into v_used from public.cleanexif_guest_tool_daily_usage where guest_id=p_guest_id and usage_date=timezone('utc',now())::date and tool=p_tool;
    return query select false,v_used,3,greatest(0,3-v_used),(date_trunc('day',timezone('utc',now())) + interval '1 day') at time zone 'utc';
  else
    return query select true,v_used,3,greatest(0,3-v_used),(date_trunc('day',timezone('utc',now())) + interval '1 day') at time zone 'utc';
  end if;
end; $$;

revoke all on function public.cleanexif_get_guest_daily_usage(uuid,text) from public;
revoke all on function public.cleanexif_consume_guest_daily_image(uuid,text) from public;
grant execute on function public.cleanexif_get_guest_daily_usage(uuid,text) to anon, authenticated;
grant execute on function public.cleanexif_consume_guest_daily_image(uuid,text) to anon, authenticated;
