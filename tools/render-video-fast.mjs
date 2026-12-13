/* FAST render: real-time Playwright video capture + FFmpeg. (high speed)
   npm run render:video:fast  (env W H OUT FFMPEG_PATH) */
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const W = Number(process.env.W || 1280), H = Number(process.env.H || 720);
const OUT = process.env.OUT || join(root, 'media', 'pavan-kalyan-trailer.mp4');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

function serve() { return new Promise((res) => { const s = http.createServer(async (req, rs) => { try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = normalize(join(root, p)); if (!f.startsWith(root)) { rs.writeHead(403); rs.end(); return; } const d = await readFile(f); rs.writeHead(200, { 'Content-Type': types[extname(f).toLowerCase()] || 'application/octet-stream' }); rs.end(d); } catch { rs.writeHead(404); rs.end(); } }); s.listen(0, '127.0.0.1', () => res({ s, port: s.address().port })); }); }
function run(cmd, args) { return new Promise((res, rej) => { const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('error', rej); p.on('close', (c) => c === 0 ? res() : rej(new Error(cmd + ' ' + c))); }); }

const { s, port } = await serve();
const baseTmp = join(process.env.TEMP || tmpdir(), 'opencode'); await mkdir(baseTmp, { recursive: true }).catch(() => {});
const vidDir = await mkdtemp(join(baseTmp, 'pkvid-'));
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio'] });
try {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir: vidDir, size: { width: W, height: H } } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await page.evaluate(() => window.__ready);
  await page.waitForFunction(() => window.__scene && window.__scene.children.length > 5, null, { timeout: 30000 });
  await page.evaluate(() => { document.body.classList.add('render'); });
  const duration = await page.evaluate(() => window.__duration());
  console.log(`real-time capture duration=${duration}s ${W}x${H}`);
  await page.waitForTimeout((duration + 1.2) * 1000);
  const errors = await page.evaluate(() => (window.__CINEMA && window.__CINEMA.errors) || []);
  console.log('CINEMA.errors count=', errors.length, JSON.stringify(errors.slice(0, 10)));
  await context.close(); // flush video
  const files = readdirSync(vidDir).filter((f) => f.endsWith('.webm')); if (!files.length) throw new Error('no webm captured');
  const webm = join(vidDir, files[0]); await mkdir(dirname(OUT), { recursive: true });
  console.log('encoding ->', OUT);
  await run(FFMPEG, ['-y', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'veryfast', '-movflags', '+faststart', OUT]);
  console.log('DONE video ->', OUT);
} finally { await browser.close(); s.close(); await rm(vidDir, { recursive: true, force: true }).catch(() => {}); }
