'use strict';
// Local-only test server. Never supply credentials or contact the GitHub API.
const fs = require('node:fs');
const http = require('node:http');
const {spawn} = require('node:child_process');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {once} = require('node:events');

const files = new Map();
for (const file of ['store.css','store.js','catalog.js','admin/admin.js','admin/admin.css','store-data.json']) {
  files.set('/'+file, fs.readFileSync(file));
}
for (const folder of ['/', '/admin/']) {
  const html = fs.readFileSync('.'+folder+'index.html', 'utf8');
  files.set(folder, html.replace('<script ', '<script src="/fixture.js"></script><script '));
}
files.set('/fixture.js', fs.readFileSync(__dirname + '/fixture.js'));
files.set('/hardlife-store-logo.png', fs.readFileSync('hardlife-store-logo.png'));
const types = {css:'text/css',js:'text/javascript',json:'application/json',png:'image/png'};
async function check(folder) {
  let report;
  const done = new Promise((resolve,reject) => {
    report = message => message === 'ok' ? resolve() : reject(new Error(message));
  });
  const server = http.createServer((req,res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/result') {
      res.writeHead(204).end();
      report(url.searchParams.get('message'));
      return;
    }
    const file = files.get(url.pathname.startsWith('/assets/products/demo/') ? '/hardlife-store-logo.png' : url.pathname);
    if (!file) return res.writeHead(404).end();
    res.setHeader('Content-Type', types[url.pathname.split('.').pop()] || 'text/html; charset=utf-8');
    res.end(file);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const profile = fs.mkdtempSync(join(tmpdir(), 'store-check-'));
  const chrome = spawn('google-chrome', [
    '--headless','--disable-background-networking','--disable-gpu','--no-first-run',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--user-data-dir='+profile, 'http://127.0.0.1:'+server.address().port+folder
  ], {stdio:['ignore','ignore','inherit']});
  chrome.on('error', e => report(e.message));
  chrome.on('exit', code => report('Chrome finalizado (' + code + ')'));
  const timer = setTimeout(() => report('Tempo esgotado em ' + folder), 30000);
  try {
    await done;
    console.log('Chrome OK ' + folder);
  } finally {
    clearTimeout(timer);
    server.close();
    if (chrome.pid && chrome.exitCode === null && chrome.kill()) await once(chrome,'close');
    fs.rmSync(profile, {recursive:true,force:true,maxRetries:5});
  }
}
check('/').then(() => check('/admin/')).catch(e => { console.error(e); process.exitCode = 1; });
