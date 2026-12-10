(function () {
  try {
    var root = document.documentElement;
    var t = localStorage.getItem('pastillero_tema_preferido') || 'auto';
    var oscuro = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (oscuro) root.classList.add('dark');
    if (localStorage.getItem('pastillero_modo_grande') === 'true') root.classList.add('a11y-large-text');
    if (localStorage.getItem('pastillero_alto_contraste') === 'true') root.classList.add('a11y-high-contrast');
    if (localStorage.getItem('pastillero_reducir_movimiento') === 'true') root.classList.add('a11y-reduced-motion');
  } catch (_) {}
})();
