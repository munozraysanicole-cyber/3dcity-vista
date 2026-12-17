const T = window.TIENDA || {};
const WHATSAPP = String(T.whatsapp || '').replace(/\D/g, '');
const ITBIS = typeof T.itbis === 'number' ? T.itbis : 0.18;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const okHex = h => /^#[0-9a-f]{6}$/i.test(h);
function fxOf(cat, hex) {
  const c = cat.toLowerCase();
  if (c.includes('glow')) return 'glow';
  if (/tpu|tpe|\bpp\b|abs|carbono/.test(c)) return 'tec';
  if (c.includes('wood') || c.includes('madera')) return 'wood';
  if (c.includes('translucent') || c.includes('transl')) return 'clear';
  if (c.includes('rainbow') || hex.length > 1) return 'multi';
  if (c.includes('silk')) return 'silk';
  if (c.includes('mat')) return 'matte';
  if (c.includes('petg')) return 'gloss';
  return 'basic';
}
const ITEMS = (T.filamentos || []).map((f, k) => {
  const hex = (Array.isArray(f.hex) ? f.hex : [f.hex]).filter(okHex);
  if (!hex.length) hex.push('#888888');
  return { id: 'f' + k, brand: f.marca || '', cat: f.tipo || '', name: f.nombre || '', color: f.color || '', hex: hex.slice(0, 3), fx: fxOf(f.tipo || '', hex),
    photo: f.foto || '', label: f.etiqueta || '', ok: f.disponible !== false, price: typeof f.precio === 'number' ? f.precio : null };
});
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
const fmt = n => 'RD$ ' + n.toLocaleString('en-US');
// Los precios se cargan SIN ITBIS (inventario.js / panel admin); la web muestra el precio con ITBIS.
const conItbis = n => Math.round(n * (1 + ITBIS));

const FIN = {
  all:   { label: 'Todos', test: () => true },
  silk:  { label: 'Silk', test: i => /silk/i.test(i.cat), note: 'Brillo sedoso tipo satén. Ideal para figuras, decoración y regalos.' },
  multi: { label: 'Multicolor', test: i => i.fx === 'multi', note: 'Varios colores en un mismo hilo: cambia según el ángulo o a lo largo de la pieza.' },
  matte: { label: 'Mate', test: i => /mat/i.test(i.cat), note: 'Sin brillo y disimula las líneas de capa. Acabado limpio y profesional.' },
  glow:  { label: 'Glow', test: i => i.fx === 'glow', note: 'Brilla en la oscuridad después de recibir luz. Apagamos la página para que lo veas.' },
  clear: { label: 'Translúcido', test: i => i.fx === 'clear', note: 'Deja pasar la luz: lámparas, difusores y piezas con efecto vitral.' },
  wood:  { label: 'Madera', test: i => i.fx === 'wood', note: 'Con fibras de madera: aspecto y textura de madera real.' },
  basic: { label: 'Básico / PLA+', test: i => i.fx === 'basic', note: 'PLA de uso diario: fácil de imprimir, buen acabado y mucha variedad de color.' },
  tec:   { label: 'Técnicos', test: i => i.fx === 'tec', note: 'TPU flexible, PP liviano, ABS resistente al calor y carbono: para piezas que trabajan.' },
  petg:  { label: 'PETG', test: i => /petg/i.test(i.cat), note: 'Más resistente al calor y a los golpes que el PLA. Para piezas funcionales.' },
};
const noteFor = i => (FIN[i.fx === 'gloss' ? 'petg' : i.fx]?.note) || '';

/* ---------- color helpers ---------- */
function lum(hex) {
  const v = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
}
const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
function inkFor(hexes) {
  const L = hexes.reduce((s, h) => s + lum(h), 0) / hexes.length;
  return contrast(L, lum('#111614')) >= contrast(L, 1) ? '#111614' : '#FFFFFF';
}
function paintSpool(el, item) {
  const [a, b = a, c = b] = item.hex;
  el.style.setProperty('--c1', a); el.style.setProperty('--c2', b); el.style.setProperty('--c3', c);
  el.dataset.fx = item.fx;
  if (item.hex.length > 1) el.dataset.multi = ''; else delete el.dataset.multi;
}

