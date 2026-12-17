/* Muestra el resultado del pago con tarjeta y, si fue aprobado, vacía el carrito. */
(function () {
  const q = new URLSearchParams(location.search);
  const estado = ['aprobado', 'rechazado', 'cancelado'].includes(q.get('estado')) ? q.get('estado') : 'error';
  const pedido = (q.get('pedido') || '').replace(/[^0-9]/g, '');
  const T = {
    aprobado: ['¡Pago aprobado!', 'Recibimos tu pago. Te escribiremos por WhatsApp para coordinar la entrega.'],
    rechazado: ['El pago no fue aprobado', 'Tu banco no autorizó el cobro. Puedes intentarlo con otra tarjeta o pedir por WhatsApp.'],
    cancelado: ['Pago cancelado', 'No se hizo ningún cobro. Tu carrito sigue guardado.'],
    error: ['No pudimos confirmar el pago', 'Si se hizo un cobro, escríbenos por WhatsApp con tu número de pedido y lo revisamos.'],
  }[estado];
  document.getElementById('resT').textContent = T[0];
  document.getElementById('resP').textContent = T[1];
  document.getElementById('resN').textContent = pedido ? 'Número de pedido: ' + pedido : '';
  document.body.dataset.estado = estado;
  if (estado === 'aprobado') { try { localStorage.removeItem('3dcity-cart'); sessionStorage.removeItem('3dcity-pedido'); } catch (_) {} }
  else document.getElementById('resCart').hidden = false;
})();
