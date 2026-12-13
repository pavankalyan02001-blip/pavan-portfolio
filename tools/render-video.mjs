/* ============================================================
   Render the complete dynamic 3D animation to a RED + BLACK video.
   Playwright (headless Chromium, WebGL) + deterministic frame stepping + FFmpeg.
   Usage: npm run render:video   (env: W=1280 H=720 FPS=30 OUT=media/pavan-kalyan-trailer.mp4 FFMPEG_PATH=ffmpeg)
   ============================================================ */
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const W = Number(process.env.W || 1280), H = Number(process.env.H || 720), FPS = Number(process.env.FPS || 30);
const OUT = process.env.OUT || join(root, 'media', 'pavan-kalyan-trailer.mp4');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html';
        const file = normalize(join(root, p)); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
        const data = await readFile(file); res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream' }); res.end(data);
      } catch { res.writeHead(404); res.end(); }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function run(cmd, args) { return new Promise((resolve, reject) => { const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('error', reject); p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))); }); }

const { server, port } = await serve();
const baseTmp = join(process.env.TEMP || tmpdir(), 'opencode');
await mkdir(baseTmp, { recursive: true }).catch(() => {});
const framesDir = await mkdtemp(join(baseTmp, 'pk3d-'));
console.log(`frames -> ${framesDir}`);

const browser = await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars']
});
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html?render=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready && (window.__CINEMA && true), null, { timeout: 30000 });
  await page.evaluate(() => window.__ready);
  await page.waitForFunction(() => window.__scene && window.__scene.children.length > 0, null, { timeout: 30000 });

  const duration = await page.evaluate(() => window.__duration());
  const frames = Math.max(1, Math.round(duration * FPS));
  console.log(`duration=${duration.toFixed(3)}s frames=${frames} @ ${FPS}fps ${W}x${H}`);
  await page.evaluate(() => window.__renderBegin());

  const pad = String(frames).length;
  for (let i = 0; i < frames; i++) {
    const t = i / FPS;
    await page.evaluate((tt) => window.__renderFrame(tt), t);
    await page.screenshot({ path: join(framesDir, String(i).padStart(pad, '0') + '.png') });
    if (i % 60 === 0) console.log(`frame ${i}/${frames}`);
  }

  const errors = await page.evaluate(() => (window.__CINEMA && window.__CINEMA.errors) || []);
  console.log('CINEMA.errors:', JSON.stringify(errors.slice(0, 20)), `count=${errors.length}`);

  await mkdir(dirname(OUT), { recursive: true });
  console.log('encoding ->', OUT);
  await run(FFMPEG, ['-y', '-framerate', String(FPS), '-i', join(framesDir, `%0${pad}d.png`), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-movflags', '+faststart', OUT]);
  console.log('DONE video ->', OUT);
} finally {
  await browser.close(); server.close();
  await rm(framesDir, { recursive: true, force: true }).catch(() => {});
}
