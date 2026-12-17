/* =====================================================================
   PAGO CON TARJETA (AZUL) · interruptor
   - activo: false  → el carrito solo ofrece WhatsApp (como ahora).
   - activo: true   → aparece "Pagar con tarjeta" (ver servidor/LEEME.md).
   - servidor: URL de la función azul-pago en Supabase.
   Aquí NO va ninguna clave: la clave de AZUL vive solo en el servidor.
   ===================================================================== */
window.PAGOS = {
  activo: false,
  servidor: '',   // ej.: 'https://unlqjwiambqjhposawrh.supabase.co/functions/v1/azul-pago'
};
