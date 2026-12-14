import { useCallback, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cleanexifSupabase = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export const DAILY_IMAGE_LIMITS = { guest: 5, free: 15, pro: 200, business: 500 } as const;
export const DAILY_ALLOWANCE_SUMMARY = `Free ${DAILY_IMAGE_LIMITS.free} · Pro ${DAILY_IMAGE_LIMITS.pro} · Business ${DAILY_IMAGE_LIMITS.business} images per day`;

export type PlanLimits = {
  code: string;
  name: string;
  maxImages: number;
  totalMB: number;
  maxFileMB: number;
  maxImageFileMB: number;
  maxVideoFileMB: number;
  dailyImages: number;
  expiresAt: string | null;
};

const FREE: PlanLimits = {
  code: "free", name: "Free", maxImages: 3, totalMB: 45,
  maxFileMB: 15, maxImageFileMB: 15, maxVideoFileMB: 15,
  dailyImages: DAILY_IMAGE_LIMITS.free, expiresAt: null,
};

const GUEST: PlanLimits = {
  code: "guest", name: "Guest", maxImages: 3, totalMB: 45,
  maxFileMB: 15, maxImageFileMB: 15, maxVideoFileMB: 15,
  dailyImages: DAILY_IMAGE_LIMITS.guest, expiresAt: null,
};

const GUEST_USAGE_KEY = "cleanexif_guest_daily_usage_v1";
let volatileGuestUsed = 0;
export type GuestUpgradeReason = "daily-limit" | "batch-limit";
export function requestGuestUpgrade(reason: GuestUpgradeReason) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("cleanexif:guest-upgrade", { detail: { reason } }));
}
export function checkGuestBatchLimit(email: string | null, incomingCount: number, existingCount = 0): boolean {
  if (!email && existingCount + incomingCount > 3) {
    requestGuestUpgrade("batch-limit");
    return false;
  }
  return true;
}
function pakistanDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function guestUsage(): DailyUsage {
  const today = pakistanDay();
  try {
    const saved = JSON.parse(localStorage.getItem(GUEST_USAGE_KEY) || "{}") as { day?: string; used?: number };
    const used = saved.day === today ? Math.max(0, Number(saved.used) || 0) : 0;
    volatileGuestUsed = used;
    const nextMidnight = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
    nextMidnight.setHours(24, 0, 0, 0);
    const offset = new Date().getTime() - new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Karachi" })).getTime();
    return { used, limit: DAILY_IMAGE_LIMITS.guest, remaining: Math.max(0, DAILY_IMAGE_LIMITS.guest - used), resetsAt: new Date(nextMidnight.getTime() + offset).toISOString() };
  } catch {
    return { used: volatileGuestUsed, limit: DAILY_IMAGE_LIMITS.guest, remaining: Math.max(0, DAILY_IMAGE_LIMITS.guest - volatileGuestUsed), resetsAt: new Date(Date.now() + 86400000).toISOString() };
  }
}
function saveGuestUsage(used: number): DailyUsage {
  volatileGuestUsed = used;
  try { localStorage.setItem(GUEST_USAGE_KEY, JSON.stringify({ day: pakistanDay(), used })); } catch { /* Keep this tab session usable if storage is blocked. */ }
  return guestUsage();
}

const PLAN_LIMIT_DEFAULTS: Record<string, Omit<PlanLimits, "expiresAt" | "code" | "name" | "dailyImages"> & { dailyImages:number }> = {
  free: { maxImages:3,totalMB:45,maxFileMB:15,maxImageFileMB:15,maxVideoFileMB:15,dailyImages:DAILY_IMAGE_LIMITS.free },
  pro: { maxImages:100,totalMB:1000,maxFileMB:100,maxImageFileMB:100,maxVideoFileMB:100,dailyImages:DAILY_IMAGE_LIMITS.pro },
  business: { maxImages:500,totalMB:5000,maxFileMB:250,maxImageFileMB:250,maxVideoFileMB:250,dailyImages:DAILY_IMAGE_LIMITS.business },
};

