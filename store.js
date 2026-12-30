'use strict';
const fallbackData={store:{name:"Hardlife Store",slogan:"Apps, jogos e livros em um só lugar.",company:"Hardlife Tec",version:"2.0.0",updatedAt:"2026-04-28",logo:"./hardlife-store-logo.png"},products:[{id:"bolso-certo",type:"app",name:"Bolso Certo",slogan:"Organize sua vida financeira de forma completa.",shortDescription:"Controle financeiro completo para organizar receitas, despesas, contas, metas, viagens e relatórios.",fullDescription:"O Bolso Certo é um aplicativo de controle financeiro completo para organizar receitas, despesas, contas, metas, viagens, dívidas, cartões e relatórios.",category:"Finanças",version:"1.0.0",updatedAt:"2026-04-27",size:"Em breve",developer:"Hardlife Tec",status:["Disponível","Destaque"],logo:"",accent:"#10b981",features:["Controle de receitas e despesas","Cadastro de contas e dinheiro em espécie","Metas financeiras","Planejamento de viagens","Relatórios e gráficos"],changelog:["Primeira versão pública do app."],downloads:{googleDrive:"",github:""}},{id:"bolso-facil",type:"app",name:"Bolso Fácil",slogan:"Tipo Bolso Certo, só que mais fácil.",shortDescription:"Controle financeiro simples para Android, com letras grandes e uso direto.",fullDescription:"O Bolso Fácil é uma versão mais simples do Bolso Certo, criada para pessoas que querem controlar o dinheiro sem complicação.",category:"Finanças",version:"1.0.0",updatedAt:"2026-04-27",size:"Em breve",developer:"Hardlife Tec",status:["Disponível","Novo"],logo:"",accent:"#38bdf8",features:["Registrar dinheiro que entrou","Registrar gastos","Controlar contas para pagar","Cadastrar onde está o dinheiro","Letras grandes e modo simples"],changelog:["Primeira versão pública do app."],downloads:{googleDrive:"",github:""}},{id:"vida-em-ordem",type:"app",name:"Vida em Ordem",slogan:"Organize sua rotina, tarefas, metas e lembretes.",shortDescription:"Organização pessoal para tarefas, hábitos, metas, lembretes e rotina semanal.",fullDescription:"O Vida em Ordem ajuda o usuário a organizar tarefas, hábitos, metas, lembretes, projetos, rotina semanal e produtividade em um só lugar.",category:"Organização",version:"1.0.0",updatedAt:"2026-04-27",size:"Em breve",developer:"Hardlife Tec",status:["Disponível"],logo:"",accent:"#6366f1",features:["Organização de tarefas","Controle de hábitos","Metas pessoais","Lembretes","Rotina semanal"],changelog:["Primeira versão pública do app."],downloads:{googleDrive:"",github:""}}],emptyMessages:{jogos:"Ops, ainda não temos jogos por aqui. Mas a diversão está sendo preparada.",livros:"Ops, ainda não temos livros cadastrados. Em breve, novidades em parceria com a Livraria e Editora Uni.",sistemas:"Ops, nenhum sistema disponível no momento. Novas soluções estão a caminho.",lancamentos:"Ops, nenhum lançamento novo agora. Volte em breve."}};
    const state={data:fallbackData,products:[],filter:"todos",search:"",fallback:false},$=id=>document.getElementById(id),els={theme:$("themeBtn"),search:$("searchInput"),clear:$("clearSearch"),chips:$("chips"),products:$("productsGrid"),msg:$("catalogMessage"),stats:$("stats"),modal:$("modalBackdrop"),modalContent:$("modalContent"),toast:$("toast"),copy:$("copyLink"),storeName:$("storeName"),storeSlogan:$("storeSlogan"),storeLogo:$("storeLogo")};
    document.addEventListener("error", event => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement)) return;
      if (img === els.storeLogo) img.parentElement.textContent = "HL";
      else if (img.closest(".cover-art")) img.parentElement.remove();
      else img.remove();
    }, true);
    document.addEventListener("DOMContentLoaded",init);function init(){initTheme();bind();loadStoreData()}
    async function loadStoreData(){showLoading();try{const res=await fetch("./store-data.json?v="+Date.now(),{cache:"no-store",credentials:"omit",redirect:"error"});if(!res.ok)throw new Error("Falha ao carregar o JSON");const data=await res.json();Catalog.validate(data);state.data={store:{...fallbackData.store,...(data.store||{})},products:data.products,emptyMessages:{...fallbackData.emptyMessages,...(data.emptyMessages||{})}};state.fallback=false}catch(e){console.warn(e);state.data=fallbackData;state.fallback=true;showToast("Não foi possível carregar o JSON. Exibindo catálogo básico interno.")}state.products=state.data.products||[];updateStore();renderStats();renderFeatured();renderProducts()}
    function bind(){els.theme.addEventListener("click",toggleTheme);els.search.addEventListener("input",()=>{state.search=els.search.value.trim();els.clear.classList.toggle("show",!!state.search);renderProducts()});els.clear.addEventListener("click",()=>{els.search.value="";state.search="";els.clear.classList.remove("show");renderProducts();els.search.focus()});els.chips.addEventListener("click",e=>{const b=e.target.closest(".chip");if(!b)return;state.filter=b.dataset.filter;document.querySelectorAll(".chip").forEach(c=>c.classList.remove("active"));b.classList.add("active");renderProducts()});document.addEventListener("click",e=>{const d=e.target.closest("[data-details]");if(d)return openProductDetails(d.dataset.details);if(e.target.closest("[data-close]"))return closeModal();const down=e.target.closest("[data-download]");if(down)showToast(`Você está saindo da Hardlife Store para baixar pelo ${down.dataset.download}.`)});els.modal.addEventListener("click",e=>{if(e.target===els.modal)closeModal()});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});els.copy.addEventListener("click",copyLink)}
    function updateStore(){const s=state.data.store||fallbackData.store;els.storeName.textContent=s.name||"Hardlife Store";els.storeSlogan.textContent=s.slogan||"Apps, jogos e livros em um só lugar.";if(s.logo && els.storeLogo.isConnected)els.storeLogo.src=s.logo}
    function renderStats(){const c={produtos:state.products.length,apps:state.products.filter(p=>normType(p.type)==="app").length,jogos:state.products.filter(p=>normType(p.type)==="jogo").length,livros:state.products.filter(p=>normType(p.type)==="livro").length};els.stats.innerHTML=`${stat("Produtos",c.produtos)}${stat("Apps",c.apps)}${stat("Jogos",c.jogos)}${stat("Livros",c.livros)}`}
    function stat(l,v){return `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`}
