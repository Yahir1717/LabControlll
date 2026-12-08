window.LabApp = (function () {
  let bannerTimer = null;

  async function init() {
    bindGlobalEvents();
    LabAuth.bindLoginEvents(
      async (user) => {
        notify(`Bienvenido, ${user.nombre} (${user.rol}).`);
        await LabState.refreshAll();
        renderAll();
      },
      () => {
        LabState.clearData();
        renderTopbar();
      }
    );

    const user = await LabAuth.checkSession();
    if (!user) {
      LabAuth.showLogin(true);
      renderTopbar();
      return;
    }

    LabAuth.showLogin(false);
    await LabState.refreshAll();
    renderAll();
  }

  function bindGlobalEvents() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.onclick = () => {
        LabState.getUI().activeTab = btn.dataset.tab;
        renderAll();
      };
    });

    document.getElementById('btn-export-json').onclick = () => LabBackup.exportJSON();
    document.getElementById('btn-export-csv').onclick = () => LabBackup.exportCSV();
    document.getElementById('btn-import-trigger').onclick = () => {
      document.getElementById('file-import-input').click();
    };
    document.getElementById('file-import-input').onchange = (e) => {
      LabBackup.importFile(e.target.files[0]);
      e.target.value = '';
    };
    document.getElementById('btn-reload-db').onclick = async () => {
      await LabState.refreshAll();
      notify('Datos sincronizados desde MySQL.');
      renderAll();
    };

    document.getElementById('modal-close').onclick = () => {
      document.getElementById('app-modal').hidden = true;
    };
    document.getElementById('app-modal').onclick = (e) => {
      if (e.target.id === 'app-modal') e.target.hidden = true;
    };
  }

  function goToTabWithPreselect(tab, stationCode) {
    LabState.getUI().activeTab = tab;
    if (tab === 'loans') LabLoans.setPreselectedStation(stationCode);
    if (tab === 'tickets') LabTickets.setPreselectedStation(stationCode);
    renderAll();
  }

  function notify(message, type = 'info') {
    const banner = document.getElementById('feedback-banner');
    banner.textContent = message;
    banner.hidden = false;
    banner.style.background = type === 'error' ? 'var(--status-offline-bg)' : 'var(--status-in-use-bg)';
    banner.style.color = type === 'error' ? 'var(--status-offline-text)' : 'var(--status-in-use-text)';
    banner.style.borderColor = type === 'error' ? 'var(--status-offline-border)' : 'var(--status-in-use-border)';

    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      banner.hidden = true;
    }, 4000);
  }

  function renderTopbar() {
    const user = LabAuth.getUser();
    const isAdmin = user && user.rol === 'encargado';
    const userLabel = document.getElementById('session-user-info');
    const logoutBtn = document.getElementById('btn-logout');

    if (user) {
      userLabel.textContent = `${user.nombre} · Rol: ${user.rol}`;
      logoutBtn.hidden = false;
    } else {
      userLabel.textContent = 'Sin sesión activa';
      logoutBtn.hidden = true;
    }

    document.getElementById('admin-backup-controls').hidden = !isAdmin;
    document.getElementById('nav-inv-badge').textContent = isAdmin ? '(Admin)' : '(Consulta)';

    const openTickets = LabState.getData().tickets.filter((t) => t.estatus !== 'Resuelto').length;
    document.getElementById('nav-tickets-count').textContent = openTickets;

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('nav-btn--active', btn.dataset.tab === LabState.getUI().activeTab);
    });
  }

  function renderAll() {
    renderTopbar();
    const activeTab = LabState.getUI().activeTab;

    document.getElementById('view-map').hidden = activeTab !== 'map';
    document.getElementById('view-inventory').hidden = activeTab !== 'inventory';
    document.getElementById('view-loans').hidden = activeTab !== 'loans';
    document.getElementById('view-tickets').hidden = activeTab !== 'tickets';

    if (activeTab === 'map') LabMap.render();
    if (activeTab === 'inventory') LabInventory.render();
    if (activeTab === 'loans') LabLoans.render();
    if (activeTab === 'tickets') LabTickets.render();
  }

  document.addEventListener('DOMContentLoaded', init);

  return { renderAll, notify, goToTabWithPreselect };
})();
