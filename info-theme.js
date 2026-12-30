'use strict';
(() => {
  let mode;
  try { mode = localStorage.getItem('hardlife-store-theme'); } catch {}
  if (mode !== 'dark' && mode !== 'light') {
    mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = mode;
})();
