import { createRequire } from 'node:module';
import jpeg from 'jpeg-js';
import { OEM, createWorker, type Block, type Worker } from 'tesseract.js';

const require = createRequire(import.meta.url);

export type RotationDegrees = 0 | 90 | 180 | 270;

export interface RgbaImage {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface OcrWordBox {
  text: string;
  confidence: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrOrientationResult {
  data: Uint8Array;
  width: number;
  height: number;
  appliedRotationDeg: RotationDegrees;
  text: string;
  words: OcrWordBox[];
}

const OCR_TIMEOUT_MS = 25_000;
const PROBE_MAX_DIM = 900;
const AXIS_MAX_DIM = 500;
const OSD_MIN_CONFIDENCE = 1.5;

let engWorkerPromise: Promise<Worker> | null = null;
let osdWorkerPromise: Promise<Worker> | null = null;
let workerQueue: Promise<void> = Promise.resolve();

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = workerQueue.then(fn, fn);
  workerQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function getEngWorker(): Promise<Worker> {
  if (!engWorkerPromise) {
    engWorkerPromise = (async () => {
      const engData = require('@tesseract.js-data/eng') as { langPath: string; gzip: boolean };
      const worker = await createWorker('eng', OEM.LSTM_ONLY, {
        langPath: engData.langPath,
        gzip: engData.gzip,
        cacheMethod: 'none',
      });
      await worker.setParameters({ user_defined_dpi: '150' });
      return worker;
    })().catch((err) => {
      engWorkerPromise = null;
      throw err;
    });
  }
  return engWorkerPromise;
}

async function getOsdWorker(): Promise<Worker> {
  if (!osdWorkerPromise) {
    osdWorkerPromise = (async () => {
      const osdData = require('@tesseract.js-data/osd') as { langPath: string; gzip: boolean };
      return createWorker('osd', OEM.TESSERACT_ONLY, {
        langPath: osdData.langPath,
        gzip: osdData.gzip,
        cacheMethod: 'none',
        legacyCore: true,
        legacyLang: true,
      });
    })().catch((err) => {
      osdWorkerPromise = null;
      throw err;
    });
  }
  return osdWorkerPromise;
}

export async function terminateOcrWorkers(): Promise<void> {
  const engP = engWorkerPromise;
  const osdP = osdWorkerPromise;
  engWorkerPromise = null;
  osdWorkerPromise = null;
  await Promise.allSettled([
    engP ? engP.then((w) => w.terminate()) : Promise.resolve(),
    osdP ? osdP.then((w) => w.terminate()) : Promise.resolve(),
  ]);
}

/**
 * Exact clockwise pixel rotation for RGBA buffers (0, 90, 180, or 270 degrees).
 */
export function rotateRgbaClockwise(img: RgbaImage, degrees: RotationDegrees): RgbaImage {
  const { data: src, width: w, height: h } = img;
  if (degrees === 0) {
    return { data: src, width: w, height: h };
  }

  if (degrees === 180) {
    const dst = new Uint8Array(w * h * 4);
    for (let sy = 0; sy < h; sy++) {
      const dy = h - 1 - sy;
      for (let sx = 0; sx < w; sx++) {
        const dx = w - 1 - sx;
        const si = (sy * w + sx) * 4;
        const di = (dy * w + dx) * 4;
        dst[di] = src[si];
        dst[di + 1] = src[si + 1];
        dst[di + 2] = src[si + 2];
        dst[di + 3] = src[si + 3];
      }
    }
    return { data: dst, width: w, height: h };
  }

  const dstW = h;
  const dstH = w;
  const dst = new Uint8Array(dstW * dstH * 4);
  if (degrees === 90) {
    for (let sy = 0; sy < h; sy++) {
      const dx = h - 1 - sy;
      for (let sx = 0; sx < w; sx++) {
        const dy = sx;
        const si = (sy * w + sx) * 4;
        const di = (dy * dstW + dx) * 4;
        dst[di] = src[si];
        dst[di + 1] = src[si + 1];
        dst[di + 2] = src[si + 2];
        dst[di + 3] = src[si + 3];
      }
    }
  } else {
    // 270 CW (90 CCW)
    for (let sy = 0; sy < h; sy++) {
      const dx = sy;
      for (let sx = 0; sx < w; sx++) {
        const dy = w - 1 - sx;
        const si = (sy * w + sx) * 4;
        const di = (dy * dstW + dx) * 4;
        dst[di] = src[si];
        dst[di + 1] = src[si + 1];
        dst[di + 2] = src[si + 2];
        dst[di + 3] = src[si + 3];
      }
    }
  }
  return { data: dst, width: dstW, height: dstH };
}

/**
 * Downscales an RGBA image proportionally so its longest side is <= maxDim.
 */
export function downscaleRgba(img: RgbaImage, maxDim: number): RgbaImage {
  const { data: src, width: srcW, height: srcH } = img;
  const longest = Math.max(srcW, srcH);
  if (longest <= maxDim) return img;

  const scale = maxDim / longest;
  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));
  const dst = new Uint8Array(dstW * dstH * 4);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;

