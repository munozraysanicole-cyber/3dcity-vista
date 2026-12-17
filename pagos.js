/* Botón "Pagar con tarjeta" del carrito. Solo aparece si pagos-config.js lo activa.
   Envía el carrito al servidor, que recalcula precios y firma el pago, y lleva al
   cliente a la Página de Pagos de AZUL. Los datos de la tarjeta nunca pasan por esta web. */
(function () {
  const P = window.PAGOS || {};
  const send = document.getElementById('send');
  if (!P.activo || !/^https:\/\//.test(P.servidor || '') || !send) return;

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'btn solid big pay-card'; btn.id = 'payCard';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg> Pagar con tarjeta';
  const nota = document.createElement('p'); nota.className = 'fine'; nota.id = 'payNote'; nota.setAttribute('aria-live', 'polite');
  send.before(btn, nota);

  const carrito = () => { try { const c = JSON.parse(localStorage.getItem('3dcity-cart') || '[]'); return Array.isArray(c) ? c : []; } catch (_) { return []; } };
  const cliente = () => { try { return JSON.parse(sessionStorage.getItem('3dcity-cliente') || '{}') || {}; } catch (_) { return {}; } };
  function estado() {
    const c = carrito();
    const sinPrecio = c.some(l => typeof l.price !== 'number');
    btn.disabled = !c.length || sinPrecio;
    nota.textContent = sinPrecio ? 'Algunos productos tienen precio por confirmar: pídelos por WhatsApp.' : 'Pago seguro en la página de AZUL. Tus datos de tarjeta no pasan por esta web.';
  }
  estado();
  addEventListener('storage', estado);
  document.addEventListener('click', () => setTimeout(estado, 0));

  btn.addEventListener('click', async () => {
    const c = cliente();
    if (String(c.nombre || '').trim().length < 2 || String(c.tel || '').replace(/\D/g, '').length < 10) {
      nota.textContent = 'Completa tu nombre y teléfono en "Datos de entrega" para pagar.'; document.getElementById('fNombre')?.focus(); return;
    }
    btn.disabled = true; nota.textContent = 'Preparando el pago seguro…';
    try {
      const r = await fetch(P.servidor, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ lineas: carrito().map(l => ({ key: l.key, qty: l.qty })),
          cliente: { nombre: c.nombre, tel: c.tel, entrega: c.ent, provincia: c.prov, direccion: c.dir, notas: document.getElementById('fNotas')?.value || '' } }) });
      const d = await r.json();
      if (!r.ok || !d.url || !d.campos) throw new Error(d.error || 'No se pudo iniciar el pago.');
      try { sessionStorage.setItem('3dcity-pedido', d.pedido); } catch (_) {}
      const f = document.createElement('form'); f.method = 'POST'; f.action = d.url;
      for (const [k, v] of Object.entries(d.campos)) { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); }
      document.body.appendChild(f); f.submit();
    } catch (e) {
      nota.textContent = e.name === 'TimeoutError' || e instanceof TypeError ? 'No pudimos conectar con el servidor de pagos. Inténtalo de nuevo o pide por WhatsApp.' : e.message;
      btn.disabled = false;
    }
  });
})();
