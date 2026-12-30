(() => {
'use strict';
const $ = id => document.getElementById(id);
const API = 'https://api.github.com/repos/hardlifegames/appstore/contents/';
const FILE = 'store-data.json';
const BRANCH = 'main';
const IDLE = 15 * 60 * 1000;
let token = '', sha = '', data = null, selected = -1;
let session = null, lastActive = 0, timer, busy = false;
function notice(id, message, error = false) {
  $(id).textContent = message;
  $(id).classList.remove('hidden');
  $(id).classList.toggle('error', error);
}
function clear(id) {
  $(id).textContent = '';
  $(id).classList.add('hidden');
}
if (window.top !== window.self || !window.isSecureContext || typeof Catalog === 'undefined') {
  notice('loginMsg', 'Abra o painel diretamente em uma aba segura com HTTPS.', true);
  return;
}
function setBusy(value) {
  $('featureDialog').inert = value;
  busy = value;
  $('connect').disabled = $('token').disabled = value;
  $('app').querySelectorAll('button,input,textarea,select').forEach(el => {
    if (el.id !== 'logout' && !el.closest('dialog')) el.disabled = value;
  });
}
function closeEditor() {
  selected = -1;
  $('featured').checked = false;
  $('editor').classList.add('hidden');
  $('remove').classList.add('hidden');
  $('heading').textContent = 'Editor';
  $('editor').querySelectorAll('input,textarea').forEach(el => el.value = '');
  $('platforms').replaceChildren();
  $('mediaMsg').textContent = '';
  previewMedia();
}
function logout(message) {
  $('featureDialog').close();
  session?.abort();
  session = null;
  clearTimeout(timer);
  token = sha = $('token').value = '';
  data = null;
  closeEditor();
  $('products').replaceChildren();
  $('app').classList.add('hidden');
  $('login').classList.remove('hidden');
  clear('msg');
  clear('loginMsg');
  if (message) notice('loginMsg', message, true);
  setBusy(false);
}
function expired() {
  if (!session) return true;
  if (Date.now() - lastActive < IDLE) return false;
  logout('Sessão encerrada por inatividade. Conecte-se novamente.');
  return true;
}
function activity() {
  if (expired()) return;
  lastActive = Date.now();
  clearTimeout(timer);
  timer = setTimeout(expired, IDLE);
}
for (const event of ['pointerdown', 'keydown', 'input', 'scroll']) {
  document.addEventListener(event, activity, {passive:true, capture:true});
}
document.addEventListener('visibilitychange', expired);
window.addEventListener('pagehide', () => logout());

async function run(action, onError) {
  if (busy || expired()) return;
  const active = session;
  setBusy(true);
  try {
    await action(active);
  } catch (e) {
    if (session === active) onError(e.message);
  } finally {
    if (session === active) setBusy(false);
  }
}
function ensure(active) {
  if (active !== session || expired()) throw Error('Sessão encerrada.');
}
async function api(active, path, body) {
  ensure(active);
  if (path !== FILE && !Catalog.mediaPath(path)) throw Error('Destino inválido.');
  const url = API + path + (body ? '' : '?ref=' + BRANCH);
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + token,
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(url, {
    method: body ? 'PUT' : 'GET', headers,
    body: body ? JSON.stringify({...body, branch: BRANCH}) : undefined,
    signal: active.signal, redirect: 'error', credentials: 'omit',
    cache: 'no-store', referrerPolicy: 'no-referrer'
  });
  ensure(active);
  if (response.status === 401) {
    logout('O GitHub recusou o token. Verifique a validade e conecte-se novamente.');
    throw Error('Sessão encerrada.');
  }
  if (response.status === 409) throw Error('Conflito de versão. Copie as edições e recarregue antes de publicar.');
  if (response.status === 403) throw Error('O GitHub recusou a operação. Confira as permissões e os limites de uso.');
  if (!response.ok) throw Error('Falha no GitHub (HTTP ' + response.status + ').');
  const result = await response.json();
  ensure(active);
  return result;
}
async function load(active) {
  const result = await api(active, FILE);
  if (!result.sha || !result.content) throw Error('Não foi possível ler o catálogo.');
  const next = Catalog.validate(JSON.parse(decode(result.content)));
  data = next;
  sha = result.sha;
  closeEditor();
  renderList();
  clear('msg');
}
function decode(s){const b=atob(s.replace(/\s/g,''));return new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0)))}
function encode(s){const a=new TextEncoder().encode(s);let b='';for(let i=0;i<a.length;i+=8192)b+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(b)}
function renderList(){renderFeatureSummary();const root=$('products');root.replaceChildren();data.products.forEach((p,i)=>{const b=document.createElement('button');b.className='product secondary';const left=document.createElement('span');left.textContent=p.name+(Catalog.isFeatured(p)?' ★':'');const small=document.createElement('small');small.textContent=p.id+' · '+(p.category||'Sem categoria');left.append(small);const right=document.createElement('span');right.textContent='Editar →';b.append(left,right);b.onclick=()=>edit(i);root.append(b)})}
function edit(i){closeEditor();selected=i;const p=i<0?{id:'',type:'app',name:'',category:'',slogan:'',shortDescription:'',fullDescription:'',version:'1.0.0',developer:'Hardlife Tec',size:'',tags:[],features:[],platforms:[],screenshots:[],changelog:[],status:['Em breve']}:structuredClone(data.products[i]);$('featured').checked=Catalog.isFeatured(p);$('heading').textContent=i<0?'Novo produto':'Editar: '+p.name;$('editor').classList.remove('hidden');$('remove').classList.toggle('hidden',i<0);['id','type','name','category','slogan','shortDescription','fullDescription','version','developer','size'].forEach(k=>$(k).value=p[k]||'');$('tags').value=(p.tags||[]).join(', ');$('features').value=(p.features||[]).join('\n');$('logo').value=p.logo||'';$('banner').value=p.banner||'';$('screenshots').value=(p.screenshots||[]).join('\n');$('videoUrl').value=p.videoUrl||'';previewMedia();drawPlatforms(p.platforms||[]);$('editor').scrollIntoView({behavior:'smooth'})}
function drawPlatforms(items){const root=$('platforms');root.replaceChildren();items.forEach((p,i)=>{const box=document.createElement('div');box.className='platform';const top=document.createElement('div');top.className='row';const title=document.createElement('b');title.textContent=p.label||('Plataforma '+(i+1));const del=document.createElement('button');del.className='danger';del.textContent='Remover';del.onclick=()=>box.remove();top.append(title,del);box.append(top);
const fields=[['id','Identificador'],['label','Nome'],['format','Formato'],['status','Status'],['version','Versão'],['size','Tamanho'],['downloadUrl','URL HTTPS do download / app web'],['sha256','SHA-256 do arquivo original (exceto web)'],['changelog','Notas da versão (uma por linha)']];
fields.forEach(([k,label])=>{const wrap=document.createElement('div');const l=document.createElement('label');l.textContent=label;let el;if(k==='status'){el=document.createElement('select');[['planned','Em breve'],['available','Disponível']].forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;el.append(o)})}else if(k==='changelog'){el=document.createElement('textarea')}else{el=document.createElement('input')}el.dataset.key=k;el.value=k==='changelog'?(p[k]||[]).join('\n'):(p[k]||'');el.id = 'platform-' + crypto.randomUUID();
l.htmlFor = el.id;
wrap.append(l,el);
if (k === 'sha256') {
  el.maxLength = 64;
  el.spellcheck = false;
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.apk,.exe,.msi,.pdf,.epub';
  picker.id = 'file-' + el.id;
  const caption = document.createElement('label');
  caption.htmlFor = picker.id;
  caption.textContent = 'Calcular pelo arquivo local (sem enviar)';
  const result = document.createElement('small');
  result.setAttribute('role','status');
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    el.value = '';
    picker.disabled = true;
    try {
      if (!file.size || file.size > 256 * 1024 * 1024) throw Error();
      result.textContent = 'Calculando…';
      const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      el.value = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('');
      result.textContent = 'SHA-256 calculado para ' + file.name;
    } catch {
      result.textContent = 'Confira o arquivo (até 256 MiB) ou informe o SHA-256 manualmente.';
    } finally {
      picker.disabled = false;
      picker.value = '';
    }
  };
  wrap.append(caption,picker,result);
}
box.append(wrap);if(k==='label')el.oninput=()=>title.textContent=el.value||'Plataforma'});root.append(box)})}
function getPlatforms(){return [...$('platforms').children].map(box=>{const p={};box.querySelectorAll('[data-key]').forEach(el=>p[el.dataset.key]=el.dataset.key==='changelog'?el.value.split('\n').map(x=>x.trim()).filter(Boolean):el.value.trim());p.changelog=p.changelog||[];p.updatedAt=new Date().toISOString().slice(0,10);return p})}
function previewMedia(){[['logo','logoPreview'],['banner','bannerPreview']].forEach(([field,target])=>{$(target).textContent=$(field).value?'Imagem definida: '+$(field).value:'Nenhuma imagem enviada.'});const urls=$('screenshots').value.split('\n').map(x=>x.trim()).filter(Boolean);$('screenshotsPreview').textContent=urls.length+' imagem(ns) na galeria.'}
function collect(){const old=selected>=0?data.products[selected]:{};const p={...old};['id','type','name','category','slogan','shortDescription','fullDescription','version','developer','size'].forEach(k=>p[k]=$(k).value.trim());p.tags=$('tags').value.split(',').map(x=>x.trim()).filter(Boolean);p.features=$('features').value.split('\n').map(x=>x.trim()).filter(Boolean);p.logo=$('logo').value.trim();p.banner=$('banner').value.trim();p.screenshots=$('screenshots').value.split('\n').map(x=>x.trim()).filter(Boolean);p.videoUrl=$('videoUrl').value.trim();p.platforms=getPlatforms();p.updatedAt=new Date().toISOString().slice(0,10);p.status=(old.status||[]).filter(s=>!['Disponível','Em breve'].includes(s));p.status.push(p.platforms.some(x=>x.status==='available')?'Disponível':'Em breve');p.screenshots=p.screenshots||[];p.changelog=p.changelog||[];updateFeatured(p,$('featured').checked);return p}

