import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownUp, ArrowRight, CheckCircle2, ChevronDown, CircleAlert, Download,
  FileImage, FileVideo, Gauge, Image as ImageIcon, LoaderCircle, LockKeyhole,
  Search, ShieldCheck, UploadCloud, Video, X
} from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import ToolPageDetails from "./ToolPageDetails";
import { usePlanAccess } from "./planAccess";
import "./converter.css";
import "./mobile-first.css";

type MediaMode = "image" | "video";
type PickerSide = "from" | "to";
type FormatOption = {
  id: string;
  label: string;
  ext: string;
  input: boolean;
  output: boolean;
  note?: string;
};

const IMAGE_FORMATS: FormatOption[] = [
  { id: "jpg", label: "JPG / JPEG", ext: "jpg", input: true, output: true },
  { id: "png", label: "PNG", ext: "png", input: true, output: true },
  { id: "webp", label: "WEBP", ext: "webp", input: true, output: true },
  { id: "avif", label: "AVIF", ext: "avif", input: true, output: true, note: "Browser-dependent export" },
  { id: "gif", label: "GIF", ext: "gif", input: true, output: false, note: "First frame only" },
  { id: "svg", label: "SVG", ext: "svg", input: true, output: false, note: "Raster export only" },
  { id: "heic", label: "HEIC / HEIF", ext: "heic", input: true, output: false, note: "Browser-dependent input" },
  { id: "tiff", label: "TIFF / TIF", ext: "tiff", input: false, output: false },
  { id: "bmp", label: "BMP", ext: "bmp", input: true, output: false },
  { id: "ico", label: "ICO", ext: "ico", input: true, output: false },
  { id: "apng", label: "APNG", ext: "apng", input: true, output: false, note: "First frame only" },
  { id: "jxl", label: "JPEG XL (JXL)", ext: "jxl", input: false, output: false },
  { id: "jp2", label: "JPEG 2000 (JP2)", ext: "jp2", input: false, output: false },
  { id: "j2k", label: "JPEG 2000 (J2K)", ext: "j2k", input: false, output: false },
  { id: "jpf", label: "JPEG 2000 (JPF)", ext: "jpf", input: false, output: false },
  { id: "jpx", label: "JPEG 2000 (JPX)", ext: "jpx", input: false, output: false },
  { id: "psd", label: "PSD", ext: "psd", input: false, output: false },
  { id: "psb", label: "PSB", ext: "psb", input: false, output: false },
  { id: "eps", label: "EPS", ext: "eps", input: false, output: false },
  { id: "ps", label: "PostScript (PS)", ext: "ps", input: false, output: false },
  { id: "tga", label: "TGA", ext: "tga", input: false, output: false },
  { id: "dds", label: "DDS", ext: "dds", input: false, output: false },
  { id: "pcx", label: "PCX", ext: "pcx", input: false, output: false },
  { id: "pnm", label: "PNM", ext: "pnm", input: false, output: false },
  { id: "ppm", label: "PPM", ext: "ppm", input: false, output: false },
  { id: "pgm", label: "PGM", ext: "pgm", input: false, output: false },
  { id: "pbm", label: "PBM", ext: "pbm", input: false, output: false },
  { id: "wbmp", label: "WBMP", ext: "wbmp", input: false, output: false },
  { id: "xbm", label: "XBM", ext: "xbm", input: false, output: false },
  { id: "xpm", label: "XPM", ext: "xpm", input: false, output: false },
  { id: "raw", label: "Camera RAW", ext: "dng", input: false, output: false, note: "DNG, 3FR, ARW, CR2, CR3, CRW, DCR, ERF, IIQ, K25, KDC, MEF, MOS, MRW, NRW, ORF, PEF, RAF, RAW, RW2, SR2, SRF, X3F" }
];

const VIDEO_FORMATS: FormatOption[] = [
  { id: "mp4", label: "MP4", ext: "mp4", input: true, output: true },
  { id: "mov", label: "MOV", ext: "mov", input: true, output: true },
  { id: "webm", label: "WEBM", ext: "webm", input: true, output: true },
  { id: "mkv", label: "MKV", ext: "mkv", input: true, output: true },
  { id: "ogv", label: "OGV", ext: "ogv", input: true, output: true },
  { id: "avi", label: "AVI", ext: "avi", input: true, output: false },
  { id: "m4v", label: "M4V", ext: "m4v", input: true, output: false },
  { id: "mpeg", label: "MPEG", ext: "mpeg", input: true, output: false },
  { id: "3gp", label: "3GP", ext: "3gp", input: true, output: false },
  { id: "mts", label: "MTS", ext: "mts", input: true, output: false },
  { id: "ts", label: "MPEG-TS", ext: "ts", input: true, output: false },
  { id: "m2ts", label: "M2TS", ext: "m2ts", input: true, output: false },
  { id: "flv", label: "FLV", ext: "flv", input: true, output: false },
  { id: "wmv", label: "WMV", ext: "wmv", input: true, output: false },
  { id: "vob", label: "VOB", ext: "vob", input: true, output: false },
  { id: "mxf", label: "MXF", ext: "mxf", input: true, output: false },
  { id: "gif", label: "GIF", ext: "gif", input: false, output: true, note: "Animated image · no audio" },
  { id: "3g2", label: "3G2", ext: "3g2", input: false, output: false },
  { id: "asf", label: "ASF", ext: "asf", input: false, output: false },
  { id: "dv", label: "DV", ext: "dv", input: false, output: false },
  { id: "f4v", label: "F4V", ext: "f4v", input: false, output: false },
  { id: "m2v", label: "M2V", ext: "m2v", input: false, output: false },
  { id: "mpg", label: "MPG", ext: "mpg", input: false, output: false },
  { id: "mpe", label: "MPE", ext: "mpe", input: false, output: false },
  { id: "mpeg1", label: "MPEG-1", ext: "mpeg", input: false, output: false },
  { id: "mpeg2", label: "MPEG-2", ext: "mpeg", input: false, output: false },
  { id: "rm", label: "RealMedia (RM)", ext: "rm", input: false, output: false },
  { id: "rmvb", label: "RealMedia (RMVB)", ext: "rmvb", input: false, output: false },
  { id: "swf", label: "SWF", ext: "swf", input: false, output: false },
  { id: "vro", label: "VRO", ext: "vro", input: false, output: false },
  { id: "yuv", label: "YUV", ext: "yuv", input: false, output: false },
  { id: "nut", label: "NUT", ext: "nut", input: false, output: false },
  { id: "ogm", label: "OGM", ext: "ogm", input: false, output: false },
  { id: "wtv", label: "WTV", ext: "wtv", input: false, output: false },
  { id: "amv", label: "AMV", ext: "amv", input: false, output: false }
];

const imageDefaultTarget = "png";
const videoDefaultTarget = "webm";
const imageInputAccept = ".jpg,.jpeg,.jfif,.jpe,.jif,.png,.webp,.avif,.gif,.svg,.heic,.heif,.bmp,.ico,.apng";
const videoInputAccept = ".mp4,.mov,.webm,.mkv,.ogv,.avi,.m4v,.mpeg,.mpg,.3gp,.mts,.ts,.m2ts,.flv,.wmv,.vob,.mxf";
const extensionToImageId: Record<string, string> = {
  jpg: "jpg", jpeg: "jpg", jfif: "jpg", jpe: "jpg", jif: "jpg", png: "png", webp: "webp", avif: "avif", gif: "gif",
  svg: "svg", heic: "heic", heif: "heic", bmp: "bmp", ico: "ico", apng: "apng"
};
const extensionToVideoId: Record<string, string> = {
  mp4: "mp4", mov: "mov", webm: "webm", mkv: "mkv", ogv: "ogv", avi: "avi",
  m4v: "m4v", mpeg: "mpeg", mpg: "mpeg", "3gp": "3gp", mts: "mts", ts: "ts",
  m2ts: "m2ts", flv: "flv", wmv: "wmv", vob: "vob", mxf: "mxf"
};

