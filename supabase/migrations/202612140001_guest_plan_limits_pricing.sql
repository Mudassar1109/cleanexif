-- CleanExif free guest and paid plan limits/pricing.
-- Guest usage is device-local (localStorage); signed-in free usage remains server-authoritative.
-- Existing daily usage rows are preserved.
-- Keep database prices aligned with the canonical pricing shown in the application.

alter table public.cleanexif_plans
  add column if not exists price_annual numeric(10,2)
    check (price_annual is null or price_annual >= 0);

update public.cleanexif_plans
set
  daily_images_limit = case code
    when 'free' then 15
    when 'pro' then 200
    when 'business' then 500
    else daily_images_limit
  end,
  watermark_images_per_batch = case code
    when 'free' then 3
    when 'pro' then 100
    when 'business' then 500
    else watermark_images_per_batch
  end,
  watermark_total_mb = case code
    when 'free' then 45
    when 'pro' then 1000
    when 'business' then 5000
    else watermark_total_mb
  end,
  max_file_mb = case code
    when 'free' then 15
    when 'pro' then 100
    when 'business' then 250
    else max_file_mb
  end,
  max_image_file_mb = case code
    when 'free' then 15
    when 'pro' then 100
    when 'business' then 250
    else max_image_file_mb
  end,
  max_video_file_mb = case code
    when 'free' then 15
    when 'pro' then 100
    when 'business' then 250
    else max_video_file_mb
  end,
  price_monthly = case code
    when 'free' then 0
    when 'pro' then 4.99
    when 'business' then 12.99
    else price_monthly
  end,
  price_annual = case code
    when 'pro' then 41.99
    else null
  end,
  description = case code
    when 'free' then 'For everyday image privacy, cleanup and compression.'
    when 'pro' then 'For creators who need 200 images per tool each day and batches up to 100 images.'
    when 'business' then 'For high-volume image workflows with 500 images per tool each day and batches up to 500 images.'
    else description
  end,
  updated_at = now()
where code in ('free','pro','business');

comment on column public.cleanexif_plans.price_annual is
  'Optional one-time annual Pro price in USD. Null means annual billing is not offered for that plan.';
