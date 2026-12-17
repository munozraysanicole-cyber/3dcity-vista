/* Página del carrito: lee el carrito que guarda la tienda (localStorage "3dcity-cart"),
   pide los datos de entrega y arma el pedido para enviarlo por WhatsApp.
   Los precios del inventario están SIN ITBIS; aquí se muestran con ITBIS. */
(function () {
  const T = window.TIENDA || {};
  const WHATSAPP = String(T.whatsapp || '').replace(/\D/g, '');
  const ITBIS = typeof T.itbis === 'number' ? T.itbis : 0.18;
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okHex = h => /^#[0-9a-f]{6}$/i.test(h);
  const fmt = n => 'RD$ ' + Math.round(n).toLocaleString('en-US');
  const conItbis = n => Math.round(n * (1 + ITBIS));
  const pct = Math.round(ITBIS * 100);

  const PROVINCIAS = ['Azua', 'Bahoruco', 'Barahona', 'Dajabón', 'Distrito Nacional', 'Duarte', 'El Seibo', 'Elías Piña', 'Espaillat',
    'Hato Mayor', 'Hermanas Mirabal', 'Independencia', 'La Altagracia', 'La Romana', 'La Vega', 'María Trinidad Sánchez', 'Monseñor Nouel',
    'Monte Cristi', 'Monte Plata', 'Pedernales', 'Peravia', 'Puerto Plata', 'Samaná', 'San Cristóbal', 'San José de Ocoa', 'San Juan',
    'San Pedro de Macorís', 'Sánchez Ramírez', 'Santiago', 'Santiago Rodríguez', 'Santo Domingo', 'Valverde'];

  /* ---------- datos guardados ---------- */
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('3dcity-cart') || '[]'); } catch (e) { cart = []; }
  cart = Array.isArray(cart) ? cart.filter(c => c && typeof c.key === 'string' && typeof c.title === 'string' && c.qty > 0)
    .map(c => ({ ...c, qty: Math.min(99, Math.floor(c.qty)), price: typeof c.price === 'number' ? c.price : null })) : [];
  const saveCart = () => { try { localStorage.setItem('3dcity-cart', JSON.stringify(cart)); } catch (e) {} };

  let cli = {};
  try { cli = JSON.parse(sessionStorage.getItem('3dcity-cliente') || '{}') || {}; } catch (e) { cli = {}; }
  const c = { nombre: String(cli.nombre || ''), tel: String(cli.tel || ''), prov: PROVINCIAS.includes(cli.prov) ? cli.prov : '',
    dir: String(cli.dir || ''), ent: cli.ent === 'retiro' ? 'retiro' : 'envio', pago: ['Transferencia', 'Tarjeta', 'Efectivo'].includes(cli.pago) ? cli.pago : 'Transferencia', notas: '' };
  const saveCli = () => { try { sessionStorage.setItem('3dcity-cliente', JSON.stringify({ nombre: c.nombre, tel: c.tel, prov: c.prov, dir: c.dir, ent: c.ent, pago: c.pago })); } catch (e) {} };

  let intento = false, enviado = false;

  /* ---------- carrete mini (igual que en la tienda) ---------- */
  function fxOk(fx) { return ['glow', 'wood', 'clear', 'multi', 'silk', 'matte', 'gloss', 'basic'].includes(fx) ? fx : 'basic'; }
  function paintSpool(el, line) {
    const hex = (Array.isArray(line.hex) ? line.hex : []).filter(okHex);
    const [a = '#888888', b = a, d = b] = hex;
    el.style.setProperty('--c1', a); el.style.setProperty('--c2', b); el.style.setProperty('--c3', d);
    el.dataset.fx = fxOk(line.fx);
    if (hex.length > 1) el.dataset.multi = ''; else delete el.dataset.multi;
  }
  const printerIco = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="8" width="34" height="32" rx="4"/><rect x="12" y="13" width="24" height="18" rx="2"/><path d="M20 17h8v6h-8zM24 23v3"/><path d="M14 35h20"/></svg>';
  function fotoLinea(line) {
    let product;
    if (line.kind === 'p') {
      const parts = line.key.split(':');
      product = (T.impresoras || []).find(p => String(p.id || p.nombre).replace(/[^a-z0-9]/gi, '').toLowerCase() === parts[1]);
      const photo = product && (parts[2] === 'c' && product.fotoCombo || product.foto);
      return photo || line.foto || '';
    }
    const parts = line.key.slice(2).split('|');
    product = (T.filamentos || []).find(f => f.tipo === parts[0] && f.nombre === parts[1] && f.marca === parts[2]);
    return product?.foto || line.foto || '';
  }

  /* ---------- cálculos ---------- */
  function totales() {
    const conPrecio = cart.filter(l => l.price != null);
    const sin = conPrecio.reduce((s, l) => s + l.price * l.qty, 0);
    const con = conPrecio.reduce((s, l) => s + conItbis(l.price) * l.qty, 0);
    const pendientes = cart.filter(l => l.price == null).reduce((s, l) => s + l.qty, 0);
    return { sin, con, itbis: con - sin, pendientes, n: cart.reduce((s, l) => s + l.qty, 0) };
  }
  const telOk = () => c.tel.replace(/\D/g, '').length >= 10;
  const faltan = () => {
    const f = [];
    if (c.nombre.trim().length < 2) f.push('fNombre');
    if (!telOk()) f.push('fTel');
    if (c.ent === 'envio' && !c.prov) f.push('fProv');
    if (c.ent === 'envio' && c.dir.trim().length < 4) f.push('fDir');
    return f;
  };
  const nombreLinea = l => l.kind === 'f' ? `Filamento ${String(l.sub || '').split(' · ')[0]} ${l.title}`.replace(/\s+/g, ' ') : `Impresora ${l.title}`;

  function mensaje() {
    const t = totales();
    const lineas = cart.map(l => `• ${l.qty} × ${nombreLinea(l)} — ${l.price != null ? fmt(conItbis(l.price)) + ' c/u con ITBIS' : 'precio por confirmar'}`);
    const out = [`Hola 3D City${c.nombre.trim() ? ', soy ' + c.nombre.trim() : ''}. Quiero hacer este pedido:`, '', ...lineas, ''];
    if (t.con) {
      out.push(`Subtotal sin ITBIS: ${fmt(t.sin)}`, `ITBIS (${pct} %): ${fmt(t.itbis)}`, `Total estimado con ITBIS: ${fmt(t.con)}${t.pendientes ? ' + filamentos por confirmar' : ''}`);
    } else {
      out.push('Precio de los filamentos: por confirmar');
    }
    out.push('', `Entrega: ${c.ent === 'retiro' ? 'Retiro en tienda' : 'Envío a domicilio — ' + (c.prov || '(provincia)') + (c.dir.trim() ? ', ' + c.dir.trim() : '')}`);
    if (c.tel.trim()) out.push(`Teléfono: ${c.tel.trim()}`);
    out.push(`Pago: ${c.pago}`);
    if (c.notas.trim()) out.push(`Notas: ${c.notas.trim()}`);
    return out.join('\n');
  }
  const waLink = text => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

  /* ---------- pintar ---------- */
  function renderLineas() {
    $('#lines').innerHTML = cart.map((l, k) => {
      const unit = l.price != null ? `${fmt(conItbis(l.price))} c/u con ITBIS` : 'Precio por confirmar';
      const marca = l.kind === 'f' ? esc(String(l.sub || '').split(' · ')[0]) + ' · ' : '';
      return `<li class="ckline">
        <span class="pic" data-photo="${k}">${l.kind === 'f' ? `<span class="spool mini" data-k="${k}"><span class="wind"></span><span class="shine"></span><span class="hub"></span></span>` : printerIco}</span>
        <span><span class="t">${esc(l.title)}</span><br><span class="s">${marca}${unit}</span><br>
          <button type="button" class="rm" data-rm="${k}">Eliminar</button></span>
        <span class="qty"><button type="button" data-q="${k}" data-d="-1" aria-label="Quitar uno de ${esc(l.title)}">−</button><span>${l.qty}</span><button type="button" data-q="${k}" data-d="1" aria-label="Agregar uno de ${esc(l.title)}">+</button></span>
        <span class="lt">${l.price != null ? fmt(conItbis(l.price) * l.qty) + `<small>Sin ITBIS: ${fmt(l.price * l.qty)}</small>` : '<small>Por confirmar</small>'}</span>
      </li>`;
    }).join('');
    $('#lines').querySelectorAll('.spool').forEach(s => paintSpool(s, cart[s.dataset.k]));
    $('#lines').querySelectorAll('[data-photo]').forEach(box => {
      const photo = fotoLinea(cart[box.dataset.photo]);
      if (!/^(fotos\/[^\s]+|https:\/\/unlqjwiambqjhposawrh\.supabase\.co\/storage\/v1\/object\/public\/[^\s]+)$/.test(photo)) return;
      const image = document.createElement('img'); image.alt = ''; image.className = 'cart-photo';
      image.addEventListener('load', () => { box.replaceChildren(image); });
      image.src = photo;
    });
  }

  function render() {
    const t = totales(), vacio = !cart.length;
    $('#hdrN').textContent = t.n;
    $('#cnt').textContent = vacio ? '' : `(${t.n})`;
    $('#vacio').hidden = !vacio || enviado;
    $('#lleno').hidden = vacio;
    $('#mbar').hidden = vacio || enviado;
    $('#sent').hidden = !enviado;
    document.querySelector('.ck').classList.toggle('retiro', c.ent === 'retiro');

    const f = faltan();
    const pasos = [!vacio, !vacio && !f.length, enviado];
    document.querySelectorAll('#steps li').forEach((li, k) => {
      li.classList.toggle('done', pasos[k]);
      li.classList.toggle('on', !pasos[k] && (k === 0 || pasos[k - 1]));
    });
    if (vacio) return;

    renderLineas();
    const filas = [[`Productos`, `${t.n} ${t.n === 1 ? 'artículo' : 'artículos'}`]];
    if (t.con) filas.push(['Subtotal sin ITBIS', fmt(t.sin)], [`ITBIS (${pct} %)`, fmt(t.itbis)]);
    if (t.pendientes) filas.push(['Filamentos sin precio', `${t.pendientes} por confirmar`]);
    filas.push(['Envío', c.ent === 'retiro' ? '<span class="ok">Gratis (retiro)</span>' : 'Por confirmar']);
    $('#sum').innerHTML = filas.map(([a, b]) => `<dt>${a}</dt><dd>${b.includes('class="ok"') ? b : esc(b)}</dd>`).join('');
    const totalLabel = t.pendientes ? 'Total parcial con ITBIS' : 'Total con ITBIS';
    $('#totalLabel').textContent = totalLabel; $('#mTotalLabel').textContent = totalLabel;
    $('#total').textContent = t.con ? fmt(t.con) : 'Por confirmar';
    $('#mTotal').textContent = t.con ? fmt(t.con) : 'Por confirmar';
    $('#sumNote').textContent = t.pendientes ? 'Los filamentos sin precio te los confirmamos por WhatsApp y se suman al total.' : '';

    const msg = mensaje();
    $('#preview').textContent = msg;
    $('#send').href = '#confirmar-pedido';
    $('#mSend').href = '#confirmar-pedido';
    $('#alert').hidden = !(intento && f.length);
    const nombres = { fNombre: 'nombre', fTel: 'teléfono', fProv: 'provincia', fDir: 'dirección' };
    $('#readyStatus').textContent = f.length ? 'Falta completar: ' + f.map(id => nombres[id]).join(', ') + '.' : 'Datos completos. Revisa tu pedido y envía el mensaje en WhatsApp.';
    document.querySelectorAll('.err').forEach(e => e.closest('label').classList.toggle('bad', intento && f.includes(e.dataset.for)));
    document.querySelectorAll('[data-ent]').forEach(b => b.setAttribute('aria-checked', b.dataset.ent === c.ent));
    document.querySelectorAll('[data-pago]').forEach(b => b.setAttribute('aria-checked', b.dataset.pago === c.pago));
  }

  /* ---------- formulario ---------- */
  $('#fProv').innerHTML = '<option value="">Selecciona tu provincia</option>' + PROVINCIAS.map(p => `<option>${esc(p)}</option>`).join('');
  const campos = { fNombre: 'nombre', fTel: 'tel', fProv: 'prov', fDir: 'dir', fNotas: 'notas' };
  Object.entries(campos).forEach(([id, k]) => {
    const el = document.getElementById(id);
    el.value = c[k];
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { c[k] = el.value; saveCli(); render(); });
  });
  if (T.direccion) $('#retiroTxt').textContent = 'En ' + T.direccion;

  document.addEventListener('click', e => {
    const ent = e.target.closest('[data-ent]');
    if (ent) { c.ent = ent.dataset.ent; saveCli(); render(); return; }
    const pago = e.target.closest('[data-pago]');
    if (pago) { c.pago = pago.dataset.pago; saveCli(); render(); return; }
    const q = e.target.closest('[data-q]');
    if (q) {
      const l = cart[+q.dataset.q]; if (!l) return;
      l.qty = Math.min(99, l.qty + +q.dataset.d);
      if (l.qty <= 0) cart.splice(+q.dataset.q, 1);
      saveCart(); render(); return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) { cart.splice(+rm.dataset.rm, 1); saveCart(); render(); return; }
    if (e.target.closest('#olvidarDatos')) {
      Object.assign(c, { nombre: '', tel: '', prov: '', dir: '', ent: 'envio', pago: 'Transferencia', notas: '' });
      Object.keys(campos).forEach(id => { document.getElementById(id).value = ''; });
      try { sessionStorage.removeItem('3dcity-cliente'); localStorage.removeItem('3dcity-cliente'); } catch (_) {}
      intento = false; render(); $('#readyStatus').textContent = 'Se borraron tus datos de este navegador.'; return;
    }
    if (e.target.closest('#vaciar, #vaciar2')) { cart = []; enviado = false; saveCart(); render(); return; }
  });

  let enviando = false;
  async function enviar(e) {
    e.preventDefault();
    const f = faltan();
    if (f.length || !cart.length) {
      e.preventDefault();
      intento = true; render();
      const el = document.getElementById(f[0]);
      if (el) { el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); }
      return;
    }
    if (enviando) return;
    enviando = true;
    const solicitud = JSON.stringify({ cart, c });
    const status = $('#readyStatus'); status.textContent = 'Comprobando disponibilidad y precios…';
    try {
      if (!WHATSAPP) throw new Error('El número de WhatsApp de la tienda aún no está configurado.');
      const response = await fetch('https://unlqjwiambqjhposawrh.supabase.co/rest/v1/catalogo?select=tipo,productos', { headers: { apikey: 'sb_publishable_xPkU6T5_hTadQOXPr520zw_-IVwcbc8' }, signal: AbortSignal.timeout(4500), cache: 'no-store' });
      if (!response.ok) throw new Error('No se pudo comprobar el catálogo.');
      const rows = await response.json();
      // Lo remoto manda; lo de inventario.js que aún no esté allá (4D Lab, Creality) se suma, igual que en datos.js.
      const local = window.INVENTARIO_LOCAL || {};
      const mezclar = (remotos, locales, clave) => Array.isArray(remotos) ? remotos.concat((locales || []).filter(p => !remotos.some(r => clave(r) === clave(p)))) : remotos;
      const filamentos = mezclar(rows.find(row => row.tipo === 'filamentos')?.productos, local.filamentos, p => [p.marca, p.tipo, p.nombre].join('|'));
      const impresoras = mezclar(rows.find(row => row.tipo === 'impresoras')?.productos, local.impresoras, p => String(p.id || p.nombre).toLowerCase());
      if (!Array.isArray(filamentos) || !Array.isArray(impresoras)) throw new Error('El catálogo no está disponible.');
      let cambios = false;
      const totalPorProducto = new Map();
      for (const line of cart) {
        const clave = line.kind === 'p' ? line.key.replace(/:[cs]$/, '') : line.key;
        totalPorProducto.set(clave, (totalPorProducto.get(clave) || 0) + line.qty);
      }
      for (const line of cart) {
        let item, precio;
        if (line.kind === 'f' && line.key.startsWith('f:')) {
          const parts = line.key.slice(2).split('|');
          item = filamentos.find(x => x.tipo === parts[0] && x.nombre === parts[1] && x.marca === parts[2]);
          precio = typeof item?.precio === 'number' ? item.precio : null;
        } else if (line.kind === 'p' && /^p:[a-z0-9]+:[cs]$/.test(line.key)) {
          const parts = line.key.split(':');
          item = impresoras.find(x => String(x.id || x.nombre).replace(/[^a-z0-9]/gi, '').toLowerCase() === parts[1]);
          precio = parts[2] === 'c' ? item?.combo : item?.sola;
          if (typeof precio !== 'number') item = null;
        }
        const clave = line.kind === 'p' ? line.key.replace(/:[cs]$/, '') : line.key;
        if (!item || item.disponible === false || (Number.isInteger(item.stock) && item.stock < totalPorProducto.get(clave))) throw new Error('Un producto ya no está disponible en la cantidad solicitada. Revisa el carrito.');
        if (line.price !== precio) { line.price = precio; cambios = true; }
      }
      if (cambios) { saveCart(); render(); status.textContent = 'Se actualizaron los precios. Revisa el total y vuelve a pulsar para continuar.'; return; }
      if (solicitud !== JSON.stringify({ cart, c })) { render(); status.textContent = 'El carrito o los datos cambiaron. Revísalos y vuelve a pulsar para continuar.'; return; }
      const enlace = waLink(mensaje() + '\n\nPrecios, disponibilidad y envío sujetos a confirmación.');
      status.replaceChildren('Catálogo comprobado. ');
      const link = document.createElement('a'); link.href = enlace; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Abrir WhatsApp'; status.append(link, ' para enviar el mensaje.');
    } catch (error) {
      status.textContent = error.name === 'TimeoutError' ? 'No se pudo comprobar el catálogo. Inténtalo de nuevo.' : error.message;
    } finally { enviando = false; }
  }
  $('#send').addEventListener('click', enviar);
  $('#mSend').addEventListener('click', enviar);

  render();
})();