const bytesLabel = (bytes: number) => bytes < 1024 * 1024
  ? (bytes / 1024).toFixed(0) + " KB"
  : (bytes / (1024 * 1024)).toFixed(2) + " MB";
const fileLimitLabel = (mb: number) => mb >= 1024 && mb % 1024 === 0 ? (mb / 1024) + " GB" : mb + " MB";

const fileStem = (name: string) => name.replace(/\.[^.]+$/, "") || "converted-file";

const elapsedLabel = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(remainingSeconds).padStart(2, "0");
};

function getVideoProgressStep(stage: string, completed = false): number {
  if (completed) return 4;
  const normalizedStage = stage.toLowerCase();
  if (/complete|finished/.test(normalizedStage)) return 4;
  if (/finaliz|checking/.test(normalizedStage)) return 3;
  // Match encoding before engine: native WebM stage text includes "video engine".
  if (/encod|convert/.test(normalizedStage)) return 2;
  if (/prepar|data|writing/.test(normalizedStage)) return 1;
  if (/engine|download|initializ/.test(normalizedStage)) return 0;
  return 0;
}

function getVideoErrorMessage(error: unknown, logs: string[]): string {
  let message = "";
  if (error instanceof Error) message = error.message;
  else if (typeof error === "string") message = error;
  else if (error && typeof error === "object" && "message" in error &&
    typeof (error as { message?: unknown }).message === "string") {
    message = (error as { message: string }).message;
  }

  const diagnostic = [...logs].reverse().find(line =>
    /error|failed|unknown encoder|unknown decoder|not found|invalid data|unsupported|out of memory|memory access/i.test(line)
  );
  if ((!message || message === "[object Object]" || message === "Conversion failed. Please try another file.") && diagnostic) {
    message = diagnostic;
  } else if (diagnostic && !message.includes(diagnostic)) {
    message = message ? message + " — " + diagnostic : diagnostic;
  }

  if (/out of memory|memory access out of bounds|allocation failed|cannot enlarge memory/i.test(message)) {
    return "This video exceeded the memory available to the browser. Try a shorter video or a lower-resolution copy.";
  }
  if (/unknown encoder.*libvpx|encoder .*libvpx.*not found/i.test(message)) {
    return "This browser's video engine does not include the WebM encoder. Try MP4 output.";
  }
  if (/unknown encoder.*libtheora|encoder .*libtheora.*not found/i.test(message)) {
    return "This browser's video engine does not include the OGV/Theora encoder. Try WebM or MP4 output.";
  }
  if (/unknown decoder|decoder .*not found/i.test(message)) {
    return "The selected video uses a codec that this browser engine cannot decode. Try exporting the source video as H.264 MP4 first.";
  }
  if (/function signature mismatch|cannot read properties of undefined.*startsWith|worker.*sent an error|runtimeerror/i.test(message)) {
    return "The browser video worker stopped unexpectedly. CleanExif has reset the video engine; please retry this conversion. If it repeats, try MP4 output or a fresh browser tab.";
  }
  if (!message) message = "The video engine stopped without returning an error detail.";
  return "Video conversion failed: " + message.replace(/\s+/g, " ").slice(0, 260);
}

function detectFormat(file: File, mode: MediaMode): string | null {
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  if (mode === "image") {
    if (file.type === "image/jpeg" && !extensionToImageId[extension]) return "jpg";
    return extensionToImageId[extension] ?? null;
  }
  return extensionToVideoId[extension] ?? null;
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

async function canvasSupportsAvif(): Promise<boolean> {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob?.type === "image/avif"), "image/avif");
  });
}

async function convertImage(file: File, target: FormatOption, quality: number): Promise<Blob> {
  if (!target.output || !["jpg", "jpeg", "png", "webp", "avif"].includes(target.id)) {
    throw new Error("This image export format is not available yet.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image type is not supported by the current browser. Try a JPG, PNG or WebP file.");
  }

  try {
    if (bitmap.width * bitmap.height > 40_000_000) {
      throw new Error("This image is larger than the 40-megapixel browser processing limit.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const mime = target.id === "jpg" || target.id === "jpeg" ? "image/jpeg"
      : target.id === "avif" ? "image/avif"
      : target.id === "webp" ? "image/webp" : "image/png";
    const context = canvas.getContext("2d", { alpha: mime !== "image/jpeg" });
    if (!context) throw new Error("Your browser could not prepare this image.");

    if (mime === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        result => result ? resolve(result) : reject(new Error("The browser could not export this image.")),
        mime,
        quality / 100
      );
    });
    if (blob.type !== mime) {
      throw new Error(target.label + " export is not supported by this browser. Choose JPG, PNG or WebP.");
    }
    return blob;
  } finally {
    bitmap.close();
  }
}

type FFmpegClient = import("@ffmpeg/ffmpeg").FFmpeg;
type FFmpegUtilities = {
  fetchFile: (input: File | Blob) => Promise<Uint8Array>;
};
type EngineAssetTransfer = (label: string, loadedBytes: number, totalBytes: number | null) => void;
type EngineLoadProgress = (progress: number | null, detail: string) => void;

class EngineAssetDownloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineAssetDownloadError";
  }
}

type VideoEngineMode = "multi-threaded" | "single-threaded";
type VideoEngineResult = {
  engine: FFmpegClient;
  utilities: FFmpegUtilities;
  mode: VideoEngineMode;
  assetUrls: string[];
};

async function fetchEngineAsset(
  url: string,
  mimeType: string,
  label: string,
  onProgress: EngineAssetTransfer,
  signal: AbortSignal
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, { mode: "cors", cache: "force-cache", signal });
  } catch (error) {
    if (signal.aborted) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    throw new EngineAssetDownloadError("Could not download " + label + ": " + reason);
  }
  if (!response.ok) {
    throw new EngineAssetDownloadError("Could not download " + label + " (HTTP " + response.status + ").");
  }

  const lengthHeader = Number(response.headers.get("content-length"));
  const totalBytes = Number.isFinite(lengthHeader) && lengthHeader > 0 ? lengthHeader : null;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    onProgress(label, buffer.byteLength, totalBytes ?? buffer.byteLength);
    return URL.createObjectURL(new Blob([buffer], { type: mimeType }));
  }

  const reader = response.body.getReader();
  const chunks: ArrayBuffer[] = [];
  let loadedBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = new Uint8Array(value.byteLength);
      chunk.set(value);
      chunks.push(chunk.buffer);
      loadedBytes += value.byteLength;
      onProgress(label, loadedBytes, totalBytes);
    }
  } finally {
    reader.releaseLock();
  }

  return URL.createObjectURL(new Blob(chunks, { type: mimeType }));
}

async function withTimeout<T>(task: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeoutId: number | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<T>((_resolve, reject) => {
        timeoutId = window.setTimeout(
          () => reject(new Error(label + " timed out after " + Math.round(timeoutMs / 1000) + " seconds.")),
          timeoutMs
        );
      })
    ]);
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  }
}

type NativeVideoElement = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

