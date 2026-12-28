// node build.mjs [--serve]  -> dist/index.html, one self-contained file
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'fs'; import http from 'http';
export async function make(dev) { const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !dev, write: false, format: 'iife', target: 'es2020' });
  const html = readFileSync('index.html', 'utf8').replace('<!--SCRIPT-->', () => '<script>' + r.outputFiles[0].text.replace(/<\/script/g, '<\\/script') + '</script>'); mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', html); return html; }
if (process.argv.includes('--serve')) http.createServer(async (q, s) => { if (q.url.startsWith('/favicon')) return s.writeHead(204).end(); try { const h = await make(true); s.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); s.end(h); } catch (e) { s.writeHead(500); s.end('<pre>' + e.message); } }).listen(5195, () => console.log('http://localhost:5195'));
else make(false).then(h => console.log('dist/index.html', (h.length / 1024 | 0) + ' KB'));