  for (let dy = 0; dy < dstH; dy++) {
    const sy0 = Math.floor(dy * yRatio);
    const sy1 = Math.min(srcH, Math.max(sy0 + 1, Math.ceil((dy + 1) * yRatio)));
    for (let dx = 0; dx < dstW; dx++) {
      const sx0 = Math.floor(dx * xRatio);
      const sx1 = Math.min(srcW, Math.max(sx0 + 1, Math.ceil((dx + 1) * xRatio)));
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let count = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        const rowOff = sy * srcW * 4;
        for (let sx = sx0; sx < sx1; sx++) {
          const i = rowOff + sx * 4;
          sr += src[i];
          sg += src[i + 1];
          sb += src[i + 2];
          count++;
        }
      }
      const oi = (dy * dstW + dx) * 4;
      dst[oi] = Math.round(sr / count);
      dst[oi + 1] = Math.round(sg / count);
      dst[oi + 2] = Math.round(sb / count);
      dst[oi + 3] = 255;
    }
  }

  return { data: dst, width: dstW, height: dstH };
}

/**
 * Fast pixel contrast check so solid-color / blank images skip OCR in <1ms.
 */
export function hasTextLikeContrast(rgba: Uint8Array, width: number, height: number): boolean {
  const totalPixels = width * height;
  if (totalPixels === 0) return false;

  const step = Math.max(1, Math.floor(Math.sqrt(totalPixels / 4096)));
  let minLum = 255;
  let maxLum = 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = 0; y < height; y += step) {
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x += step) {
      const i = rowOff + x * 4;
      const lum = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
      sum += lum;
      sumSq += lum * lum;
      count++;
    }
  }

  if (count < 2) return false;
  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  const stdDev = Math.sqrt(variance);
  return maxLum - minLum >= 30 && stdDev >= 8;
}

/**
 * Geometric projection-profile check (pure TS, <5ms) to detect pages whose
 * ink forms strong vertical bands (sideways text lines) rather than horizontal bands.
 */
export function estimateLineAxis(
  rgba: Uint8Array,
  width: number,
  height: number
): { rowVar: number; colVar: number; prefersVerticalLines: boolean } {
  const preview = downscaleRgba({ data: rgba, width, height }, AXIS_MAX_DIM);
  const w = preview.width;
  const h = preview.height;
  const data = preview.data;

  // Compute luminance histogram for Otsu threshold
  const hist = new Uint32Array(256);
  const total = w * h;
  const lumArr = new Uint8Array(total);
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2])));
    lumArr[i] = lum;
    hist[lum]++;
  }

  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let maxBetween = -1;
  let threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxBetween) {
      maxBetween = between;
      threshold = t;
    }
  }

  const rowSums = new Float64Array(h);
  const colSums = new Float64Array(w);
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      if (lumArr[rowOff + x] < threshold) {
        rowSums[y]++;
        colSums[x]++;
      }
    }
  }

  const varianceOf = (arr: Float64Array, divisor: number) => {
    const n = arr.length;
    if (n === 0 || divisor === 0) return 0;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += arr[i] / divisor;
    const mean = sum / n;
    let v = 0;
    for (let i = 0; i < n; i++) {
      const d = arr[i] / divisor - mean;
      v += d * d;
    }
    return v / n;
  };

  const rowVar = varianceOf(rowSums, w);
  const colVar = varianceOf(colSums, h);
  return {
    rowVar,
    colVar,
    prefersVerticalLines: colVar > rowVar * 2.1 && colVar > 0.0005,
  };
}

function encodeRgbaToJpeg(img: RgbaImage, quality = 85): Buffer {
  return Buffer.from(jpeg.encode({ data: img.data, width: img.width, height: img.height }, quality).data);
}

