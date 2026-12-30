'use strict';
const {createHash,X509Certificate} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {Transform} = require('node:stream');
const {pipeline} = require('node:stream/promises');
const Catalog = require('../../catalog.js');
const limit = 256 * 1024 * 1024;

function files(data) {
  return Catalog.validate(data).products.flatMap(p => p.platforms
    .filter(x => x.status === 'available' && x.id !== 'web')
    .map(x => ({product:p.id, url:x.downloadUrl, digest:x.sha256.toLowerCase(), ...Catalog.source(x)})));
}

function checkRelease(item, release) {
  if (!release.immutable || release.draft || release.tag_name !== item.tag)
    throw Error('Publique uma versão imutável em GitHub Releases antes de liberar o arquivo.');
  const asset = release.assets.find(a => a.browser_download_url === item.url && a.name === item.name);
  if (!asset || asset.state !== 'uploaded' || !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > limit)
    throw Error('Arquivo ausente, incompleto ou acima de 256 MiB.');
  if (asset.digest !== 'sha256:' + item.digest) throw Error('SHA-256 divergente no GitHub Releases.');
  return asset.size;
}

async function download(item, request = fetch) {
  const signal = AbortSignal.timeout(180000);
  const meta = await request('https://api.github.com/repos/hardlifegames/appstore/releases/tags/' + encodeURIComponent(item.tag),
    {signal,redirect:'error'});
  if (!meta.ok) throw Error('Falha ao consultar a versão no GitHub (' + meta.status + ').');
  const size = checkRelease(item, await meta.json());
  const first = await request(item.url, {signal,redirect:'manual'});
  if (![301,302,303,307,308].includes(first.status)) throw Error('Resposta inesperada de Releases.');
  const target = new URL(first.headers.get('location'));
  if (target.origin !== 'https://release-assets.githubusercontent.com' || target.username || target.password)
    throw Error('Destino de download fora do serviço oficial de arquivos do GitHub.');
  const response = await request(target, {signal, redirect:'error'});
  if (response.status !== 200 || !response.body) throw Error('Download incompleto.');
  return {body:response.body,size};
}

async function saveVerified({body,size}, path, digest) {
  const hash = createHash('sha256');
  let bytes = 0;
  const meter = new Transform({
    transform(chunk, encoding, done) {
      bytes += chunk.length;
      if (bytes > size || bytes > limit) return done(Error('Arquivo maior que o esperado.'));
      hash.update(chunk);
      done(null,chunk);
    }
  });
  await pipeline(body,meter,fs.createWriteStream(path,{flags:'wx',mode:0o600}));
  if (bytes !== size || hash.digest('hex') !== digest) throw Error('Conteúdo diferente do original.');
}

function verifySigner(output, expected) {
  const certificates = output.match(/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\r?$/gm) || [];
  if (certificates.length !== 1) throw Error('É necessário um único certificado APK em PEM.');
  const fingerprint = new X509Certificate(certificates[0]).fingerprint256.replaceAll(':','');
  if (typeof expected !== 'string' || fingerprint.toLowerCase() !== expected.toLowerCase())
    throw Error('Certificado APK diferente do autorizado.');
}

function verifyApk(path, product, pins) {
  const expected = Object.hasOwn(pins, product) && pins[product];
  if (!expected || !/^[a-f0-9]{64}$/i.test(expected))
    throw Error('Cadastre o certificado SHA-256 de ' + product + ' na variável ANDROID_SIGNERS.');
  const output = execFileSync('apksigner',['verify','--print-certs-pem',path],
    {encoding:'utf8', timeout:90000, maxBuffer:1024*1024, stdio:['ignore','pipe','pipe']});
  verifySigner(output, expected);
}

async function verify(item,pins) {
  const dir = fs.mkdtempSync(join(tmpdir(),'hardlife-'));
  try {
    const file = join(dir,'asset.'+item.kind);
    await saveVerified(await download(item),file,item.digest);
    if (item.kind === 'apk') verifyApk(file,item.product,pins);
    execFileSync('clamscan',['--no-summary','--fail-if-cvd-older-than=3','--max-filesize=256M',
      '--max-scansize=1024M','--alert-exceeds-max=yes','--alert-encrypted=yes',file],
      {timeout:240000,stdio:'pipe'});
    console.log('Arquivo aprovado:',item.product,item.name,item.digest);
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

async function main() {
  const list = files(require('../../store-data.json'));
  if (process.argv[2] === '--count') return console.log(list.length);
  const pins = JSON.parse(process.env.ANDROID_SIGNERS || '{}');
  for (const item of list) {
    try { await verify(item,pins); }
    catch (e) {
      const detail = e.cmd ? 'Falha na verificação com ' + e.cmd.split(' ')[0] : e.message;
      throw Error(item.product + ' / ' + item.name + ' — ' + detail);
    }
  }
  console.log('Arquivos de distribuição verificados:',list.length);
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });
module.exports = {files,checkRelease,download,saveVerified,verifySigner,verifyApk};
