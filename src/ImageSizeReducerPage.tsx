import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle, ArrowRight, ChevronDown, Download, FileImage,
  FilePlus2, Gauge, Image as ImageIcon, LockKeyhole, Minimize2, ShieldCheck,
  Trash2, UploadCloud, X
} from "lucide-react";
import JSZip from "jszip";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import ToolPageDetails from "./ToolPageDetails";
import { usePlanAccess } from "./planAccess";
import "./image-size-reducer.css";
import "./mobile-first.css";

type TargetMode = "preset" | "custom" | "percent";
type OutputFormat = "image/webp" | "image/jpeg" | "image/png" | "image/avif";
type ReducerItem = {
  id: string;
  file: File;
  previewUrl: string;
  outputUrl?: string;
  outputBlob?: Blob;
  outputName?: string;
  status: "ready" | "processing" | "done" | "already-small" | "error";
  error?: string;
  width?: number;
  height?: number;
  outputWidth?: number;
  outputHeight?: number;
};

const TARGET_PRESETS = [
  { label: "1 MB", bytes: 1024 * 1024 },
  { label: "500 KB", bytes: 500 * 1024 },
  { label: "200 KB", bytes: 200 * 1024 },
  { label: "100 KB", bytes: 100 * 1024 },
];
const MAX_DECODE_PIXELS = 80_000_000;

const formatBytes = (bytes: number) => bytes < 1024
  ? bytes + " B"
  : bytes < 1024 * 1024
    ? (bytes / 1024).toFixed(0) + " KB"
    : (bytes / (1024 * 1024)).toFixed(2) + " MB";

const fileStem = (name: string) => name.replace(/\.[^.]+$/, "") || "image";
const extensionForMime = (mime: OutputFormat) => mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
const normalizedImageMime = (file: File) => file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();

function uniqueZipFilename(original: string, used: Set<string>): string {
  const dot = original.lastIndexOf(".");
  const base = dot > 0 ? original.slice(0, dot) : original;
  const extension = dot > 0 ? original.slice(dot) : "";
  let candidate = original;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) candidate = base + "-" + counter++ + extension;
  used.add(candidate.toLowerCase());
  return candidate;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function supportsCanvasEncoding(mime: OutputFormat): Promise<boolean> {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  if (typeof canvas.toBlob !== "function") return false;

  try {
    const blob = await new Promise<Blob | null>(resolve => {
      try {
        canvas.toBlob(resolve, mime, 0.8);
      } catch {
        resolve(null);
      }
    });
    // Some browsers silently fall back to PNG when the requested encoder is missing.
    return blob?.type === mime;
  } catch {
    return false;
  }
}

function canvasBlob(canvas: HTMLCanvasElement, mime: OutputFormat, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error("Your browser could not export this image. Try WebP or JPEG output."));
        return;
      }
      if (blob.type !== mime) {
        reject(new Error(mime === "image/avif"
          ? "AVIF export is not supported by this browser. Choose WebP or JPEG."
          : "Your browser could not create the selected output format."));
        return;
      }
      resolve(blob);
    }, mime, quality);
  });
}

