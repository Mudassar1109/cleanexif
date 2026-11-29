export type PlanPresentationInput = {
  code: string;
  name: string;
  price_monthly: number;
  daily_images_limit: number;
  watermark_images_per_batch: number;
  watermark_total_mb: number;
  max_file_mb: number;
  max_image_file_mb: number;
  max_video_file_mb: number;
};

const sizeLabel = (mb: number) => {
  const value = Number(mb ?? 0);
  return value >= 1024 && value % 1024 === 0
    ? (value / 1024) + " GB"
    : value + " MB";
};

export function getPlanPresentation(plan: PlanPresentationInput) {
  const code = String(plan.code || "").toLowerCase();
  const title = plan.name || (code ? code[0].toUpperCase() + code.slice(1) : "Plan");
  const dailyLimit = Number(plan.daily_images_limit ?? 0);
  const marketReference = code === "pro"
    ? { price: "$11.99", label: "Convertio Lite reference", url: "https://convertio.co/pricing/" }
    : code === "business"
      ? { price: "$24.99", label: "FreeConvert Standard reference", url: "https://www.freeconvert.com/pricing/" }
      : null;

  return {
    code,
    title,
    price: "$" + Number(plan.price_monthly ?? 0).toFixed(2),
    pricePeriod: code === "free" ? " forever" : "/ month",
    marketReference,
    popularBadge: code === "pro" ? "MOST POPULAR" : null,
    cornerBadge: code === "free" ? "START HERE" : code === "pro" ? "BEST VALUE" : null,
    featureHighlight:
      code === "free"
        ? "Independent daily credits for every working tool"
        : code === "pro"
          ? "More daily credits and larger media files"
          : "Highest daily credits · Video files up to 1 GB",
    bullets: [
      `${dailyLimit} daily credits · Metadata Cleaner`,
      `${dailyLimit} daily credits · Watermark Maker`,
      `${dailyLimit} daily credits · GPS Location Remover`,
      `${dailyLimit} daily credits · Image Privacy Scanner`,
      `${dailyLimit} daily credits · EXIF Metadata Editor`,
      `${dailyLimit} daily credits · Image & Video Converter`,
      `Maximum image file size: ${sizeLabel(plan.max_image_file_mb)}`,
      `Maximum video file size: ${sizeLabel(plan.max_video_file_mb)}`,
      `${plan.watermark_images_per_batch ?? 0} images per watermark batch`,
      `${sizeLabel(plan.watermark_total_mb ?? 0)} combined watermark batch size`,
      "Separate daily counters · One tool never uses another tool's credits",
      "Private in-browser image and video processing",
      "No automatic renewal · WhatsApp-assisted manual plan activation",
    ],
  };
}
