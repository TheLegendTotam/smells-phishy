#!/usr/bin/env node
// Scores every demo and every .eml/.msg in samples/ with the real site code, in a hidden Chrome or Edge,
// and compares the results with tools/expected-scores.json.
//
//   node tools/test-samples.mjs            run and compare (exit code 1 if anything changed)
//   node tools/test-samples.mjs --update   run and save the results as the new expected scores
//
// Uses only Node's built-in modules. Set CHROME=<path> if Chrome/Edge isn't found automatically.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES = path.join(ROOT, 'samples');
const EXPECTED = path.join(ROOT, 'tools', 'expected-scores.json');
const update = process.argv.includes('--update');

// ---- find a Chromium browser ----
const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].filter(Boolean);
const browser = candidates.find(p => fs.existsSync(p));
if (!browser) { console.error('Could not find Chrome or Edge. Set CHROME=<path to the browser> and try again.'); process.exit(2); }

// ---- tiny local server: the project folder plus a list of sample files ----
const types = { '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/__samples') {
    const list = fs.existsSync(SAMPLES) ? fs.readdirSync(SAMPLES).filter(f => /\.(eml|msg)$/i.test(f)).sort() : [];
    res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(list));
  }
  const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(data);
  });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/tools/test-runner.html`;

// ---- run the page in a hidden browser and read the results it writes into the page ----
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'smells-phishy-test-'));
const html = await new Promise((resolve, reject) => {
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`,
    '--virtual-time-budget=60000', '--dump-dom', url];
  const ch = spawn(browser, args, { stdio: ['ignore', 'pipe', 'ignore'] });
  let out = ''; ch.stdout.on('data', d => out += d);
  const timer = setTimeout(() => { ch.kill(); reject(new Error('The browser took too long.')); }, 180000);
  ch.on('error', reject); ch.on('close', () => { clearTimeout(timer); resolve(out); });
}).finally(() => { server.close(); fs.rmSync(profile, { recursive: true, force: true }); });

const m = html.match(/<pre id="out"[^>]*data-done="1"[^>]*>([\s\S]*?)<\/pre>/) || html.match(/<pre id="out"[^>]*>([\s\S]*?)<\/pre>/);
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
let results;
try { results = JSON.parse(unesc(m[1])); } catch { console.error('The test page did not finish. Is the internet connection up? (Outlook files need it.)'); process.exit(2); }

// ---- compare ----
const expected = fs.existsSync(EXPECTED) ? JSON.parse(fs.readFileSync(EXPECTED, 'utf8')) : {};
let changed = 0, errors = 0;
const rows = results.map(r => {
  const e = expected[r.name];
  let status;
  if (r.verdict === 'error') { status = 'ERROR: ' + r.reason; errors++; }
  else if (!e) status = 'new';
  else if (e.verdict !== r.verdict) { status = `VERDICT CHANGED (was ${e.verdict}, ${e.score}%)`; changed++; }
  else if (e.score !== r.score) { status = `score changed (was ${e.score}%)`; changed++; }
  else status = 'same';
  return { name: r.name, score: r.score == null ? '-' : r.score + '%', verdict: r.verdict, status };
});
for (const n of Object.keys(expected)) if (!results.some(r => r.name === n)) rows.push({ name: n, score: '-', verdict: '-', status: 'missing (file no longer in samples/)' });

const w = k => Math.max(k.length, ...rows.map(r => String(r[k]).length));
const cols = ['name', 'score', 'verdict', 'status'];
const line = r => cols.map(k => String(r[k]).padEnd(w(k))).join('  ');
console.log(line({ name: 'Email', score: 'Score', verdict: 'Verdict', status: 'Compared with expected' }));
console.log(cols.map(k => '-'.repeat(w(k))).join('  '));
rows.forEach(r => console.log(line(r)));
console.log();

if (update) {
  const save = {}; for (const r of results) if (r.verdict !== 'error') save[r.name] = { score: r.score, verdict: r.verdict };
  fs.writeFileSync(EXPECTED, JSON.stringify(save, null, 2) + '\n');
  console.log(`Saved ${Object.keys(save).length} scores to tools/expected-scores.json as the new expected results.`);
  process.exit(errors ? 1 : 0);
}
if (errors || changed) {
  console.log(`${changed} changed, ${errors} error(s). If the changes are what you intended, run: node tools/test-samples.mjs --update`);
  process.exit(1);
}
console.log(`All ${results.length} emails scored the same as expected.`);
