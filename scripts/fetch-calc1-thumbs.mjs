import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const VIDEO_ID = 'z92Y8TJPg0I';
const OUT_DIR = path.join(process.cwd(), 'public', 'assets', 'calculus1', 'thumbs');
const MANIFEST_JSON = path.join(OUT_DIR, 'manifest.json');
const MANIFEST_TS = path.join(process.cwd(), 'src', 'apps', 'calculus1-course', 'thumbManifest.ts');

const CHAPTERS = [
  [1, 1, 'u1-ch01', '0:00', 0, 189, 'UNIT 1: LIMITS'],
  [2, 1, 'u1-ch02', '3:09', 189, 336, 'What a limit actually is'],
  [3, 1, 'u1-ch03', '5:36', 336, 404, 'When the graph lies to you'],
  [4, 1, 'u1-ch04', '6:44', 404, 486, 'The five limit cases'],
  [5, 1, 'u1-ch05', '8:06', 486, 595, 'Case 1: substitute first'],
  [6, 1, 'u1-ch06', '9:55', 595, 716, 'Case 2: factor and cancel'],
  [7, 1, 'u1-ch07', '11:56', 716, 866, 'Case 3: combine the fractions'],
  [8, 1, 'u1-ch08', '14:26', 866, 1067, 'Case 4: multiply by the conjugate'],
  [9, 1, 'u1-ch09', '17:47', 1067, 1187, 'Case 5: the trig limits'],
  [10, 1, 'u1-ch10', '19:47', 1187, 1462, 'One-sided limits'],
  [11, 1, 'u1-ch11', '24:22', 1462, 1681, 'Infinite limits and vertical asymptotes'],
  [12, 1, 'u1-ch12', '28:01', 1681, 1992, 'Limits at infinity and end behavior'],
  [13, 1, 'u1-ch13', '33:12', 1992, 2080, 'Continuity'],
  [14, 1, 'u1-ch14', '34:40', 2080, 2378, 'The types of discontinuity'],
  [15, 1, 'u1-ch15', '39:38', 2378, 2505, 'The Intermediate Value Theorem'],
  [16, 1, 'u1-ch16', '41:45', 2505, 2550, 'Unit 1 recap'],
  [17, 2, 'u2-ch17', '42:30', 2550, 2617, 'UNIT 2: DERIVATIVES'],
  [18, 2, 'u2-ch18', '43:37', 2617, 2761, 'Average rate of change'],
  [19, 2, 'u2-ch19', '46:01', 2761, 2812, 'Secants and tangents'],
  [20, 2, 'u2-ch20', '46:52', 2812, 2907, 'The definition of the derivative'],
  [21, 2, 'u2-ch21', '48:27', 2907, 3138, 'A derivative fully by hand'],
  [22, 2, 'u2-ch22', '52:18', 3138, 3306, 'Derivative notation'],
  [23, 2, 'u2-ch23', '55:06', 3306, 3459, 'The tangent line'],
  [24, 2, 'u2-ch24', '57:39', 3459, 3543, "When the derivative doesn't exist"],
  [25, 2, 'u2-ch25', '59:03', 3543, 3900, 'The power rule'],
  [26, 2, 'u2-ch26', '1:05:00', 3900, 4067, 'The product rule'],
  [27, 2, 'u2-ch27', '1:07:47', 4067, 4228, 'The quotient rule'],
  [28, 2, 'u2-ch28', '1:10:28', 4228, 4655, 'The chain rule'],
  [29, 2, 'u2-ch29', '1:17:35', 4655, 4924, 'Trig, exponential and log derivatives'],
  [30, 2, 'u2-ch30', '1:22:04', 4924, 5111, 'Implicit differentiation'],
  [31, 2, 'u2-ch31', '1:25:11', 5111, 5398, 'Logarithmic differentiation'],
  [32, 2, 'u2-ch32', '1:29:58', 5398, 5414, 'Unit 2 recap'],
  [33, 3, 'u3-ch33', '1:30:14', 5414, 5487, 'UNIT 3: APPLICATIONS OF DERIVATIVES'],
  [34, 3, 'u3-ch34', '1:31:27', 5487, 5546, 'Increasing and decreasing'],
  [35, 3, 'u3-ch35', '1:32:26', 5546, 5819, 'Critical points'],
  [36, 3, 'u3-ch36', '1:36:59', 5819, 5940, 'The first derivative test'],
  [37, 3, 'u3-ch37', '1:39:00', 5940, 5999, 'Concavity'],
  [38, 3, 'u3-ch38', '1:39:59', 5999, 6148, 'The second derivative'],
  [39, 3, 'u3-ch39', '1:42:28', 6148, 6280, 'The second derivative test'],
  [40, 3, 'u3-ch40', '1:44:40', 6280, 6400, 'The Mean Value Theorem'],
  [41, 3, 'u3-ch41', '1:46:40', 6400, 6446, "Rolle's theorem"],
  [42, 3, 'u3-ch42', '1:47:26', 6446, 6843, 'Curve sketching'],
  [43, 3, 'u3-ch43', '1:54:03', 6843, 6997, 'Absolute extrema on a closed interval'],
  [44, 3, 'u3-ch44', '1:56:37', 6997, 7269, 'Optimization'],
  [45, 3, 'u3-ch45', '2:01:09', 7269, 7585, 'Related rates'],
  [46, 3, 'u3-ch46', '2:06:25', 7585, 7873, "L'Hopital's rule"],
  [47, 3, 'u3-ch47', '2:11:13', 7873, 8077, 'Linear approximation'],
  [48, 3, 'u3-ch48', '2:14:37', 8077, 8130, 'Differentials'],
  [49, 3, 'u3-ch49', '2:15:30', 8130, 8198, 'Unit 3 recap'],
  [50, 4, 'u4-ch50', '2:16:38', 8198, 8312, 'UNIT 4: INTEGRALS'],
  [51, 4, 'u4-ch51', '2:18:32', 8312, 8394, 'Area under a rate graph'],
  [52, 4, 'u4-ch52', '2:19:54', 8394, 8550, 'Riemann sums: cover it with rectangles'],
  [53, 4, 'u4-ch53', '2:22:30', 8550, 8619, 'Right sums and left sums'],
  [54, 4, 'u4-ch54', '2:23:39', 8619, 8703, 'Sigma notation'],
  [55, 4, 'u4-ch55', '2:25:03', 8703, 8814, 'The definite integral'],
  [56, 4, 'u4-ch56', '2:26:54', 8814, 8855, 'Antiderivatives'],
  [57, 4, 'u4-ch57', '2:27:35', 8855, 8984, 'Why the plus C'],
  [58, 4, 'u4-ch58', '2:29:44', 8984, 9135, 'Initial conditions'],
  [59, 4, 'u4-ch59', '2:32:15', 9135, 9249, 'The accumulation function'],
  [60, 4, 'u4-ch60', '2:34:09', 9249, 9467, 'The Fundamental Theorem, part one'],
  [61, 4, 'u4-ch61', '2:37:47', 9467, 9632, 'The Fundamental Theorem, part two'],
  [62, 4, 'u4-ch62', '2:40:32', 9632, 9746, 'Properties of definite integrals'],
  [63, 4, 'u4-ch63', '2:42:26', 9746, 9870, 'The rest of the antiderivative table'],
  [64, 4, 'u4-ch64', '2:44:30', 9870, 10016, 'Net signed area'],
  [65, 4, 'u4-ch65', '2:46:56', 10016, 10469, 'u-substitution'],
  [66, 4, 'u4-ch66', '2:54:29', 10469, 10577, 'u-substitution on definite integrals'],
  [67, 4, 'u4-ch67', '2:56:17', 10577, 10617, 'Unit 4 recap'],
  [68, 5, 'u5-ch68', '2:56:57', 10617, 10723, 'UNIT 5: APPLICATIONS OF INTEGRALS'],
  [69, 5, 'u5-ch69', '2:58:43', 10723, 10918, 'Area between curves'],
  [70, 5, 'u5-ch70', '3:01:58', 10918, 11035, 'When the curves swap'],
  [71, 5, 'u5-ch71', '3:03:55', 11035, 11152, 'Integrating in y'],
  [72, 5, 'u5-ch72', '3:05:52', 11152, 11253, 'Net change'],
  [73, 5, 'u5-ch73', '3:07:33', 11253, 11434, 'Displacement vs distance'],
  [74, 5, 'u5-ch74', '3:10:34', 11434, 11666, 'Average value'],
  [75, 5, 'u5-ch75', '3:14:26', 11666, 11886, 'Volumes: the disk method'],
  [76, 5, 'u5-ch76', '3:18:06', 11886, 11970, "Spinning around a line that isn't an axis"],
  [77, 5, 'u5-ch77', '3:19:30', 11970, 12107, 'The washer method'],
  [78, 5, 'u5-ch78', '3:21:47', 12107, 12183, 'Cross-sections'],
  [79, 5, 'u5-ch79', '3:23:03', 12183, 12376, 'Cylindrical shells'],
  [80, 5, 'u5-ch80', '3:26:16', 12376, 12513, 'Disk, washer, or shell?'],
  [81, 5, 'u5-ch81', '3:28:33', 12513, 12638, 'The whole course in one picture'],
  [82, 5, 'u5-ch82', '3:30:38', 12638, 12704, 'Where the road goes next'],
];

