import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cleanexifSupabase = url && key
  ? createClient(url, key, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export type PlanLimits = {
  code: string; name: string; maxImages: number; totalMB: number; maxFileMB: number;
  maxImageFileMB: number; maxVideoFileMB: number; dailyImages: number; expiresAt: string | null;
};
const FREE: PlanLimits = { code:"free", name:"Free", maxImages:10, totalMB:100, maxFileMB:25, maxImageFileMB:25, maxVideoFileMB:100, dailyImages:15, expiresAt:null };
const PLAN_DEFAULTS: Record<string, Omit<PlanLimits,"expiresAt"|"code"|"name"|"dailyImages">&{dailyImages:number}> = {
  free:{maxImages:10,totalMB:100,maxFileMB:25,maxImageFileMB:25,maxVideoFileMB:100,dailyImages:15},
  pro:{maxImages:50,totalMB:500,maxFileMB:50,maxImageFileMB:50,maxVideoFileMB:500,dailyImages:50},
  business:{maxImages:100,totalMB:1000,maxFileMB:100,maxImageFileMB:100,maxVideoFileMB:1024,dailyImages:200},
};
function mapAccessLimits(row:any):PlanLimits {
  const code=String(row.plan_code||"free"), fallback=PLAN_DEFAULTS[code]??PLAN_DEFAULTS.free;
  const mediaReady=row.max_image_file_mb!=null&&row.max_video_file_mb!=null;
  return { code, name:String(row.plan_name||"Free"),
    maxImages:mediaReady?Number(row.watermark_images_per_batch??fallback.maxImages):fallback.maxImages,
    totalMB:mediaReady?Number(row.watermark_total_mb??fallback.totalMB):fallback.totalMB,
    maxFileMB:Number(row.max_file_mb??fallback.maxFileMB),
    maxImageFileMB:Number(row.max_image_file_mb??row.max_file_mb??fallback.maxImageFileMB),
    maxVideoFileMB:Number(row.max_video_file_mb??fallback.maxVideoFileMB),
    dailyImages:Number(row.daily_images_limit??fallback.dailyImages), expiresAt:row.expires_at??null };
}
export type DailyUsage = { used:number; limit:number; remaining:number; resetsAt:string };
export type CleanExifTool = "metadata"|"watermark"|"gps"|"scanner"|"editor"|"converter"|"compressor";
const TOOLS:CleanExifTool[]=["metadata","watermark","gps","scanner","editor","converter","compressor"];
type ContextValue = {
  session:Session|null; email:string|null; emailVerified:boolean; limits:PlanLimits;
  usage:Record<CleanExifTool,DailyUsage|null>; loading:boolean; refresh:(options?:{background?:boolean;session?:Session|null})=>Promise<void>;
  consumeImage:(tool:CleanExifTool)=>Promise<any>;
  guestId:string;
};
const emptyUsage=()=>Object.fromEntries(TOOLS.map(t=>[t,null])) as Record<CleanExifTool,DailyUsage|null>;
const AuthAndUsageContext=createContext<ContextValue|null>(null);
function getGuestId():string {
  const storageKey="cleanexif_guest_id_v1";
  try {
    const existing=window.localStorage.getItem(storageKey);
    if(existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const id=crypto.randomUUID();
    window.localStorage.setItem(storageKey,id);
    return id;
  } catch { return crypto.randomUUID(); }
}

export function AuthAndUsageProvider({children}:{children:ReactNode}) {
  const [session,setSession]=useState<Session|null>(null);
  const [guestId]=useState<string>(()=>typeof window!=="undefined"?getGuestId():"00000000-0000-4000-8000-000000000000");
  const [limits,setLimits]=useState<PlanLimits>(FREE);
  const [usage,setUsage]=useState<Record<CleanExifTool,DailyUsage|null>>(emptyUsage);
  const [loading,setLoading]=useState(true);
  const sessionRef=useRef<Session|null>(null);
  const mounted=useRef(false);
  const requestInFlight=useRef<Promise<void>|null>(null);
  const lastFocusRefresh=useRef(0);
  const lastAuthRefreshKey=useRef("");
  const initialLoaded=useRef(false);
  const bootstrapStarted=useRef(false);

  const refresh=useCallback(async (options:{background?:boolean;session?:Session|null}={})=>{
    if(!cleanexifSupabase)return;
    if(requestInFlight.current){await requestInFlight.current;return;}
    const run=(async()=>{
      if(!options.background&&!initialLoaded.current)setLoading(true);
      try {
        const current=options.session!==undefined?options.session:sessionRef.current;
        if(!current){
          setLimits(FREE);
          const guestResults=await Promise.all(TOOLS.map(tool=>cleanexifSupabase.rpc("cleanexif_get_guest_daily_usage",{p_guest_id:activeGuestId,p_tool:tool})));
          setUsage(previous=>{
            const next={...previous};
            guestResults.forEach((result,index)=>{
              const row=!result.error&&Array.isArray(result.data)?result.data[0]:null;
              if(row)next[TOOLS[index]]={used:Number(row.used_count),limit:Number(row.daily_limit),remaining:Number(row.remaining),resetsAt:row.resets_at};
            });
            return next;
          });
          return;
        }
        const [accessResult,...usageResults]=await Promise.all([
          cleanexifSupabase.rpc("cleanexif_get_my_access"),
          ...TOOLS.map(tool=>cleanexifSupabase.rpc("cleanexif_get_my_daily_usage",{p_tool:tool}))
        ]);
        // A failed RPC is not an authentication event. Keep the active session and
        // last-known data; never sign out or clear session state on 401/429/network errors.
        if(!accessResult.error&&Array.isArray(accessResult.data)&&accessResult.data[0]){
          setLimits(mapAccessLimits(accessResult.data[0]));
        }
        setUsage(previous=>{
          const next={...previous};
          usageResults.forEach((result,index)=>{
            const row=!result.error&&Array.isArray(result.data)?result.data[0]:null;
            if(row)next[TOOLS[index]]={used:Number(row.used_count),limit:Number(row.daily_limit),remaining:Number(row.remaining),resetsAt:row.resets_at};
          });
          return next;
        });
      } catch {
        // Preserve session and last successful plan/usage snapshot on transient failures.
      } finally {
        initialLoaded.current=true;
        setLoading(false);
      }
    })();
    requestInFlight.current=run;
    try{await run;}finally{requestInFlight.current=null;}
  },[guestId]);

  useEffect(()=>{
    if(!cleanexifSupabase){setLoading(false);return;}
    mounted.current=true;
    let disposed=false;
    const applySession=(next:Session|null)=>{
      if(disposed)return;
      sessionRef.current=next;setSession(next);
    };
    // One auth subscription for the entire React application.
    const {data:{subscription}}=cleanexifSupabase.auth.onAuthStateChange((event,nextSession)=>{
      applySession(nextSession);
      if(event==="INITIAL_SESSION"){
        if(!bootstrapStarted.current){bootstrapStarted.current=true;void refresh({background:true,session:nextSession});}
        return;
      }
      if(event==="TOKEN_REFRESHED")return;
      if(event==="SIGNED_OUT"){void refresh({background:true,session:null});return;}
      const key=`${event}:${nextSession?.user.id??"anonymous"}:${nextSession?.expires_at??0}`;
      if(lastAuthRefreshKey.current===key)return;
      lastAuthRefreshKey.current=key;
      window.setTimeout(()=>{if(!disposed)void refresh({background:true,session:nextSession});},0);
    });
    // Supabase's INITIAL_SESSION event is the source of truth; getSession is only
    // a one-time bootstrap fallback and is not repeated by components.
    void cleanexifSupabase.auth.getSession().then(({data,error})=>{
      if(disposed||error||bootstrapStarted.current)return;
      bootstrapStarted.current=true;
      applySession(data.session);
      void refresh({session:data.session});
    }).catch(()=>{if(!disposed)setLoading(false);});
    const onFocus=()=>{
      const now=Date.now();
      if(now-lastFocusRefresh.current<15000)return;
      lastFocusRefresh.current=now;
      void refresh({background:true});
    };
    window.addEventListener("focus",onFocus);
    const poll=window.setInterval(()=>void refresh({background:true}),60000);
    return()=>{disposed=true;mounted.current=false;subscription.unsubscribe();window.removeEventListener("focus",onFocus);window.clearInterval(poll);};
  },[refresh]);

  const consumeImage=useCallback(async(tool:CleanExifTool)=>{
    if(!cleanexifSupabase)throw new Error("Daily usage service is unavailable. Please try again later.");
    const activeSession=sessionRef.current;
    const {data,error}=activeSession
      ? await cleanexifSupabase.rpc("cleanexif_consume_daily_image",{p_tool:tool})
      : await cleanexifSupabase.rpc("cleanexif_consume_guest_daily_image",{p_guest_id:guestId,p_tool:tool});
    if(error)throw new Error(error.message||"Could not verify your daily allowance. Please try again.");
    const row=Array.isArray(data)?data[0]:null;
    if(!row)throw new Error("Daily allowance could not be verified. Please try again.");
    const next={used:Number(row.used_count),limit:Number(row.daily_limit),remaining:Number(row.remaining),resetsAt:row.resets_at};
    setUsage(previous=>({...previous,[tool]:next}));
    if(!row.allowed)throw new Error("Daily limit reached ("+row.daily_limit+" images). Your credits reset at "+new Date(row.resets_at).toLocaleTimeString()+".");
    return row;
  },[guestId]);
  const value=useMemo<ContextValue>(()=>({guestId,session,email:session?.user.email??null,emailVerified:Boolean(session?.user.email_confirmed_at||session?.user.confirmed_at),limits,usage,loading,refresh,consumeImage}),[guestId,session,limits,usage,loading,refresh,consumeImage]);
  return createElement(AuthAndUsageContext.Provider, { value }, children);
}

export function useAuthAndUsage(){const value=useContext(AuthAndUsageContext);if(!value)throw new Error("useAuthAndUsage must be used within AuthAndUsageProvider");return value;}

export function getCleanExifSession(){return cleanexifSupabase?cleanexifSupabase.auth.getSession().then(({data,error})=>{if(error)throw error;return data.session;}):Promise.resolve(null);}

export function usePlanAccess(tool:CleanExifTool="metadata",options:{trackUsage?:boolean}={}) {
  const context=useAuthAndUsage();
  const [now,setNow]=useState(Date.now());
  const trackUsage=options.trackUsage!==false;
  useEffect(()=>{if(!trackUsage)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[trackUsage]);
  const dailyUsage=trackUsage?context.usage[tool]:null;
  const resetMs=dailyUsage?Math.max(0,new Date(dailyUsage.resetsAt).getTime()-now):0;
  const resetCountdown=Math.floor(resetMs/3600000)+"h "+Math.floor((resetMs%3600000)/60000)+"m "+Math.floor((resetMs%60000)/1000)+"s";
  const expiryMs=context.limits.expiresAt?new Date(context.limits.expiresAt).getTime()-now:null;
  const isPlanExpired=expiryMs!==null&&expiryMs<=0;
  const expiryCountdown=expiryMs===null?null:isPlanExpired?"Expired":Math.floor(expiryMs/86400000)+"d "+Math.floor((expiryMs%86400000)/3600000)+"h "+Math.floor((expiryMs%3600000)/60000)+"m "+Math.floor((expiryMs%60000)/1000)+"s";
  const effectiveLimits=isPlanExpired?FREE:context.limits;
  const isLocked=trackUsage&&!!dailyUsage&&dailyUsage.remaining<=0;
  const consumeImage=()=>{if(!trackUsage)return Promise.reject(new Error("Daily usage tracking is not enabled for this tool."));return context.consumeImage(tool);};
  return {limits:effectiveLimits,email:context.email,guestId:context.guestId,emailVerified:context.emailVerified,loading:context.loading,isPaid:effectiveLimits.code!=="free",dailyUsage,consumeImage,refresh:context.refresh,isLocked,resetCountdown,isPlanExpired,expiryCountdown};
}
