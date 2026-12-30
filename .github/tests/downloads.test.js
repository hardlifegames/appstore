'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {Readable} = require('node:stream');
const {files,checkRelease,download,saveVerified,verifySigner,verifyApk} = require('../scripts/downloads.js');
const digest = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const url = 'https://github.com/hardlifegames/appstore/releases/download/v1/demo.apk';
function data(extra={}) {
  return {schemaVersion:2, store:{}, products:[{id:'demo',name:'Demo',platforms:[
    {id:'android', label:'Android',status:'available',downloadUrl:url,sha256:digest,...extra}
  ]}]};
}
const [item] = files(data());
const release = () => ({immutable:true,tag_name:'v1',draft:false,assets:[
  {name:'demo.apk',browser_download_url:url,state:'uploaded',size:3,digest:'sha256:'+digest}
]});
test('origem e formato oficiais, com hash obrigatório para cada arquivo', () => {
  assert.equal(item.kind,'apk');
  for (const downloadUrl of [url.replace('appstore','other'), url.replace('github.com','example.org'),
    url.replace('apk','exe'),url+'?x=1',url.replace('/v1/','/../'), url+'#fragment']) {
    assert.throws(()=>files(data({downloadUrl})));
  }
  assert.throws(()=>files(data({sha256:''})));
  assert.throws(()=>files(data({sha256:'g'.repeat(64)})));
  assert.equal(files(data({id:'windows',downloadUrl:url.replace('.apk','.msi')}))[0].kind,'msi');
  assert.equal(files(data({id:'book',downloadUrl:url.replace('.apk','.pdf')}))[0].kind,'pdf');
  assert.equal(files(data({status:'planned'})).length,0);
});
test('web limitada às páginas oficiais, sem confundir arquivo com página',()=>{
  assert.equal(files(data({id:'web',downloadUrl:'https://hardlifegames.github.io/demo/'})).length,0);
  for (const downloadUrl of [url,'https://example.org/','https://hardlifegames.github.io/app.apk'])
    assert.throws(()=>files(data({id:'web',downloadUrl})));
});
test('versão imutável, concluída, tamanho e digest conferidos',()=>{
  assert.equal(checkRelease(item,release()),3);
  for (const change of [r=>r.immutable=false,r=>r.draft=true,r=>r.assets[0].state='new',
    r=>r.assets[0].size=300000000,r=>r.assets[0].digest='outro',r=>r.assets=[]]) {
    const r=release(); change(r);
    assert.throws(()=>checkRelease(item,r));
  }
});
test('download só segue o redirecionamento oficial e não aceita falha da API',async()=>{
  for (const dest of ['https://example.org/','https://release-assets.githubusercontent.com/demo']) {
    const replies=[Response.json(release()),Response.redirect(dest),new Response('abc')];
    const get=()=>download(item,async()=>replies.shift());
    if (dest.includes('example.org')) await assert.rejects(get,/Destino/);
    else assert.equal((await get()).size,3);
  }
  await assert.rejects(()=>download(item,async()=>new Response(null,{status:503})),/503/);
});
test('SHA-256 verificado nos bytes, inclusive arquivo incompleto ou alterado',async t=>{
  const dir=fs.mkdtempSync(join(tmpdir(),'store-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for (const s of ['abc','abd','ab','abcd']) {
    const save=()=>saveVerified({body:Readable.from([Buffer.from(s)]),size:3},join(dir,s),digest);
    if (s==='abc') await save(); else await assert.rejects(save);
  }
});
test('APK exige um único certificado aprovado previamente para o produto',()=>{
  const line = require('node:tls').rootCertificates[0].trim()+'\n';
  const cert = new (require('node:crypto').X509Certificate)(line);
  const fingerprint = require('node:crypto').createHash('sha256').update(cert.raw).digest('hex');
  verifySigner(line,fingerprint.toUpperCase());
  for (const output of ['',line+line,'invalid'])
    assert.throws(()=>verifySigner(output,fingerprint));
  assert.throws(()=>verifySigner(line,digest),/Certificado/);
  assert.throws(()=>verifyApk('demo.apk','demo',{}),/ANDROID_SIGNERS/);
});
