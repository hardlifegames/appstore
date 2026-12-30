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
  const endpoint = 'https://api.github.com/repos/hardlifegames/appstore/contents/store-data.json';
  let stored = btoa(JSON.stringify(catalog)), sha = 'original', writes = 0;
  const readStored = () => JSON.parse(new TextDecoder().decode(
    Uint8Array.from(atob(stored), c => c.charCodeAt(0))));
  const requests = [];
  window.fetch = async (url, options) => {
    if (!admin) {
      const view = structuredClone(catalog);
      view.products.push({id:'app', name:'Aplicativo', type:'app', status:['Destaque'], featuredOrder:1,
        fullDescription:'Descrição de um aplicativo com vários recursos. '.repeat(80),
        platforms:['android','windows','web'].map(id => ({id,label:id,status:'planned'}))});
      view.products.push({id:'other', name:'Outro', type:'app', status:['Novo'], platforms:[]});
      return Response.json(view);
    }
    check(url.startsWith('https://api.github.com/repos/hardlifegames/appstore/contents/'), 'Destino');
    check(options.headers.Authorization === 'Bearer github_pat_fixture', 'Autorização');
    check(options.credentials === 'omit' && options.redirect === 'error', 'Opções de envio');
    requests.push({url,options});
    if (mode === 'expired') return Response.json({}, {status:401});
    if (mode === 'conflict') return Response.json({}, {status:409});
    if (options.method === 'GET') {
      check(url === endpoint + '?ref=main', 'Leitura do catálogo da main');
      return Response.json({sha,content:stored});
    }
    const body = JSON.parse(options.body);
    check(options.method === 'PUT' && body.branch === 'main', 'Gravação na main');
    if (url === endpoint) {
      if (body.sha !== sha) return Response.json({}, {status:409});
      stored = body.content;
      sha = 'catalog-' + (++writes);
    } else {
      check(url.includes('/assets/products/'), 'Destino de mídia');
    }
    return Response.json({content:{sha},commit:{sha:'1234567'}});
  };
  async function checkDetailsScroll(name) {
    const panel = document.querySelector('#modalBackdrop .modal');
    const end = panel.querySelector('.modal-actions [data-close]');
    check(panel.scrollTop === 0, 'Detalhes devem abrir no topo');
    await Promise.all([...panel.querySelectorAll('img')].map(img => img.decode()));
    await Promise.all(document.getAnimations().filter(a => a.animationName === 'pop').map(a => a.finished));
    check(panel.scrollHeight > panel.clientHeight, 'O teste exige conteúdo longo');
    check(['auto','scroll'].includes(getComputedStyle(panel).overflowY), 'Rolagem vertical disponível');
    panel.scrollTop = panel.scrollHeight;
    const rect = end.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    check(rect.top >= Math.max(0,bounds.top) && rect.bottom <= Math.min(innerHeight,bounds.bottom),
      'Botão final visível em ' + name + ' (' + innerWidth + ' x ' + innerHeight + ')');
    check(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2) === end, 'Botão final acessível');
    end.click();
    check(!document.body.classList.contains('modal-open'), 'Catálogo liberado ao fechar');
  }
  async function storeTest() {
    await until(() => document.querySelector('#productsGrid article'), 'Exibição do catálogo');
    const title = () => $('featureSlide').querySelector('h1').textContent;
    check(title() === 'Aplicativo' && $('featurePicks').childElementCount === 2, 'Ordem e seleção da vitrine');
    $('featureSlide').querySelector('[data-details]').click();
    await checkDetailsScroll('aplicativo');
    $('featureNext').click();
    check(title() === 'Jogo' && $('featureSlide').querySelector('.feature-banner'), 'Banner do jogo');
    $('featureSlide').querySelector('[data-details]').click();
    check($('modalTitle').textContent === 'Jogo', 'Detalhes do destaque');
    document.querySelector('[data-close]').click();
    $('featurePrev').click();
    check(title() === 'Aplicativo', 'Destaque anterior');
    $('featurePicks').lastElementChild.click();
    check(title() === 'Jogo', 'Escolha direta do destaque');
    document.querySelector('[data-filter="jogo"]').click();
    document.querySelector('#productsGrid [data-details]').click();
    check(document.querySelectorAll('.gallery img').length === 2, 'Galeria');
    check($('modalTitle').textContent === 'Jogo', 'Detalhes');
    await checkDetailsScroll('jogo');
    document.querySelector('#productsGrid [data-details]').click();
    check(document.querySelector('#modalBackdrop .modal').scrollTop === 0, 'Reabertura no topo');
  }
  async function createAndUpdateApp() {
    const before = readStored().products;
    const initialWrites = writes;
    const field = key => $('platforms').querySelector('[data-key="' + key + '"]');
    const clickAndWait = async (id, message) => {
      const count = requests.length;
      $(id).click();
      await until(() => requests.length === count + 1 && !$(id).disabled &&
        $('msg').textContent.includes(message), 'Operação do painel: ' + id);
    };
    const saveAndReopen = async version => {
      await clickAndWait('save', 'Salvo na main');
      const products = readStored().products;
      check(products.length === before.length + 1, 'Um único cadastro novo');
      check(JSON.stringify(products.slice(0, -1)) === JSON.stringify(before), 'Produtos anteriores intactos');
      const app = products.at(-1);
      check(app.id === 'app-painel' && app.type === 'app' && app.version === version, 'Versão no catálogo');
      check(app.platforms.length === 1 && app.platforms[0].version === version, 'Versão da plataforma');
      await clickAndWait('reload', 'recarregado');
      const entries = [...$('products').children].filter(b => b.textContent.includes('app-painel'));
      check(entries.length === 1, 'Cadastro único após recarregar');
      entries[0].click();
      check($('id').value === 'app-painel' && $('name').value === 'Aplicativo de verificação', 'Cadastro reaberto');
      check($('version').value === version && field('version').value === version, 'Versões após recarregar');
      check($('logo').value === './assets/products/demo/logo.png' &&
        $('screenshots').value.split('\n').length === 2, 'Imagens preservadas');
    };
    $('new').click();
    check(!$('featured').checked, 'Destaque opcional');
    $('featured').click();
    $('id').value = 'app-painel';
    $('name').value = 'Aplicativo de verificação';
    $('category').value = 'Organização';
    $('logo').value = './assets/products/demo/logo.png';
    $('screenshots').value = catalog.products[0].screenshots.join('\n');
    $('version').value = '1.0.0';
    $('addPlatform').click();
    await saveAndReopen('1.0.0');
    check($('featured').checked, 'Destaque salvo no editor');
    check(field('id').value === 'android' && field('status').value === 'planned', 'Cadastro Android em breve');
    $('version').value = field('version').value = '1.1.0';
    $('shortDescription').value = 'Atualização de teste';
    field('status').value = 'available';
    field('downloadUrl').value = 'https://example.org/app-1.1.0.apk';
    $('save').click();
    await until(() => $('msg').textContent.includes('Origem'), 'Recusa de download externo');
    check(writes === initialWrites + 1, 'Origem recusada antes de gravar');
    const release = 'https://github.com/hardlifegames/appstore/releases/download/v1/app-1.1.0.apk';
    field('downloadUrl').value = release;
    const picker = $('platforms').querySelector('input[type=file]');
    const files = new DataTransfer();
    files.items.add(new File(['abc'], 'demo.apk'));
    picker.files = files.files;
    picker.dispatchEvent(new Event('change'));
    const digest = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    await until(() => field('sha256').value === digest, 'Cálculo local de SHA-256');
    field('changelog').value = 'Melhorias na edição';
    await saveAndReopen('1.1.0');
    check(writes === initialWrites + 2, 'Uma gravação por operação');
    check($('shortDescription').value === 'Atualização de teste' && field('changelog').value === 'Melhorias na edição', 'Detalhes da atualização');
    check(field('status').value === 'available' && field('downloadUrl').value === release && field('sha256').value === digest &&
      readStored().products.at(-1).status.includes('Disponível'), 'Download disponível após atualização');
  }
  async function manageHighlights() {
    $('cancel').click();
    const save = async () => {
      $('saveFeatures').click();
      await until(() => !$('featureDialog').open && !$('manageFeatures').disabled, 'Publicação da vitrine');
    };
    const ids = () => Catalog.featured(readStored().products).map(p => p.id).join(',');
    check(ids() === 'demo,app-painel', 'Destaques existentes');
    $('manageFeatures').click();
    $('featureOrder').querySelector('[data-action="down"]').click();
    await save();
    check(ids() === 'app-painel,demo', 'Posições publicadas');
    $('manageFeatures').click();
    $('featureOrder').querySelector('[data-action="remove"]').click();
    await save();
    check(ids() === 'demo' && readStored().products.length === 2, 'Retirada sem excluir o app');
    $('manageFeatures').click();
    $('featureChoice').value = 'app-painel';
    $('featureChoice').dispatchEvent(new Event('change'));
    $('addFeature').click();
    await save();
    check(ids() === 'demo,app-painel', 'Adição pelo organizador');
    $('manageFeatures').click();
    $('featureOrder').querySelector('[data-action="remove"]').click();
    $('featureOrder').querySelector('[data-action="remove"]').click();
    await save();
    check(ids() === '' && readStored().products.length === 2, 'Vitrine vazia mantém catálogo');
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
    await until(() => $('msg').textContent.includes('Salvo na main'), 'Publicação simulada');
    const body = JSON.parse(requests.at(-1).options.body);
    check(body.sha === 'original' && body.branch === 'main', 'Versão base');
    check(readStored().products[0].status.includes('Destaque'), 'Preservação do destaque');
    await createAndUpdateApp();
    await manageHighlights();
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