function featureIcon(p) {
  const logo = p.logo ? `<img src="${escAttr(p.logo)}" alt="">` : '';
  return `<span class="feature-icon" aria-hidden="true">${logo}<b>${esc(initialsOf(p.name))}</b></span>`;
}

function renderFeatured() {
  const items = state.fallback ? [] : Catalog.featured(state.products);
  const slide = $('featureSlide'), picks = $('featurePicks'), nav = $('featureNav');
  const count = items.length;
  let current = 0;
  nav.hidden = picks.hidden = count < 2;
  picks.replaceChildren();
  if (!count) {
    const store = state.data.store;
    slide.innerHTML = `<div class="feature-text">
      <span class="feature-kicker">Loja oficial</span>
      <h1>${esc(store.name || 'Hardlife Store')}</h1>
      <p>${esc(store.slogan || 'Apps, jogos e livros em um só lugar.')}</p>
      <div class="feature-actions"><a class="btn feature-cta" href="#catalogo">Explorar catálogo ↓</a>
      <a class="btn btn-light" href="./sobre.html" target="_blank" rel="noopener noreferrer">Conhecer a loja</a></div></div>
      <div class="feature-art" aria-hidden="true">${featureIcon(store)}</div>`;
    return;
  }

  function select(index) {
    current = (index + count) % count;
    const p = items[current];
    const artwork = p.banner || p.screenshots?.[0];
    const kind = typeLabel(p.type);
    const meta = [kind, p.category, p.version && 'v' + p.version].filter(Boolean);
    const text = p.slogan || p.shortDescription || p.fullDescription || '';
    const ready = p.platforms.some(x => x.status === 'available' && Catalog.source(x));
    slide.classList.toggle('game-feature', normType(p.type) === 'jogo');
    slide.innerHTML = `
      <div class="feature-art" aria-hidden="true">
        ${featureIcon(p)}
        ${artwork ? `<img class="feature-banner" src="${escAttr(artwork)}" alt="" fetchpriority="high">` : ''}
      </div>
      <div class="feature-text">
        <div class="feature-kicker"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 0C13.5 8 16 10.5 24 12 16 13.5 13.5 16 12 24 10.5 16 8 13.5 0 12 8 10.5 10.5 8 12 0Z"/></svg>Em destaque</div>
        <h1>${esc(p.name)}</h1>
        <div class="feature-meta">${meta.map(v => `<span>${esc(v)}</span>`).join('')}
          ${ready ? '' : '<span>Em breve</span>'}</div>
        ${text ? `<p>${esc(text)}</p>` : ''}
        <div class="feature-actions">
          <button class="btn feature-cta" data-details="${escAttr(p.id)}">Ver detalhes <span aria-hidden="true">↗</span></button>
          <a class="btn btn-light" href="#catalogo">Explorar catálogo</a>
        </div>
      </div>`;
    $('featureCount').textContent = (current + 1) + ' / ' + count;
    Array.from(picks.children).forEach((el, i) => el.setAttribute('aria-pressed', i === current));
    const active = picks.children[current];
    if (active) picks.scrollLeft = active.offsetLeft - (picks.clientWidth - active.offsetWidth) / 2;
  }

  if (count > 1) {
    items.forEach((p,i) => {
      const b = document.createElement('button');
      b.innerHTML = featureIcon(p) + `<span><strong>${esc(p.name)}</strong><small>${esc(typeLabel(p.type))}</small></span>`;
      b.onclick = () => select(i);
      picks.append(b);
    });
    $('featurePrev').onclick = () => select(current - 1);
    $('featureNext').onclick = () => select(current + 1);
    $('destaques').onkeydown = e => {
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      select(current + (e.key === 'ArrowRight' ? 1 : -1));
      picks.children[current].focus({preventScroll:true});
    };
    let start;
    slide.ontouchstart = e => { start = e.touches.length === 1 ? e.touches[0] : null; };
    slide.ontouchend = e => {
      if (!start || e.touches.length) return;
      const end = e.changedTouches[0], dx = end.clientX - start.clientX;
      if (Math.abs(dx) > Math.max(60, Math.abs(end.clientY - start.clientY) * 1.5)) select(current + (dx < 0 ? 1 : -1));
      start = null;
    };
  }
  select(0);
}
    function renderProducts(){const list=filteredProducts();if(state.fallback){els.msg.style.display="block";els.msg.innerHTML=`<div class="state-icon">⚠️</div><h3>Não foi possível carregar a loja agora.</h3><p>Tente novamente em instantes. Enquanto isso, exibimos um catálogo básico interno.</p>`}else els.msg.style.display="none";if(!list.length){els.products.className="";els.products.innerHTML=state.search?empty("🔎","Ops, não encontramos nada com esse nome.","Tente buscar por nome, categoria, tipo, descrição ou tag."):emptyForFilter(state.filter);return}els.products.className="grid";els.products.innerHTML=list.map(card).join("")}
    function filteredProducts(){return state.products.filter(p=>(state.filter==="todos"||normType(p.type)===state.filter)&&(!state.search||searchable(p).includes(norm(state.search))))}
    function searchable(p){return norm([p.name,p.slogan,p.shortDescription,p.fullDescription,p.category,p.type,p.developer,...(Array.isArray(p.tags)?p.tags:[]),...(Array.isArray(p.status)?p.status:[]),...(Array.isArray(p.features)?p.features:[])].filter(Boolean).join(" "))}
    function card(p){const logo=p.logo||"",banner=p.banner||"";return `<article class="product"><div class="cover">${banner?`<div class="cover-art"><img src="${escAttr(banner)}" alt=""></div>`:""}<div class="product-top"><div class="logo">${logo?`<img src="${escAttr(logo)}" alt="">`:""}<span>${esc(initialsOf(p.name))}</span></div><div class="product-head"><h3>${esc(p.name||"Produto")}</h3><p>${esc(p.slogan||"")}</p></div></div></div><div class="product-body"><div class="badges"><span class="badge">${esc(typeLabel(p.type))}</span>${statuses(p).map(s=>`<span class="badge ${badgeClass(s)}">${esc(s)}</span>`).join("")}</div><p class="desc">${esc(p.shortDescription||p.fullDescription||"Descrição em breve.")}</p><div class="meta"><div class="meta-row"><span>Categoria</span><b>${esc(p.category||"Geral")}</b></div><div class="meta-row"><span>Versão</span><b>${esc(p.version||"Em breve")}</b></div><div class="meta-row"><span>Atualizado</span><b>${esc(formatDate(p.updatedAt))}</b></div></div><div class="actions"><button class="btn btn-soft" data-details="${escAttr(p.id)}">Detalhes</button>${platformButtons(p)}</div></div></article>`}
    function platformButtons(p){const platforms=Array.isArray(p.platforms)?p.platforms:[];if(!platforms.length)return '<button class="btn btn-ghost" disabled>Plataformas em breve</button>';return platforms.map(x=>{const url=x.downloadUrl||"",ready=x.status==="available"&&Catalog.source(x),label=esc(x.label||x.id||"Download");return ready?`<a class="btn btn-drive" href="${escAttr(url)}" target="_blank" rel="noopener noreferrer" data-download="${escAttr(label)}">${label} · ${esc(x.format||"Baixar")}</a>`:`<button class="btn btn-ghost" disabled>${label} · Em breve</button>`}).join("")}
    function openProductDetails(id){const p=state.products.find(x=>x.id===id);if(!p)return showToast("Produto não encontrado.");const logo=p.logo||"",features=Array.isArray(p.features)&&p.features.length?p.features:["Recursos em breve."],changelog=Array.isArray(p.changelog)&&p.changelog.length?p.changelog:["Novidades em breve."],platforms=Array.isArray(p.platforms)?p.platforms:[],platformInfo=platforms.length?platforms.map(x=>`<li><strong>${esc(x.label||x.id)}</strong>: ${esc(x.format||"Formato não informado")} — ${esc(x.status==="available"?"Disponível":"Em breve")}${x.version?" · versão "+esc(x.version):""}${x.status==="available"&&x.id!=="web"?`<br>SHA-256 <code class="checksum">${esc(x.sha256)}</code>`:""}</li>`).join(""):"<li>Plataformas em breve.</li>";els.modalContent.innerHTML=`<div class="modal-hero"><div class="modal-logo">${logo?`<img src="${escAttr(logo)}" alt="">`:""}<span>${esc(initialsOf(p.name))}</span></div><div class="modal-title"><div class="badges"><span class="badge">${esc(typeLabel(p.type))}</span>${statuses(p).map(s=>`<span class="badge ${badgeClass(s)}">${esc(s)}</span>`).join("")}</div><h2 id="modalTitle">${esc(p.name||"Produto")}</h2><p>${esc(p.slogan||"")}</p></div><button class="close" data-close aria-label="Fechar">✕</button></div><div class="modal-body">${p.banner?`<img class="product-banner" src="${escAttr(p.banner)}" alt="Imagem de ${escAttr(p.name)}">`:""}<p class="modal-desc">${esc(p.fullDescription||p.shortDescription||"Descrição em breve.")}</p>${Array.isArray(p.screenshots)&&p.screenshots.length?`<div class="list"><h3>Imagens do aplicativo</h3><div class="gallery">${p.screenshots.map((src,n)=>`<img src="${escAttr(src)}" alt="Captura de tela ${n+1} de ${escAttr(p.name)}" loading="lazy">`).join("")}</div></div>`:""}${Catalog.https(p.videoUrl)?`<div class="list"><h3>Vídeo de apresentação</h3><a class="btn btn-soft" href="${escAttr(p.videoUrl)}" target="_blank" rel="noopener noreferrer">Assistir apresentação ↗</a></div>`:""}<div class="modal-meta">${box("Categoria",p.category||"Geral")}${box("Tipo",typeLabel(p.type))}${box("Versão",p.version||"Em breve")}${box("Atualizado em",formatDate(p.updatedAt))}${box("Desenvolvedor",p.developer||"Hardlife Tec")}${box("Plataformas",platforms.map(x=>x.label).join(", ")||"Em breve")}</div><div class="list"><h3>Plataformas e downloads</h3><ul>${platformInfo}</ul></div><div class="list"><h3>Recursos principais</h3><ul>${features.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div><div class="list"><h3>Novidades da versão</h3><ul>${changelog.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div><div class="notice"><strong>Segurança:</strong><br>Baixe aplicativos somente pelos links oficiais publicados na Hardlife Store. Antes de instalar, confira a plataforma, a versão e a origem do arquivo.</div></div><div class="modal-actions">${platformButtons(p)}<button class="btn btn-ghost" data-close>Fechar</button></div>`;els.modal.classList.add("show");document.body.classList.add("modal-open");els.modal.querySelector('.modal').scrollTop=0;const close=els.modal.querySelector(".close");if(close)close.focus({preventScroll:true})}
    function closeModal(){els.modal.classList.remove("show");document.body.classList.remove("modal-open")}
    function box(l,v){return `<div class="box"><span>${esc(l)}</span><b>${esc(v)}</b></div>`}
    function emptyForFilter(f){const m=state.data.emptyMessages||fallbackData.emptyMessages,map={jogo:["🎮","Ops, acho que não tem nada aqui.",m.jogos],livro:["📚","Ops, acho que não tem nada aqui.",m.livros],sistema:["🧩","Ops, acho que não tem nada aqui.",m.sistemas],lancamento:["🚀","Ops, acho que não tem nada aqui.",m.lancamentos],app:["📱","Nenhum app cadastrado no momento.","Em breve novos aplicativos poderão aparecer por aqui."],todos:["🛒","Ops, ainda não temos nada por aqui.","Mas vem novidade da Hardlife Tec."]},i=map[f]||map.todos;return empty(i[0],i[1],i[2])}
    function empty(i,t,x){return `<div class="state"><div class="state-icon">${esc(i)}</div><h3>${esc(t)}</h3><p>${esc(x)}</p></div>`}
    function showLoading(){els.msg.style.display="block";els.msg.innerHTML=`<div class="state-icon">⏳</div><h3>Carregando a Hardlife Store...</h3><p>Buscando o catálogo oficial atualizado.</p>`;els.products.innerHTML="";}
    function initTheme(){let saved=null;try{saved=localStorage.getItem("hardlife-store-theme")}catch(e){}const prefer=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;setTheme(saved||(prefer?"dark":"light"))}
    function setTheme(t){t=t==="dark"?"dark":"light";document.documentElement.setAttribute("data-theme",t);try{localStorage.setItem("hardlife-store-theme",t)}catch(e){}els.theme.textContent=t==="dark"?"☀️":"🌙"}
    function toggleTheme(){setTheme((document.documentElement.getAttribute("data-theme")||"light")==="dark"?"light":"dark")}
    async function copyLink(){try{await navigator.clipboard.writeText(location.href.split("#")[0]);showToast("Link da Hardlife Store copiado.")}catch(e){showToast("Não foi possível copiar automaticamente. Copie pela barra do navegador.")}}
    function showToast(msg){els.toast.textContent=msg;els.toast.classList.add("show");clearTimeout(showToast.t);showToast.t=setTimeout(()=>els.toast.classList.remove("show"),3200)}
    function statuses(p){return Array.isArray(p.status)?p.status:(typeof p.status==="string"&&p.status.trim()?[p.status.trim()]:[])}
    function typeLabel(t){return {app:"App",jogo:"Jogo",livro:"Livro",sistema:"Sistema",lancamento:"Lançamento"}[normType(t)]||"Produto"}
    function normType(t){const v=norm(t),map={game:"jogo",system:"sistema",book:"livro",app:"app",apps:"app",aplicativo:"app",aplicativos:"app",jogo:"jogo",jogos:"jogo",livro:"livro",livros:"livro",sistema:"sistema",sistemas:"sistema",lancamento:"lancamento",lancamentos:"lancamento",lançamento:"lancamento",lançamentos:"lancamento"};return map[v]||v}
    function badgeClass(s) {
      const v = norm(s);
      if (v === "em breve") return "em-breve";
      return ["disponivel", "novo", "destaque", "atualizado"].includes(v) ? v : "";
    }
    function formatDate(v){if(!v)return"Em breve";const d=new Date(v+"T00:00:00");return Number.isNaN(d.getTime())?v:d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"})}
    function initialsOf(n){const w=String(n||"HL").trim().split(/\s+/).filter(Boolean);return w.length===0?"HL":w.length===1?w[0].slice(0,2).toUpperCase():(w[0][0]+w[1][0]).toUpperCase()}
    function norm(v){return String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim()}
    function esc(v){return String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;")}
    function escAttr(v){return esc(v)}
