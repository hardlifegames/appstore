'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const admin = location.pathname === '/admin/';
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const pause = () => new Promise(resolve => setTimeout(resolve, 25));
  async function until(test, message) {
    for (let i=0; i<160; i++) {
      if (test()) return;
      await pause();
    }
    throw Error(message);
  }
  function report(message) {
    const result = new Image();
    result.src = '/result?message=' + encodeURIComponent(message);
  }
  window.addEventListener('error', e => report(e.message || 'Erro de script'));
  window.addEventListener('securitypolicyviolation', e => report('CSP ' + e.violatedDirective));
  const catalog = {schemaVersion:2, store:{name:'Loja'}, products:[
    {id:'demo', type:'game', name:'Jogo', status:['Destaque'], platforms:[],
     logo:'./assets/products/demo/logo.png', banner:'./assets/products/demo/banner.png',
     screenshots:['./assets/products/demo/one.png','./assets/products/demo/two.png']}
  ]};
  let mode = 'ok';
  const requests = [];
  window.fetch = async (url, options) => {
    if (!admin) return Response.json(catalog);
    check(url.startsWith('https://api.github.com/repos/hardlifegames/appstore/contents/'), 'Destino');
    check(options.headers.Authorization === 'Bearer github_pat_fixture', 'Autorização');
    check(options.credentials === 'omit' && options.redirect === 'error', 'Opções de envio');
    requests.push({url,options});
    if (mode === 'expired') return Response.json({}, {status:401});
    if (mode === 'conflict') return Response.json({}, {status:409});
    if (options.method === 'GET') return Response.json({sha:'original',content:btoa(JSON.stringify(catalog))});
    return Response.json({content:{sha:'novo'},commit:{sha:'1234567'}});
  };
  async function storeTest() {
    await until(() => document.querySelector('#productsGrid article'), 'Exibição do catálogo');
    document.querySelector('[data-filter="jogo"]').click();
    document.querySelector('#productsGrid [data-details]').click();
    check(document.querySelectorAll('.gallery img').length === 2, 'Galeria');
    check($('modalTitle').textContent === 'Jogo', 'Detalhes');
  }
  async function panelTest() {
    const login = async () => {
      $('token').value = 'github_pat_fixture';
      $('connect').click();
      await until(() => !$('app').classList.contains('hidden'), 'Conexão simulada');
      check(!$('token').value, 'Limpeza do campo');
    };
    await login();
    $('products').firstChild.click();
    $('videoUrl').value = 'http://example.org/';
    $('save').click();
    await until(() => $('msg').textContent.includes('HTTPS'), 'Validação local');
    check(requests.length === 1, 'Envio antecipado');
    $('videoUrl').value = 'https://example.org/';
    const canvas = document.createElement('canvas');
    const png = await new Promise(resolve => canvas.toBlob(resolve));
    for (const content of ['exemplo', png]) {
      const transfer = new DataTransfer();
      transfer.items.add(new File([content], 'logo.png', {type:'image/png'}));
      $('logoFile').files = transfer.files;
      $('logoFile').dispatchEvent(new Event('change'));
      await until(() => !$('logoFile').disabled, 'Preparação de imagem');
      if (content !== png) check(requests.length === 1, 'Recusa de formato incompatível');
    }
    check(requests.length === 2 && requests[1].url.includes('/assets/products/demo/'), 'Envio de imagem');
    mode = 'conflict';
    $('name').value = 'Rascunho';
    $('save').click();
    await until(() => $('msg').textContent.includes('Conflito'), 'Aviso de conflito');
    check($('name').value === 'Rascunho' && $('products').textContent.includes('Jogo'), 'Preservação do rascunho');
    mode = 'ok';
    $('save').click();
    await until(() => $('msg').textContent.includes('Publicado'), 'Publicação simulada');
    const body = JSON.parse(requests.at(-1).options.body);
    check(body.sha === 'original' && body.branch === 'main', 'Versão base');
    check(JSON.parse(atob(body.content)).products[0].status.includes('Destaque'), 'Preservação do destaque');
    $('logout').click();
    check(!$('login').classList.contains('hidden'), 'Saída');
    await login();
    const now = Date.now();
    Date.now = () => now + 901000;
    document.dispatchEvent(new Event('visibilitychange'));
    check($('loginMsg').textContent.includes('inatividade'), 'Inatividade');
    await login();
    mode = 'expired';
    $('reload').click();
    await until(() => $('loginMsg').textContent.includes('recusou'), 'Recusa de sessão');
    check(!localStorage.length && !sessionStorage.length, 'Armazenamento');
  }
  window.addEventListener('load', async () => {
    try {
      await (admin ? panelTest() : storeTest());
      await pause();
      report('ok');
    } catch (e) { report(e.message); }
  });
})();