/* ---------- stage (page background) ---------- */
let stageItem = null;
function setStage(item) {
  if (item === stageItem) return;
  stageItem = item;
  if (!item) {
    ['--stage', '--ink', '--c1', '--c2', '--c3'].forEach(p => root.style.removeProperty(p));
    document.body.dataset.fx = 'base';
    return;
  }
  const [a, b = a, c = b] = item.hex;
  root.style.setProperty('--c1', a); root.style.setProperty('--c2', b); root.style.setProperty('--c3', c);
  if (item.fx === 'glow') {
    root.style.setProperty('--stage', '#0A0F0D');
    root.style.setProperty('--ink', '#FFFFFF');
  } else {
    root.style.setProperty('--stage', a);
    root.style.setProperty('--ink', inkFor([a, b, c]));
  }
  document.body.dataset.fx = item.fx;
}

/* ---------- spin on scroll ---------- */
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    if (!RM.matches) root.style.setProperty('--spin', (scrollY * .22) + 'deg');
    const top = $('.top');
    top.style.setProperty('--hb', scrollY > 20 ? 1 : 0);
    top.classList.toggle('solid', scrollY > 20);   // en el inicio: sobre el hero oscuro va transparente
    pickActive();
  });
}, { passive: true });

/* ---------- zona de la página ---------- */
let zone = 'base';

/* ---------- explorer ---------- */
const state = { brand: 'all', fin: 'all', query: '', list: [], active: null };
const brandCount = b => ITEMS.filter(i => b === 'all' || i.brand === b).length;
function chips() {
  const fb = $('#fBrand'), ff = $('#fFin');
  fb.innerHTML = [['all', 'Todas las marcas'], ...[...new Set(ITEMS.map(i => i.brand).filter(Boolean))].map(b => [b, b])]
    .map(([v, l]) => `<button class="chip" type="button" data-brand="${v}" aria-pressed="${state.brand === v}">${l}<small>${brandCount(v)}</small></button>`).join('');
  ff.innerHTML = Object.entries(FIN).map(([k, f]) => {
    const n = ITEMS.filter(i => (state.brand === 'all' || i.brand === state.brand) && f.test(i)).length;
    return n ? `<button class="chip" type="button" data-fin="${k}" aria-pressed="${state.fin === k}">${f.label}<small>${n}</small></button>` : '';
  }).join('');
}
const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
function renderRows() {
  state.list = ITEMS.filter(i => (state.brand === 'all' || i.brand === state.brand) && FIN[state.fin].test(i) && [i.name, i.brand, i.cat, i.color].join(' ').toLocaleLowerCase('es').includes(state.query));
  $('#rows').innerHTML = state.list.map(i => `
    <li class="row${i.ok ? '' : ' out'}" data-id="${i.id}">
      <button class="row-main" type="button" data-view="${i.id}">
        <span class="spool mini"><span class="wind"></span><span class="shine"></span><span class="hub"></span></span>
        <span><strong>${esc(i.name)}</strong><span class="s">${esc(i.brand)} · ${esc(i.cat)}</span><span class="catalog-price">${i.price != null ? fmt(conItbis(i.price)) + ' con ITBIS' : 'Precio por consultar'}</span>${i.ok ? '' : '<span class="tag">Agotado</span>'}<span class="view-details">Ver foto y detalles <span aria-hidden="true">→</span></span></span>
      </button>
      ${i.ok ? `<button class="add${inCart(fkey(i.id)) ? ' done' : ''}" type="button" data-add="${i.id}" aria-label="Agregar ${esc(i.brand + ' ' + i.cat + ' ' + i.name)} al carrito">${inCart(fkey(i.id)) ? check : plus}</button>` : ''}
    </li>`).join('');
  $('#rows').querySelectorAll('.row').forEach((li, k) => {
    paintSpool(li.querySelector('.spool'), state.list[k]);
  });
  $('#count').textContent = state.list.length ? `${state.list.length} ${state.list.length === 1 ? 'color' : 'colores'}` : 'No encontramos filamentos. Prueba otra búsqueda o cambia los filtros.';
  state.active = null;
  if (!state.list.length) { $('#pName').textContent = 'Sin resultados'; $('#pMeta').textContent = ''; $('#pNote').textContent = ''; $('#pAdd').disabled = true; $('#pView').disabled = true; return; }
  $('#pView').disabled = false;
  pickActive(true);
}
function setActive(item) {
  if (state.active === item) return;
  state.active = item;
  document.querySelectorAll('.row.is-active').forEach(r => r.classList.remove('is-active'));
  if (!item) return;
  document.querySelector(`.row[data-id="${item.id}"]`)?.classList.add('is-active');
  paintSpool($('#bigSpool'), item);
  $('#pName').textContent = item.name;
  $('#pMeta').textContent = `${item.brand} · ${item.cat} · ${item.color} · ` + (item.price != null ? `${fmt(conItbis(item.price))} con ITBIS` : 'Precio por consultar') + (item.ok ? '' : ' · Agotado');
  $('#pNote').textContent = noteFor(item);
  syncPanelAdd();
  if (zone === 'explorer') setStage(item);
}
function syncPanelAdd() {
  if (!state.active) return;
  $('#pAdd').disabled = !state.active.ok;
  if (!state.active.ok) { $('#pAdd').textContent = 'Agotado'; return; }
  $('#pAdd').textContent = inCart(fkey(state.active.id)) ? 'Agregar otro' : 'Agregar al carrito';
}
function pickActive(force) {
  if (zone !== 'explorer' && !force) return;
  const rows = document.querySelectorAll('#rows .row');
  if (!rows.length) return;
  const mobile = innerWidth <= 860;
  let line = innerHeight * .5;
  if (mobile) { const pb = $('.panel').getBoundingClientRect().bottom; line = pb + (innerHeight - pb) * .28; }
  let best = null, bd = Infinity;
  rows.forEach((r, k) => {
    const b = r.getBoundingClientRect(); const d = Math.abs((b.top + b.bottom) / 2 - line);
    if (d < bd) { bd = d; best = k; }
  });
  setActive(state.list[best]);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-brand]');
  if (b) { state.brand = b.dataset.brand; state.fin = 'all'; chips(); renderRows(); return; }
  const f = e.target.closest('[data-fin]');
  if (f) {
    state.fin = f.dataset.fin; chips(); renderRows();
    const top = $('#rows').getBoundingClientRect().top + scrollY - (innerWidth <= 860 ? $('.panel').offsetHeight + 80 : innerHeight * .4);
    if ($('#rows').getBoundingClientRect().top > innerHeight * .6 || $('#rows').getBoundingClientRect().top < 0) scrollTo({ top, behavior: RM.matches ? 'auto' : 'smooth' });
    return;
  }
  const v = e.target.closest('[data-view]');
  if (v) { openDetail(ITEMS.find(i => i.id === v.dataset.view)); return; }
  const a = e.target.closest('[data-add]');
  if (a) { const it = ITEMS.find(i => i.id === a.dataset.add); addFil(it, a.closest('.row')?.querySelector('.spool') || a); return; }
  if (e.target.closest('[data-open-cart]')) { openCart(); return; }
  if (e.target.closest('[data-close]')) { e.target.closest('dialog').close(); return; }
});
if ($('#rows')) {
  $('#filSearch').addEventListener('input', e => { state.query = e.target.value.trim().toLocaleLowerCase('es'); renderRows(); });
  $('#pView').addEventListener('click', () => state.active && openDetail(state.active));
  $('#pAdd').addEventListener('click', () => state.active && addFil(state.active, $('#bigSpool')));
  $('#bigSpool').addEventListener('click', () => state.active && openDetail(state.active));
}