async function prepare(file) {
  if (file.size > Catalog.maxBytes) throw Error('Limite de 8 MB por imagem.');
  const type = Catalog.imageType(new Uint8Array(await file.slice(0, 32).arrayBuffer()));
  if (!type || type !== file.type) throw Error('Confira o formato da imagem (PNG, JPG ou WebP).');
  const bitmap = await createImageBitmap(file).catch(() => { throw Error('Imagem ilegível.'); });
  try {
    const {width, height} = bitmap;
    if (width > 8192 || height > 8192 || width * height > 32000000)
      throw Error('Limite de 8192 pixels por lado e 32 megapixels.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const image = await new Promise(resolve => canvas.toBlob(resolve, type, 0.94));
    if (!image || image.size > Catalog.maxBytes) throw Error('Reduza a resolução. A imagem regravada deve caber em 8 MB.');
    return image;
  } finally { bitmap.close(); }
}
async function upload(active, id, file) {
  const image = await prepare(file);
  const extension = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[image.type];
  const path = 'assets/products/' + id + '/' + crypto.randomUUID() + '.' + extension;
  const content = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(Error('Falha ao ler a imagem.'));
    reader.readAsDataURL(image);
  });
  await api(active, path, {message:'Add product media: ' + id, content});
  return 'https://raw.githubusercontent.com/hardlifegames/appstore/main/' + path;
}
function bindUpload(input, field) {
  $(input).onchange = () => {
    const files = [...$(input).files];
    $(input).value = '';
    if (!files.length) return;
    run(async active => {
      const id = $('id').value.trim();
      if (!Catalog.idPattern.test(id)) throw Error('Informe um identificador válido antes de enviar imagens.');
      const gallery = field === 'screenshots';
      const urls = gallery ? $(field).value.split('\n').map(x => x.trim()).filter(Boolean) : [];
      if (gallery && files.length + urls.length > Catalog.maxScreens) throw Error('A galeria aceita até 20 imagens.');
      for (const file of files) {
        $('mediaMsg').textContent = 'Preparando e enviando imagem para o GitHub…';
        urls.push(await upload(active, id, file));
        ensure(active);
        $(field).value = urls.join('\n');
        previewMedia();
      }
      $('mediaMsg').textContent = 'Imagens enviadas ao GitHub. Publique o produto para atualizar a loja.';
    }, error => $('mediaMsg').textContent = 'Falha no envio. ' + error);
  };
}
// A ordem dos destaques é independente da ordem do catálogo.
const dialog = $('featureDialog');
let draft = [];
function updateFeatured(p, enabled) {
  if (enabled === Catalog.isFeatured(p)) return;
  if (enabled) p.status = ['Destaque', ...(p.status || [])];
  else {
    p.status = p.status.filter(s => s.trim().toLowerCase() !== 'destaque');
    delete p.featuredOrder;
  }
}
function renderFeatureSummary() {
  const items = Catalog.featured(data.products);
  $('featureSummary').textContent = items.length
    ? items.map((p,i) => (i+1) + '. ' + p.name).join('   ·   ')
    : 'Nenhum destaque selecionado. A loja exibe a apresentação geral.';
}
function drawDraft(focusId) {
  const list = $('featureOrder'), select = $('featureChoice');
  list.replaceChildren();
  select.replaceChildren(new Option('Escolha um produto…', ''));
  for (const p of data.products) {
    if (!draft.includes(p.id)) select.add(new Option(p.name + ' (' + p.id + ')', p.id));
  }
  $('addFeature').disabled = true;
  select.disabled = select.options.length === 1;
  $('noFeatures').hidden = !!draft.length;
  $('saveFeatures').disabled = JSON.stringify(draft) === JSON.stringify(Catalog.featured(data.products).map(p => p.id));
  draft.forEach((id, index) => {
    const p = data.products.find(x => x.id === id);
    const row = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = (index + 1) + '. ' + p.name;
    const actions = document.createElement('div');
    actions.className = 'row';
    function action(label, title, offset) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'secondary';
      b.textContent = label;
      b.title = title;
      b.setAttribute('aria-label', title + ' ' + p.name);
      b.dataset.action = offset === 0 ? 'remove' : offset < 0 ? 'up' : 'down';
      b.disabled = index + offset < 0 || index + offset >= draft.length;
      b.onclick = () => {
        draft.splice(index,1);
        if (offset) draft.splice(index + offset,0,id);
        drawDraft(offset ? id : draft[index] || draft.at(-1));
      };
      actions.append(b);
    }
    action('↑', 'Subir', -1);
    action('↓', 'Descer', 1);
    action('Retirar', 'Retirar dos destaques', 0);
    row.append(name,actions);
    list.append(row);
    if (id === focusId) {
      row.tabIndex = -1;
      row.focus();
    }
  });
  if (!draft.length && dialog.open) select.focus();
}
$('manageFeatures').onclick = () => {
  draft = Catalog.featured(data.products).map(p => p.id);
  clear('featureError');
  drawDraft();
  dialog.showModal();
};
$('featureChoice').onchange = () => $('addFeature').disabled = !$('featureChoice').value;
$('addFeature').onclick = () => {
  const id = $('featureChoice').value;
  if (!id || draft.includes(id)) return;
  draft.push(id);
  drawDraft(id);
};
$('cancelFeatures').onclick = () => dialog.close();
dialog.oncancel = event => { if (busy) event.preventDefault(); };
dialog.onclose = () => { if (!dialog.open) draft = []; };
$('saveFeatures').onclick = () => run(async active => {
  clear('featureError');
  const next = structuredClone(data);
  for (const p of next.products) {
    const position = draft.indexOf(p.id);
    updateFeatured(p, position !== -1);
    if (position !== -1) p.featuredOrder = position + 1;
    else delete p.featuredOrder;
  }
  await writeCatalog(active, next, 'Update storefront highlights via admin');
  ensure(active);
  dialog.close();
}, error => notice('featureError', error, true));