const UNIT_PALETTE = {
  1: { bg1: '#0f172a', bg2: '#1d4ed8', accent: '#38bdf8', glow: '#60a5fa' },
  2: { bg1: '#0f172a', bg2: '#0e7490', accent: '#22d3ee', glow: '#67e8f9' },
  3: { bg1: '#1e1b4b', bg2: '#c2410c', accent: '#fb923c', glow: '#fdba74' },
  4: { bg1: '#052e16', bg2: '#15803d', accent: '#4ade80', glow: '#86efac' },
  5: { bg1: '#2e1065', bg2: '#6d28d9', accent: '#c084fc', glow: '#d8b4fe' },
};

function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function unitMotif(unit, chNum, pal) {
  const shift = ((chNum * 29) % 140) - 70;
  if (unit === 1) {
    // Limit approaching a hole with dashed asymptote
    return `
      <line x1="${920 + shift * 0.4}" y1="20" x2="${920 + shift * 0.4}" y2="340" stroke="${pal.glow}" stroke-width="2" stroke-dasharray="8 8" opacity="0.45"/>
      <path d="M 520 270 Q 740 245 ${920 + shift * 0.4} 160 T 1260 65" fill="none" stroke="${pal.accent}" stroke-width="5" opacity="0.85"/>
      <circle cx="${920 + shift * 0.4}" cy="160" r="11" fill="${pal.bg1}" stroke="${pal.glow}" stroke-width="4"/>
      <circle cx="${860 + shift * 0.4}" cy="186" r="5" fill="${pal.accent}"/>
      <circle cx="${980 + shift * 0.4}" cy="134" r="5" fill="${pal.accent}"/>`;
  }
  if (unit === 2) {
    // Curve with secant and tangent lines
    return `
      <path d="M 560 285 Q 840 265 1040 130 T 1250 45" fill="none" stroke="${pal.accent}" stroke-width="5" opacity="0.85"/>
      <line x1="${740 + shift * 0.3}" y1="278" x2="${1130 + shift * 0.3}" y2="85" stroke="${pal.glow}" stroke-width="3" stroke-dasharray="10 7" opacity="0.65"/>
      <line x1="${790 + shift * 0.3}" y1="230" x2="${1140 + shift * 0.3}" y2="55" stroke="#ffffff" stroke-width="3" opacity="0.85"/>
      <circle cx="${950 + shift * 0.3}" cy="150" r="8" fill="#ffffff"/>`;
  }
  if (unit === 3) {
    // Cubic curve highlighting local max, inflection, local min
    return `
      <path d="M 560 290 C 700 40, 860 40, 940 180 C 1020 320, 1140 300, 1250 75" fill="none" stroke="${pal.accent}" stroke-width="5" opacity="0.88"/>
      <line x1="685" y1="95" x2="825" y2="95" stroke="#ffffff" stroke-width="2.5" opacity="0.7"/>
      <circle cx="755" cy="95" r="7" fill="#ffffff"/>
      <circle cx="940" cy="180" r="7" fill="${pal.glow}"/>
      <circle cx="1090" cy="260" r="7" fill="${pal.accent}"/>`;
  }
  if (unit === 4) {
    // Riemann rectangles under a smooth curve
    const rects = [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const x = 680 + i * 74;
        const h = 75 + Math.round(Math.sin((i + chNum * 0.3) * 0.55) * 65 + i * 18);
        return `<rect x="${x}" y="${310 - h}" width="66" height="${h}" fill="${pal.accent}" fill-opacity="0.22" stroke="${pal.glow}" stroke-width="2"/>`;
      })
      .join('');
    return `
      ${rects}
      <path d="M 620 270 Q 860 110 1230 95" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.9"/>`;
  }
  // Unit 5: Washer / shell rings
  return `
    <ellipse cx="960" cy="180" rx="180" ry="62" fill="${pal.accent}" fill-opacity="0.16" stroke="${pal.glow}" stroke-width="3"/>
    <ellipse cx="960" cy="180" rx="108" ry="37" fill="${pal.bg1}" fill-opacity="0.6" stroke="${pal.accent}" stroke-width="2.5"/>
    <ellipse cx="960" cy="145" rx="180" ry="62" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 6" opacity="0.45"/>
    <line x1="780" y1="180" x2="1140" y2="180" stroke="${pal.glow}" stroke-width="2" opacity="0.5"/>`;
}

