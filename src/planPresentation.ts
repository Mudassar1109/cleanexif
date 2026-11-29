export type PlanPresentationInput = {
  code: string;
  name: string;
  price_monthly: number;
  daily_images_limit: number;
  watermark_images_per_batch: number;
  watermark_total_mb: number;
  max_file_mb: number;
  max_image_file_mb: number;
  max_video_file_mb?: number;
};

export const sizeLabel = (mb: number) => {
  const value = Number(mb ?? 0);
  return value >= 1024 && value % 1024 === 0
    ? (value / 1024) + " GB"
    : value + " MB";
};

export function getPlanPresentation(plan: PlanPresentationInput) {
  const code = String(plan.code || "").toLowerCase();
  const title = plan.name || (code ? code[0].toUpperCase() + code.slice(1) : "Plan");
  const dailyLimit = Number(plan.daily_images_limit ?? 0);
  const videoLimitMB = Number(plan.max_video_file_mb ?? (code === "business" ? 1024 : code === "pro" ? 500 : 100));

  return {
    code,
    title,
    price: "$" + Number(plan.price_monthly ?? 0).toFixed(2),
    pricePeriod: code === "free" ? " forever" : "/ month",
    dailyCredits: dailyLimit,
    imageLimit: sizeLabel(plan.max_image_file_mb ?? plan.max_file_mb),
    videoLimit: sizeLabel(videoLimitMB),
    batchImages: Number(plan.watermark_images_per_batch ?? 0),
    batchTotal: sizeLabel(plan.watermark_total_mb ?? 0),
    popularBadge: code === "pro" ? "MOST POPULAR" : null,
    cornerBadge: code === "free" ? "FREE FOREVER" : code === "pro" ? "BEST VALUE" : "HIGHER CAPACITY",
    featureHighlight:
      code === "free"
        ? "Try every working CleanExif tool"
        : code === "pro"
          ? "More daily credits and larger media files"
          : "Highest daily allowance and largest file limits",
    bullets: [
      `${dailyLimit} daily credits for each working tool`,
      `Image uploads up to ${sizeLabel(plan.max_image_file_mb ?? plan.max_file_mb)} each`,
      `Video uploads up to ${sizeLabel(videoLimitMB)} each`,
      `Cleaner & watermark batches: ${plan.watermark_images_per_batch} images`,
      `Combined image batch size: ${sizeLabel(plan.watermark_total_mb)}`,
      "Private browser-based processing",
    ],
  };
}

export const WORKING_TOOLS = [
  {
    name: "Metadata Cleaner",
    description: "Inspect JPEG, PNG and WebP metadata, create a separate clean copy, verify readable fields and export multiple cleaned images in a ZIP.",
    formats: "JPEG · PNG · WebP",
  },
  {
    name: "Watermark Maker",
    description: "Apply repeating text across images. Adjust opacity, text size, spacing, rotation and colour, then export single images or a batch ZIP.",
    formats: "JPEG · PNG · WebP",
  },
  {
    name: "GPS Location Remover",
    description: "Review readable GPS/location tags and export a re-encoded copy designed to remove common embedded image metadata.",
    formats: "JPEG · PNG · WebP",
  },
  {
    name: "Image Privacy Scanner",
    description: "Read available GPS, camera, author and capture-time metadata without changing the original, then download a text report.",
    formats: "Read-only scan · TXT report",
  },
  {
    name: "EXIF Metadata Editor",
    description: "Edit supported description, author, copyright and capture-time fields in a JPEG. GPS removal is optional; the original stays unchanged.",
    formats: "JPEG only",
  },
  {
    name: "Image & Video Converter",
    description: "Export images as JPG/JPEG, PNG and WebP, with AVIF where the browser supports it. Video outputs include MP4, MOV, WebM, MKV, OGV and GIF.",
    formats: "Browser-supported image & video outputs",
  },
] as const;

export const COMPETITOR_REFERENCES = [
  {
    name: "Convertio Lite",
    provider: "Convertio",
    price: "$11.99 / month",
    allowance: "1,000 conversion credits per month",
    fileLimit: "1 GB maximum file size",
    concurrency: "50 concurrent conversions · High priority",
    url: "https://convertio.co/pricing/m_1/",
  },
  {
    name: "FreeConvert Basic",
    provider: "FreeConvert",
    price: "$12.99 / month",
    allowance: "1,500 conversion minutes per month",
    fileLimit: "1.5 GB maximum file size",
    concurrency: "Unlimited operations per day · High priority",
    url: "https://www.freeconvert.com/pricing/",
  },
  {
    name: "FreeConvert Standard",
    provider: "FreeConvert",
    price: "$24.99 / month",
    allowance: "2,000 conversion minutes per month",
    fileLimit: "2 GB maximum file size",
    concurrency: "Unlimited operations per day · Highest priority",
    url: "https://www.freeconvert.com/pricing/",
  },
] as const;
