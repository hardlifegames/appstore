'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Catalog = require('../../catalog.js');
const fixture = () => ({
  schemaVersion:2, store:{name:'Loja'},
  products:[{id:'exemplo', name:'Exemplo', platforms:[
    {id:'web', label:'Web', status:'available', downloadUrl:'https://hardlifegames.github.io/app/'}
  ]}]
});
test('catálogo atual válido e compatível com a leitura pelo painel', () => {
  const file = fs.readFileSync('store-data.json');
  assert(file.length <= Catalog.maxCatalog);
  Catalog.validate(JSON.parse(file));
});
test('plataforma publicada aceita endereço HTTPS e planejada pode ficar sem URL', () => {
  const data = fixture();
  Catalog.validate(data);
  const p = data.products[0].platforms[0];
  p.downloadUrl = '';
  assert.throws(() => Catalog.validate(data));
  p.status = 'planned';
  Catalog.validate(data);
});
test('IDs únicos e status conhecidos', () => {
  for (const change of [
    d => d.products.push(d.products[0]),
    d => d.products[0].platforms.push(d.products[0].platforms[0]),
    d => d.products[0].id = 'Nome com espaços',
    d => d.products[0].platforms[0].status = 'pendente'
  ]) {
    const data = fixture();
    change(data);
    assert.throws(() => Catalog.validate(data));
  }
});
test('links de download e vídeo exigem HTTPS válido', () => {
  for (const url of ['http://example.org/app', 'https://', 'https://example.org/esp aço', 'https://example.org:8080/']) {
    const data = fixture();
    const p = data.products[0];
    p.videoUrl = url;
    assert.throws(() => Catalog.validate(data));
    p.videoUrl = '';
    p.platforms[0].downloadUrl = url;
    assert.throws(() => Catalog.validate(data));
  }
});
test('mídia limitada a caminhos de imagens da loja e até 20 capturas', () => {
  const data = fixture();
  const p = data.products[0];
  p.logo = './assets/products/exemplo/logo.png';
  p.banner = 'https://raw.githubusercontent.com/hardlifegames/appstore/main/assets/products/exemplo/foto.webp';
  p.screenshots = Array(20).fill(p.logo);
  Catalog.validate(data);
  p.screenshots.push(p.logo);
  assert.throws(() => Catalog.validate(data));
  p.screenshots = [];
  for (const url of ['https://example.org/logo.png','assets/products/exemplo/foto.txt','assets/foto.jpg']) {
    p.logo = url;
    assert.throws(() => Catalog.validate(data));
  }
});
test('assinatura e tamanho de imagem', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001', 'hex');
  assert.equal(Catalog.imageType(png), 'image/png');
  assert.equal(Catalog.imageType(Buffer.alloc(100)), null);
  assert.equal(Catalog.imageType(Buffer.concat([png,Buffer.alloc(Catalog.maxBytes)])), null);
});
for (const page of ['index.html', 'admin/index.html']) {
  test('política e recursos locais de ' + page, () => {
    const html = fs.readFileSync(page, 'utf8');
    const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    const rules = policy.split('; ');
    for (const rule of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "base-uri 'none'", "form-action 'none'"]) assert(rules.includes(rule));
    assert(rules.includes(page.startsWith('admin') ? 'connect-src https://api.github.com/repos/hardlifegames/appstore/contents/' : "connect-src 'self'"));
    assert.doesNotMatch(html, /<style|\son\w+=|\sstyle=|<script>/i);
    assert.match(html, /name="referrer" content="no-referrer"/);
  });
}
test('painel inicia bloqueado e mantém a sessão fora do armazenamento persistente', () => {
  const html = fs.readFileSync('admin/index.html','utf8');
  const code = fs.readFileSync('admin/admin.js','utf8');
  assert.match(html, /id="token" disabled/);
  assert.doesNotMatch(code, /localStorage|sessionStorage|document\.cookie|indexedDB/);
  assert.match(code, /redirect: 'error'/);
  assert.match(code, /credentials: 'omit'/);
});
test('destaques respeitam posições, preservam a ordem do catálogo e aceitam a marca antiga', () => {
  const data = fixture();
  const app = data.products[0];
  assert.deepEqual(Catalog.featured(data.products), []);
  app.status = ['Novo', 'Destaque'];
  const game = { ...app, id:'jogo', type:'game', featuredOrder:1 };
  data.products.push(game);
  assert.deepEqual(Catalog.featured(data.products), [game,app]);
  assert.equal(data.products[0], app);
  Catalog.validate(data);
  for (const invalid of [0,-1,'1',1.2]) {
    game.featuredOrder = invalid;
    assert.throws(() => Catalog.validate(data));
  }
});
test('rodapé abre quatro páginas próprias sem substituir o catálogo', () => {
  const home = fs.readFileSync('index.html','utf8');
  const footer = home.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  const workflow = fs.readFileSync('.github/workflows/validate-catalog.yml','utf8');
  assert.doesNotMatch(home, /id="sobre"|<h3>Privacidade|<h3>Aviso de segurança/);
  assert.doesNotMatch(footer, /<article|<p[ >]/);
  const links = [...footer.matchAll(/<a href="\.\/([\w-]+\.html)" target="_blank" rel="noopener noreferrer"[^>]*>([^<]+)<\/a>/g)];
  assert.deepEqual(links.map(m=>m[1]),['sobre.html','termos-de-uso.html','privacidade.html','seguranca.html']);
  for (const [,file,title] of links) {
    const page = fs.readFileSync(file,'utf8');
    assert(page.includes('<h1>'+title+'</h1>'));
    assert(page.includes('href="./index.html#catalogo"'));
    assert(page.includes('Content-Security-Policy'));
    assert(workflow.includes(file));
  }
});