async function publish(active, remove = false) {
  const next = structuredClone(data);
  if (remove) next.products.splice(selected, 1);
  else if (selected < 0) next.products.push(collect());
  else next.products[selected] = collect();
  await writeCatalog(active, next, 'Update Hardlife Store catalog via admin');
  ensure(active);
  closeEditor();
}
async function writeCatalog(active, next, message) {
  next.store.updatedAt = new Date().toISOString().slice(0, 10);
  const content = JSON.stringify(Catalog.validate(next), null, 2) + '\n';
  if (new TextEncoder().encode(content).length > Catalog.maxCatalog) throw Error('O catálogo excede 1 MB.');
  const result = await api(active, FILE, {message, content:encode(content), sha});
  sha = result.content.sha;
  data = next;
  if (selected >= 0) $('featured').checked = Catalog.isFeatured(data.products[selected]);
  renderList();
  notice('msg', 'Salvo na main. Commit ' + result.commit.sha.slice(0, 7) + '. A loja só muda após a aprovação no GitHub Actions.');
  $('msg').scrollIntoView({block:'center'});
}
function report(message) {
  notice('msg', message, true);
  $('msg').scrollIntoView({block:'center'});
}
$('connect').onclick = () => {
  if (busy) return;
  token = $('token').value.trim();
  $('token').value = '';
  if (!/^github_pat_[a-zA-Z0-9_]+$/.test(token)) return logout('Informe um token de acesso refinado do GitHub.');
  session = new AbortController();
  lastActive = Date.now();
  activity();
  run(async active => {
    await load(active);
    ensure(active);
    $('login').classList.add('hidden');
    $('app').classList.remove('hidden');
  }, message => logout('Falha ao conectar. ' + message));
};
$('reload').onclick = () => run(async active => {
  await load(active);
  ensure(active);
  notice('msg', 'Catálogo recarregado do GitHub.');
}, report);
$('logout').onclick = () => logout();
$('new').onclick = () => edit(-1);
$('cancel').onclick = closeEditor;
$('save').onclick = () => run(publish, report);
$('remove').onclick = () => {
  if (selected >= 0 && confirm('Excluir ' + data.products[selected].name + ' do catálogo e publicar?'))
    run(active => publish(active, true), report);
};
for (const field of ['logo', 'banner', 'screenshots']) $(field).oninput = previewMedia;
bindUpload('logoFile', 'logo');
bindUpload('bannerFile', 'banner');
bindUpload('screenshotsFiles', 'screenshots');
$('addPlatform').onclick=()=>{const a=getPlatforms();a.push({id:'android',label:'Android',format:'APK',status:'planned',version:'1.0.0',downloadUrl:'',size:'',changelog:[]});drawPlatforms(a)};
setBusy(false);
})();
