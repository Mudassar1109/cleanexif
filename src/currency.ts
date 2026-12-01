export type UsdPkrRate = { rate: number; date: string; fetchedAt: number; source: string };

const CACHE_KEY = "cleanexif:usd-pkr-reference:v1";
const CACHE_TTL = 24 * 60 * 60 * 1000;
const FX_ENDPOINT = "https://api.frankfurter.dev/v2/rate/USD/PKR";

function readCachedRate(): UsdPkrRate | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as UsdPkrRate;
    if (!Number.isFinite(value.rate) || value.rate <= 0 || !value.date || !Number.isFinite(value.fetchedAt)) return null;
    return value;
  } catch {
    return null;
  }
}

export async function loadUsdPkrRate(): Promise<UsdPkrRate | null> {
  if (typeof window === "undefined") return null;
  const cached = readCachedRate();
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) return cached;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(FX_ENDPOINT, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Exchange-rate request failed");
    const payload = await response.json() as { rate?: number; date?: string; base?: string; quote?: string };
    const rate = Number(payload.rate);
    if (!Number.isFinite(rate) || rate <= 0 || payload.base !== "USD" || payload.quote !== "PKR" || !payload.date) {
      throw new Error("Exchange-rate response was not valid USD/PKR data");
    }
    const result: UsdPkrRate = { rate, date: payload.date, fetchedAt: Date.now(), source: "Frankfurter reference rate" };
    try { window.localStorage.setItem(CACHE_KEY, JSON.stringify(result)); } catch { /* storage may be unavailable */ }
    return result;
  } catch {
    return cached;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function formatPkr(amount: number): string {
  return new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(Math.round(amount));
}