/* ---------- detail ---------- */
let detailItem = null;
function waLink(text) { return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`; }
function openDetail(it) {
  detailItem = it;
  $('#dPhoto').src = it.photo; $('#dPhoto').alt = `Carrete de filamento ${it.brand} ${it.cat} ${it.name}`;
  paintSpool($('#dSpool'), it);
  $('#dName').textContent = `${it.name}`;
  $('#dList').innerHTML = `<dt>Marca</dt><dd>${esc(it.brand)}</dd><dt>Tipo</dt><dd>${esc(it.cat)}</dd><dt>Color</dt><dd>${esc(it.color)}</dd><dt>Precio</dt><dd>${it.price != null ? fmt(conItbis(it.price)) + ' con ITBIS' : 'Consultar'}</dd><dt>Estado</dt><dd>${it.ok ? 'Disponible' : 'Agotado'}</dd>`;
  $('#dAdd').disabled = !it.ok; $('#dAdd').textContent = it.ok ? 'Agregar al carrito' : 'Agotado';
  $('.detail .photo').hidden = !it.photo;
  $('#dNote').textContent = noteFor(it);
  $('#dLabelWrap').hidden = !it.label;
  if (it.label) { $('#dLabel').src = it.label; $('#dLabel').alt = `Etiqueta de la caja de ${it.brand} ${it.cat} ${it.name}`; }
  $('#dWa').href = waLink(`Hola 3D City, ¿tienen disponible el filamento ${it.brand} ${it.cat} ${it.name}?`);
  $('#detail').showModal();
}
$('#dAdd')?.addEventListener('click', () => { addFil(detailItem, $('#dSpool')); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

/* ---------- cart ---------- */
let cart = [];
try { cart = JSON.parse(localStorage.getItem('3dcity-cart') || '[]'); } catch (e) { cart = []; }
cart = Array.isArray(cart) ? cart.filter(c => c && typeof c.key === 'string' && typeof c.title === 'string' && c.qty > 0).map(c => ({ ...c, qty: Math.min(99, Math.floor(c.qty)) })) : [];
const save = () => { try { localStorage.setItem('3dcity-cart', JSON.stringify(cart)); } catch (e) {} };
const fkey = id => { const i = ITEMS.find(x => x.id === id); return i ? 'f:' + i.cat + '|' + i.name + '|' + i.brand : ''; };
const inCart = key => !!key && cart.some(c => c.key === key);
function addLine(line) {
  const ex = cart.find(c => c.key === line.key);
  if (ex) ex.qty++; else cart.push({ ...line, qty: 1 });
  save(); renderCart();
}
function addFil(it, from) {
  if (!it.ok) return;
  addLine({ key: 'f:' + it.cat + '|' + it.name + '|' + it.brand, id: it.id, kind: 'f', title: `${it.cat} ${it.name}`, sub: it.brand + (it.price != null ? ' · ' + fmt(it.price) : ''), hex: it.hex, fx: it.fx, price: it.price, foto: it.photo });
  fly(from, it.hex[0]);
  const btn = document.querySelector(`[data-add="${it.id}"]`);
  if (btn) { btn.classList.add('done'); btn.innerHTML = check; }
  syncPanelAdd();
}
function fly(from, color) {
  const fab = $('#fab');
  const bump = () => { fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump'); };
  if (RM.matches || !from || !from.getBoundingClientRect) return bump();
  const a = from.getBoundingClientRect(), b = fab.getBoundingClientRect();
  const dot = document.createElement('div'); dot.className = 'flyer'; dot.style.background = color;
  const x0 = a.left + a.width / 2 - 11, y0 = a.top + a.height / 2 - 11, x1 = b.left + 24, y1 = b.top + b.height / 2 - 11;
  dot.style.left = x0 + 'px'; dot.style.top = y0 + 'px';
  document.body.appendChild(dot);
  const dx = x1 - x0, dy = y1 - y0, lift = Math.min(-80, dy * .25 - 120);
  dot.animate([
    { transform: 'translate(0,0) scale(1.4)' },
    { transform: `translate(${dx * .5}px,${dy * .5 + lift}px) scale(1.1)`, offset: .5 },
    { transform: `translate(${dx}px,${dy}px) scale(.6)` },
  ], { duration: 620, easing: 'cubic-bezier(.45,0,.25,1)' }).onfinish = () => { dot.remove(); bump(); };
}
const docIcon = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="10" width="32" height="30" rx="4"/><path d="M14 18h20M20 34h8"/></svg>';
function renderCart() {
  const n = cart.reduce((s, c) => s + c.qty, 0);
  $('#fabN').textContent = n;
  $('#cEmpty').hidden = cart.length > 0;
  $('#citems').innerHTML = cart.map((c, k) => `
    <li class="citem">
      <span class="pic">${c.kind === 'f' ? `<span class="spool mini" data-k="${k}"><span class="wind"></span><span class="shine"></span><span class="hub"></span></span>` : docIcon}</span>
      <span><span class="t">${esc(c.title)}</span><br><span class="s">${esc(c.kind === 'f' ? c.sub.split(' · ')[0] + ' · ' + (typeof c.price === 'number' ? fmt(conItbis(c.price)) + ' con ITBIS' : 'Precio por consultar') : c.sub)}</span></span>
      <span class="qty"><button type="button" data-q="${k}" data-d="-1" aria-label="Quitar uno de ${esc(c.title)}">−</button><span>${c.qty}</span><button type="button" data-q="${k}" data-d="1" aria-label="Agregar uno de ${esc(c.title)}">+</button></span>
    </li>`).join('');
  $('#citems').querySelectorAll('.spool').forEach(s => {
    const c = cart[s.dataset.k]; paintSpool(s, { hex: (c.hex || ['#888888']).filter(okHex), fx: c.fx });
  });
  const lines = cart.map(c => `• ${c.qty} × ${c.kind === 'f' ? 'Filamento ' + c.sub.split(' · ')[0] + ' ' + c.title + (c.price != null ? ' — ' + fmt(conItbis(c.price)) + ' c/u con ITBIS' : '') : 'Impresora ' + c.title + ' — ' + fmt(conItbis(c.price)) + ' c/u con ITBIS'}`);
  const name = $('#cName').value.trim();
  const conPrecio = cart.filter(c => typeof c.price === 'number').reduce((s, c) => s + conItbis(c.price) * c.qty, 0);
  const pendientes = cart.some(c => typeof c.price !== 'number');
  const msg = `Hola 3D City${name ? ', soy ' + name : ''}. Quiero cotizar:\n${lines.join('\n')}` + (conPrecio ? `\n\n${pendientes ? 'Total parcial' : 'Total'} con ITBIS: ${fmt(conPrecio)}${pendientes ? ' + precios por confirmar' : ''}` : '\n\nPrecios por confirmar.');
  $('#cTotal').hidden = !conPrecio;
  $('#cTotal').innerHTML = conPrecio ? `${pendientes ? 'Total parcial' : 'Total'} con ITBIS: <b>${fmt(conPrecio)}</b>${pendientes ? ' <span>+ precios por confirmar</span>' : ''}` : '';
  $('#hdrN').textContent = n;
  $('#cSend').href = waLink(msg);
  $('#cSend').setAttribute('aria-disabled', cart.length ? 'false' : 'true');
}
$('#citems').addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (!b) return;
  const c = cart[+b.dataset.q]; c.qty += +b.dataset.d;
  if (c.qty <= 0) {
    cart.splice(+b.dataset.q, 1);
    if (c.kind === 'f') { const it = ITEMS.find(x => fkey(x.id) === c.key); const btn = it && document.querySelector(`[data-add="${it.id}"]`); if (btn) { btn.classList.remove('done'); btn.innerHTML = plus; } }
  }
  save(); renderCart(); syncPanelAdd();
});
$('#cName').addEventListener('input', renderCart);
$('#cSend').addEventListener('click', event => { event.preventDefault(); window.location.href = 'carrito.html'; });
function openCart() { renderCart(); $('#cart').showModal(); }

/* ---------- printers ---------- */
const AMS_C = ['#00AE42', '#2F7CCC', '#F2C12E', '#D3237A'];
const amsLite = x => `<g class="ams"><path d="M${x} 186h44M${x + 22} 186V70" stroke-width="3"/>
  ${[[-14, 84], [14, 84], [-14, 122], [14, 122]].map(([dx, y], i) => `<g class="sp" style="--i:${i}"><circle cx="${x + 22 + dx}" cy="${y}" r="15" fill="${AMS_C[i]}" stroke="currentColor"/><circle cx="${x + 22 + dx}" cy="${y}" r="5" fill="var(--card)" stroke="currentColor"/></g>`).join('')}</g>`;
const amsBox = `<g class="ams"><rect x="46" y="8" width="148" height="38" rx="7" fill="var(--card)"/><path d="M52 22h136" opacity=".5"/>
  ${[72, 104, 136, 168].map((x, i) => `<g class="sp" style="--i:${i}"><path d="M${x - 13} 44a13 13 0 0 1 26 0Z" fill="${AMS_C[i]}" stroke="currentColor"/></g>`).join('')}</g>`;
function printerArt(kind) {
  let body = '', w = 240;
  if (kind === 'mini') {
    w = 250;
    body = `<rect x="20" y="160" width="160" height="26" rx="6"/><rect x="58" y="148" width="104" height="8" rx="2"/><rect x="30" y="40" width="14" height="120" rx="3"/>
      <rect x="44" y="70" width="112" height="10" rx="3"/><rect x="98" y="80" width="26" height="28" rx="4"/><path d="M107 108h8l-4 8Z" fill="currentColor"/><rect x="138" y="168" width="28" height="10" rx="2" opacity=".6"/>` + amsLite(196);
  } else if (kind === 'bed' || kind === 'bedL') {
    const L = kind === 'bedL'; const R = L ? 214 : 190; w = L ? 290 : 262;
    body = `<rect x="14" y="164" width="${R - 4}" height="24" rx="6"/><rect x="24" y="30" width="12" height="134" rx="3"/><rect x="${R - 18}" y="30" width="12" height="134" rx="3"/>
      <rect x="24" y="26" width="${R - 12}" height="10" rx="3"/><rect x="36" y="92" width="${R - 54}" height="9" rx="3"/><rect x="${(R + 10) / 2 - 13}" y="101" width="26" height="28" rx="4"/>
      <path d="M${(R + 10) / 2 - 4} 129h8l-4 8Z" fill="currentColor"/><rect x="48" y="151" width="${R - 76}" height="8" rx="2"/>` + amsLite(R + 14);
  } else {
    const dual = kind === 'boxDual';
    body = amsBox + `<rect x="40" y="50" width="160" height="138" rx="9"/><rect x="56" y="64" width="128" height="104" rx="5" opacity=".9"/>
      <path d="M62 84h116" opacity=".6"/>${dual
        ? `<rect x="98" y="84" width="40" height="24" rx="4"/><path d="M106 108h8l-4 8ZM122 108h8l-4 8Z" fill="currentColor"/>`
        : `<rect x="106" y="84" width="26" height="24" rx="4"/><path d="M115 108h8l-4 8Z" fill="currentColor"/>`}
      <rect x="72" y="152" width="96" height="7" rx="2"/><path d="M178 70v28" stroke-width="3" opacity=".5"/>`;
  }
  return `<svg viewBox="0 0 ${w} 196" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
}
function cube([W, D, H]) {
  const k = 34 / 330, c = Math.cos(Math.PI / 6), s = .5;
  const O = [30, 52], P = (x, y, z) => [O[0] + (x * c - y * c) * k, O[1] + (x * s + y * s) * k - z * k];
  const A = P(W, 0, 0), B = P(0, D, 0), Oz = P(0, 0, H), Az = P(W, 0, H), Bz = P(0, D, H), Cz = P(W, D, H);
  const p = q => q.map(n => n.toFixed(1)).join(',');
  return `<svg class="cube" viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
    <path d="M${p(O)}L${p(A)}L${p(Az)}L${p(Oz)}Z" fill="currentColor" fill-opacity=".14"/><path d="M${p(O)}L${p(B)}L${p(Bz)}L${p(Oz)}Z" fill="currentColor" fill-opacity=".08"/>
    <path d="M${p(Oz)}L${p(Az)}L${p(Cz)}L${p(Bz)}Z" fill="currentColor" fill-opacity=".22"/></svg>`;
}
const PRINTERS = (T.impresoras || []).map(p => ({ id: String(p.id || p.nombre).replace(/[^a-z0-9]/gi, '').toLowerCase(), name: p.nombre || '', art: p.dibujo || 'box',
  vol: p.volumen || [256, 256, 256], frame: p.estructura || '', ams: p.ams || 'AMS', solo: typeof p.sola === 'number' ? p.sola : null, combo: typeof p.combo === 'number' ? p.combo : null,
  ok: p.disponible !== false, desc: p.descripcion || '', foto: p.foto || '', fotoCombo: p.fotoCombo || '', brand: p.marca || 'Bambu Lab' })).filter(p => p.solo || p.combo);
