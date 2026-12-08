window.LabLoans = (function () {
  let preselectedStationCode = null;

  function setPreselectedStation(code) {
    preselectedStationCode = code;
  }

  function render() {
    const data = LabState.getData();
    const user = LabAuth.getUser();

    const availableStations = LabState.getEnrichedStations().filter(
      (s) => s.status.key === 'disponible'
    );
    const activeLoans = data.prestamos.filter((p) => p.estado_sesion === 'activo');
    const closedLoans = data.prestamos.filter((p) => p.estado_sesion === 'finalizado');

    const defaultMatricula = user && user.rol === 'alumno' ? user.identificador_login : '';
    const defaultNombre = user ? user.nombre : '';
    const defaultGrupo = user && user.grupo ? user.grupo : '';

    const container = document.getElementById('loans-container');
    container.innerHTML = `
      <div class="station-card">
        <h2>Registrar Entrada (Check-in)</h2>
        <form id="checkin-form" style="display:flex; flex-direction:column; gap:0.65rem;">
          <label>Equipo Disponible *
            <select name="codigo_equipo" class="btn" style="width:100%" required>
              ${availableStations.length === 0
                ? `<option value="">Sin equipos disponibles</option>`
                : availableStations.map((st) => `
                  <option value="${st.codigo_equipo}" ${preselectedStationCode === st.codigo_equipo ? 'selected' : ''}>
                    ${st.codigo_equipo} (${st.laboratorio_id}) — Disponible
                  </option>
                `).join('')}
            </select>
          </label>
          <label>Matrícula * <input name="matricula" required class="btn" style="width:100%" value="${defaultMatricula}" placeholder="Ej. 20241099" /></label>
          <label>Nombre Completo * <input name="nombre_alumno" required class="btn" style="width:100%" value="${defaultNombre}" placeholder="Ej. Ana Sofía López Díaz" /></label>
          <label>Grupo * <input name="grupo" required class="btn" style="width:100%" value="${defaultGrupo}" placeholder="Ej. 5A" /></label>
          <label>Docente * <input name="docente" required class="btn" style="width:100%" placeholder="Ej. Ing. Laura Morales" /></label>
          <label>Asignatura * <input name="asignatura" required class="btn" style="width:100%" placeholder="Ej. Desarrollo Web" /></label>
          <button type="submit" class="btn btn--primary" ${availableStations.length === 0 ? 'disabled' : ''}>
            Iniciar Préstamo (Marcar En uso)
          </button>
        </form>
      </div>

      <div style="display:flex; flex-direction:column; gap:1rem;">
        <div class="station-card">
          <h2>Sesiones Activas (${activeLoans.length})</h2>
          ${activeLoans.length === 0
            ? `<p style="color:var(--text-muted)">No hay sesiones activas visibles para tu rol.</p>`
            : activeLoans.map((p) => `
              <div style="border:1px solid var(--border-color); border-radius:8px; padding:0.75rem; display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                <div>
                  <strong>${p.codigo_equipo}</strong> · ${p.nombre_alumno} (${p.matricula})<br/>
                  <small style="color:var(--text-muted)">Grupo ${p.grupo} · Entrada: ${p.hora_entrada} · ${p.asignatura}</small>
                </div>
                <button class="btn btn--danger-outline" data-checkout="${p.folio}">Check-out</button>
              </div>
            `).join('')}
        </div>

        <div class="station-card">
          <h2>Historial de Bitácora</h2>
          <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; font-size:0.85rem;">
              <thead>
                <tr style="border-bottom:2px solid var(--border-color); text-align:left;">
                  <th style="padding:0.4rem;">Folio</th>
                  <th style="padding:0.4rem;">Equipo</th>
                  <th style="padding:0.4rem;">Alumno</th>
                  <th style="padding:0.4rem;">Entrada - Salida</th>
                </tr>
              </thead>
              <tbody>
                ${closedLoans.map((c) => `
                  <tr style="border-bottom:1px solid var(--border-color);">
                    <td style="padding:0.4rem;">${c.folio}</td>
                    <td style="padding:0.4rem;"><strong>${c.codigo_equipo}</strong></td>
                    <td style="padding:0.4rem;">${c.matricula} ${c.nombre_alumno}</td>
                    <td style="padding:0.4rem;">${c.hora_entrada} - ${c.hora_salida || '--'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    preselectedStationCode = null;
    bindLoanEvents();
  }

  async function checkoutByEquipment(codigoEquipo) {
    const loan = LabState.getData().prestamos.find(
      (p) => p.codigo_equipo === codigoEquipo && p.estado_sesion === 'activo'
    );
    if (loan) await checkoutByFolio(loan.folio);
  }

  async function checkoutByFolio(folio) {
    const res = await fetch('api/prestamos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'checkout', folio })
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      LabApp.notify(json.error || 'No se pudo realizar el Check-out.', 'error');
      return;
    }
    LabApp.notify(json.message);
    await LabState.refreshAll();
    LabApp.renderAll();
  }

  function bindLoanEvents() {
    const form = document.getElementById('checkin-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const payload = {
          action: 'checkin',
          codigo_equipo: fd.get('codigo_equipo'),
          matricula: fd.get('matricula').trim(),
          nombre_alumno: fd.get('nombre_alumno').trim(),
          grupo: fd.get('grupo').trim(),
          docente: fd.get('docente').trim(),
          asignatura: fd.get('asignatura').trim()
        };

        const res = await fetch('api/prestamos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (!res.ok || !json.ok) {
          LabApp.notify(json.error || 'No se pudo registrar el préstamo.', 'error');
          return;
        }

        LabApp.notify(json.message);
        await LabState.refreshAll();
        LabApp.renderAll();
      };
    }

    document.querySelectorAll('[data-checkout]').forEach((btn) => {
      btn.onclick = () => checkoutByFolio(btn.dataset.checkout);
    });
  }

  return { render, setPreselectedStation, checkoutByEquipment };
})();
