-- Add independent plan file-size caps for Image & Video Converter.
-- Legacy max_file_mb remains unchanged for existing privacy tools.

alter table public.cleanexif_plans
  add column if not exists max_image_file_mb integer not null default 25
    check (max_image_file_mb >= 1 and max_image_file_mb <= 1024),
  add column if not exists max_video_file_mb integer not null default 100
    check (max_video_file_mb >= 1 and max_video_file_mb <= 1024);

-- Keep image limits aligned with existing per-plan file caps. Set separate video caps.
update public.cleanexif_plans
set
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
    else 100
  end;

update public.cleanexif_plans
set description = case code
  when 'free' then 'For personal image privacy, essential cleanup and everyday media conversions.'
  when 'pro' then 'For creators and freelancers who need higher daily tool credits and larger image and video files.'
  when 'business' then 'For high-volume image and video workflows, with larger daily allowances and video inputs up to 1 GB.'
  else description
end
where code in ('free','pro','business');

-- Recreate the access RPC with the two new independent converter file-size limits.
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
