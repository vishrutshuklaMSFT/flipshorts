(() => {
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  const update = () => {
    document.documentElement.dataset.theme = scheme.matches ? 'dark' : 'light';
  };
  update();
  scheme.addEventListener('change', update);
  if (window.parent !== window) document.documentElement.dataset.installedOverlay = '';
  if (location.pathname === '/settings.html' && window.parent !== window && location.search === '?inline') {
    document.documentElement.dataset.inlineSettings = '';
  }
})();