async function compressImage(
  file: File,
  targetBytes: number,
  mime: OutputFormat,
  maxQuality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image format could not be decoded by your browser. Try JPG, PNG or WebP.");
  }

  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > MAX_DECODE_PIXELS) {
      throw new Error("This image exceeds the browser's safe 80-megapixel processing limit. Resize it first, then try again.");
    }

    let width = bitmap.width;
    let height = bitmap.height;

    for (let attempt = 0; attempt < 9; attempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { alpha: mime !== "image/jpeg" });
      if (!context) throw new Error("Your browser could not prepare the image for compression.");

      if (mime === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(bitmap, 0, 0, width, height);

      if (mime === "image/png") {
        const blob = await canvasBlob(canvas, mime, 1);
        if (blob.size <= targetBytes) return { blob, width, height };
        const scale = Math.min(0.9, Math.sqrt(targetBytes / blob.size) * 0.92);
        if (Math.min(width, height) <= 320 || scale < 0.12) break;
        width = Math.max(1, Math.floor(width * scale));
        height = Math.max(1, Math.floor(height * scale));
        continue;
      }

      const minQuality = 0.18;
      let low = minQuality;
      let high = Math.max(minQuality, Math.min(0.95, maxQuality));
      let best: Blob | null = null;
      for (let step = 0; step < 8; step++) {
        const quality = (low + high) / 2;
        const candidate = await canvasBlob(canvas, mime, quality);
        if (candidate.size <= targetBytes) {
          best = candidate;
          low = quality;
        } else {
          high = quality;
        }
      }

      if (best) return { blob: best, width, height };

      const lowestQualityBlob = await canvasBlob(canvas, mime, minQuality);
      const scale = Math.min(0.88, Math.sqrt(targetBytes / lowestQualityBlob.size) * 0.9);
      if (Math.min(width, height) <= 320 || scale < 0.12) break;
      width = Math.max(1, Math.floor(width * scale));
      height = Math.max(1, Math.floor(height * scale));
    }

    throw new Error("This target size could not be reached while keeping the selected image dimensions and quality. Choose a larger target or a smaller dimension preset.");
  } finally {
    bitmap.close();
  }
}