function mapAccessLimits(row:any):PlanLimits {
  const code=String(row.plan_code||"free");
  const fallback=PLAN_LIMIT_DEFAULTS[code]??PLAN_LIMIT_DEFAULTS.free;
  return {
    code,
    name:String(row.plan_name||"Free"),
    maxImages:Number(row.watermark_images_per_batch) > 0 ? Number(row.watermark_images_per_batch) : fallback.maxImages,
    totalMB:Number(row.watermark_total_mb) > 0 ? Number(row.watermark_total_mb) : fallback.totalMB,
    maxFileMB:Number(row.max_file_mb) > 0 ? Number(row.max_file_mb) : fallback.maxFileMB,
    maxImageFileMB:Number(row.max_image_file_mb) > 0 ? Number(row.max_image_file_mb) : fallback.maxImageFileMB,
    maxVideoFileMB:Number(row.max_video_file_mb) > 0 ? Number(row.max_video_file_mb) : fallback.maxVideoFileMB,
    dailyImages:Number(row.daily_images_limit) > 0 ? Number(row.daily_images_limit) : fallback.dailyImages,
    expiresAt:row.expires_at??null,
  };
}

type DailyUsage = { used: number; limit: number; remaining: number; resetsAt: string };
export type CleanExifTool = "metadata" | "watermark" | "gps" | "scanner" | "editor" | "converter" | "compressor" | "resizer";
type PlanAccessOptions = { trackUsage?: boolean; pollInterval?: number | false; liveCountdown?: boolean };

