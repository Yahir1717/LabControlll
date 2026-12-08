window.LabAuth = (function () {
  let currentUser = null;

  async function checkSession() {
    try {
      const res = await fetch('api/auth/me', {
        credentials: 'same-origin'
      });
      const data = await res.json();
      currentUser = data.authenticated ? data.usuario : null;
      return currentUser;
    } catch (err) {
      currentUser = null;
      return null;
    }
  }

  function showLogin(show) {
    const screen = document.getElementById('login-screen');
    if (screen) screen.hidden = !show;
  }

  function bindLoginEvents(onSuccess, onLogout) {
    const form = document.getElementById('login-form');
    const errorEl = document.getElementById('login-error');
    const logoutBtn = document.getElementById('btn-logout');

    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        errorEl.hidden = true;

        const identificador = document.getElementById('login-identificador').value.trim();
        const password = document.getElementById('login-password').value;

        try {
          const res = await fetch('api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ action: 'login', identificador, password })
          });
          const data = await res.json();

          if (!res.ok || !data.ok) {
            errorEl.textContent = data.error || 'No se pudo iniciar sesión.';
            errorEl.hidden = false;
            return;
          }

          currentUser = data.usuario;
          form.reset();
          showLogin(false);
          if (typeof onSuccess === 'function') onSuccess(currentUser);
        } catch (err) {
          errorEl.textContent = 'Error de comunicación con el servidor.';
          errorEl.hidden = false;
        }
      };
    }

    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        await fetch('api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ action: 'logout' })
        });
        currentUser = null;
        showLogin(true);
        if (typeof onLogout === 'function') onLogout();
      };
    }
  }

  return {
    checkSession,
    showLogin,
    bindLoginEvents,
    getUser: () => currentUser
  };
})();