function extractWordsFromBlocks(blocks: Block[] | null | undefined): OcrWordBox[] {
  if (!blocks || blocks.length === 0) return [];
  const words: OcrWordBox[] = [];
  for (const block of blocks) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const w of line.words ?? []) {
          const text = (w.text ?? '').trim();
          if (!text) continue;
          words.push({
            text,
            confidence: Number.isFinite(w.confidence) ? w.confidence : 0,
            x0: w.bbox?.x0 ?? 0,
            y0: w.bbox?.y0 ?? 0,
            x1: w.bbox?.x1 ?? 0,
            y1: w.bbox?.y1 ?? 0,
          });
        }
      }
    }
  }
  return words;
}

interface RecognitionScore {
  score: number;
  meanWordConf: number;
  validAlnumChars: number;
}

/**
 * Scores OCR readability with support for handwritten math & English words.
 * Rewards multi-character words with horizontal bounding boxes and penalizes
 * sideways garbled single-character vertical fragments.
 */
function scoreRecognition(words: OcrWordBox[]): RecognitionScore {
  let confSum = 0;
  let validCount = 0;
  let validAlnumChars = 0;
  let weightedConfSum = 0;
  let weightedCount = 0;
  let weightedAlnumChars = 0;

  for (const w of words) {
    const alnum = w.text.replace(/[^a-zA-Z0-9]/g, '');
    const bw = Math.max(1, w.x1 - w.x0);
    const bh = Math.max(1, w.y1 - w.y0);
    const isHorizontal = bw >= bh * 0.75;

    if (alnum.length >= 2 && w.confidence >= 25) {
      const geomWeight = isHorizontal ? 1.0 : 0.65;
      confSum += w.confidence;
      validCount++;
      validAlnumChars += alnum.length;
      weightedConfSum += w.confidence * geomWeight;
      weightedCount += geomWeight;
      weightedAlnumChars += alnum.length * geomWeight;
    } else if (alnum.length === 1 && isHorizontal && w.confidence >= 55) {
      // Very small credit for high-confidence standalone symbols/numbers
      weightedConfSum += w.confidence * 0.1;
      weightedCount += 0.1;
      weightedAlnumChars += 0.1;
    }
  }

  const meanWordConf = validCount > 0 ? confSum / validCount : 0;
  const weightedMeanConf = weightedCount > 0 ? weightedConfSum / weightedCount : 0;
  const score = weightedMeanConf * Math.log2(1 + weightedAlnumChars);
  return { score, meanWordConf, validAlnumChars };
}

function normalizeRotationDeg(deg: number | null | undefined): RotationDegrees | null {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) return null;
  const snapped = (((Math.round(deg / 90) * 90) % 360) + 360) % 360;
  if (snapped === 0 || snapped === 90 || snapped === 180 || snapped === 270) return snapped;
  return null;
}

interface CandidateEval {
  deg: RotationDegrees;
  stats: RecognitionScore;
  text: string;
  words: OcrWordBox[];
  fullRes: boolean;
  rotatedImg?: RgbaImage;
}

/**
 * Detects upright text orientation using Tesseract OSD with guaranteed fallback
 * across all four rotations (0, 90, 180, 270 CW) and a geometric line-axis
 * projection tiebreaker for sparse/handwritten math pages.
 */