export function usePlanAccess(tool: CleanExifTool = "metadata", options: PlanAccessOptions = {}) {
  const trackUsage = options.trackUsage !== false;
  const pollInterval = options.pollInterval === undefined ? (trackUsage ? 60000 : false) : options.pollInterval;
  const liveCountdown = options.liveCountdown !== false && trackUsage;
  const [limits, setLimits] = useState<PlanLimits>(FREE);
  const [email, setEmail] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dailyUsage, setDailyUsage] = useState<DailyUsage | null>(null);
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(async () => {
    if (!cleanexifSupabase) {
      setLimits(GUEST);
      setDailyUsage(guestUsage());
      setLoading(false);
      return;
    }
    try {
      const { data: { session } } = await cleanexifSupabase.auth.getSession();
      const user = session?.user ?? null;
      setEmail(user?.email ?? null);
      setEmailVerified(Boolean(user?.email_confirmed_at || user?.confirmed_at));
      if (!session) {
        setLimits(GUEST);
        setDailyUsage(guestUsage());
        setLoading(false);
        return;
      }
      const accessRequest = cleanexifSupabase.rpc("cleanexif_get_my_access");
      if (trackUsage) {
        const [access, usage] = await Promise.all([
          accessRequest,
          cleanexifSupabase.rpc("cleanexif_get_my_daily_usage", { p_tool: tool }),
        ]);
        const row = !access.error && Array.isArray(access.data) ? access.data[0] : null;
        const resolvedLimits = row ? mapAccessLimits(row) : FREE;
        setLimits(resolvedLimits);
        if (!usage.error && Array.isArray(usage.data) && usage.data[0]) {
          const item = usage.data[0];
          const used = Number(item.used_count) || 0;
          setDailyUsage({
            used, limit: Number(item.daily_limit) > 0 ? Number(item.daily_limit) : resolvedLimits.dailyImages,
            remaining: Number(item.remaining) >= 0 ? Number(item.remaining) : Math.max(0, resolvedLimits.dailyImages - used), resetsAt: item.resets_at,
          });
        } else setDailyUsage(null);
      } else {
        const access = await accessRequest;
        const row = !access.error && Array.isArray(access.data) ? access.data[0] : null;
        setLimits(row ? mapAccessLimits(row) : FREE);
        setDailyUsage(null);
      }
    } catch {
      setLimits(FREE);
      setDailyUsage(null);
    } finally {
      setLoading(false);
    }
  }, [tool, trackUsage]);

  useEffect(() => {
    if (!cleanexifSupabase) {
      setLimits(GUEST);
      setDailyUsage(guestUsage());
      setLoading(false);
      return;
    }
    let alive = true;
    const run = async () => { if (alive) await refresh(); };
    void run();
    const { data: { subscription } } = cleanexifSupabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => {
        if (alive) {
          setLoading(true);
          void run();
        }
      }, 0);
    });
    const onFocus = () => void run();
    window.addEventListener("focus", onFocus);
    const poll = pollInterval !== false ? window.setInterval(() => void run(), pollInterval) : null;
    const clock = liveCountdown ? window.setInterval(() => setNow(Date.now()), 1000) : null;
    return () => {
      alive = false;
      subscription.unsubscribe();
      window.removeEventListener("focus", onFocus);
      if (poll !== null) window.clearInterval(poll);
      if (clock !== null) window.clearInterval(clock);
    };
  }, [refresh, trackUsage, pollInterval, liveCountdown]);

  const resetMs = dailyUsage ? Math.max(0, new Date(dailyUsage.resetsAt).getTime() - now) : 0;
  const resetCountdown = Math.floor(resetMs / 3600000) + "h " +
    Math.floor((resetMs % 3600000) / 60000) + "m " +
    Math.floor((resetMs % 60000) / 1000) + "s";
  const expiryMs = limits.expiresAt ? new Date(limits.expiresAt).getTime() - now : null;
  const isPlanExpired = expiryMs !== null && expiryMs <= 0;
  const expiryCountdown = expiryMs === null ? null : isPlanExpired ? "Expired" :
    Math.floor(expiryMs / 86400000) + "d " +
    Math.floor((expiryMs % 86400000) / 3600000) + "h " +
    Math.floor((expiryMs % 3600000) / 60000) + "m " +
    Math.floor((expiryMs % 60000) / 1000) + "s";
  const effectiveLimits = isPlanExpired ? FREE : limits;
  const isLocked = trackUsage && !!dailyUsage && dailyUsage.remaining <= 0;

  const consumeImage = async () => {
    if (!trackUsage) throw new Error("Daily usage tracking is not enabled for this tool.");
    if (!email) {
      const current = guestUsage();
      if (current.remaining <= 0) { requestGuestUpgrade("daily-limit"); throw new Error(`Guest daily limit reached (${DAILY_IMAGE_LIMITS.guest} images). Create a free account for ${DAILY_IMAGE_LIMITS.free} images per day.`); }
      const nextUsage = saveGuestUsage(current.used + 1);
      setDailyUsage(nextUsage);
      if (nextUsage.remaining === 0) requestGuestUpgrade("daily-limit");
      return { allowed: true, used_count: current.used + 1, daily_limit: DAILY_IMAGE_LIMITS.guest, remaining: nextUsage.remaining, resets_at: current.resetsAt };
    }
    if (!cleanexifSupabase) throw new Error("Daily usage service is unavailable. Please try again later.");
    if (isLocked) {
      if (!email) requestGuestUpgrade("daily-limit");
      throw new Error("Daily limit reached. Your next allowance starts in " + resetCountdown + ".");
    }
    const { data, error } = await cleanexifSupabase.rpc("cleanexif_consume_daily_image", { p_tool: tool });
    if (error) throw new Error(error.message || "Could not verify your daily allowance. Please sign in and try again.");
    const row = Array.isArray(data) ? data[0] : null;
    if (!row) throw new Error("Daily allowance could not be verified. Please try again.");
    const used = Number(row.used_count) || 0;
    setDailyUsage({
      used, limit: Number(row.daily_limit) > 0 ? Number(row.daily_limit) : effectiveLimits.dailyImages,
      remaining: Number(row.remaining) >= 0 ? Number(row.remaining) : Math.max(0, effectiveLimits.dailyImages - used), resetsAt: row.resets_at,
    });
    if (!row.allowed) throw new Error("Daily limit reached (" + effectiveLimits.dailyImages + " images). Your credits reset at " + new Date(row.resets_at).toLocaleTimeString() + ".");
    return { ...row, daily_limit: Number(row.daily_limit) > 0 ? Number(row.daily_limit) : effectiveLimits.dailyImages, remaining: Number(row.remaining) >= 0 ? Number(row.remaining) : Math.max(0, effectiveLimits.dailyImages - used) };
  };

  return {
    limits: email ? effectiveLimits : GUEST, email, emailVerified, loading,
    isPaid: effectiveLimits.code === "pro" || effectiveLimits.code === "business", dailyUsage, consumeImage, refresh,
    isLocked, resetCountdown, isPlanExpired, expiryCountdown,
  };
}
