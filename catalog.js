'use strict';

// A loja, o painel e o CI usam a mesma política, sem dependências externas.
const Catalog = (() => {
  const raw = 'https://raw.githubusercontent.com/hardlifegames/appstore/main/';
  const maxBytes = 8 * 1024 * 1024;
  const maxCatalog = 1000000;
  const maxScreens = 20;
  const idPattern = /^[a-z0-9][a-z0-9_-]{0,79}$/;
  const mediaPattern = /^assets\/products\/[a-z0-9][a-z0-9_-]{0,79}\/[A-Za-z0-9_-]{1,120}\.(png|jpe?g|webp)$/i;
  function check(ok, message) {
    if (!ok) throw new Error(message);
  }

  function https(value) {
    if (typeof value !== 'string' || value.length > 2048 ||
        !/^https:\/\/[a-z0-9]/i.test(value) || /[\s\\\x00-\x1f\x7f]/.test(value)) return false;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password &&
        !value.split(/[/?#]/)[2].includes('@') && !url.port &&
        /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(url.hostname);
    } catch { return false; }
  }

  const releaseBase = 'https://github.com/hardlifegames/appstore/releases/download/';
  const sha256 = value => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
  function source(x) {
    const url = x.downloadUrl;
    if (!https(url) || new URL(url).href !== url) return null;
    if (x.id === 'web') {
      return /^https:\/\/hardlifegames\.github\.io\/(?:[a-z0-9_-]+\/)*(?:index\.html)?$/i.test(url)
        ? {kind:'web'} : null;
    }
    if (!url.startsWith(releaseBase)) return null;
    const parts = /^([a-zA-Z0-9][a-zA-Z0-9._+-]{0,127})\/([a-zA-Z0-9][a-zA-Z0-9._+-]{0,179}\.(apk|exe|msi|pdf|epub))$/i.exec(url.slice(releaseBase.length));
    if (!parts) return null;
    const [, tag, name, ext] = parts;
    const kind = ext.toLowerCase();
    if (x.id === 'android' && kind !== 'apk') return null;
    if (x.id === 'windows' && !['exe','msi'].includes(kind)) return null;
    return {tag, name, kind};
  }

  function mediaPath(value) {
    if (typeof value !== 'string') return null;
    const path = value.startsWith(raw) ? value.slice(raw.length) : value.replace(/^\.\//, '');
    return mediaPattern.test(path) ? path : null;
  }

  function imageType(b) {
    if (b.length > maxBytes || b.length < 20) return null;
    const at = (offset, s) => Array.from(s).every((c, i) => b[offset+i] === c.charCodeAt(0));
    if (at(0, '\x89PNG\r\n\x1a\n') && at(12, 'IHDR')) return 'image/png';
    if (at(0, '\xff\xd8\xff')) return 'image/jpeg';
    if (at(0, 'RIFF') && at(8, 'WEBP') && at(12, 'VP8') && [32,76,88].includes(b[15])) return 'image/webp';
    return null;
  }

  function isFeatured(p) {
    return (p.status || []).some(s => s.trim().toLowerCase() === 'destaque');
  }

  function featured(products) {
    const rank = p => p.featuredOrder ?? Number.MAX_SAFE_INTEGER;
    return products.filter(isFeatured).sort((a,b) => rank(a) - rank(b));
  }

  function validate(data) {
    const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
    const optional = x => x === undefined || x === '';
    const validId = id => typeof id === 'string' && idPattern.test(id);
    const named = x => typeof x === 'string' && x.trim().length > 0;
    function unique(ids, id) {
      check(validId(id), 'Use um identificador de até 80 caracteres com letras minúsculas, números, hífen ou sublinhado.');
      check(!ids.has(id), 'Identificador duplicado (' + id + ').');
      ids.add(id);
    }
    function fields(o, keys, arrays) {
      for (const key of keys) check(o[key] === undefined || typeof o[key] === 'string', 'Campo de texto inválido (' + key + ').');
      for (const key of arrays) check(o[key] === undefined || (Array.isArray(o[key]) && o[key].every(named)), 'Lista inválida (' + key + ').');
    }
    check(record(data) && data.schemaVersion === 2 && record(data.store) && Array.isArray(data.products), 'Catálogo inválido. Use a versão 2.');
    fields(data.store, ['name','company','slogan','version','updatedAt'], []);
    const logo = data.store.logo;
    check(optional(logo) || logo === './hardlife-store-logo.png' || logo === 'hardlife-store-logo.png' || mediaPath(logo), 'Logo da loja inválido.');
    if (data.emptyMessages !== undefined) check(record(data.emptyMessages) && Object.values(data.emptyMessages).every(v => typeof v === 'string'), 'Mensagens inválidas.');
    const ids = new Set();
    for (const p of data.products) {
      check(record(p) && named(p.name), 'Preencha o nome do produto.');
      unique(ids, p.id);
      fields(p, ['type','category','developer','slogan','shortDescription','fullDescription','updatedAt','version','size','accent'], ['status','tags','features','changelog','screenshots']);
      check(p.featuredOrder === undefined || (Number.isSafeInteger(p.featuredOrder) && p.featuredOrder > 0),
        'Posição de destaque inválida.');
      const screens = p.screenshots || [];
      check(screens.length <= maxScreens, 'Limite de 20 capturas por produto.');
      for (const img of [p.logo, p.banner, ...screens]) {
        check(optional(img) || mediaPath(img), 'Use imagens da pasta assets/products deste repositório (' + p.id + ').');
      }
      check(optional(p.videoUrl) || https(p.videoUrl), 'Use uma URL HTTPS válida para o vídeo.');
      check(Array.isArray(p.platforms), 'Faltam as plataformas de ' + p.id + '.');
      const platforms = new Set();
      for (const x of p.platforms) {
        check(record(x) && named(x.label), 'Preencha o nome da plataforma.');
        unique(platforms, x.id);
        fields(x, ['format','version','size','updatedAt'], ['changelog']);
        check(['planned','available'].includes(x.status), 'Status de plataforma inválido.');
        if (x.status === 'planned' && optional(x.downloadUrl)) continue;
        const file = source(x);
        check(file, 'Origem ou formato inválido para ' + p.id + '. Use um arquivo de Releases da loja ou uma página web oficial.');
        if (file.kind !== 'web' && x.status === 'available') {
          check(sha256(x.sha256), 'Informe o SHA-256 do arquivo (64 dígitos hexadecimais) para ' + p.id + '.');
        }
      }
    }
    return data;
  }

  return Object.freeze({ validate, source, isFeatured, featured, mediaPath, https, imageType, idPattern, maxBytes, maxCatalog, maxScreens });
})();
if (typeof module !== 'undefined') module.exports = Catalog;
