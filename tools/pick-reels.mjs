/**
 * Choose which Khalid episodes the portfolio shows.
 *
 *   node tools/pick-reels.mjs                 opens the picker on localhost
 *   node tools/pick-reels.mjs --set 52,48,63  sets them without the picker
 *
 * Each chosen episode is encoded small enough for the web into src/assets/reels,
 * with a poster. src/data/reels.ts then imports exactly the chosen ones, so the
 * build ships those and nothing else. The originals are only ever read, and this
 * tool never deletes a file.
 *
 * REELS_DIR and FFMPEG override where the videos and the encoder are found.
 */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.REELS_DIR || join(homedir(), 'Desktop', 'Toxic');
const OUT = join(ROOT, 'src', 'assets', 'reels');
const LIST = join(ROOT, 'src', 'data', 'reels.json'); // what the picker reads back
const MODULE = join(ROOT, 'src', 'data', 'reels.ts'); // what the page imports
const PORT = 4340;
const SITE = 'http://localhost:4330/work';
export const MAX = 5;

const FFMPEG = [
  process.env.FFMPEG,
  '/opt/homebrew/bin/ffmpeg',
  '/usr/local/bin/ffmpeg',
  '/Applications/Stremio.app/Contents/MacOS/ffmpeg',
].find((p) => p && existsSync(p));

/** Voiced episodes only: silent exports and A/B trial cuts are working files. */
async function episodes() {
  const files = (await readdir(DIR)).filter(
    (f) => /^Khalid_(Series|Trial|Video).*\.mp4$/.test(f) && !/silent|_TRIAL/.test(f)
  );
  return files
    .map((file) => {
      const series = file.match(/^Khalid_Series_Ep(\d+)/);
      const video = file.match(/^Khalid_Video(\d+)/);
      const id = series ? `s${series[1]}` : video ? video[1] : 't1';
      const title = series ? `Series, episode ${series[1]}` : video ? `Episode ${video[1]}` : 'Trial episode';
      return { id, file, title };
    })
    .sort((a, b) => b.id.localeCompare(a.id, 'en', { numeric: true }));
}

/** Resolves with whatever the command printed. */
const run = (cmd, args, opts = {}) =>
  new Promise((done, stop) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    const out = [];
    let err = '';
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', stop);
    p.on('close', (code) =>
      code ? stop(new Error(err.slice(-600) || `${cmd} exited ${code}`)) : done(Buffer.concat(out))
    );
  });

/** picks: [{ id, title, at }] in display order. */
async function apply(picks, say = console.log) {
  if (!FFMPEG) throw new Error('No ffmpeg found. Set FFMPEG=/path/to/ffmpeg.');
  const known = new Map((await episodes()).map((e) => [e.id, e]));
  if (!picks.length || picks.length > MAX) throw new Error(`Choose between 1 and ${MAX}.`);
  await mkdir(OUT, { recursive: true });

  const list = [];
  for (const [n, pick] of picks.entries()) {
    const e = known.get(String(pick.id));
    if (!e) throw new Error(`Unknown episode ${pick.id}`);
    const at = Math.max(0, Math.min(600, Number(pick.at) || 12));
    const src = join(DIR, e.file);
    const video = join(OUT, `reel-${e.id}.mp4`);
    say(`${n + 1}/${picks.length}  ${e.title}`);
    if (!existsSync(video)) {
      const part = join(OUT, `.reel-${e.id}.part.mp4`);
      // Flat-colour line animation: high CRF costs nothing visible.
      await run(FFMPEG, [
        '-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=540:-2',
        '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '28', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '72k', '-ac', '1', '-map_metadata', '-1', '-movflags', '+faststart', part,
      ]);
      await rename(part, video);
    }
    const still = await run(FFMPEG, [
      '-loglevel', 'error', '-ss', String(at), '-i', src, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-',
    ]);
    await sharp(still).resize({ width: 540 }).webp({ quality: 74 }).toFile(join(OUT, `reel-${e.id}.webp`));
    list.push({ id: e.id, title: String(pick.title || e.title).slice(0, 60), at: Math.round(at * 10) / 10 });
  }

  await writeFile(LIST, JSON.stringify(list, null, 2) + '\n');
  await writeFile(
    MODULE,
    '/* Written by tools/pick-reels.mjs. Run that to change the episodes. */\n' +
      list
        .map((r) => `import v${r.id} from '../assets/reels/reel-${r.id}.mp4?url';\nimport p${r.id} from '../assets/reels/reel-${r.id}.webp?url';\n`)
        .join('') +
      '\nexport const reels: { id: string; title: string; at: number; video: string; poster: string }[] = [\n' +
      list.map((r) => `  { id: '${r.id}', title: ${JSON.stringify(r.title)}, at: ${r.at}, video: v${r.id}, poster: p${r.id} },\n`).join('') +
      '];\n'
  );
  say('Rebuilding the test site');
  await run('npm', ['run', 'build'], { cwd: ROOT });
  say('Done');
  return list;
}