function renderPrinters() {
  const box = $('#plist'); if (!box) return;
  const lim = Number(box.dataset.limit) || PRINTERS.length;
  box.innerHTML = PRINTERS.slice(0, lim).map(p => {
    const both = p.solo && p.combo, start = p.combo || p.solo;
    const badge = !p.ok ? '<span class="badge out">Agotada</span>'
      : !p.solo ? '<span class="badge">Solo en Combo</span>'
      : /^cerrada/i.test(p.frame) ? '<span class="badge soft">Cámara cerrada</span>' : '';
    return `<li class="printer${p.ok ? '' : ' out'}" id="pr-${p.id}" ${p.combo ? 'data-combo' : ''}>
      <div class="art">
        ${badge}
        <img class="pphoto" alt="Impresora 3D ${esc(p.brand)} ${esc(p.name)}" hidden>
        <span class="draw">${printerArt(p.art)}</span>
        <span class="amschip" aria-hidden="true">${AMS_C.map((c, i) => `<i style="--i:${i};background:${c}"></i>`).join('')}<b>+ ${esc(p.ams)}</b></span>
      </div>
      <div class="info">
        <span class="brand">${esc(p.brand)}</span>
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.desc)}</p>
        <div class="specs">
          <span>${cube(p.vol.map(Number))}${p.vol.map(Number).join(' × ')} mm</span>
          <span>${esc(p.frame)}</span>
          <span class="combo-only"${p.combo ? '' : ' hidden'}>Incluye ${esc(p.ams)}</span>
        </div>
        ${both ? `<div class="seg" role="group" aria-label="Versión de ${esc(p.name)}"><button type="button" data-v="solo" aria-pressed="false">Sola</button><button type="button" data-v="combo" aria-pressed="true">Combo</button></div>`
               : `<div class="seg"><span class="only">${p.combo ? 'Solo en Combo' : 'Solo la impresora'}</span></div>`}
        <div class="prow">
          <span class="price"><span class="num">${fmt(conItbis(start))}</span><small>Sin ITBIS: <span class="tt">${fmt(start)}</span></small></span>
          <span class="stock${p.ok ? '' : ' no'}"><i></i>${p.ok ? 'En stock' : 'Agotada'}</span>
        </div>
        <button class="btn solid block" type="button" data-addp="${p.id}" ${p.ok ? '' : 'disabled'}>${p.ok ? 'Agregar al carrito' : 'Agotada'}</button>
      </div>
    </li>`;
  }).join('');
}
function tween(el, from, to) {
  if (RM.matches) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), d = 420;
  const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round((from + (to - from) * e) / 100) * 100); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
