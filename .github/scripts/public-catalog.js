'use strict';
// Vincula as imagens à mesma publicação da loja, sem consultar a main em tempo real.
const fs = require('node:fs');
const Catalog = require('../../catalog.js');
const data = Catalog.validate(require('../../store-data.json'));
const local = value => Catalog.mediaPath(value) || value;
data.store.logo = local(data.store.logo);
for (const p of data.products) {
  p.logo = local(p.logo);
  p.banner = local(p.banner);
  p.screenshots = (p.screenshots || []).map(local);
}
fs.writeFileSync('_site/store-data.json',JSON.stringify(Catalog.validate(data),null,2)+'\n');