function canUseNativeWebM(): boolean {
  if (typeof MediaRecorder === "undefined") return false;
  const prototype = HTMLVideoElement.prototype as NativeVideoElement;
  const canCapture = typeof prototype.captureStream === "function" ||
    typeof prototype.mozCaptureStream === "function";
  if (!canCapture) return false;
  try {
    return MediaRecorder.isTypeSupported("video/webm;codecs=vp8");
  } catch {
    return false;
  }
}

async function convertVideoWithNativeWebM(
  file: File,
  quality: number,
  onProgress?: (progress: number) => void,
  onStage?: (stage: string) => void
): Promise<Blob> {
  const video = document.createElement("video") as NativeVideoElement;
  const capture = video.captureStream ?? video.mozCaptureStream;
  if (!capture || typeof MediaRecorder === "undefined") {
    throw new Error("This browser does not support native WebM recording.");
  }

  const objectUrl = URL.createObjectURL(file);
  const resources: { stream?: MediaStream; recorder?: MediaRecorder } = {};
  let settled = false;
  const chunks: Blob[] = [];

  onStage?.("Preparing browser WebM encoder");
  video.preload = "auto";
  video.playsInline = true;
  video.muted = true;
  video.src = objectUrl;

  try {
    const result = await new Promise<Blob>((resolve, reject) => {
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        reject(error);
      };

      video.addEventListener("error", () => {
        fail(new Error("This browser could not decode the selected video for native WebM conversion."));
      }, { once: true });

      video.addEventListener("loadedmetadata", () => {
        if (settled) return;
        try {
          const capturedStream = capture.call(video);
          resources.stream = capturedStream;
          const hasAudio = capturedStream.getAudioTracks().length > 0;
          const mimeCandidates = hasAudio
            ? ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"]
            : ["video/webm;codecs=vp8", "video/webm"];
          const mimeType = mimeCandidates.find(type => {
            try { return MediaRecorder.isTypeSupported(type); } catch { return false; }
          });
          if (!mimeType) {
            fail(new Error("This browser does not provide a supported WebM encoder."));
            return;
          }

          const duration = Number.isFinite(video.duration) && video.duration > 0
            ? video.duration
            : 0;
          const sourceBitrate = duration > 0 ? (file.size * 8) / duration : 6_000_000;
          const qualityFactor = 0.45 + (Math.max(0, Math.min(100, quality)) / 100) * 0.55;
          const videoBitsPerSecond = Math.max(
            1_000_000,
            Math.min(18_000_000, Math.round(sourceBitrate * qualityFactor))
          );
          const activeRecorder = new MediaRecorder(capturedStream, {
            mimeType,
            videoBitsPerSecond,
            ...(hasAudio ? { audioBitsPerSecond: 128_000 } : {})
          });

          resources.recorder = activeRecorder;
          activeRecorder.addEventListener("dataavailable", event => {
            if (event.data.size > 0) chunks.push(event.data);
          });
          activeRecorder.addEventListener("error", () => {
            fail(new Error("The browser's native WebM encoder stopped unexpectedly."));
          }, { once: true });
          activeRecorder.addEventListener("stop", () => {
            if (settled) return;
            settled = true;
            const blob = new Blob(chunks, { type: activeRecorder.mimeType || mimeType });
            if (blob.size === 0) {
              reject(new Error("The browser finished WebM recording without producing an output file."));
              return;
            }
            onProgress?.(1);
            onStage?.("Finalizing WebM output");
            resolve(blob);
          }, { once: true });

          video.addEventListener("timeupdate", () => {
            if (duration > 0) onProgress?.(Math.min(0.99, video.currentTime / duration));
          });
          video.addEventListener("ended", () => {
            if (resources.recorder?.state === "recording") resources.recorder.stop();
          }, { once: true });

          // Finalize one complete WebM container on stop. A 500 ms timeslice can
          // leave fragmented output with unknown duration and delayed audio start
          // in Chromium; a single final blob also avoids repeated chunk flushes.
          activeRecorder.start();
          onStage?.("Encoding WebM with your browser's native video engine");
        } catch (error) {
          fail(error instanceof Error ? error : new Error(String(error)));
        }
      }, { once: true });

      // Start playback in the original user gesture before awaiting metadata.
      // The recorder is created synchronously from loadedmetadata before playback frames advance.
      void video.play().catch(error => {
        fail(new Error("Browser playback was blocked before WebM recording could start: " +
          (error instanceof Error ? error.message : String(error))));
      });
    });

    return result;
  } finally {
    if (resources.recorder?.state === "recording") {
      try { resources.recorder.stop(); } catch { /* already stopping */ }
    }
    video.pause();
    resources.stream?.getTracks().forEach(track => track.stop());
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

async function createVideoEngine(
  onStage?: (stage: string) => void,
  onEngineProgress?: EngineLoadProgress
): Promise<VideoEngineResult> {
  const [{ FFmpeg }, utilities] = await Promise.all([
    import("@ffmpeg/ffmpeg"),
    import("@ffmpeg/util")
  ]);
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const canUseMultiThread = window.crossOriginIsolated === true &&
    typeof SharedArrayBuffer !== "undefined" &&
    navigator.hardwareConcurrency >= 4 &&
    (deviceMemory === undefined || deviceMemory >= 4);

  const loadCore = async (multiThreaded: boolean): Promise<VideoEngineResult> => {
    const engine = new FFmpeg();
    const packageName = multiThreaded ? "@ffmpeg/core-mt" : "@ffmpeg/core";
    const baseURL = "https://cdn.jsdelivr.net/npm/" + packageName + "@0.12.10/dist/esm";
    const assets = [
      { file: "ffmpeg-core.js", mimeType: "text/javascript", label: "FFmpeg loader" },
      { file: "ffmpeg-core.wasm", mimeType: "application/wasm", label: "WebAssembly core" },
      ...(multiThreaded
        ? [{ file: "ffmpeg-core.worker.js", mimeType: "text/javascript", label: "Thread worker" }]
        : [])
    ];
    const assetUrls: string[] = [];
    const downloadController = new AbortController();
    let downloadTimedOut = false;
    const downloadTimeout = window.setTimeout(() => {
      downloadTimedOut = true;
      downloadController.abort();
    }, 90_000);

    try {
      const transfers = new Map<string, { loaded: number; total: number | null }>();
      const downloads = assets.map(async asset => {
        const objectUrl = await fetchEngineAsset(
          baseURL + "/" + asset.file,
          asset.mimeType,
          asset.label,
          (label, loaded, total) => {
            transfers.set(label, { loaded, total });
            const values = [...transfers.values()];
            const totalsKnown = values.length === assets.length && values.every(item => item.total !== null);
            const totalLoaded = values.reduce((sum, item) => sum + item.loaded, 0);
            const totalSize = totalsKnown
              ? values.reduce((sum, item) => sum + (item.total ?? 0), 0)
              : 0;
            const percentage = totalsKnown && totalSize > 0
              ? Math.min(1, totalLoaded / totalSize)
              : null;
            const detail = label + " · " + bytesLabel(loaded) +
              (total === null ? " downloaded" : " / " + bytesLabel(total));
            onEngineProgress?.(percentage, detail);
          },
          downloadController.signal
        );
        assetUrls.push(objectUrl);
        return objectUrl;
      });

      let downloadedUrls: string[];
      try {
        downloadedUrls = await Promise.all(downloads);
      } catch (error) {
        downloadController.abort();
        await Promise.allSettled(downloads);
        throw error;
      } finally {
        window.clearTimeout(downloadTimeout);
      }

      const [coreURL, wasmURL, workerURL] = downloadedUrls;
      onStage?.(multiThreaded
        ? "Initializing accelerated multi-thread video engine"
        : "Initializing compatibility video engine");
      onEngineProgress?.(null, "Starting the FFmpeg worker and WebAssembly runtime");

      await withTimeout(
        engine.load({ coreURL, wasmURL, ...(workerURL ? { workerURL } : {}) }),
        multiThreaded ? 35_000 : 45_000,
        multiThreaded ? "Accelerated engine startup" : "Compatibility engine startup"
      );

      return {
        engine,
        utilities,
        mode: multiThreaded ? "multi-threaded" : "single-threaded",
        assetUrls
      };
    } catch (error) {
      window.clearTimeout(downloadTimeout);
      downloadController.abort();
      engine.terminate();
      assetUrls.forEach(url => URL.revokeObjectURL(url));
      if (downloadTimedOut) {
        throw new Error("FFmpeg engine files did not finish downloading within 90 seconds. Check your connection and try again.");
      }
      throw error;
    }
  };

  if (canUseMultiThread) {
    onStage?.("Downloading accelerated multi-thread video engine");
    onEngineProgress?.(null, "Downloading the accelerated engine files");
    try {
      return await loadCore(true);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The accelerated worker could not start.";
      if (error instanceof EngineAssetDownloadError) throw error;
      onStage?.("Accelerated engine unavailable; switching to compatibility mode");
      onEngineProgress?.(null, "Fallback: " + reason);
    }
  }

  onStage?.("Downloading compatibility video engine");
  onEngineProgress?.(null, "Loading the single-thread fallback for this browser");
  return loadCore(false);
}

async function convertVideo(
  engine: FFmpegClient,
  fetchFile: FFmpegUtilities["fetchFile"],
  file: File,
  target: FormatOption,
  quality: number,
  multiThreaded: boolean,
  onProgress?: (progress: number) => void,
  onStage?: (stage: string) => void
): Promise<Blob> {
  const extension = file.name.toLowerCase().split(".").pop() || "mp4";
  const inputName = "cleanexif-input." + extension.replace(/[^a-z0-9]/g, "");
  const outputName = "cleanexif-output." + target.ext;
  const outputMime: Record<string, string> = {
    mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
    mkv: "video/x-matroska", ogv: "video/ogg", gif: "image/gif"
  };

  try {
    onStage?.("Preparing video data");
    await engine.writeFile(inputName, await fetchFile(file));
    const args = ["-i", inputName, "-map", "0:v:0", "-map_metadata", "-1", "-map_chapters", "-1"];
    const crf = String(Math.max(27, Math.min(35, Math.round(42 - quality * 0.15))));

    if (target.id === "gif") {
      args.push("-an", "-vf", "fps=12,scale=720:-1:flags=lanczos", outputName);
    } else if (target.id === "webm") {
      const webmCrf = String(Math.max(32, Math.min(45, 48 - Math.round(quality * 0.16))));
      args.push("-map", "0:a?", "-c:v", "libvpx", "-deadline", "realtime", "-quality", "realtime",
        "-cpu-used", "8", "-threads", multiThreaded ? "4" : "1",
        ...(multiThreaded ? ["-row-mt", "1"] : []),
        "-crf", webmCrf, "-b:v", "0", "-lag-in-frames", "0",
        "-c:a", "libopus", "-b:a", "96k", outputName);
    } else if (target.id === "ogv") {
      const theoraQuality = String(Math.max(3, Math.min(6, Math.round(quality / 18))));
      args.push("-map", "0:a?", "-c:v", "libtheora", "-q:v", theoraQuality,
        "-c:a", "libvorbis", "-q:a", "3", outputName);
    } else {
      args.push("-map", "0:a?", "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency",
        // libx264 in the current FFmpeg WASM multi-thread core crashes when its
        // encoder thread count is explicitly set above 1 (function signature mismatch).
        // Keep H.264 encoding stable; the MT core remains available for decoding/workers.
        "-crf", crf, "-threads", "1",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k");
      if (target.id === "mp4") args.push("-movflags", "+faststart");
      args.push(outputName);
    }

    onStage?.("Encoding " + target.label + " video in WebAssembly");
    const exitCode = await engine.exec(args);
    if (exitCode !== 0) throw new Error("The video engine could not convert this file or its codec.");
    onProgress?.(0.99);
    onStage?.("Finalizing converted video");
    const data = await engine.readFile(outputName);
    if (!(data instanceof Uint8Array) || data.length === 0) {
      throw new Error("The conversion finished without a readable output file.");
    }
    const outputBuffer = new ArrayBuffer(data.byteLength);
    new Uint8Array(outputBuffer).set(data);
    const result = new Blob([outputBuffer], { type: outputMime[target.id] ?? "application/octet-stream" });
    onProgress?.(1);
    return result;
  } finally {
    await engine.deleteFile(inputName).catch(() => undefined);
    await engine.deleteFile(outputName).catch(() => undefined);
  }
}

export default function ConverterPage() {
  const { limits, email, loading: planLoading, dailyUsage, consumeImage, isLocked, resetCountdown } = usePlanAccess("converter");
  const [mode, setMode] = useState<MediaMode>("image");
  const [fromId, setFromId] = useState("jpg");
  const [toId, setToId] = useState(imageDefaultTarget);
  const [swapReversed, setSwapReversed] = useState(false);
  const [swapAnimationKey, setSwapAnimationKey] = useState(0);
  const [pickerSide, setPickerSide] = useState<PickerSide | null>(null);
  const [pickerCategory, setPickerCategory] = useState<MediaMode>("image");
  const [formatSearch, setFormatSearch] = useState("");
  const [quality, setQuality] = useState(86);
  const [avifSupported, setAvifSupported] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [output, setOutput] = useState<Blob | null>(null);
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState<"info" | "success" | "error">("info");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [engineLoading, setEngineLoading] = useState(false);
  const [stage, setStage] = useState("");
  const [videoEngineMode, setVideoEngineMode] = useState<VideoEngineMode | null>(null);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [engineLoadProgress, setEngineLoadProgress] = useState<number | null>(null);
  const [engineLoadDetail, setEngineLoadDetail] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const videoStartedAtRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<FFmpegClient | null>(null);
  const engineAssetUrlsRef = useRef<string[]>([]);
  const utilitiesRef = useRef<FFmpegUtilities | null>(null);
  const engineModeRef = useRef<VideoEngineMode>("single-threaded");
  const lastFFmpegLogsRef = useRef<string[]>([]);
  const outputUrl = useMemo(() => output ? URL.createObjectURL(output) : "", [output]);
  useEffect(() => {
    if (!file) return;
    const frame = window.requestAnimationFrame(() => document.getElementById("converter-upload-card")?.scrollIntoView({ behavior: "smooth", block: "center" }));
    return () => window.cancelAnimationFrame(frame);
  }, [file]);
  const formats = mode === "image" ? IMAGE_FORMATS : VIDEO_FORMATS;
  const selectedFrom = formats.find(item => item.id === fromId) ?? formats[0];
  const selectedTo = formats.find(item => item.id === toId) ?? formats.find(item => item.output) ?? formats[1];
  const sameFormatSelected = Boolean(file && selectedFrom.id === selectedTo.id);
  const canConvert = Boolean(file && selectedTo.output && !sameFormatSelected && !isLocked && !planLoading && !busy && email && dailyUsage && dailyUsage.remaining > 0);
  const activeFileLimitMB = mode === "image" ? limits.maxImageFileMB : limits.maxVideoFileMB;
  const fileLimitBytes = activeFileLimitMB * 1024 * 1024;
  const allowanceUsedPercent = dailyUsage && dailyUsage.limit > 0
    ? Math.min(100, Math.max(0, dailyUsage.used / dailyUsage.limit * 100))
    : 0;
  const normalizedVideoStage = stage.toLowerCase();
  const isVideoComplete = mode === "video" && !busy && Boolean(output);
  const currentVideoStep = getVideoProgressStep(stage, isVideoComplete);
  const isDownloadingEngine = mode === "video" && normalizedVideoStage.includes("downloading");
  const displayedVideoProgress = isDownloadingEngine ? engineLoadProgress : videoProgress;
  const displayedVideoProgressLabel = isVideoComplete ? "100% complete" : isDownloadingEngine
    ? engineLoadProgress === null ? "Working" : Math.round(engineLoadProgress * 100) + "% loaded"
    : videoProgress === null ? "Working" : "Approx. " + Math.round(videoProgress * 100) + "%";

  useEffect(() => {
    void canvasSupportsAvif().then(setAvifSupported).catch(() => setAvifSupported(false));
    document.title = "Image & Video Converter | CleanExif";
    const description = "Convert common image and video formats locally in your browser. No media uploads to CleanExif.";
    let meta = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = description;
    return () => {
      if (engineRef.current) engineRef.current.terminate();
      engineAssetUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
      engineAssetUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!pickerSide) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerSide(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [pickerSide]);

  useEffect(() => {
    if (!busy || mode !== "video" || videoStartedAtRef.current === null) return;
    const updateElapsed = () => {
      const startedAt = videoStartedAtRef.current;
      if (startedAt !== null) setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    };
    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(interval);
  }, [busy, mode]);

  useEffect(() => {
    if (!notice || busy) return;
    const timeout = window.setTimeout(() => setNotice(""), 7000);
    return () => window.clearTimeout(timeout);
  }, [notice, busy]);

  useEffect(() => () => {
    if (outputUrl) URL.revokeObjectURL(outputUrl);
  }, [outputUrl]);

  const setMessage = (message: string, type: "info" | "success" | "error" = "info") => {
    setNotice(message);
    setNoticeType(type);
  };

  const changeMode = (nextMode: MediaMode) => {
    setMode(nextMode);
    setFile(null);
    setOutput(null);
    setNotice("");
    setPickerCategory(nextMode);
    if (nextMode === "image") {
      setFromId("jpg");
      setToId(imageDefaultTarget);
    } else {
      setFromId("mp4");
      setToId(canUseNativeWebM() ? videoDefaultTarget : "mov");
    }
  };

  const chooseFile = (nextFile: File) => {
    if (planLoading) { setMessage("Checking your account plan. Please try again in a moment.", "info"); return; }
    setOutput(null);
    const detected = detectFormat(nextFile, mode);
    const currentFormats = mode === "image" ? IMAGE_FORMATS : VIDEO_FORMATS;
    const source = currentFormats.find(item => item.id === detected);
    if (!source || !source.input) {
      setFile(null);
      setMessage("This file format is listed for future support and cannot be decoded by the current converter yet.", "error");
      return;
    }
    if (nextFile.size > fileLimitBytes) {
      setFile(null);
      setMessage("This file is larger than your " + fileLimitLabel(activeFileLimitMB) + " " + mode + " file limit on the " + limits.name + " plan.", "error");
      return;
    }

    // Keep the output format the user selected before uploading. Only choose a
    // fallback when it is unavailable or identical to the detected source.
    const configuredTarget = currentFormats.find(item => item.id === toId && item.output &&
      (item.id !== "avif" || avifSupported) &&
      (mode !== "video" || item.id !== "webm" || canUseNativeWebM()));
    const preferredTargetId = mode === "video"
      ? (canUseNativeWebM() ? videoDefaultTarget : "mp4")
      : "png";
    const nextTarget = configuredTarget && configuredTarget.id !== source.id
      ? configuredTarget
      : currentFormats.find(item => item.id === preferredTargetId && item.output &&
        item.id !== source.id &&
        (mode !== "video" || item.id !== "webm" || canUseNativeWebM()))
        ?? currentFormats.find(item => item.output && item.id !== source.id &&
          (item.id !== "avif" || avifSupported) &&
          (mode !== "video" || item.id !== "webm" || canUseNativeWebM()));

    setFile(nextFile);
    setFromId(source.id);
    if (nextTarget) setToId(nextTarget.id);

    if (configuredTarget?.id === source.id && nextTarget) {
      setMessage("Your file is already in " + source.label + " format. Converting it to the same format is unnecessary, so " + nextTarget.label + " was selected instead.", "info");
    } else if (mode === "video" && nextFile.size > 100 * 1024 * 1024) {
      setMessage(nextFile.name + " is within your plan limit. Large browser-based video conversions can use several times the file size in temporary memory and may fail on some devices.", "info");
    } else {
      setMessage(nextFile.name + " is ready. Your selected output format has been kept.", "success");
    }
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (next) chooseFile(next);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const next = event.dataTransfer.files?.[0];
    if (next && !busy) chooseFile(next);
  };

  const openPicker = (side: PickerSide) => {
    setPickerSide(current => current === side ? null : side);
    setPickerCategory(mode);
    setFormatSearch("");
  };

  const changePickerCategory = (nextMode: MediaMode) => {
    setPickerCategory(nextMode);
    if (nextMode !== mode) changeMode(nextMode);
  };

  const selectFormat = (format: FormatOption) => {
    if (pickerSide === "from") {
      setFromId(format.id);
      if (file) setFile(null);
      setOutput(null);
      if (toId === format.id) {
        const replacement = (pickerCategory === "image" ? IMAGE_FORMATS : VIDEO_FORMATS)
          .find(item => item.output && item.id !== format.id &&
            (pickerCategory !== "image" || item.id !== "avif" || avifSupported));
        if (replacement) setToId(replacement.id);
      }
    } else if (pickerSide === "to") {
      if (file && format.id === fromId) {
        setMessage("Choose a different output format. " + format.label + " is already the source format.", "info");
        setPickerSide(null);
        return;
      }
      setToId(format.id);
      setOutput(null);
    }
    setPickerSide(null);
    setFormatSearch("");
  };

  const swapFormats = () => {
    const currentFrom = selectedFrom.id;
    const currentTo = selectedTo.id;
    if (currentFrom === currentTo) {
      setMessage("Choose a different output format before swapping. Source and output formats cannot be the same.", "info");
      return;
    }
    if (selectedFrom.output && selectedTo.input) {
      setFromId(currentTo);
      setToId(currentFrom);
      setSwapReversed(current => !current);
      setSwapAnimationKey(current => current + 1);
      setFile(null);
      setOutput(null);
    } else {
      setMessage("The current source format cannot be used as an output. Choose a supported output first.", "info");
    }
  };

  const ensureVideoEngine = async () => {
    if (engineRef.current && utilitiesRef.current) return {
      engine: engineRef.current,
      utilities: utilitiesRef.current,
      mode: engineModeRef.current
    };
    if (engineLoading) throw new Error("The video engine is already loading. Please wait.");
    setEngineLoading(true);
    setEngineLoadProgress(null);
    setEngineLoadDetail("");
    try {
      const result = await createVideoEngine(
        setStage,
        (progress, detail) => {
          setEngineLoadProgress(progress);
          setEngineLoadDetail(detail);
        }
      );
      engineRef.current = result.engine;
      engineAssetUrlsRef.current = result.assetUrls;
      utilitiesRef.current = result.utilities;
      engineModeRef.current = result.mode;
      setVideoEngineMode(result.mode);
      setEngineLoadProgress(null);
      setEngineLoadDetail("");
      return result;
    } finally {
      setEngineLoading(false);
    }
  };

  const runConversion = async () => {
    if (!file) return;
    if (selectedFrom.id === selectedTo.id) {
      setMessage("Your file is already " + selectedFrom.label + ". Choose a different output format; same-format conversion is not needed.", "info");
      return;
    }
    if (!email) {
      setMessage("Please sign in from Account before converting. Your selected file remains in this browser tab.", "error");
      return;
    }
    if (planLoading) {
      setMessage("Checking your daily conversion allowance. Please try again in a moment.", "info");
      return;
    }
    if (!dailyUsage) {
      setMessage("Daily conversion allowance is unavailable. Refresh the page and try again.", "error");
      return;
    }
    if (file.size > fileLimitBytes) {
      setMessage("This file exceeds your current " + (mode === "image" ? limits.maxImageFileMB : limits.maxVideoFileMB) + " MB per-file limit.", "error");
      return;
    }
    if (isLocked) {
      setMessage("Daily conversion limit reached. Your allowance resets in " + resetCountdown + ".", "error");
      return;
    }
    if (!dailyUsage) {
      setMessage("The converter credit service is not ready yet. The CleanExif admin must apply the converter daily-credit SQL migration first.", "error");
      return;
    }
    if (file.size > fileLimitBytes) {
      setMessage("This file is larger than your " + fileLimitLabel(activeFileLimitMB) + " " + mode + " file limit on the " + limits.name + " plan.", "error");
      return;
    }
    setBusy(true);
    setOutput(null);
    setStage(mode === "video" ? "Preparing video conversion" : "Decoding image");
    setVideoProgress(null);
    setEngineLoadProgress(null);
    setEngineLoadDetail("");
    setElapsedSeconds(0);
    videoStartedAtRef.current = mode === "video" ? Date.now() : null;
    setMessage("Processing locally in your browser.", "info");
    let conversionSucceeded = false;
    try {
      let result: Blob;
      if (mode === "image") {
        result = await convertImage(file, selectedTo, quality);
      } else if (selectedTo.id === "webm") {
        if (!canUseNativeWebM()) {
          throw new Error("WebM output requires native VP8 recording in this browser. Choose MP4 instead.");
        }
        lastFFmpegLogsRef.current = [];
        result = await convertVideoWithNativeWebM(
          file,
          quality,
          setVideoProgress,
          setStage
        );
        setVideoProgress(1);
      } else {
        const { engine, utilities, mode: engineMode } = await ensureVideoEngine();
        setStage(engineMode === "multi-threaded" ? "Preparing video with multi-thread acceleration" : "Preparing video in compatibility mode");
        lastFFmpegLogsRef.current = [];
        const handleVideoProgress = ({ progress }: { progress: number; time: number }) => {
          if (!Number.isFinite(progress)) return;
          setVideoProgress(Math.max(0, Math.min(0.99, progress)));
        };
        const handleVideoLog = ({ message }: { message: string }) => {
          if (typeof message !== "string") return;
          lastFFmpegLogsRef.current.push(message);
          if (lastFFmpegLogsRef.current.length > 40) lastFFmpegLogsRef.current.shift();
        };
        engine.on("progress", handleVideoProgress);
        engine.on("log", handleVideoLog);
        try {
          result = await convertVideo(
            engine,
            utilities.fetchFile,
            file,
            selectedTo,
            quality,
            engineMode === "multi-threaded",
            setVideoProgress,
            setStage
          );
        } finally {
          engine.off("progress", handleVideoProgress);
          engine.off("log", handleVideoLog);
        }
        setVideoProgress(1);
      }
      setStage("Checking daily conversion allowance");
      await consumeImage();
      setOutput(result);
      if (mode === "video") {
        setVideoProgress(1);
        setStage("Conversion complete");
        conversionSucceeded = true;
      }
      setMessage("Conversion complete. Download your new " + selectedTo.label + " file.", "success");
    } catch (error) {
      if (mode === "video" && engineRef.current) {
        // A failed FFmpeg worker must not be reused by the next format attempt.
        // Reset the worker and its Blob URLs so a retry starts with a clean engine.
        try { engineRef.current.terminate(); } catch { /* worker may already be terminated */ }
        engineRef.current = null;
        utilitiesRef.current = null;
        engineModeRef.current = "single-threaded";
        engineAssetUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
        engineAssetUrlsRef.current = [];
        setVideoEngineMode(null);
      }
      setMessage(mode === "video"
        ? getVideoErrorMessage(error, lastFFmpegLogsRef.current)
        : error instanceof Error ? error.message : String(error), "error");
    } finally {
      setBusy(false);
      if (!conversionSucceeded) setStage("");
      setEngineLoadProgress(null);
      setEngineLoadDetail("");
      videoStartedAtRef.current = null;
    }
  };

  const downloadOutput = () => {
    if (!output || !file) return;
    saveBlob(output, fileStem(file.name) + "." + selectedTo.ext);
  };

  const clearFile = () => {
    setFile(null);
    setOutput(null);
    setNotice("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const formatsForPicker = pickerCategory === "image" ? IMAGE_FORMATS : VIDEO_FORMATS;
  const visibleFormats = formatsForPicker.filter(item =>
    item.label.toLowerCase().includes(formatSearch.toLowerCase()) ||
    item.ext.toLowerCase().includes(formatSearch.toLowerCase()) ||
    (item.note ?? "").toLowerCase().includes(formatSearch.toLowerCase())
  );
  const isFormatAvailable = (format: FormatOption) => {
    if (pickerSide === "to") {
      return format.output &&
        (!file || format.id !== fromId) &&
        (format.id !== "avif" || avifSupported) &&
        (format.id !== "webm" || canUseNativeWebM());
    }
    return format.input;
  };

  return <div className="app-shell converter-page">
    <SiteHeader />
    <main>
      <section className="converter-hero">
        <div className="container">
          <div className="converter-intro">
            <span className="eyebrow"><ShieldCheck size={15}/> PRIVATE MEDIA WORKSPACE</span>
            <h1>Image &amp; Video <span>Converter</span></h1>
            <p>Convert your media between supported formats. Your selected files are processed on your device and are not uploaded to CleanExif.</p>
          </div>

          <div className="converter-mode-switch" role="tablist" aria-label="Media type">
            <button type="button" role="tab" aria-selected={mode === "image"} className={mode === "image" ? "active" : ""} onClick={() => changeMode("image")}><ImageIcon size={17}/> Images</button>
            <button type="button" role="tab" aria-selected={mode === "video"} className={mode === "video" ? "active" : ""} onClick={() => changeMode("video")}><Video size={17}/> Video</button>
          </div>

          <div className="converter-format-area">
            <div className="converter-format-row">
              <div className="converter-format-side">
                <span className="converter-format-label">FROM</span>
                <button type="button" className="converter-format-card" aria-expanded={pickerSide === "from"} onClick={() => openPicker("from")}>
                  <span className="converter-filetype-icon"><FileImage size={27}/></span>
                  <b>{selectedFrom.label}</b><ChevronDown size={16}/>
                </button>
              </div>
              <button type="button" className={"converter-swap" + (busy ? " is-converting" : "")} onClick={swapFormats} aria-label="Swap source and target formats" aria-busy={busy} disabled={busy} style={{ transform: "none" }}><span className="converter-swap-arrow" style={{ transform: swapReversed ? "rotate(180deg)" : "rotate(0deg)" }}><ArrowRight key={swapAnimationKey} className={"converter-swap-arrow-icon" + (swapAnimationKey > 0 ? " is-swapping" : "")} size={21}/></span></button>
              <div className="converter-format-side">
                <span className="converter-format-label">TO</span>
                <button type="button" className="converter-format-card is-target" aria-expanded={pickerSide === "to"} onClick={() => openPicker("to")}>
                  <span className="converter-filetype-icon"><FileImage size={27}/></span>
                  <b>{selectedTo.label}</b><ChevronDown size={16}/>
                </button>
              </div>
            </div>

            {pickerSide && createPortal(
              <>
                <div className="converter-format-backdrop" role="presentation" onClick={() => setPickerSide(null)}/>
                <div className="converter-format-picker" role="dialog" aria-modal="true" aria-label={"Choose " + (pickerSide === "from" ? "source" : "output") + " format"}>
                  <label className="converter-format-search"><Search size={17}/><input type="search" value={formatSearch} onChange={event => setFormatSearch(event.target.value)} placeholder="Search format" aria-label="Search image and video formats" autoComplete="off" enterKeyHint="search"/><button type="button" aria-label="Close format picker" onClick={() => setPickerSide(null)}><X size={16}/></button></label>
                  <div className="converter-picker-body">
                    <div className="converter-picker-categories" aria-label="Format categories">
                      <button type="button" className={pickerCategory === "image" ? "active" : ""} onClick={() => changePickerCategory("image")}><ImageIcon size={16}/> Images <ArrowRight size={14}/></button>
                      <button type="button" className={pickerCategory === "video" ? "active" : ""} onClick={() => changePickerCategory("video")}><Video size={16}/> Video <ArrowRight size={14}/></button>
                    </div>
                    <div className="converter-picker-formats">
                      {visibleFormats.map(format => {
                        const allowed = isFormatAvailable(format);
                        const selected = (pickerSide === "from" ? fromId : toId) === format.id;
                        return <button key={format.id} type="button" disabled={!allowed}
                          className={"converter-format-option" + (selected ? " selected" : "") + (!allowed ? " unavailable" : "")}
                          onClick={() => selectFormat(format)}>
                          <b>{format.label}</b>
                          <small className={allowed ? "converter-format-status" : "converter-format-status coming-soon"}>
                            {!allowed && pickerSide === "to" && file && format.id === fromId ? "Same as source"
                              : !allowed && format.id === "webm" ? "Unavailable in this browser"
                              : selected ? "Selected"
                              : allowed ? (pickerSide === "from" ? "Input" : "Output")
                              : "Coming soon"}
                          </small>
                          {format.note && <span className="converter-format-note-mini">{format.note}</span>}
                          {pickerSide === "to" && format.id === "webm" && !canUseNativeWebM() &&
                            <span className="converter-format-note-mini">Use a browser with native VP8 WebM recording, or choose MP4.</span>}
                        </button>;
                      })}
                      {!visibleFormats.length && <p className="converter-no-formats">No matching formats.</p>}
                    </div>
                  </div>
                  <p className="converter-picker-footnote">Only browser-supported formats are enabled. Additional codecs will be added in future updates.</p>
                </div>
              </>,
              document.body
            )}
          </div>

          <div id="converter-upload-card" className={"converter-upload-card" + (dragging ? " is-dragging" : "")}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={onDrop}>
            {!file ? <>
              <span className="converter-upload-icon">{mode === "image" ? <ImageIcon size={32}/> : <FileVideo size={32}/>}</span>
              <h2>Select a {mode === "image" ? "photo" : "video"} to convert</h2>
              <p>Drag and drop your file here, or choose it from your device.</p>
              <button className="button button-primary converter-select-button" type="button" onClick={() => inputRef.current?.click()}><UploadCloud size={18}/> Select file</button>
              <input ref={inputRef} className="converter-hidden-input" type="file" accept={mode === "image" ? "image/*," + imageInputAccept : "video/*," + videoInputAccept} onChange={onFileChange}/>
              <small className="converter-format-note">{mode === "image" ? "JPG · JPEG · PNG · WEBP · AVIF · GIF · SVG · HEIC · BMP" : "MP4 · MOV · WEBM · MKV · AVI · MPEG · MTS · WMV and more"} · Up to {fileLimitLabel(activeFileLimitMB)} per {mode === "image" ? "image" : "video"}</small>
            </> : <div className="converter-file-summary">
              <div className="converter-file-summary-icon">{mode === "image" ? <ImageIcon size={25}/> : <FileVideo size={25}/>}</div>
              <div className="converter-file-summary-copy"><b>{file.name}</b><span>{bytesLabel(file.size)} · {selectedFrom.label} · {mode === "image" ? "Image file" : "Video file"}</span></div>
              <button type="button" aria-label="Remove selected file" className="converter-remove-file" onClick={clearFile} disabled={busy}><X size={17}/></button>
              {output && <span className="converter-output-ready"><CheckCircle2 size={15}/> Converted</span>}
              <input ref={inputRef} className="converter-hidden-input" type="file" accept={mode === "image" ? "image/*," + imageInputAccept : "video/*," + videoInputAccept} onChange={onFileChange}/>
            </div>}
            {notice && <p className={"converter-notice is-" + noticeType} role={noticeType === "error" ? "alert" : "status"} aria-live="polite">{notice}</p>}
            {(busy || isVideoComplete) && <div className={"converter-progress-message" + (mode === "video" ? " is-video" : "") + (isVideoComplete ? " is-complete" : "")} role="status" aria-live="polite">
              <div className="converter-progress-heading">
                <span>{isVideoComplete ? <CheckCircle2 size={16}/> : <LoaderCircle className="converter-spin" size={16}/ >}{stage || "Processing your file…"}</span>
                {mode === "video" && <strong>{displayedVideoProgressLabel} · {elapsedLabel(elapsedSeconds)}</strong>}
              </div>
              {mode === "video" && <>
                <div className="converter-video-steps" aria-label="Video conversion stages">
                  {["Engine", "Prepare", "Convert", "Finish"].map((label, index) => {
                    const stepClass = index < currentVideoStep ? " is-done" : index === currentVideoStep ? " is-active" : "";
                    return <span key={label} className={"converter-video-step" + stepClass} aria-current={index === currentVideoStep ? "step" : undefined}>
                      <i>{index < currentVideoStep ? "✓" : index + 1}</i>
                      <b>{label}</b>
                    </span>;
                  })}
                </div>
                <div className={"converter-video-progress-track" + (displayedVideoProgress === null ? " is-indeterminate" : " is-determinate")}
                  role={displayedVideoProgress === null ? "status" : "progressbar"}
                  aria-label={isDownloadingEngine ? "Engine download progress" : "Approximate video conversion progress"}
                  aria-valuemin={displayedVideoProgress === null ? undefined : 0}
                  aria-valuemax={displayedVideoProgress === null ? undefined : 100}
                  aria-valuenow={displayedVideoProgress === null ? undefined : Math.round(displayedVideoProgress * 100)}>
                  <span style={displayedVideoProgress === null ? undefined : { width: Math.round(displayedVideoProgress * 100) + "%" }}/>
                </div>
                {engineLoadDetail && (isDownloadingEngine || normalizedVideoStage.includes("initializing") || normalizedVideoStage.includes("fallback")) &&
                  <small className="converter-engine-download-detail">{engineLoadDetail}</small>}
                <small className="converter-video-progress-note">
                  {isVideoComplete
                    ? "Your video is ready. All four conversion stages are complete; download the converted file below."
                    : isDownloadingEngine
                      ? "Preparing the video engine before encoding. If acceleration cannot start, CleanExif will switch to compatibility mode."
                      : normalizedVideoStage.includes("encod")
                        ? "Encoding runs locally in your browser. WebM native recording follows the source video in real time; file size does not determine duration."
                        : "The timer shows total elapsed time. Your video stays on this device."}
                </small>
              </>}
            </div>}
            <div className="converter-upload-bottom"><span><LockKeyhole size={14}/> Files stay on this device</span><span><ShieldCheck size={14}/> No media uploads</span></div>
          </div>

          <section className={"converter-allowance-card" + (isLocked ? " is-locked" : "")} aria-label="Daily converter credits">
            <div className="converter-allowance-heading">
              <span><Gauge size={16}/> CONVERTER DAILY CREDITS</span>
              <small>{planLoading ? "Loading plan…" : limits.name + " plan · " + (mode === "image" ? fileLimitLabel(limits.maxImageFileMB) + " max image" : fileLimitLabel(limits.maxVideoFileMB) + " max video")}</small>
            </div>
            {dailyUsage ? <>
              <div className="converter-allowance-count">
                <strong>{dailyUsage.remaining}</strong>
                <span>of {dailyUsage.limit} conversions remaining today</span>
              </div>
              <div className="converter-allowance-track" role="progressbar" aria-label="Daily converter credits used"
                aria-valuemin={0} aria-valuemax={dailyUsage.limit} aria-valuenow={dailyUsage.used}>
                <span style={{ width: allowanceUsedPercent + "%" }}/>
              </div>
              <div className="converter-allowance-foot">
                <span>{dailyUsage.used} used today</span>
                <span>{isLocked ? "Allowance resets in " : "Resets in "}{resetCountdown}</span>
              </div>
              {isLocked && <a className="converter-allowance-upgrade" href="/plans">Daily limit reached · Compare plans <ArrowRight size={14}/></a>}
            </> : email ? <>
              <div className="converter-allowance-unavailable">
                <span>{planLoading ? "Checking your daily conversion allowance…" : "Your converter allowance is currently unavailable."}</span>
                <small>{planLoading ? "Your plan and remaining credits will appear here." : "Refresh the page or contact support if this continues."}</small>
              </div>
            </> : <>
              <div className="converter-allowance-unavailable">
                <span>Sign in to view your remaining conversions</span>
                <small>Free, Pro and Business plans have separate daily converter allowances.</small>
              </div>
              <a className="converter-allowance-upgrade" href="/account">Sign in to view credits <ArrowRight size={14}/></a>
            </>}
            <div className="converter-allowance-file-note"><LockKeyhole size={13}/> Your files stay on this device. Converter credits are separate from other tools.</div>
          </section>

          {output && outputUrl && <div className="converter-output-preview">
            <div className="converter-output-preview-media">
              {mode === "image" || selectedTo.id === "gif"
                ? <img src={outputUrl} alt="Converted file preview"/>
                : selectedTo.id === "ogv"
                  ? <div className="converter-output-preview-fallback" role="status"><b>OGV file is ready to download</b><span>Many browsers cannot preview Theora video. Download the file and open it in a compatible media player.</span></div>
                  : <video src={outputUrl} controls playsInline aria-label="Converted video preview"/>}
            </div>
            <div><b>Converted preview</b><span>{fileStem(file?.name ?? "file") + "." + selectedTo.ext} · {bytesLabel(output.size)}</span></div>
          </div>}

          <div className="converter-controls">
            <div className="converter-quality-control">
              <div><b>Quality</b><span>{mode === "video" && selectedTo.id === "gif" ? "Optimized GIF output" : quality + "%"}</span></div>
              <input type="range" aria-label="Output quality" min="45" max="100" step="1" value={quality} onChange={event => setQuality(Number(event.target.value))} disabled={mode === "video" && selectedTo.id === "gif"}/>
              <small>Higher quality may create larger files. PNG export ignores this setting.</small>
            </div>
            <div className="converter-action-area">
              <button type="button" className="button button-primary converter-action-button" disabled={!canConvert}
                onClick={() => void runConversion()}>
                {busy ? <><LoaderCircle className="converter-spin" size={17}/> Converting…</> : sameFormatSelected ? <><CircleAlert size={17}/> Choose a different output</> : <><ArrowRight size={17}/> Convert {selectedFrom.label} to {selectedTo.label}</>}
              </button>
              {output && <button type="button" className="button button-outline converter-download-button" onClick={downloadOutput}><Download size={17}/> Download {selectedTo.label}</button>}
              {!email ? <a href="/account">Sign in to use daily conversions</a> : planLoading ? <small>Checking your allowance…</small> : !dailyUsage ? <small>Daily allowance unavailable · Conversion is disabled</small> : isLocked ? <a href="/plans">Daily limit reached · View plans</a> : <small>{dailyUsage.remaining + " conversions available today"}</small>}
            </div>
          </div>

          {mode === "video" && selectedTo.id === "ogv" && <p className="converter-engine-note is-slow-format"><CircleAlert size={15}/> OGV uses Theora video encoding, which is slower in browsers, especially on phones. For a quicker browser-side export, try WebM (uses a real-time encoding preset) or MP4.</p>}
          {mode === "video" && <p className="converter-engine-note"><CircleAlert size={15}/> {videoEngineMode === "multi-threaded" ? "Multi-thread acceleration is active on this device." : videoEngineMode === "single-threaded" ? "This device is using compatibility mode; multi-thread acceleration is not available." : "CleanExif enables multi-thread acceleration when the browser supports it, otherwise it uses compatibility mode."} Conversion speed also depends on video duration, resolution, frame rate and device CPU. The ~31 MB engine loads once per page session. Processing stays in your browser; large videos need several times their source size in temporary memory.</p>}
          {mode === "image" && <p className="converter-engine-note"><CircleAlert size={15}/> Image files are decoded and re-encoded by your browser. Animated GIF/APNG inputs are converted as a still first frame; animation is not preserved.</p>}
        </div>
      </section>

      <section className="converter-benefits section-pad">
        <div className="container">
          <div className="converter-benefit-heading"><span className="eyebrow">ONE CONVERTER, TWO MEDIA TYPES</span><h2>Convert without handing over your files</h2><p>Choose a format, add your media, and save a new copy after conversion.</p></div>
          <div className="converter-benefit-grid">
            <article><span><ShieldCheck size={20}/></span><b>Local processing</b><p>Images are processed on your device. Video conversion runs in a browser WebAssembly worker.</p></article>
            <article><span><ArrowDownUp size={20}/></span><b>Simple format selection</b><p>Search supported image and video formats from one workspace.</p></article>
            <article><span><Download size={20}/></span><b>Separate output copy</b><p>Your selected original file is not overwritten. Download the converted file separately.</p></article>
          </div>
          <div className="converter-limit-note"><b>Format availability</b><p>Some formats are shown in the selector but remain marked as coming soon because the browser or current codec engine cannot reliably decode or export them yet. More formats will be enabled after codec testing.</p></div>
        </div>
      </section>

      <section className="container section-pad"><ToolPageDetails tool="converter" /></section>
    </main>
    <SiteFooter/>
  </div>;
}