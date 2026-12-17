// Carga el catálogo remoto; si no está disponible, usa el inventario local.
// Lo remoto manda, pero los productos de inventario.js que aún no estén en el
// catálogo remoto (p. ej. 4D Lab y Creality) se agregan al final para que se vean.
(async function () {
  const url = 'https://unlqjwiambqjhposawrh.supabase.co';
  const key = 'sb_publishable_xPkU6T5_hTadQOXPr520zw_-IVwcbc8';
  const clave = {
    filamentos: p => [p.marca, p.tipo, p.nombre].join('|').toLowerCase(),
    impresoras: p => String(p.id || p.nombre).toLowerCase(),
  };
  // copia del inventario local antes de mezclar, para que el carrito pueda volver a comprobar precios
  window.INVENTARIO_LOCAL = { filamentos: (window.TIENDA.filamentos || []).slice(), impresoras: (window.TIENDA.impresoras || []).slice() };
  try {
    const response = await fetch(url + '/rest/v1/catalogo?select=tipo,productos', {
      headers: { apikey: key }, signal: AbortSignal.timeout(4500)
    });
    if (!response.ok) throw new Error('Catálogo no disponible');
    const rows = await response.json();
    for (const row of rows) {
      if (!clave[row.tipo] || !Array.isArray(row.productos)) continue;
      const remotos = row.productos;
      const ya = new Set(remotos.map(clave[row.tipo]));
      const locales = (window.TIENDA[row.tipo] || []).filter(p => !ya.has(clave[row.tipo](p)));
      window.TIENDA[row.tipo] = remotos.concat(locales);
    }
  } catch (error) { console.warn('Usando inventario local:', error); }
  const script = document.createElement('script');
  script.src = document.body.dataset.app === 'carrito.js' ? 'carrito.js?v=8' : 'app.js?v=8';
  document.body.appendChild(script);
})();