export async function ocrAndAutoOrientRgba(
  rgba: Uint8Array,
  width: number,
  height: number
): Promise<OcrOrientationResult> {
  const original: RgbaImage = { data: rgba, width, height };
  if (!hasTextLikeContrast(rgba, width, height)) {
    return { data: rgba, width, height, appliedRotationDeg: 0, text: '', words: [] };
  }

  try {
    return await withTimeout(
      runSerialized(async () => {
        const engWorker = await getEngWorker();
        const evals = new Map<RotationDegrees, CandidateEval>();

        const evalAngle = async (deg: RotationDegrees, fullRes: boolean): Promise<CandidateEval> => {
          const base = fullRes ? original : downscaleRgba(original, PROBE_MAX_DIM);
          const rotated = rotateRgbaClockwise(base, deg);
          const jpg = encodeRgbaToJpeg(rotated, fullRes ? 85 : 80);
          const rec = await engWorker.recognize(jpg, {}, { text: true, blocks: true });
          const words = extractWordsFromBlocks(rec.data?.blocks);
          const text = (rec.data?.text ?? '').trim();
          const stats = scoreRecognition(words);
          const result: CandidateEval = {
            deg,
            stats,
            text,
            words,
            fullRes,
            ...(fullRes ? { rotatedImg: rotated } : {}),
          };
          evals.set(deg, result);
          return result;
        };

        // Stage A: Try Tesseract OSD orientation hint first
        let osdRotateDeg: RotationDegrees | null = null;
        let osdScript: string | null = null;
        try {
          const osdWorker = await getOsdWorker();
          const probeImg = downscaleRgba(original, 1200);
          const probeJpg = encodeRgbaToJpeg(probeImg, 85);
          const detectRes = await osdWorker.detect(probeJpg);
          const conf = detectRes.data?.orientation_confidence ?? 0;
          const orientDeg = normalizeRotationDeg(detectRes.data?.orientation_degrees);
          osdScript = detectRes.data?.script ?? null;
          if (conf >= OSD_MIN_CONFIDENCE && orientDeg !== null) {
            // Tesseract OSD reports the angle the text is tilted clockwise;
            // rotate by the inverse clockwise angle to return it to upright.
            osdRotateDeg = normalizeRotationDeg(360 - orientDeg);
          }
        } catch {
          // Proceed directly to 4-way English OCR search
        }

        if (osdRotateDeg !== null) {
          const first = await evalAngle(osdRotateDeg, true);
          // Only exit early when OSD + English OCR agree strongly on real English text.
          if (
            osdScript === 'Latin' &&
            first.stats.meanWordConf >= 72 &&
            first.stats.validAlnumChars >= 12
          ) {
            const img = first.rotatedImg!;
            return {
              data: img.data,
              width: img.width,
              height: img.height,
              appliedRotationDeg: first.deg,
              text: first.text,
              words: first.words,
            };
          }

          // Check opposite 180° flip immediately (handles blocky/all-caps OSD flips)
          const flippedDeg = normalizeRotationDeg(osdRotateDeg + 180) ?? 0;
          const second = await evalAngle(flippedDeg, true);
          if (second.stats.meanWordConf >= 72 && second.stats.validAlnumChars >= 12) {
            const img = second.rotatedImg!;
            return {
              data: img.data,
              width: img.width,
              height: img.height,
              appliedRotationDeg: second.deg,
              text: second.text,
              words: second.words,
            };
          }
        }

        // Stage B: Guarantee ALL 4 angles (0, 90, 180, 270) are evaluated so a
        // false 0° from OSD never blocks rotating a portrait scan to landscape.
        for (const deg of [0, 90, 180, 270] as const) {
          if (!evals.has(deg)) {
            await evalAngle(deg, false);
          }
        }

        const eval0 = evals.get(0)!;
        const score0 = eval0.stats.score;

        let best = eval0;
        for (const deg of [90, 180, 270] as const) {
          const cand = evals.get(deg)!;
          if (cand.stats.score > best.stats.score) {
            best = cand;
          }
        }

        let chosenDeg: RotationDegrees = 0;
        if (best.deg !== 0) {
          const clearWin = best.stats.score > score0 * 1.25 + 15 && best.stats.meanWordConf >= 30;
          const rescuesBlankZero =
            score0 < 20 && best.stats.validAlnumChars >= 4 && best.stats.meanWordConf >= 28;
          if (clearWin || rescuesBlankZero) {
            chosenDeg = best.deg;
          }
        }

        // Geometric projection-profile tiebreaker for sparse/equation-heavy scans
        if (chosenDeg === 0 && best.stats.score < 20) {
          const axis = estimateLineAxis(original.data, original.width, original.height);
          if (axis.prefersVerticalLines) {
            const s90 = evals.get(90)!.stats.score;
            const s270 = evals.get(270)!.stats.score;
            chosenDeg = s90 > s270 ? 90 : 270;
          }
        }

        let finalEval = evals.get(chosenDeg)!;
        if (!finalEval.fullRes) {
          finalEval = await evalAngle(chosenDeg, true);
        }

        const finalImg = finalEval.rotatedImg ?? rotateRgbaClockwise(original, chosenDeg);
        return {
          data: finalImg.data,
          width: finalImg.width,
          height: finalImg.height,
          appliedRotationDeg: chosenDeg,
          text: finalEval.text,
          words: finalEval.words,
        };
      }),
      OCR_TIMEOUT_MS,
      'OCR orientation'
    );
  } catch {
    return { data: rgba, width, height, appliedRotationDeg: 0, text: '', words: [] };
  }
}