$('#plist')?.addEventListener('click', e => {
  const li = e.target.closest('.printer'); if (!li) return;
  const p = PRINTERS.find(x => 'pr-' + x.id === li.id);
  const v = e.target.closest('[data-v]');
  if (v) {
    const combo = v.dataset.v === 'combo'; const was = li.hasAttribute('data-combo');
    if (combo === was) return;
    li.toggleAttribute('data-combo', combo);
    li.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b === v));
    li.querySelector('.combo-only').hidden = !combo;
    tween(li.querySelector('.num'), conItbis(combo ? p.solo : p.combo), conItbis(combo ? p.combo : p.solo));
    tween(li.querySelector('.tt'), combo ? p.solo : p.combo, combo ? p.combo : p.solo);
    swapPhoto(li, p);
    return;
  }
  if (e.target.closest('[data-addp]')) {
    if (!p.ok) return;
    const combo = li.hasAttribute('data-combo');
    addLine({ key: 'p:' + p.id + (combo ? ':c' : ':s'), kind: 'p', title: `${p.brand} ${p.name}${combo ? ' Combo' : ''}`, sub: `${fmt(conItbis(combo ? p.combo : p.solo))} con ITBIS`, price: combo ? p.combo : p.solo, foto: (combo && p.fotoCombo) || p.foto });
    fly(li.querySelector('.art'), '#2F7CCC');
  }
});