const PAGE = (eps, chosen) => `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>Pick the Khalid reels</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#0b0c14;color:#e9e9ed;font:15px/1.5 system-ui,sans-serif;padding-bottom:210px}
header{padding:28px 28px 18px;max-width:80ch}h1{font-size:30px;font-weight:500;margin:0 0 8px}p{margin:0;color:#b2b6ca}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px;padding:0 28px}
.ep{position:relative;padding:0;border:1px solid #2a2c3a;background:#101220;color:inherit;font:inherit;text-align:left;cursor:pointer}
.ep video{display:block;width:100%;aspect-ratio:9/16;background:#f4ede2}.ep span{display:block;padding:8px 10px;font-size:13px}
.ep[aria-pressed=true]{outline:3px solid #9184d9;outline-offset:-1px}
.ep b{position:absolute;top:8px;right:8px;width:30px;height:30px;display:none;place-items:center;background:#9184d9;color:#0b0c14}
.ep[aria-pressed=true] b{display:grid}:focus-visible{outline:2px solid #c8c2ee;outline-offset:3px}
footer{position:fixed;inset:auto 0 0;background:#101220;border-top:1px solid #34374a;padding:14px 28px;display:flex;gap:18px;align-items:center;flex-wrap:wrap}
#row{display:flex;gap:10px;flex:1;min-width:280px;overflow-x:auto}
.slot{display:grid;gap:5px;flex:0 0 150px;font-size:12px;color:#9397ab}
.slot input{width:100%;background:#0b0c14;border:1px solid #34374a;color:#e9e9ed;font:inherit;font-size:14px;padding:6px 8px}
.slot div{display:flex;gap:4px}.slot button{flex:1;background:none;border:1px solid #34374a;color:inherit;padding:3px;cursor:pointer}
#go{background:#9184d9;color:#0b0c14;border:0;font:inherit;font-weight:600;padding:13px 20px;cursor:pointer}#go:disabled{opacity:.4;cursor:default}
#say{flex-basis:100%;min-height:1.5em;color:#c8c2ee}#say a{color:inherit}
</style>
<header><h1>Pick the Khalid reels</h1><p>Hover to watch, click to choose up to ${MAX}. The moment showing when you click becomes the still image. The order along the bottom is the order on the page, and you can rename each one.</p></header>
<main>${eps.map((e) => `<button class="ep" type="button" aria-pressed="false" data-id="${e.id}" data-title="${e.title}"><b></b><video muted loop playsinline preload="none" data-src="/v/${e.id}"></video><span>${e.title}</span></button>`).join('')}</main>
<footer><div id="row"></div><button id="go" type="button">Put these on the test site</button><div id="say" role="status"></div></footer>
<script>
const MAX=${MAX};let picks=${JSON.stringify(chosen).replace(/</g, '\\u003c')};
const row=document.getElementById('row'),go=document.getElementById('go'),say=document.getElementById('say');
const eps=[...document.querySelectorAll('.ep')];
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const v=e.target.querySelector('video');v.preload='metadata';v.src=v.dataset.src+'#t=12';io.unobserve(e.target)}),{rootMargin:'300px'});
function draw(){eps.forEach(b=>{const i=picks.findIndex(p=>p.id===b.dataset.id);b.setAttribute('aria-pressed',i>=0);b.querySelector('b').textContent=i+1});
 row.replaceChildren(...picks.map((p,i)=>{const d=document.createElement('div');d.className='slot';const n=document.createElement('input');n.value=p.title;n.setAttribute('aria-label','Title for number '+(i+1));n.oninput=()=>p.title=n.value;
  const c=document.createElement('div');[['\\u2190','Move earlier',-1],['\\u2192','Move later',1],['Remove','Remove',0]].forEach(([t,l,m])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-label',l);b.onclick=()=>{const [x]=picks.splice(i,1);if(m)picks.splice(Math.max(0,i+m),0,x);draw()};c.append(b)});
  d.append('Number '+(i+1),n,c);return d}));go.disabled=!picks.length}
eps.forEach(b=>{io.observe(b);const v=b.querySelector('video');b.onmouseenter=b.onfocus=()=>v.play().catch(()=>{});b.onmouseleave=b.onblur=()=>v.pause();
 b.onclick=()=>{const i=picks.findIndex(p=>p.id===b.dataset.id);if(i>=0)picks.splice(i,1);else if(picks.length<MAX)picks.push({id:b.dataset.id,title:b.dataset.title,at:v.currentTime||12});else{say.textContent='That is '+MAX+' already. Remove one first.';return}say.textContent='';draw()}});
go.onclick=async()=>{go.disabled=true;say.textContent='Starting';try{const r=await fetch('/apply',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(picks)});
 if(!r.ok&&!r.body)throw new Error(r.statusText);const rd=r.body.getReader(),td=new TextDecoder();let all='';for(;;){const{done,value}=await rd.read();if(done)break;all+=td.decode(value);say.textContent=all.trim().split('\\n').pop()}
 if(/^Done$/m.test(all)){say.innerHTML='Done. <a href="${SITE}#r-03" target="_blank">Open the test site</a> and refresh it.'}}catch(e){say.textContent='That did not work: '+e.message}go.disabled=false};
draw();
</script></html>`;