function makeSvgBanner(ch) {
  const [chNum, unit, id, ts, _start, _end, title] = ch;
  const pal = UNIT_PALETTE[unit];
  const gridLines = [];
  for (let x = 80; x < 1280; x += 80) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="360" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>`);
  }
  for (let y = 60; y < 360; y += 60) {
    gridLines.push(`<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="360" viewBox="0 0 1280 360">
  <defs>
    <linearGradient id="bg-${id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${pal.bg1}"/>
      <stop offset="65%" stop-color="${pal.bg2}" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="${pal.bg1}"/>
    </linearGradient>
    <radialGradient id="glow-${id}" cx="78%" cy="48%" r="45%">
      <stop offset="0%" stop-color="${pal.glow}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${pal.bg1}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="360" fill="url(#bg-${id})"/>
  <rect width="1280" height="360" fill="url(#glow-${id})"/>
  ${gridLines.join('\n  ')}
  ${unitMotif(unit, chNum, pal)}
  <g opacity="0.92">
    <rect x="44" y="42" rx="10" ry="10" width="136" height="36" fill="${pal.bg1}" fill-opacity="0.65" stroke="${pal.accent}" stroke-opacity="0.7" stroke-width="1.5"/>
    <text x="112" y="66" fill="${pal.glow}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" text-anchor="middle">CH ${String(chNum).padStart(2, '0')} • ${escapeXml(ts)}</text>
    <text x="44" y="138" fill="#ffffff" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="38" font-weight="800" opacity="0.18">${escapeXml(title)}</text>
  </g>
</svg>
`;
}

function collectChapterMarkers(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) collectChapterMarkers(item, out);
    return out;
  }
  if (node.chapterRenderer && node.chapterRenderer.timeRangeStartMillis !== undefined) {
    const thumbs = node.chapterRenderer.thumbnail?.thumbnails ?? [];
    if (thumbs.length > 0) {
      out.push({
        startSec: Math.round(Number(node.chapterRenderer.timeRangeStartMillis) / 1000),
        url: thumbs[thumbs.length - 1].url,
      });
    }
  }
  if (node.macroMarkersListItemRenderer && node.macroMarkersListItemRenderer.startTimeMillis !== undefined) {
    const thumbs = node.macroMarkersListItemRenderer.thumbnail?.thumbnails ?? [];
    if (thumbs.length > 0) {
      out.push({
        startSec: Math.round(Number(node.macroMarkersListItemRenderer.startTimeMillis) / 1000),
        url: thumbs[thumbs.length - 1].url,
      });
    }
  }
  for (const val of Object.values(node)) {
    collectChapterMarkers(val, out);
  }
  return out;
}

async function tryTier1YoutubeMarkers() {
  const bySec = new Map();
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${VIDEO_ID}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return bySec;
    const html = await res.text();
    const m = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
    if (!m) return bySec;
    const data = JSON.parse(m[1]);
    const markers = collectChapterMarkers(data);
    for (const mk of markers) {
      if (mk.url && mk.url.startsWith('http')) {
        bySec.set(mk.startSec, mk.url);
      }
    }
    console.log(`Tier 1: found ${bySec.size} YouTube chapter marker thumbnail URLs.`);
  } catch (err) {
    console.log(`Tier 1 unavailable (${err.message}); falling back.`);
  }
  return bySec;
}

function hasBinary(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function downloadRaster(url, destPath) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500) return false;
    fs.writeFileSync(destPath, buf);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(MANIFEST_TS), { recursive: true });

  const tier1Urls = await tryTier1YoutubeMarkers();
  const canTier2 = hasBinary('yt-dlp') && hasBinary('ffmpeg');
  let streamUrl = null;
  if (canTier2) {
    try {
      streamUrl = execFileSync('yt-dlp', ['-f', 'best[height<=480]', '-g', `https://www.youtube.com/watch?v=${VIDEO_ID}`], {
        encoding: 'utf8',
        timeout: 15000,
      }).trim().split('\n')[0];
    } catch {
      streamUrl = null;
    }
  } else {
    console.log('Tier 2 skipped (yt-dlp and ffmpeg not both available locally).');
  }

  const manifest = {};
  let tier1Count = 0;
  let tier2Count = 0;
  let tier3Count = 0;

  for (const ch of CHAPTERS) {
    const [chNum, _unit, id, _ts, startSec, endSec] = ch;
    const slug = `ch-${String(chNum).padStart(2, '0')}`;
    const svgFile = `${slug}.svg`;
    const jpgFile = `${slug}.jpg`;
    const svgPath = path.join(OUT_DIR, svgFile);
    const jpgPath = path.join(OUT_DIR, jpgFile);

    // Always write guaranteed local SVG fallback
    fs.writeFileSync(svgPath, makeSvgBanner(ch), 'utf8');

    let primary = `/assets/calculus1/thumbs/${svgFile}`;
    const fallbackSvg = `/assets/calculus1/thumbs/${svgFile}`;

    // Tier 1 match within ±3s
    let matchedUrl = tier1Urls.get(startSec);
    if (!matchedUrl) {
      for (const [sec, url] of tier1Urls.entries()) {
        if (Math.abs(sec - startSec) <= 3) {
          matchedUrl = url;
          break;
        }
      }
    }
    if (matchedUrl && (await downloadRaster(matchedUrl, jpgPath))) {
      primary = `/assets/calculus1/thumbs/${jpgFile}`;
      tier1Count++;
    } else if (streamUrl) {
      const capSec = Math.min(startSec + 4, Math.max(startSec, endSec - 1));
      try {
        execFileSync(
          'ffmpeg',
          ['-y', '-ss', String(capSec), '-i', streamUrl, '-frames:v', '1', '-q:v', '4', jpgPath],
          { stdio: 'ignore', timeout: 15000 }
        );
        if (fs.existsSync(jpgPath) && fs.statSync(jpgPath).size > 1500) {
          primary = `/assets/calculus1/thumbs/${jpgFile}`;
          tier2Count++;
        } else {
          tier3Count++;
        }
      } catch {
        tier3Count++;
      }
    } else {
      tier3Count++;
    }

    manifest[id] = { primary, fallbackSvg };
  }

  fs.writeFileSync(MANIFEST_JSON, JSON.stringify(manifest, null, 2), 'utf8');
  const tsLines = [
    '// Auto-generated by scripts/fetch-calc1-thumbs.mjs',
    'export interface Calc1ThumbEntry {',
    '  primary: string;',
    '  fallbackSvg: string;',
    '}',
    '',
    `export const CALC1_THUMB_MANIFEST: Record<string, Calc1ThumbEntry> = ${JSON.stringify(manifest, null, 2)};`,
    '',
  ];
  fs.writeFileSync(MANIFEST_TS, tsLines.join('\n'), 'utf8');
  console.log(`Done! Tier 1: ${tier1Count}, Tier 2: ${tier2Count}, Tier 3 SVG: ${tier3Count}. Total: ${CHAPTERS.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
