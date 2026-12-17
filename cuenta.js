(() => {
  const auth = window.CITY_AUTH;
  const $ = s => document.querySelector(s);
  let registering = false;
  const status = text => { $('#accountStatus').textContent = text; };
  function formMode() {
    $('#accountTitle').textContent = registering ? 'Crear cuenta' : 'Iniciar sesión';
    $('#accountSubmit').textContent = registering ? 'Crear mi cuenta' : 'Entrar';
    $('#accountSwitch').textContent = registering ? 'Ya tengo una cuenta' : '¿No tienes cuenta? Regístrate';
    $('#accountPassword').autocomplete = registering ? 'new-password' : 'current-password';
    status('');
  }
  async function showSession() {
    const session = auth.read();
    if (!session) { $('#accountForm').hidden = false; $('#accountProfile').hidden = true; return; }
    try {
      const user = await auth.user(session);
      $('#accountEmailLabel').textContent = user.email || '';
      $('#accountForm').hidden = true; $('#accountProfile').hidden = false;
      try {
        const admin = await auth.isAdmin(session);
        $('#adminLink').hidden = !admin;
        $('#accountRole').textContent = admin ? 'Cuenta de administrador' : 'Cuenta de cliente';
        $('#roleNote').textContent = '';
      } catch (_) {
        $('#adminLink').hidden = true;
        $('#accountRole').textContent = 'Sesión iniciada';
        $('#roleNote').textContent = 'No se pudo verificar el acceso de administración. Puedes seguir usando la tienda.';
      }
    } catch (error) {
      if (error.status === 401 || error.status === 403) auth.clear();
      $('#accountForm').hidden = false; $('#accountProfile').hidden = true;
      status(error.status === 401 ? 'La sesión venció. Inicia sesión de nuevo.' : 'No se pudo comprobar tu sesión. Inténtalo de nuevo.');
    }
  }
  $('#accountSwitch').addEventListener('click', () => { registering = !registering; $('#accountPassword').value = ''; formMode(); });
  $('#accountForm').addEventListener('submit', async event => {
    event.preventDefault(); const button = $('#accountSubmit'); button.disabled = true; status('');
    const email = $('#accountEmail').value.trim(); const password = $('#accountPassword').value;
    try {
      if (registering) {
        const result = await auth.signup(email, password);
        $('#accountPassword').value = '';
        if (result.access_token) { auth.save(result); await showSession(); }
        else { registering = false; formMode(); status('Si el registro está disponible, revisa tu correo para confirmar la cuenta antes de entrar.'); }
      } else { await auth.login(email, password); $('#accountPassword').value = ''; await showSession(); }
    } catch (error) { status(error.message); } finally { button.disabled = false; }
  });
  $('#accountLogout').addEventListener('click', async () => { try { await auth.logout(); } catch (_) { auth.clear(); } $('#accountEmail').value = ''; $('#accountPassword').value = ''; $('#accountProfile').hidden = true; $('#accountForm').hidden = false; status('Sesión cerrada.'); });
  formMode(); showSession();
})();
