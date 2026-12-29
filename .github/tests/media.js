'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const Catalog = require('../../catalog.js');
const data = Catalog.validate(require('../../store-data.json'));
const media = new Set(['hardlife-store-logo.png']);
for (const src of [data.store.logo, ...data.products.flatMap(p => [p.logo, p.banner, ...(p.screenshots || [])])]) {
  if (Catalog.mediaPath(src)) media.add(Catalog.mediaPath(src));
}
function visit(dir) {
  assert(fs.lstatSync(dir).isDirectory(), 'Diretório de imagens inválido');
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const path = dir + '/' + entry.name;
    if (entry.isDirectory()) visit(path);
    else {
      assert(entry.isFile() && Catalog.mediaPath(path), 'Arquivo de mídia inválido');
      media.add(path);
    }
  }
}
assert(fs.lstatSync('assets').isDirectory());
visit('assets/products');
for (const path of media) {
  const info = fs.lstatSync(path);
  assert(info.isFile() && info.size <= Catalog.maxBytes, 'Tamanho ou tipo inválido em ' + path);
  const expected = path.toLowerCase().split('.').pop().replace(/^jpg$/, 'jpeg');
  const bytes = Buffer.alloc(32);
  const fd = fs.openSync(path, 'r');
  try {
    const n = fs.readSync(fd, bytes, 0, bytes.length, 0);
    assert.equal(Catalog.imageType(bytes.subarray(0,n)), 'image/' + expected, 'Formato inválido em ' + path);
  } finally { fs.closeSync(fd); }
}
console.log(media.size + ' arquivos de imagem verificados.');
