export type PlanPresentationInput = {
  code: string;
  name: string;
  price_monthly: number;
  price_annual?: number | null;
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

const getMarketBenchmark = (code: string, price: number) => {
  const benchmark = code === "pro"
    ? { name: "Convertio Lite", price: 11.99, url: "https://convertio.co/pricing/" }
    : code === "business"
      ? { name: "FreeConvert Standard", price: 24.99, url: "https://www.freeconvert.com/pricing/" }
      : null;

  if (!benchmark || benchmark.price <= price) return null;
  const lowerBy = Math.round((1 - price / benchmark.price) * 100);
  return {
    ...benchmark,
    formattedPrice: "$" + benchmark.price.toFixed(2),
    lowerBy,
    label: lowerBy + "% lower",
  };
};

export function getPlanPresentation(plan: PlanPresentationInput) {
  const code = String(plan.code || "").toLowerCase();
  const title = plan.name || (code ? code[0].toUpperCase() + code.slice(1) : "Plan");
  const dailyLimit = Number(plan.daily_images_limit ?? 0);
  const dailyLimitLabel = String(dailyLimit);
  const videoLimitMB = Number(plan.max_video_file_mb ?? (code === "business" ? 1024 : code === "pro" ? 500 : 100));
  const imageLimit = sizeLabel(plan.max_image_file_mb ?? plan.max_file_mb);
  const batchImages = Number(plan.watermark_images_per_batch ?? 0);
  const batchTotal = sizeLabel(plan.watermark_total_mb ?? 0);
  const priceValue = Number(plan.price_monthly ?? 0);

  return {
    code,
    title,
    price: "$" + priceValue.toFixed(2),
    annualPrice: plan.price_annual == null ? null : "$" + Number(plan.price_annual).toFixed(2),
    pricePeriod: code === "free" ? " forever" : "/ month",
    dailyCredits: dailyLimit,
    imageLimit,
    videoLimit: sizeLabel(videoLimitMB),
    batchImages,
    batchTotal,
    marketBenchmark: getMarketBenchmark(code, priceValue),
    popularBadge: code === "pro" ? "MOST POPULAR" : null,
    cornerBadge: code === "free" ? "FREE FOREVER" : code === "pro" ? "BEST VALUE" : "VIP · HIGHER CAPACITY",
    featureHighlight:
      code === "free"
        ? "15 images/day per tool · 3-image batches · 15 MB files"
        : code === "pro"
          ? "200 images/day per tool · 100-image batches · 100 MB files"
          : "500 images/day per tool · 500-image batches · 250 MB files",
    bullets: [
      `${dailyLimitLabel} daily images for each working tool`,
      `Images up to ${imageLimit} per file`,
      `Full access to available CleanExif tools`,
      `Up to ${batchImages} images per batch on supported batch tools`,
      `${batchTotal} combined batch size`,
      "Private processing in your browser",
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
  {
    name: "Image Size Reducer",
    description: "Compress image batches to preset, custom KB / MB or percentage targets, with automatic dimension reduction only when needed to reach the target.",
    formats: "JPG · PNG · WebP · AVIF · Browser-supported images",
  },
  {
    name: "Image Resizer",
    description: "Set exact pixel dimensions, preserve aspect ratio and export a separate WebP, JPEG or PNG copy.",
    formats: "Browser-readable images · WebP · JPEG · PNG",
  },
] as const;