export default function ImageSizeReducerPage() {
  const { limits, email, loading: planLoading, dailyUsage, consumeImage, isLocked, resetCountdown } = usePlanAccess("compressor");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<ReducerItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!items.length) return;
    const frame = window.requestAnimationFrame(() => document.getElementById("size-reducer-file-list")?.scrollIntoView({ behavior: "smooth", block: "center" }));
    return () => window.cancelAnimationFrame(frame);
  }, [items.length]);
  const [noticeType, setNoticeType] = useState<"info" | "success" | "error">("info");
  const [targetMode, setTargetMode] = useState<TargetMode>("preset");
  const [presetBytes, setPresetBytes] = useState(TARGET_PRESETS[0].bytes);
  const [customValue, setCustomValue] = useState("1");
  const [customUnit, setCustomUnit] = useState<"KB" | "MB">("MB");
  const [reductionPercent, setReductionPercent] = useState(70);
  const [quality, setQuality] = useState(82);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/webp");
  const [avifSupported, setAvifSupported] = useState(false);
  const [avifSupportChecked, setAvifSupportChecked] = useState(false);

  useEffect(() => {
    let active = true;
    void supportsCanvasEncoding("image/avif").then(supported => {
      if (!active) return;
      setAvifSupported(supported);
      setAvifSupportChecked(true);
      if (!supported) setOutputFormat(current => current === "image/avif" ? "image/webp" : current);
    }).catch(() => {
      if (active) setAvifSupportChecked(true);
    });
    return () => { active = false; };
  }, []);

  const maxFileMB = Math.max(1, Number(limits.maxImageFileMB || limits.maxFileMB || 25));
  const maxBatchImages = Math.max(1, limits.maxImages || 10);
  const completedItems = useMemo(() => items.filter(item => item.outputBlob), [items]);
  const pendingItems = useMemo(() => items.filter(item => item.status === "ready" || item.status === "error"), [items]);

  function targetBytesFor(file: File) {
    if (targetMode === "percent") return Math.max(1024, Math.floor(file.size * (1 - reductionPercent / 100)));
    if (targetMode === "custom") {
      const value = Number(customValue);
      if (!Number.isFinite(value) || value <= 0) throw new Error("Enter a valid custom target size greater than zero.");
      return Math.floor(value * (customUnit === "MB" ? 1024 * 1024 : 1024));
    }
    return presetBytes;
  }

  const creditRequiredCount = useMemo(() => pendingItems.filter(item => {
    try {
      return item.file.size > targetBytesFor(item.file) || normalizedImageMime(item.file) !== outputFormat;
    } catch {
      return true;
    }
  }).length, [pendingItems, targetMode, reductionPercent, customValue, customUnit, presetBytes, outputFormat]);

  function showNotice(message: string, type: "info" | "success" | "error" = "info") {
    setNotice(message);
    setNoticeType(type);
  }

  function addFiles(fileList: FileList | File[]) {
    if (busy) return;
    if (planLoading) { showNotice("Checking your account plan. Please try again in a moment.", "info"); return; }
    const incoming = Array.from(fileList);
    if (!incoming.length) return;
    const remainingSlots = Math.max(0, maxBatchImages - items.length);
    if (!remainingSlots) {
      showNotice("Your " + limits.name + " plan allows up to " + maxBatchImages + " images in one batch.", "error");
      return;
    }

    const additions: ReducerItem[] = [];
    const rejected: string[] = [];
    let selectedBytes = items.reduce((total, item) => total + item.file.size, 0);
    const totalBatchBytes = Math.max(1, Number(limits.totalMB || 100)) * 1024 * 1024;
    incoming.forEach(file => {
      if (additions.length >= remainingSlots) {
        const message = "Only " + remainingSlots + " more image" + (remainingSlots === 1 ? "" : "s") + " can be added to this batch.";
        if (!rejected.includes(message)) rejected.push(message);
        return;
      }
      if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|avif|bmp|gif|tiff?|heic|heif|svg)$/i.test(file.name)) {
        rejected.push(file.name + " is not a recognised image file.");
        return;
      }
      if (file.size > maxFileMB * 1024 * 1024) {
        rejected.push(file.name + " exceeds your " + maxFileMB + " MB per-image limit.");
        return;
      }
      if (file.size === 0) {
        rejected.push(file.name + " is empty.");
        return;
      }
      if (selectedBytes + file.size > totalBatchBytes) {
        rejected.push(file.name + " would exceed your " + limits.totalMB + " MB combined batch-size limit.");
        return;
      }
      selectedBytes += file.size;
      additions.push({
        id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()) + "-" + Math.random().toString(36).slice(2),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "ready",
      });
    });

    if (additions.length) setItems(previous => [...previous, ...additions]);
    if (rejected.length) showNotice(rejected.slice(0, 3).join(" "), "error");
    else if (additions.length) showNotice(additions.length + " image" + (additions.length === 1 ? "" : "s") + " added. Files remain on this device.", "success");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (!busy && event.dataTransfer.files) addFiles(event.dataTransfer.files);
  }

  function removeItem(id: string) {
    if (busy) return;
    setItems(previous => {
      const item = previous.find(entry => entry.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      if (item?.outputUrl && item.outputUrl !== item.previewUrl) URL.revokeObjectURL(item.outputUrl);
      return previous.filter(entry => entry.id !== id);
    });
  }

  function clearAll() {
    if (busy) return;
    items.forEach(item => {
      URL.revokeObjectURL(item.previewUrl);
      if (item.outputUrl && item.outputUrl !== item.previewUrl) URL.revokeObjectURL(item.outputUrl);
    });
    setItems([]);
    setProgress({ done: 0, total: 0 });
    setNotice("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function reduceImages() {
    if (!email) {
      showNotice("Sign in to use your separate Image Size Reducer daily credits.", "error");
      return;
    }
    if (planLoading) { showNotice("Checking your account plan. Please try again in a moment.", "info"); return; }
    if (!pendingItems.length) {
      showNotice("Add at least one image that still needs compression.", "info");
      return;
    }

    let targetBytes: number;
    try {
      targetBytes = targetBytesFor(pendingItems[0].file);
      if (targetBytes < 1024) throw new Error("The minimum target size is 1 KB.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Enter a valid target size.", "error");
      return;
    }

    const maxImageBytes = maxFileMB * 1024 * 1024;
    if (items.length > maxBatchImages) { showNotice("This batch exceeds your current " + limits.name + " image-count limit.", "error"); return; }
    if (items.some(item => item.file.size > maxImageBytes)) { showNotice("One or more images exceed your current " + limits.name + " per-file limit.", "error"); return; }
    if (items.reduce((total, item) => total + item.file.size, 0) > Math.max(1, Number(limits.totalMB || 100)) * 1024 * 1024) { showNotice("This batch exceeds your current " + limits.name + " combined batch-size limit.", "error"); return; }

    if (creditRequiredCount > 0 && !dailyUsage) { showNotice("Daily reducer allowance is unavailable. Refresh the page and try again.", "error"); return; }
    if (creditRequiredCount > 0 && isLocked) {
      showNotice("Your daily Image Size Reducer credits are used. They reset in " + resetCountdown + ".", "error");
      return;
    }
    if (dailyUsage && creditRequiredCount > dailyUsage.remaining) {
      showNotice("You have " + dailyUsage.remaining + " reducer credits remaining today. Remove some images or continue after your credits reset.", "error");
      return;
    }

    setBusy(true);
    setProgress({ done: 0, total: pendingItems.length });
    let successCount = 0;
    let failureCount = 0;

    for (let index = 0; index < pendingItems.length; index++) {
      const item = pendingItems[index];
      setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, status: "processing", error: undefined } : entry));
      try {
        const itemTargetBytes = targetMode === "percent" ? targetBytesFor(item.file) : targetBytes;
        const canKeepOriginal = item.file.size <= itemTargetBytes && normalizedImageMime(item.file) === outputFormat;
        if (canKeepOriginal) {
          setItems(previous => previous.map(entry => entry.id === item.id
            ? { ...entry, status: "already-small", outputBlob: item.file, outputUrl: item.previewUrl, outputName: item.file.name, width: undefined, height: undefined }
            : entry));
        } else {
          const result = await compressImage(item.file, itemTargetBytes, outputFormat, quality / 100);
          await consumeImage();
          const outputUrl = URL.createObjectURL(result.blob);
          const outputName = fileStem(item.file.name) + "-compressed." + extensionForMime(outputFormat);
          setItems(previous => previous.map(entry => {
            if (entry.id !== item.id) return entry;
            if (entry.outputUrl && entry.outputUrl !== entry.previewUrl) URL.revokeObjectURL(entry.outputUrl);
            return {
              ...entry,
              status: "done",
              outputBlob: result.blob,
              outputUrl,
              outputName,
              width: entry.width,
              height: entry.height,
              outputWidth: result.width,
              outputHeight: result.height,
            };
          }));
        }
        successCount++;
      } catch (error) {
        failureCount++;
        const message = error instanceof Error ? error.message : "Compression failed. Try another image.";
        setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, status: "error", error: message } : entry));
        if (/daily limit reached/i.test(message)) break;
      } finally {
        setProgress(previous => ({ ...previous, done: Math.min(previous.total, previous.done + 1) }));
      }
    }

    setBusy(false);
    if (successCount && !failureCount) showNotice(successCount + " image" + (successCount === 1 ? "" : "s") + " ready. Download your smaller copies below.", "success");
    else if (successCount) showNotice(successCount + " image" + (successCount === 1 ? "" : "s") + " completed; " + failureCount + " could not be compressed. Review the error beside each file.", "info");
    else showNotice("No images were compressed. Review the file errors and try again.", "error");
  }

  async function downloadAll() {
    const ready = items.filter(item => item.outputBlob && item.outputName);
    if (!ready.length) return;
    try {
      const zip = new JSZip();
      const usedZipNames = new Set<string>();
      ready.forEach(item => zip.file(uniqueZipFilename(item.outputName!, usedZipNames), item.outputBlob!));
      const blob = await zip.generateAsync({ type: "blob" });
      saveBlob(blob, "cleanexif-compressed-images.zip");
      showNotice("ZIP download prepared for " + ready.length + " image" + (ready.length === 1 ? "" : "s") + ".", "success");
    } catch (error) {
      showNotice(error instanceof Error ? "Could not create the ZIP archive: " + error.message : "Could not create the ZIP archive. Download the images individually.", "error");
    }
  }

  return <div className="app-shell size-reducer-page">
    <SiteHeader />
    <main>
      <section className="size-reducer-hero">
        <div className="container">
          <div className="size-reducer-breadcrumb"><a href="/">Home</a><span>›</span><a href="/tools-guide">All tools</a><span>›</span><b>Image Size Reducer</b></div>
          <div className="size-reducer-heading">
            <span className="size-reducer-heading-icon"><Minimize2 size={25}/></span>
            <h1>Image Size Reducer</h1>
            <p>Reduce image file size to a target that fits your upload form, website or document — privately in your browser.</p>
          </div>
        </div>
      </section>

      <section className="container size-reducer-usage" aria-label="Image Size Reducer daily credit usage">
        <div className="size-reducer-usage-card">
          <div className="size-reducer-usage-header">
            <div className="size-reducer-usage-title">
              <span className="size-reducer-usage-icon"><Gauge size={20}/></span>
              <div><b>{limits.name} daily allowance</b><small>Image Size Reducer</small></div>
            </div>
            <a href="/plans" className="size-reducer-usage-plans">View plans <ArrowRight size={14}/></a>
          </div>
          {dailyUsage ? <>
            <div className="size-reducer-usage-metrics">
              <strong><span>{dailyUsage.used}</span> / {dailyUsage.limit} credits used</strong>
              <b>{dailyUsage.remaining} credits left</b>
            </div>
            <div className="size-reducer-usage-track" role="progressbar" aria-label="Daily credits used" aria-valuemin={0} aria-valuemax={dailyUsage.limit} aria-valuenow={dailyUsage.used}>
              <span style={{width: (dailyUsage.limit > 0 ? Math.min(100, Math.max(0, dailyUsage.used / dailyUsage.limit * 100)) : 0) + "%"}}/>
            </div>
            <div className="size-reducer-usage-footer">
              <span>{dailyUsage.used} used today</span>
              <span>Resets in {resetCountdown}</span>
            </div>
          </> : <div className="size-reducer-usage-unavailable">
            <b>{email ? "Daily usage is temporarily unavailable" : "Sign in to view your daily credit usage"}</b>
            <span>{email ? "Refresh the page to check your latest balance." : limits.dailyImages + " daily credits on the " + limits.name + " plan."}</span>
          </div>}
        </div>
      </section>

      <section className="container size-reducer-workspace" aria-label="Image size reducer">
        <div className="size-reducer-main-column">
          <div className={"size-reducer-upload" + (dragging ? " is-dragging" : "")}
            role="button" tabIndex={0} aria-label="Choose images to reduce file size"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}>
            <span className="size-reducer-upload-icon"><UploadCloud size={34}/></span>
            <b>Drag &amp; drop your images here</b>
            <span>or click to browse</span>
            <span className="button button-outline size-reducer-upload-cta" aria-hidden="true"><FilePlus2 size={16}/> Choose images</span>
            <small>JPG · PNG · WebP · AVIF · BMP · GIF · Other browser-supported image formats</small>
            {items.length>0&&<div className="size-reducer-upload-previews" style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center",marginTop:12}}>{items.slice(0,6).map(item=><img key={item.id} src={item.previewUrl} alt={item.file.name} title={item.file.name} style={{width:54,height:54,objectFit:"cover",borderRadius:8,border:"1px solid #dce6f2"}}/>)}{items.length>6&&<span>+{items.length-6} more</span>}</div>}
            <input ref={fileInputRef} className="size-reducer-file-input" type="file" accept="image/*" multiple onClick={event => event.stopPropagation()} onChange={onFileChange} disabled={busy}/>
          </div>

          {notice && <p className={"size-reducer-notice is-" + noticeType} role="status" aria-live="polite"><AlertCircle size={15}/>{notice}</p>}

          <div id="size-reducer-file-list" className="size-reducer-file-list">
            <div className="size-reducer-list-heading"><div><b>Your images</b><span>{items.length} / {maxBatchImages} selected · up to {maxFileMB} MB each</span></div><button type="button" className="size-reducer-text-button" onClick={clearAll} disabled={!items.length || busy}><Trash2 size={14}/> Clear all</button></div>
            {!items.length
              ? <div className="size-reducer-empty"><ImageIcon size={24}/><b>No images selected yet</b><span>Choose one image or add a batch. Each file is checked against your plan limit.</span></div>
              : items.map(item => <article className="size-reducer-file-row" key={item.id}>
                <img src={item.previewUrl} alt="" />
                <div className="size-reducer-file-copy"><b title={item.file.name}>{item.file.name}</b><span>{formatBytes(item.file.size)}{item.width && item.height ? " · " + item.width + " × " + item.height : ""}</span>
                  {item.status === "processing" && <small className="is-processing">Compressing in your browser…</small>}
                  {item.status === "done" && item.outputBlob && <small className="is-success">{formatBytes(item.outputBlob.size)} · Reduced {Math.max(0, Math.round((1 - item.outputBlob.size / item.file.size) * 100))}%</small>}
                  {item.status === "already-small" && <small className="is-success">Already below your target size</small>}
                  {item.status === "error" && <small className="is-error">{item.error}</small>}
                </div>
                {item.outputBlob && item.outputName
                  ? <button type="button" className="size-reducer-icon-button" aria-label={"Download " + item.outputName} onClick={() => saveBlob(item.outputBlob!, item.outputName!)}><Download size={17}/></button>
                  : <span className={"size-reducer-status-dot" + (item.status === "processing" ? " is-processing" : "")}/>}
                <button type="button" className="size-reducer-icon-button is-remove" aria-label={"Remove " + item.file.name} onClick={() => removeItem(item.id)} disabled={busy}><X size={17}/></button>
              </article>)}
          </div>

          {busy && <div className="size-reducer-progress" role="status" aria-live="polite">
            <div><b>Compressing images locally</b><strong>{progress.done} / {progress.total}</strong></div>
            <span><i style={{ width: (progress.total ? progress.done / progress.total * 100 : 0) + "%" }}/></span>
          </div>}
        </div>

        <aside className="size-reducer-settings">
          <div className="size-reducer-card-heading"><Gauge size={18}/><h2>Compression Settings</h2></div>
          <fieldset className="size-reducer-fieldset">
            <legend>Target size <span className="size-reducer-required">Required</span></legend>
            <div className="size-reducer-mode-tabs">
              <button type="button" className={targetMode === "preset" ? "active" : ""} onClick={() => setTargetMode("preset")} disabled={busy}>Presets</button>
              <button type="button" className={targetMode === "custom" ? "active" : ""} onClick={() => setTargetMode("custom")} disabled={busy}>Custom</button>
              <button type="button" className={targetMode === "percent" ? "active" : ""} onClick={() => setTargetMode("percent")} disabled={busy}>% Reduce</button>
            </div>
            {targetMode === "preset" && <div className="size-reducer-presets">
              {TARGET_PRESETS.map(preset => <button type="button" key={preset.bytes} className={presetBytes === preset.bytes ? "active" : ""} onClick={() => setPresetBytes(preset.bytes)} disabled={busy}>{preset.label}</button>)}
            </div>}
            {targetMode === "custom" && <div className="size-reducer-custom-size">
              <input type="number" min="0.001" step="any" value={customValue} onChange={event => setCustomValue(event.target.value)} aria-label="Custom target image size" disabled={busy}/>
              <select value={customUnit} onChange={event => setCustomUnit(event.target.value as "KB" | "MB")} aria-label="Custom target unit" disabled={busy}><option>KB</option><option>MB</option></select>
            </div>}
            {targetMode === "percent" && <div className="size-reducer-percent-control">
              <input type="range" min="5" max="95" step="5" value={reductionPercent} onChange={event => setReductionPercent(Number(event.target.value))} disabled={busy}/>
              <b>{reductionPercent}%</b>
            </div>}
            <small className="size-reducer-help">Target is a maximum output size. A smaller result is okay; a browser cannot guarantee every image can reach every target without visible quality loss.</small>
          </fieldset>

          <fieldset className="size-reducer-fieldset">
            <legend>Output format</legend>
            <div className="size-reducer-select-wrap"><select value={outputFormat} onChange={event => setOutputFormat(event.target.value as OutputFormat)} disabled={busy}>
              <option value="image/webp">WebP · Recommended</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG · Lossless</option>
              <option value="image/avif" disabled={!avifSupported}>AVIF · {avifSupported ? "Supported" : avifSupportChecked ? "Not supported in this browser" : "Checking support…"}</option>
            </select><ChevronDown size={15}/></div>
            {avifSupportChecked && !avifSupported && <small className="size-reducer-help">AVIF encoding isn't available in this browser. Choose WebP or JPEG instead; the other formats remain available.</small>}
          </fieldset>

          <fieldset className="size-reducer-fieldset">
            <legend>Quality <b>{quality}%</b></legend>
            <input className="size-reducer-range" type="range" min="20" max="95" step="1" value={quality} onChange={event => setQuality(Number(event.target.value))} disabled={busy || outputFormat === "image/png"}/>
            <small className="size-reducer-help">{outputFormat === "image/png" ? "PNG is lossless, so the quality setting is disabled. Dimensions may be reduced to meet your target." : "Higher quality can produce a larger file. CleanExif selects the best quality that fits your target."}</small>
          </fieldset>

          <div className="size-reducer-plan-cap"><div><LockKeyhole size={16}/><b>Current plan · {limits.name}</b></div><strong>Up to {maxFileMB} MB <small>per image</small></strong><span>{maxBatchImages} images per batch</span></div>

          <button type="button" className="button button-primary size-reducer-action" onClick={() => void reduceImages()} disabled={busy || planLoading || !items.length || !email || !pendingItems.length}>
            <Minimize2 size={17}/>{busy ? "Compressing…" : !email ? "Sign in to reduce size" : isLocked && creditRequiredCount > 0 ? "Daily credits used" : "Reduce image size"}
          </button>
          {!email && <a className="size-reducer-signin" href="/login">Sign in to use this tool <ArrowRight size={14}/></a>}
          {isLocked && creditRequiredCount > 0 && <small className="size-reducer-locked">Your credits reset in {resetCountdown}.</small>}
          {completedItems.length > 1 && <button type="button" className="button button-outline size-reducer-download-all" onClick={() => void downloadAll()}><Download size={16}/> Download all as ZIP</button>}
        </aside>
      </section>

      <section className="container size-reducer-comparison">
        <div className="size-reducer-section-heading"><span className="eyebrow">SEE THE DIFFERENCE</span><h2>Before and after compression</h2><p>Compare the original image with its optimized copy. Your source file is never overwritten.</p></div>
        {completedItems.length
          ? <div className="size-reducer-comparison-grid">{completedItems.map(item => <article className="size-reducer-comparison-card" key={item.id}>
            <div className="size-reducer-comparison-images"><div><span>Before</span><img src={item.previewUrl} alt={"Original " + item.file.name}/></div><div><span>After</span><img src={item.outputUrl || item.previewUrl} alt={"Compressed " + item.file.name}/></div></div>
            <div className="size-reducer-comparison-details"><div><b>{item.file.name}</b><span>{formatBytes(item.file.size)} <ArrowRight size={13}/> {item.outputBlob ? formatBytes(item.outputBlob.size) : formatBytes(item.file.size)}</span></div>
              <strong>{item.outputBlob && item.file.size > item.outputBlob.size ? Math.round((1 - item.outputBlob.size / item.file.size) * 100) + "% smaller" : "Already within target"}</strong>
            </div>
          </article>)}</div>
          : <div className="size-reducer-comparison-empty"><ImageIcon size={23}/><span>Your before-and-after previews will appear here after compression.</span></div>}
      </section>

      <section className="container size-reducer-how">
        <div><span className="eyebrow">SIMPLE BY DESIGN</span><h2>How it works</h2><p>Make a smaller copy in three simple steps.</p></div>
        <ol><li><span>1</span><div><b>Upload images</b><small>Add one image or a batch within your plan limit.</small></div></li><li><span>2</span><div><b>Choose target size</b><small>Pick a preset, enter a custom KB / MB target or reduce by percentage.</small></div></li><li><span>3</span><div><b>Download smaller copies</b><small>Compare the result, download one file or export the batch as a ZIP.</small></div></li></ol>
      </section>

      <section className="container size-reducer-privacy"><ShieldCheck size={20}/><p><b>Private by design.</b> Image decoding, resizing and compression run locally in your browser. Files are not uploaded to CleanExif. Large images can require substantial device memory; very high-resolution images may exceed your browser's available memory or the 80-megapixel processing limit.</p></section>
      <section className="container size-reducer-more-tools"><h2>More CleanExif tools</h2><div><a href="/converter"><FileImage size={16}/> Image &amp; Video Converter</a><a href="/watermark"><ImageIcon size={16}/> Watermark Maker</a><a href="/gps-remover"><ShieldCheck size={16}/> GPS Location Remover</a></div></section>
      <section className="container section-pad"><ToolPageDetails tool="reducer" /></section>
    </main>
    <SiteFooter />
  </div>;
}
