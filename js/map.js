window.LabMap = (function () {
  function getAllSoftware() {
    const set = new Set();
    LabState.getData().equipos.forEach((eq) => {
      (eq.software || []).forEach((sw) => set.add(String(sw).toLowerCase().trim()));
    });
    return Array.from(set).sort();
  }

  function render() {
    const data = LabState.getData();
    const ui = LabState.getUI();
    const stations = LabState.getEnrichedStations();

    const softwareList = getAllSoftware();
    const filtersEl = document.getElementById('map-filters');
    filtersEl.innerHTML = `
      <div>
        <label for="filter-lab"><strong>Laboratorio</strong></label>
        <select id="filter-lab" class="btn" style="width:100%">
          ${data.laboratorios.map((l) => `
            <option value="${l.id}" ${ui.filters.laboratorioId === l.id ? 'selected' : ''}>${l.nombre}</option>
          `).join('')}
        </select>
      </div>
      <div>
        <label for="filter-status"><strong>Estado (Semáforo)</strong></label>
        <select id="filter-status" class="btn" style="width:100%">
          <option value="todos" ${ui.filters.estado === 'todos' ? 'selected' : ''}>Todos</option>
          <option value="disponible" ${ui.filters.estado === 'disponible' ? 'selected' : ''}>Disponible (Verde)</option>
          <option value="en_uso" ${ui.filters.estado === 'en_uso' ? 'selected' : ''}>En uso (Azul)</option>
          <option value="con_observacion" ${ui.filters.estado === 'con_observacion' ? 'selected' : ''}>Con observación (Amarillo)</option>
          <option value="fuera_de_servicio" ${ui.filters.estado === 'fuera_de_servicio' ? 'selected' : ''}>Fuera de servicio (Rojo)</option>
        </select>
      </div>
      <div>
        <label for="filter-software"><strong>Software instalado</strong></label>
        <select id="filter-software" class="btn" style="width:100%">
          <option value="todos" ${ui.filters.software === 'todos' ? 'selected' : ''}>Todo el software</option>
          ${softwareList.map((sw) => `
            <option value="${sw}" ${ui.filters.software === sw ? 'selected' : ''}>${sw}</option>
          `).join('')}
        </select>
      </div>
    `;

    const labStations = stations.filter((s) => s.laboratorio_id === ui.filters.laboratorioId);
    const counts = {
      disponible: labStations.filter((s) => s.status.key === 'disponible').length,
      en_uso: labStations.filter((s) => s.status.key === 'en_uso').length,
      con_observacion: labStations.filter((s) => s.status.key === 'con_observacion').length,
      fuera_de_servicio: labStations.filter((s) => s.status.key === 'fuera_de_servicio').length
    };

    document.getElementById('map-semaphore').innerHTML = `
      <div class="semaphore-pill semaphore-pill--disponible">Disponible (${counts.disponible})</div>
      <div class="semaphore-pill semaphore-pill--en_uso">En uso (${counts.en_uso})</div>
      <div class="semaphore-pill semaphore-pill--con_observacion">Observación (${counts.con_observacion})</div>
      <div class="semaphore-pill semaphore-pill--fuera_de_servicio">Fuera de servicio (${counts.fuera_de_servicio})</div>
    `;

    const filtered = labStations.filter((st) => {
      const matchStatus = ui.filters.estado === 'todos' || st.status.key === ui.filters.estado;
      const swList = (st.software || []).map((s) => String(s).toLowerCase());
      const matchSw = ui.filters.software === 'todos' || swList.includes(ui.filters.software);
      return matchStatus && matchSw;
    });

    const gridEl = document.getElementById('map-grid');
    if (filtered.length === 0) {
      gridEl.innerHTML = `<p>No hay estaciones que coincidan con los filtros seleccionados.</p>`;
    } else {
      gridEl.innerHTML = filtered.map((st) => `
        <article class="station-card station-card--${st.status.key}">
          <div class="station-card__header">
            <span>${st.codigo_equipo}</span>
            <span class="status-dot status-dot--${st.status.key}" title="${st.status.label}"></span>
          </div>
          <div><strong>${st.status.label}</strong></div>
          <div style="font-size:0.85rem; color:var(--text-muted)">${st.status.detail}</div>
          <div style="display:flex; gap:0.4rem; margin-top:auto; padding-top:0.5rem;">
            <button class="btn" data-action="inspect" data-code="${st.codigo_equipo}">Ficha técnica</button>
            ${st.status.key === 'disponible'
              ? `<button class="btn btn--primary" data-action="quick-checkin" data-code="${st.codigo_equipo}">Iniciar Uso</button>`
              : ''}
            ${st.status.key === 'en_uso'
              ? `<button class="btn btn--danger-outline" data-action="quick-checkout" data-code="${st.codigo_equipo}">Check-out</button>`
              : ''}
          </div>
        </article>
      `).join('');
    }

    bindMapEvents();
  }

  function bindMapEvents() {
    const ui = LabState.getUI();
    document.getElementById('filter-lab').onchange = (e) => {
      ui.filters.laboratorioId = e.target.value;
      render();
    };
    document.getElementById('filter-status').onchange = (e) => {
      ui.filters.estado = e.target.value;
      render();
    };
    document.getElementById('filter-software').onchange = (e) => {
      ui.filters.software = e.target.value;
      render();
    };

    document.querySelectorAll('#map-grid [data-action]').forEach((btn) => {
      btn.onclick = () => {
        const code = btn.dataset.code;
        const action = btn.dataset.action;
        if (action === 'inspect') openStationModal(code);
        if (action === 'quick-checkin') LabApp.goToTabWithPreselect('loans', code);
        if (action === 'quick-checkout') LabLoans.checkoutByEquipment(code);
      };
    });
  }

  function openStationModal(code) {
    const station = LabState.getEnrichedStations().find((s) => s.codigo_equipo === code);
    if (!station) return;

    document.getElementById('modal-title').textContent = `Ficha Técnica — ${station.codigo_equipo}`;
    document.getElementById('modal-body').innerHTML = `
      <p><strong>ID / Código de estación:</strong> ${station.codigo_equipo} (Registro #${station.id_registro})</p>
      <p><strong>Estado actual:</strong> ${station.status.label} (${station.status.detail})</p>
      <p><strong>Serie:</strong> ${station.numero_serie}</p>
      <p><strong>Procesador:</strong> ${station.procesador}</p>
      <p><strong>Memoria RAM:</strong> ${station.ram_gb} GB</p>
      <p><strong>Almacenamiento:</strong> ${station.almacenamiento}</p>
      <p><strong>Periféricos:</strong> Monitor: ${station.perifericos.monitor} · Teclado: ${station.perifericos.teclado} · Mouse: ${station.perifericos.mouse} · Red: ${station.perifericos.red}</p>
      <p><strong>Software instalado:</strong> ${(station.software || []).join(', ') || 'Ninguno'}</p>
      <div style="margin-top:1rem; display:flex; gap:0.5rem;">
        <button class="btn btn--primary" id="modal-report-btn">Reportar incidencia</button>
      </div>
    `;
    document.getElementById('app-modal').hidden = false;
    document.getElementById('modal-report-btn').onclick = () => {
      document.getElementById('app-modal').hidden = true;
      LabApp.goToTabWithPreselect('tickets', station.codigo_equipo);
    };
  }

  return { render };
})();