const current = async () => JSON.parse(await readFile(LIST, 'utf8').catch(() => '[]'));

function serve() {
  let busy = false;
  const local = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
  createServer(async (req, res) => {
    try {
      // Loopback only, and only for pages this server itself handed out.
      const origin = req.headers.origin;
      if (!local.has(req.headers.host) || (origin && !local.has(origin.replace('http://', '')))) {
        res.writeHead(403).end();
        return;
      }
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(PAGE(await episodes(), await current()));
        return;
      }
      const v = req.method === 'GET' && req.url.match(/^\/v\/([a-z0-9]+)$/);
      const e = v && (await episodes()).find((x) => x.id === v[1]);
      if (e) {
        const path = join(DIR, e.file);
        const { size } = await stat(path);
        const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
        const from = m ? Number(m[1]) : 0;
        const to = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
        if (from > to) {
          res.writeHead(416, { 'content-range': `bytes */${size}` }).end();
          return;
        }
        res.writeHead(m ? 206 : 200, {
          'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-length': to - from + 1,
          ...(m && { 'content-range': `bytes ${from}-${to}/${size}` }),
        });
        const s = createReadStream(path, { start: from, end: to });
        res.on('close', () => s.destroy());
        s.pipe(res);
        return;
      }
      if (req.method === 'POST' && req.url === '/apply') {
        if (busy) {
          res.writeHead(200).end('Still working on the last set\n');
          return;
        }
        let body = '';
        for await (const c of req) if ((body += c).length > 1e4) throw new Error('Too large');
        busy = true;
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
        try {
          await apply(JSON.parse(body), (s) => res.write(s + '\n'));
        } catch (err) {
          res.write(`That did not work: ${err.message.split('\n')[0]}\n`);
        } finally {
          busy = false;
        }
        res.end();
        return;
      }
      res.writeHead(404).end();
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  }).listen(PORT, '127.0.0.1', () => console.log(`Picker: http://localhost:${PORT}`));
}

const set = process.argv.indexOf('--set');
if (set > 0) {
  const picks = process.argv[set + 1].split(',').map((p) => {
    const [id, at] = p.split('@');
    return { id, at };
  });
  await apply(picks);
} else serve();
