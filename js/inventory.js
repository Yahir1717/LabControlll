window.LabInventory = (function () {
  let searchQuery = '';

  function buildStationCode(labId, numEq) {
    const lab = String(labId || '').trim().toUpperCase();
    const numClean = String(numEq || '').replace(/\D+/g, '');
    if (!lab || !numClean) return 'LAB1-PC01';
    return `${lab}-PC${numClean.padStart(2, '0')}`;
  }

  function render() {
    const data = LabState.getData();
    const user = LabAuth.getUser();
    const isAdmin = user && user.rol === 'encargado';

    const stations = LabState.getEnrichedStations().filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        s.codigo_equipo.toLowerCase().includes(q) ||
        s.numero_serie.toLowerCase().includes(q) ||
        (s.software || []).some((sw) => String(sw).toLowerCase().includes(q))
      );
    });

    const container = document.getElementById('inventory-container');
    container.innerHTML = `
      <div class="station-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
          <h2>Catálogo de Equipos</h2>
          <span class="btn">${isAdmin ? 'Modo Encargado' : 'Solo lectura'}</span>
        </div>
        <input id="inv-search" type="text" class="btn" placeholder="Buscar por código, serie o software..." value="${searchQuery}" />
        <div style="overflow-x:auto;">
          <table style="width:100%; border-collapse:collapse; font-size:0.9rem;">
            <thead>
              <tr style="border-bottom:2px solid var(--border-color); text-align:left;">
                <th style="padding:0.5rem;">ID Reg</th>
                <th style="padding:0.5rem;">Código / ID</th>
                <th style="padding:0.5rem;">Hardware</th>
                <th style="padding:0.5rem;">Estado</th>
              </tr>
            </thead>
            <tbody>
              ${stations.map((st) => `
                <tr style="border-bottom:1px solid var(--border-color);">
                  <td style="padding:0.5rem;">#${st.id_registro}</td>
                  <td style="padding:0.5rem;"><strong>${st.codigo_equipo}</strong></td>
                  <td style="padding:0.5rem;">${st.procesador.replace('Intel Core ', '')} · ${st.ram_gb}GB</td>
                  <td style="padding:0.5rem;">${st.status.label}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="station-card">
        <h2>${isAdmin ? 'Alta de Equipo (Código Único)' : 'Detalle Técnico'}</h2>
        ${isAdmin ? renderCreateForm(data.laboratorios) : `<p style="color:var(--text-muted)">Solo el rol de <strong>Encargado de Laboratorio</strong> puede registrar nuevos equipos en MySQL.</p>`}
      </div>
    `;

    document.getElementById('inv-search').oninput = (e) => {
      searchQuery = e.target.value;
      render();
    };

    if (isAdmin) bindCreateForm();
  }

  function renderCreateForm(labs) {
    const defaultLab = labs[0] ? labs[0].id : 'LAB1';
    return `
      <form id="inv-create-form" style="display:flex; flex-direction:column; gap:0.65rem;">
        <label>Laboratorio *
          <select id="inv-lab-select" name="laboratorio_id" class="btn" style="width:100%">
            ${labs.map((l) => `<option value="${l.id}">${l.nombre}</option>`).join('')}
          </select>
        </label>
        <label>Número de Computadora (ID numérico) *
          <input id="inv-num-input" type="number" min="1" name="numero_equipo" required class="btn" style="width:100%" value="1" />
        </label>
        <div>
          <span style="font-size:0.85rem; color:var(--text-muted);">ID / Código único generado automáticamente:</span>
          <div id="inv-code-preview" class="code-preview" style="margin-top:0.25rem;">${buildStationCode(defaultLab, 1)}</div>
        </div>
        <label>Número de Serie *
          <input name="numero_serie" required class="btn" style="width:100%" placeholder="Ej. SN-9948220" />
        </label>
        <label>Procesador *
          <input name="procesador" required class="btn" style="width:100%" value="Intel Core i5-12400" />
        </label>
        <label>Memoria RAM (GB) *
          <input type="number" min="1" name="ram_gb" required class="btn" style="width:100%" value="16" />
        </label>
        <label>Almacenamiento *
          <input name="almacenamiento" required class="btn" style="width:100%" value="512 GB NVMe SSD" />
        </label>
        <label>Software instalado (separado por comas)
          <input name="software" class="btn" style="width:100%" value="python 3.12, vs code" />
        </label>
        <label style="display:flex; align-items:center; gap:0.5rem;">
          <input type="checkbox" name="fuera_servicio_manual" />
          Marcar manualmente Fuera de servicio (Rojo)
        </label>
        <button type="submit" class="btn btn--primary">Guardar en MySQL</button>
      </form>
    `;
  }

  function bindCreateForm() {
    const labSelect = document.getElementById('inv-lab-select');
    const numInput = document.getElementById('inv-num-input');
    const previewEl = document.getElementById('inv-code-preview');
    const form = document.getElementById('inv-create-form');

    const updatePreview = () => {
      previewEl.textContent = buildStationCode(labSelect.value, numInput.value);
    };

    labSelect.onchange = updatePreview;
    numInput.oninput = updatePreview;

    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        laboratorio_id: fd.get('laboratorio_id'),
        numero_equipo: Number(fd.get('numero_equipo')),
        numero_serie: fd.get('numero_serie').trim(),
        procesador: fd.get('procesador').trim(),
        ram_gb: Number(fd.get('ram_gb')),
        almacenamiento: fd.get('almacenamiento').trim(),
        software: fd.get('software'),
        fuera_servicio_manual: fd.get('fuera_servicio_manual') === 'on'
      };

      const res = await fetch('api/equipos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload)
      });
      const json = await res.json();

      if (!res.ok || !json.ok) {
        LabApp.notify(json.error || 'No se pudo guardar el equipo.', 'error');
        return;
      }

      form.reset();
      updatePreview();
      LabApp.notify(json.message);
      await LabState.refreshAll();
      LabApp.renderAll();
    };
  }

  return { render };
})();
