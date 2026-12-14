import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import JSZip from "jszip";
import { ArrowRight, Download, Image as ImageIcon, LockKeyhole, Maximize2, ShieldCheck, UploadCloud, X } from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { checkGuestBatchLimit, usePlanAccess } from "./planAccess";
import "./image-resizer.css";

type ResizeItem = { id: string; file: File; url: string; width: number; height: number; output?: Blob; outputUrl?: string; outputName?: string; error?: string };
type Format = "image/webp" | "image/jpeg" | "image/png";
const formatBytes = (bytes: number) => bytes < 1024 ? bytes + " B" : bytes < 1024 * 1024 ? (bytes / 1024).toFixed(0) + " KB" : (bytes / 1024 / 1024).toFixed(2) + " MB";
const stem = (name: string) => name.replace(/\.[^.]+$/, "") || "image";

function loadDimensions(file: File): Promise<{ url: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ url, width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This image could not be opened by your browser.")); };
    image.src = url;
  });
}

export default function ImageResizerPage() {
  const { limits, email, loading, dailyUsage, consumeImage, isLocked, resetCountdown } = usePlanAccess("compressor");
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<ResizeItem[]>([]);
  const [width, setWidth] = useState("1200");
  const [height, setHeight] = useState("1200");
  const [keepRatio, setKeepRatio] = useState(true);
  const [format, setFormat] = useState<Format>("image/webp");
  const [quality, setQuality] = useState(88);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const completed = useMemo(() => items.filter(item => item.output), [items]);
  const maxImages = Math.max(1, limits.maxImages || 10);
  const maxFileMB = Math.max(1, limits.maxImageFileMB || limits.maxFileMB || 25);
  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0);

  const itemsRef = useRef<ResizeItem[]>([]);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach(item => { URL.revokeObjectURL(item.url); if (item.outputUrl) URL.revokeObjectURL(item.outputUrl); }), []);

  async function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list).filter(file => file.type.startsWith("image/"));
    if (!incoming.length) { setNotice("Choose supported image files to continue."); return; }
    if (!checkGuestBatchLimit(email, incoming.length, items.length)) return;
    const next: ResizeItem[] = [];
    let bytes = totalBytes;
    for (const file of incoming) {
      if (items.length + next.length >= maxImages) { setNotice("Your current plan allows up to " + maxImages + " images per batch."); break; }
      if (file.size > maxFileMB * 1024 * 1024) { setNotice(file.name + " exceeds your " + maxFileMB + " MB per-image limit."); continue; }
      if (bytes + file.size > limits.totalMB * 1024 * 1024) { setNotice("The selected files exceed your " + limits.totalMB + " MB batch limit."); break; }
      try {
        const info = await loadDimensions(file);
        if (info.width * info.height > 80000000) { URL.revokeObjectURL(info.url); setNotice(file.name + " exceeds the 80-megapixel processing limit."); continue; }
        next.push({ id: crypto.randomUUID(), file, ...info });
        bytes += file.size;
      } catch (error) { setNotice(error instanceof Error ? error.message : "Could not read " + file.name); }
    }
    if (next.length) setItems(previous => [...previous, ...next]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function updateWidth(value: string) {
    setWidth(value);
    if (!keepRatio || !items[0] || !value) return;
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) setHeight(String(Math.max(1, Math.round(parsed * items[0].height / items[0].width))));
  }
  function updateHeight(value: string) {
    setHeight(value);
    if (!keepRatio || !items[0] || !value) return;
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) setWidth(String(Math.max(1, Math.round(parsed * items[0].width / items[0].height))));
  }

  async function resizeImages() {
    
    if (loading) { setNotice("Checking your plan. Please wait."); return; }
    if (isLocked) { setNotice("Your daily image allowance is used. It resets in " + resetCountdown + "."); return; }
    const targetW = Math.floor(Number(width)), targetH = Math.floor(Number(height));
    if (!Number.isFinite(targetW) || !Number.isFinite(targetH) || targetW < 1 || targetH < 1 || targetW > 12000 || targetH > 12000 || targetW * targetH > 80000000) {
      setNotice("Enter valid dimensions up to 12,000 px per side and 80 megapixels total."); return;
    }
    if (!items.length) return;
    setBusy(true); setNotice("");
    const results: ResizeItem[] = [];
    try {
      for (const item of items) {
        try {
          const image = new Image();
          image.src = item.url;
          await image.decode();
          let outW = targetW, outH = targetH;
          if (keepRatio) {
            const scale = Math.min(targetW / item.width, targetH / item.height);
            outW = Math.max(1, Math.round(item.width * scale));
            outH = Math.max(1, Math.round(item.height * scale));
          }
          const canvas = document.createElement("canvas");
          canvas.width = outW; canvas.height = outH;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Your browser could not create an image canvas.");
          if (format === "image/jpeg") { context.fillStyle = "#ffffff"; context.fillRect(0, 0, outW, outH); }
          context.drawImage(image, 0, 0, outW, outH);
          const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Image export failed. Try another format.")), format, quality / 100));
          await consumeImage();
          const ext = format === "image/jpeg" ? "jpg" : format.split("/")[1];
          results.push({ ...item, output: blob, outputUrl: URL.createObjectURL(blob), outputName: stem(item.file.name) + "-" + outW + "x" + outH + "." + ext });
        } catch (error) {
          results.push({ ...item, error: error instanceof Error ? error.message : "Resize failed." });
        }
      }
      setItems(previous => previous.map(item => results.find(result => result.id === item.id) ?? item));
      const successes = results.filter(item => item.output).length;
      setNotice(successes + " of " + items.length + " images resized. Original files remain unchanged.");
    } finally { setBusy(false); }
  }

  function download(item: ResizeItem) {
    if (!item.output || !item.outputUrl || !item.outputName) return;
    const link = document.createElement("a"); link.href = item.outputUrl; link.download = item.outputName; link.click();
  }
  async function downloadZip() {
    if (!completed.length) return;
    const zip = new JSZip();
    completed.forEach(item => { if (item.output && item.outputName) zip.file(item.outputName, item.output); });
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "cleanexif-resized-images.zip"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function removeItem(id: string) {
    const item = items.find(entry => entry.id === id);
    if (item) { URL.revokeObjectURL(item.url); if (item.outputUrl) URL.revokeObjectURL(item.outputUrl); }
    setItems(previous => previous.filter(entry => entry.id !== id));
  }
  function onDrop(event: DragEvent<HTMLDivElement>) { event.preventDefault(); setDragging(false); void addFiles(event.dataTransfer.files); }

  return <div className="app-shell image-resizer-page">
    <SiteHeader />
    <main>
      <section className="ir-hero"><div className="container">
        <div className="ir-breadcrumb"><a href="/">Home</a><span>›</span><a href="/tools-guide">All tools</a><span>›</span><b>Image Resizer</b></div>
        <div className="ir-heading"><span><Maximize2 size={25}/></span><h1>Resize Images Online</h1><p>Change image dimensions in pixels for websites, social media, forms and documents. Resize privately in your browser.</p></div>
      </div></section>
      <section className="container ir-workspace">
        <div className="ir-main">
          <div className={"ir-upload" + (dragging ? " is-dragging" : "")} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
            <UploadCloud size={34}/><b>Drop images here</b><span>or choose files from your device</span>
            <button type="button" className="button button-primary" onClick={() => inputRef.current?.click()}>Choose images</button>
            <small>Image files · Up to {maxFileMB} MB each · {maxImages} per batch</small>
            <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(event: ChangeEvent<HTMLInputElement>) => void addFiles(event.target.files ?? [])}/>
          </div>
          {items.length > 0 && <div className="ir-file-list"><div className="ir-list-head"><b>{items.length} selected images</b><button type="button" onClick={() => { items.forEach(item => { URL.revokeObjectURL(item.url); if (item.outputUrl) URL.revokeObjectURL(item.outputUrl); }); setItems([]); }}>Clear all</button></div>
            {items.map(item => <article className="ir-file" key={item.id}><img src={item.url} alt={item.file.name}/><div><b>{item.file.name}</b><small>{item.width} × {item.height} px · {formatBytes(item.file.size)}</small>{item.error && <small className="ir-error">{item.error}</small>}</div><button type="button" aria-label={"Remove " + item.file.name} onClick={() => removeItem(item.id)}><X size={17}/></button></article>)}
          </div>}
          <div className="ir-privacy"><ShieldCheck size={19}/><p><b>Private by design.</b> Your images are decoded and resized on your device. CleanExif does not upload selected media for processing.</p></div>
        </div>
        <aside className="ir-settings">
          <div className="ir-settings-title"><div><Maximize2 size={19}/><b>Resize settings</b></div><span>Current plan · {limits.name}</span></div>
          <div className="ir-dimensions"><label>Width (px)<input type="number" min="1" max="12000" value={width} onChange={event => updateWidth(event.target.value)} disabled={busy}/></label><label>Height (px)<input type="number" min="1" max="12000" value={height} onChange={event => updateHeight(event.target.value)} disabled={busy}/></label></div>
          <label className="ir-check"><input type="checkbox" checked={keepRatio} onChange={event => setKeepRatio(event.target.checked)} disabled={busy}/> Keep aspect ratio</label>
          <label className="ir-field">Output format<select value={format} onChange={event => setFormat(event.target.value as Format)} disabled={busy}><option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option></select></label>
          <label className="ir-field">Quality <b>{quality}%</b><input type="range" min="40" max="100" value={quality} onChange={event => setQuality(Number(event.target.value))} disabled={busy || format === "image/png"}/><small>Quality applies to WebP and JPEG. PNG export is lossless.</small></label>
          <div className="ir-plan"><LockKeyhole size={16}/><span>Up to {maxFileMB} MB per image · {maxImages} images per batch · {limits.totalMB} MB total</span></div>
          <button type="button" className="button button-primary ir-action" onClick={() => void resizeImages()} disabled={busy || loading || !items.length}>{busy ? "Resizing…" : isLocked ? "Daily allowance used" : "Resize images"}</button>
          {!email && dailyUsage?.remaining === 0 && <a className="ir-signin" href="/plans">Guest limit reached · Create a free account <ArrowRight size={14}/></a>}
          {dailyUsage && <div className="ir-usage"><b>{dailyUsage.remaining} / {dailyUsage.limit} optimization credits left</b><small>Shared with Image Size Reducer</small></div>}
          {isLocked && <small className="ir-error">Allowance resets in {resetCountdown}.</small>}
          {notice && <p className="ir-notice" role="status">{notice}</p>}
          {completed.length > 0 && <button type="button" className="button button-outline ir-action" onClick={() => void downloadZip()}><Download size={16}/> Download resized batch</button>}
        </aside>
      </section>
      {completed.length > 0 && <section className="container ir-results"><div className="ir-section-title"><span className="eyebrow">YOUR RESULTS</span><h2>Resized images</h2><p>Compare the original dimensions and output size before downloading.</p></div>
        <div className="ir-result-grid">{completed.map(item => <article className="ir-result" key={item.id}><div className="ir-result-images"><img src={item.url} alt={"Original " + item.file.name}/><img src={item.outputUrl} alt={"Resized " + item.file.name}/></div><div className="ir-result-info"><b>{item.file.name}</b><span>{item.width} × {item.height} px → {item.outputName?.match(/-(\d+x\d+)\./)?.[1]?.replace("x", " × ") ?? "Resized"} px</span><small>{formatBytes(item.file.size)} → {item.output ? formatBytes(item.output.size) : ""}</small><button type="button" className="button button-outline" onClick={() => download(item)}><Download size={15}/> Download</button></div></article>)}</div>
      </section>}
      <section className="container ir-explainer"><div><span className="eyebrow">HOW IT WORKS</span><h2>Resize in three steps</h2><p>Choose your images, set the dimensions you need and download a new copy. The source image is never overwritten.</p></div><ol><li><b>1. Select images</b><span>Choose one or more supported images.</span></li><li><b>2. Set dimensions</b><span>Enter a width and height in pixels. Keep the aspect ratio to avoid stretching.</span></li><li><b>3. Export copies</b><span>Choose WebP, JPEG or PNG and download your resized results.</span></li></ol></section>
      <section className="container ir-related"><h2>More CleanExif tools</h2><a href="/image-size-reducer"><ImageIcon size={16}/> Image Size Reducer</a><a href="/converter"><ImageIcon size={16}/> Image Converter</a><a href="/metadata-cleaner"><ShieldCheck size={16}/> Metadata Cleaner</a></section>
    </main>
    <SiteFooter/>
  </div>;
}
