-- Align the existing Free plan with the published 15 daily credits per tool.
-- Batch size remains 10 images; daily credits are a separate per-tool allowance.
UPDATE public.cleanexif_plans
SET daily_images_limit = 15
WHERE lower(code) = 'free'
  AND daily_images_limit IS DISTINCT FROM 15;
