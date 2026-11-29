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