/* ---------- printer photos (fall back to the drawing) ---------- */
const loaded = {};
function probe(src) {
  if (!src) return Promise.resolve(false);
  if (src in loaded) return loaded[src];
  return (loaded[src] = new Promise(r => { const im = new Image(); im.onload = () => r(true); im.onerror = () => r(false); im.src = src; }));
}
async function swapPhoto(li, p) {
  if (!li) return;
  const combo = li.hasAttribute('data-combo');
  const want = combo && p.fotoCombo ? p.fotoCombo : p.foto;
  let src = (await probe(want)) ? want : (await probe(p.foto)) ? p.foto : (await probe(p.fotoCombo)) ? p.fotoCombo : '';
  const img = li.querySelector('.pphoto');
  li.classList.toggle('has-photo', !!src);
  if (src && img.getAttribute('src') !== src) { img.src = src; img.animate?.([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); }
  img.hidden = !src;
}
function renderContact() {
  const bits = [];
  if (T.direccion) bits.push(`<span>${esc(T.direccion)}</span>`);
  if (T.horario) bits.push(`<span>${esc(T.horario)}</span>`);
  if (WHATSAPP) bits.push(`<a href="${waLink('Hola 3D City, quiero información.')}" target="_blank" rel="noopener">WhatsApp</a>`);
  if (/^https:\/\//.test(T.instagram || '')) bits.push(`<a href="${esc(T.instagram)}" target="_blank" rel="noopener">Instagram</a>`);
  $('#contact').innerHTML = bits.join('') || '<span>Escríbenos por WhatsApp</span>';
  const n = ITEMS.length; if ($('#ctaN')) $('#ctaN').textContent = `Ver los ${n} colores`;
}

/* ---------- página de contacto: tarjetas con ícono que llevan a cada red ---------- */
const ICO = {
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>',
  ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
};
function renderContactPage() {
  const box = $('#contactCards'); if (!box) return;
  const ig = /^https:\/\//.test(T.instagram || '') ? T.instagram : '';
  const mapa = T.direccion ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('3D City, ' + T.direccion + ', República Dominicana') : '';
  const horas = String(T.horario || '').split(' · ');
  const cards = [
    { k: 'WhatsApp', cls: 'c-wa', ico: ICO.wa, v: WHATSAPP ? '+' + WHATSAPP.replace(/^1(\d{3})(\d{3})(\d{4})$/, '1 $1-$2-$3') : 'Escríbenos', href: waLink('Hola 3D City, quiero información.'), cta: 'Escribir ahora' },
    { k: 'Instagram', cls: 'c-ig', ico: ICO.ig, v: ig ? ig.replace(/^https:\/\/(www\.)?instagram\.com\//, '@').replace(/\/$/, '') : 'Próximamente', href: ig, cta: 'Ver perfil' },
    { k: 'Dirección', cls: 'c-pin', ico: ICO.pin, v: T.direccion || 'Te la compartimos por WhatsApp', href: mapa, cta: 'Abrir en el mapa' },
    { k: 'Horario', cls: 'c-clock', ico: ICO.clock, v: horas.filter(Boolean).map(esc).join('<br>') || 'Te respondemos por WhatsApp', html: true, href: waLink('Hola 3D City, ¿están abiertos hoy?'), cta: 'Preguntar si estamos abiertos' },
  ];
  box.innerHTML = cards.map(c => {
    const tag = c.href ? `a href="${esc(c.href)}" target="_blank" rel="noopener"` : 'div';
    return `<${tag} class="ccard ${c.cls}"><span class="cico">${c.ico}</span><span class="ck">${esc(c.k)}</span><b>${c.html ? c.v : esc(c.v)}</b>${c.href ? `<span class="cgo">${esc(c.cta)} <i aria-hidden="true">→</i></span>` : ''}</${tag.split(' ')[0]}>`;
  }).join('');
}

/* ---------- secciones del inicio (categorías, materiales, colores) ---------- */
const MAT_ORDER = ['basic', 'silk', 'matte', 'glow', 'clear', 'multi', 'wood', 'petg', 'tec'];
function renderExtras() {
  const n = ITEMS.length;
  const marcas = [...new Set(ITEMS.map(i => i.brand).filter(Boolean))].join(' y ');
  if (n && $('#catFil')) $('#catFil').textContent = `${n} colores de ${marcas}: básico, mate, silk, glow, translúcido y más.`;
  const precios = PRINTERS.flatMap(p => [p.solo, p.combo]).filter(v => typeof v === 'number');
  if (precios.length && $('#catPr')) $('#catPr').textContent = `${PRINTERS.length} modelos de ${[...new Set(PRINTERS.map(p => p.brand))].join(' y ')}, solos o en Combo. Desde ${fmt(conItbis(Math.min(...precios)))} con ITBIS.`;
  if (n && $('#ctaN')) $('#ctaN').firstChild.textContent = `Ver los ${n} colores`;

  const mats = $('#matGrid');
  if (mats) {
    mats.innerHTML = MAT_ORDER.map(k => {
      const f = FIN[k], lista = ITEMS.filter(i => f.test(i));
      if (!lista.length) return '';
      return `<a class="mat" href="filamentos.html?f=${k}">
        <span class="spool" data-k="${k}"><span class="wind"></span><span class="shine"></span><span class="hub"></span></span>
        <b>${esc(f.label)}</b>
        <p>${esc(f.note || '')}</p>
        <span class="n">${lista.length} ${lista.length === 1 ? 'color' : 'colores'} →</span>
      </a>`;
    }).join('');
    mats.querySelectorAll('.spool').forEach(sp => {
      const lista = ITEMS.filter(i => FIN[sp.dataset.k].test(i));
      paintSpool(sp, lista.find(i => i.ok) || lista[0]);
    });
  }

  const strip = $('#colorStrip');
  if (strip) {
    const vistos = new Map();
    ITEMS.filter(i => i.ok && i.color).forEach(i => { if (!vistos.has(i.color)) vistos.set(i.color, i); });
    strip.innerHTML = [...vistos.entries()].slice(0, 12).map(([color, i]) => {
      const bg = i.hex.length > 1 ? `conic-gradient(${i.hex.join(',')},${i.hex[0]})` : i.hex[0];
      const cuantos = ITEMS.filter(x => x.color === color && x.ok).length;
      return `<li><a href="filamentos.html"><span class="dot" style="background:${bg}"></span><small>${esc(color)}<br>${cuantos} ${cuantos === 1 ? 'color' : 'colores'}</small></a></li>`;
    }).join('');
  }
  renderContactPage();
  document.querySelectorAll('[data-wa]').forEach(a => { a.href = waLink(a.dataset.wa); });
}

/* ---------- fondo: solo el explorador tiñe la página ---------- */
function updateZone() {
  const ex = $('#filamentos');
  const z = ex && ex.getBoundingClientRect().top < innerHeight * .5 ? 'explorer' : 'base';
  if (z === zone) return;
  zone = z;
  if (z === 'explorer') { stageItem = undefined; const a = state.active; state.active = null; pickActive(); if (!state.active && a) setActive(a); }
  else setStage(null);
}
addEventListener('scroll', () => requestAnimationFrame(updateZone), { passive: true });
addEventListener('resize', () => { pickActive(true); updateZone(); });

/* ---------- boot ---------- */
if ($('#rows')) {
  const f = new URLSearchParams(location.search).get('f');
  if (f && FIN[f]) state.fin = f;
  chips(); renderRows();
}
if ($('#plist')) { renderPrinters(); PRINTERS.forEach(p => swapPhoto(document.getElementById('pr-' + p.id), p)); }
renderCart(); renderContact(); renderExtras();
zone = '';
updateZone();
