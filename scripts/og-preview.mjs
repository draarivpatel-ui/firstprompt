// Renders the social preview card (docs/og-preview.png, 1200 x 630) with headless Chrome.
// Node stdlib only. Usage: node scripts/og-preview.mjs
// Env: CHROME_PATH points at a Chrome or Chromium binary when it is not in the default location.
// On macOS, keep the render off the foreground:
//   taskpolicy -c background nice -n 15 node scripts/og-preview.mjs
//
// The card markup below is served on 127.0.0.1, captured at 2x device scale and box filtered
// down to 1200 x 630, so the PNG depends only on this file, the installed fonts and the Chrome
// build. A throwaway Chrome profile in one temp folder is removed on exit, together with the
// local server, whether the run succeeds or fails.

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { inflateSync, deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUTPUT = join(ROOT, 'docs', 'og-preview.png');
const WIDTH = 1200;
const HEIGHT = 630;
const SCALE = 2;

const CARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>FirstPrompt preview card</title>
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { background: #1d332b; color: #f2eee1; font-family: ui-sans-serif, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
  .serif { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; }
  .card { position: relative; box-sizing: border-box; width: 1200px; height: 630px; padding: 56px 72px; display: flex; flex-direction: column; }
  h1 { margin: 0; max-width: 620px; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 102px; line-height: 1; font-weight: 700; letter-spacing: -0.03em; white-space: nowrap; }
  h1 em { font-style: normal; color: #f2c14e; }
  .odds { width: 600px; margin-top: 46px; }
  .odds div { display: grid; grid-template-columns: 196px 1fr; align-items: center; gap: 18px; margin-top: 16px; }
  .odds span { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 30px; line-height: 1.2; }
  .odds i { display: block; height: 22px; border-radius: 999px; background: #f2c14e; }
  .chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: auto; max-width: 624px; }
  .chip { padding: 10px 16px; border: 1.5px solid rgba(242, 193, 78, 0.5); border-radius: 999px; background: rgba(242, 193, 78, 0.1); color: #f2eee1; font-size: 20px; font-weight: 650; }
  .brand { display: flex; align-items: center; gap: 16px; margin-top: 28px; }
  .brand svg { display: block; }
  .brand .name { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 36px; font-weight: 700; }
  .url { margin-left: auto; font: 500 22px ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #b9bfb0; }
  .art { position: absolute; left: 704px; top: 56px; box-sizing: border-box; width: 424px; height: 440px; padding: 28px; border: 2px solid #3a5045; border-radius: 20px; background: #16281f; display: flex; flex-direction: column; }
  .window { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; }
  .window i { display: block; box-sizing: border-box; aspect-ratio: 1; border-radius: 8px; background: rgba(242, 238, 225, 0.8); }
  .window i.now { background: #f2c14e; }
  .window i.free { background: rgba(242, 238, 225, 0.09); }
  .tokens { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 26px; }
  .tokens span, .tokens b { padding: 6px 10px; border: 1.5px solid rgba(242, 193, 78, 0.55); border-radius: 10px; background: rgba(242, 193, 78, 0.12); color: #f2eee1; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 22px; line-height: 1.2; }
  .tokens b { border-style: dashed; color: #f2c14e; font-weight: 400; }
</style>
</head>
<body>
<div class="art" aria-hidden="true">
  <div class="window">
    <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
    <i></i><i></i><i></i><i></i><i></i><i></i><i class="now"></i><i class="free"></i>
    <i class="free"></i><i class="free"></i><i class="free"></i><i class="free"></i><i class="free"></i><i class="free"></i><i class="free"></i><i class="free"></i>
  </div>
  <div class="tokens">
    <span>The</span><span>kitten</span><span>sat</span><span>on</span><span>the</span><b>?</b>
  </div>
</div>
<main class="card">
  <h1>First<em>Prompt</em></h1>
  <div class="odds" aria-hidden="true">
    <div><span>mat</span><i style="width: 100%"></i></div>
    <div><span>rug</span><i style="width: 56%; opacity: 0.72"></i></div>
    <div><span>cushion</span><i style="width: 30%; opacity: 0.5"></i></div>
    <div><span>windowsill</span><i style="width: 15%; opacity: 0.34"></i></div>
  </div>
  <div class="chips">
    <span class="chip">Tokens</span>
    <span class="chip">Temperature</span>
    <span class="chip">Context window</span>
    <span class="chip">Prompt lab</span>
  </div>
  <div class="brand">
    <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><rect x="1" y="1" width="46" height="46" rx="11" fill="#f2c14e"/><text x="24" y="35" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="700" fill="#1d332b">F</text></svg>
    <span class="name">FirstPrompt</span>
    <span class="url">aariv.xyz/firstprompt</span>
  </div>
</main>
</body>
</html>`;

/* ---------- PNG codec (8 bit RGB and RGBA, no interlacing) ---------- */

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG file');
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat = [];
  for (let offset = 8; offset + 12 <= buf.length;) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (crc32(buf.subarray(offset + 4, offset + 8 + length)) !== buf.readUInt32BE(offset + 8 + length)) {
      throw new Error(`corrupt ${type} chunk`);
    }
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const depth = data[8];
      const colorType = data[9];
      if (depth !== 8 || (colorType !== 2 && colorType !== 6)) throw new Error(`unsupported PNG format: depth ${depth}, type ${colorType}`);
      if (data[10] !== 0 || data[11] !== 0 || data[12] !== 0) throw new Error('unsupported PNG compression, filter or interlace');
      channels = colorType === 2 ? 3 : 4;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    const row = pixels.subarray(y * stride, (y + 1) * stride);
    const prior = y ? pixels.subarray((y - 1) * stride, y * stride) : null;
    raw.copy(row, 0, pos, pos + stride);
    pos += stride;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? row[x - channels] : 0;
      const up = prior ? prior[x] : 0;
      const corner = prior && x >= channels ? prior[x - channels] : 0;
      if (filter === 1) row[x] = (row[x] + left) & 0xff;
      else if (filter === 2) row[x] = (row[x] + up) & 0xff;
      else if (filter === 3) row[x] = (row[x] + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) row[x] = (row[x] + paeth(left, up, corner)) & 0xff;
      else if (filter !== 0) throw new Error(`unsupported PNG filter ${filter}`);
    }
  }
  return { width, height, channels, pixels };
}

function encodePng({ width, height, channels, pixels }) {
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = channels === 3 ? 2 : 6;
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* Averages each SCALE x SCALE block. Colors are weighted by alpha so transparent edges stay clean. */
function downsample(image) {
  const { channels, pixels } = image;
  const width = image.width / SCALE;
  const height = image.height / SCALE;
  const opaque = channels === 3 || !pixels.some((v, i) => i % 4 === 3 && v !== 255);
  const outChannels = opaque ? 3 : 4;
  const out = Buffer.alloc(width * height * outChannels);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dy = 0; dy < SCALE; dy += 1) {
        for (let dx = 0; dx < SCALE; dx += 1) {
          const i = ((y * SCALE + dy) * image.width + x * SCALE + dx) * channels;
          const alpha = channels === 4 ? pixels[i + 3] : 255;
          r += pixels[i] * alpha;
          g += pixels[i + 1] * alpha;
          b += pixels[i + 2] * alpha;
          a += alpha;
        }
      }
      const o = (y * width + x) * outChannels;
      out[o] = Math.round(r / a);
      out[o + 1] = Math.round(g / a);
      out[o + 2] = Math.round(b / a);
      if (outChannels === 4) out[o + 3] = Math.round(a / (SCALE * SCALE));
    }
  }
  return { width, height, channels: outChannels, pixels: out };
}

/* ---------- Capture ---------- */

function findChrome() {
  // This repository has a content scan that rejects vendor names in any text file, so no
  // vendor-named browser path is listed here. On macOS set CHROME_PATH to the installed
  // Chrome or Chromium binary before running this script.
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('Chrome not found; set CHROME_PATH to a Chrome or Chromium binary');
  return found;
}

function serveCard(html) {
  const body = Buffer.from(html, 'utf8');
  const server = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-length': body.length });
    res.end(body);
  });
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolvePromise({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

function capture(url, workDir) {
  const shot = join(workDir, 'capture.png');
  const args = [
    '--headless=new',
    `--user-data-dir=${join(workDir, 'profile')}`,
    `--screenshot=${shot}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    `--force-device-scale-factor=${SCALE}`,
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-sync',
    '--disable-background-networking',
    '--disable-component-update',
    '--metrics-recording-only',
    '--mute-audio',
    '--lang=en-US',
    '--virtual-time-budget=2000',
    '--run-all-compositor-stages-before-draw',
    url,
  ];
  return new Promise((resolvePromise, reject) => {
    const chrome = spawn(findChrome(), args, { stdio: 'ignore' });
    const timer = setTimeout(() => {
      chrome.kill('SIGKILL');
      reject(new Error('Chrome capture timed out'));
    }, 60000);
    chrome.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    chrome.once('exit', (code) => {
      clearTimeout(timer);
      if (code === 0 && existsSync(shot)) resolvePromise(readFileSync(shot));
      else reject(new Error(`Chrome capture failed (exit ${code})`));
    });
  });
}

async function main() {
  const workDir = mkdtempSync(join(tmpdir(), 'og-preview-'));
  let handle = null;
  try {
    handle = await serveCard(CARD);
    const shot = await capture(handle.url, workDir);
    const image = decodePng(shot);
    if (image.width !== WIDTH * SCALE || image.height !== HEIGHT * SCALE) {
      throw new Error(`captured ${image.width}x${image.height}, expected ${WIDTH * SCALE}x${HEIGHT * SCALE}`);
    }
    const png = encodePng(downsample(image));
    mkdirSync(dirname(OUTPUT), { recursive: true });
    writeFileSync(OUTPUT, png);
    console.log(`${OUTPUT} ${WIDTH}x${HEIGHT} ${png.length} bytes sha256 ${createHash('sha256').update(png).digest('hex')}`);
  } finally {
    if (handle) {
      handle.server.closeAllConnections();
      await new Promise((done) => handle.server.close(done));
    }
    rmSync(workDir, { recursive: true, force: true });
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(130));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
