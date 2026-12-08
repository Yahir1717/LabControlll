window.LabTickets = (function () {
  let preselectedStationCode = null;

  function setPreselectedStation(code) {
    preselectedStationCode = code;
  }

  function render() {
    const data = LabState.getData();
    const user = LabAuth.getUser();
    const isAdmin = user && user.rol === 'encargado';
    const defaultReporter = user ? `${user.nombre} (${user.identificador_login})` : '';

    const container = document.getElementById('tickets-container');
    container.innerHTML = `
      <div class="station-card">
        <h2>Reportar Nueva Incidencia</h2>
        <form id="ticket-form" style="display:flex; flex-direction:column; gap:0.65rem;">
          <label>Equipo Afectado *
            <select name="codigo_equipo" class="btn" style="width:100%" required>
              ${data.equipos.map((eq) => `
                <option value="${eq.codigo_equipo}" ${preselectedStationCode === eq.codigo_equipo ? 'selected' : ''}>${eq.codigo_equipo}</option>
              `).join('')}
            </select>
          </label>
          <label>Categoría de Falla *
            <select name="categoria" class="btn" style="width:100%">
              <option value="Periférico dañado">Periférico dañado</option>
              <option value="Sin conexión a red">Sin conexión a red</option>
              <option value="Software faltante">Software faltante</option>
              <option value="Falla de hardware">Falla de hardware</option>
            </select>
          </label>
          <label>Prioridad *
            <select name="prioridad" class="btn" style="width:100%">
              <option value="Media">Media (Observación)</option>
              <option value="Alta">Alta (Bloqueante / Crítica)</option>
              <option value="Baja">Baja</option>
            </select>
          </label>
          <label>Reportado por * <input name="reportado_por" required class="btn" style="width:100%" value="${defaultReporter}" placeholder="Nombre y matrícula" /></label>
          <label>Descripción detallada (mín. 10 caracteres) *
            <textarea name="descripcion" rows="3" required minlength="10" class="btn" style="width:100%; text-align:left;" placeholder="Describe la falla con detalle..."></textarea>
          </label>
          <button type="submit" class="btn btn--primary">Enviar Ticket y Actualizar Mapa</button>
        </form>
      </div>

      <div style="display:flex; flex-direction:column; gap:1rem;">
        <h2>Seguimiento Técnico de Tickets</h2>
        ${data.tickets.length === 0
          ? `<div class="station-card"><p style="color:var(--text-muted)">No hay tickets registrados para tu vista actual.</p></div>`
          : data.tickets.map((t) => `
            <article class="station-card">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${t.codigo_ticket} · ${t.codigo_equipo}</strong>
                <span class="btn">${t.estatus}</span>
              </div>
              <div style="font-size:0.85rem; color:var(--text-muted)">
                Categoría: ${t.categoria} · Prioridad: ${t.prioridad} · Reportó: ${t.reportado_por}
              </div>
              <p>${t.descripcion}</p>
              <div style="font-size:0.85rem; background:#f8fafc; padding:0.5rem; border-radius:6px;">
                ${(t.historial || []).map((h) => `<div><strong>${h.registrado_en}</strong> · ${h.autor} [${h.estatus}]: ${h.nota}</div>`).join('')}
              </div>
              ${isAdmin && t.estatus !== 'Resuelto' ? `
                <form class="ticket-update-form" data-ticket-id="${t.id}" style="display:flex; flex-wrap:wrap; gap:0.4rem; margin-top:0.25rem;">
                  <select name="estatus" class="btn">
                    <option value="Abierto" ${t.estatus === 'Abierto' ? 'selected' : ''}>Abierto</option>
                    <option value="En revisión" ${t.estatus === 'En revisión' ? 'selected' : ''}>En revisión</option>
                    <option value="Resuelto">Resuelto</option>
                  </select>
                  <input name="nota" class="btn" style="flex:1" placeholder="Observación técnica..." required />
                  <button type="submit" class="btn btn--primary">Actualizar</button>
                </form>
              ` : ''}
            </article>
          `).join('')}
      </div>
    `;

    preselectedStationCode = null;
    bindTicketEvents();
  }

  function bindTicketEvents() {
    const form = document.getElementById('ticket-form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const descripcion = fd.get('descripcion').trim();
        if (descripcion.length < 10) {
          LabApp.notify('La descripción debe tener al menos 10 caracteres.', 'error');
          return;
        }

        const payload = {
          action: 'create',
          codigo_equipo: fd.get('codigo_equipo'),
          categoria: fd.get('categoria'),
          prioridad: fd.get('prioridad'),
          reportado_por: fd.get('reportado_por').trim(),
          descripcion
        };

        const res = await fetch('api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (!res.ok || !json.ok) {
          LabApp.notify(json.error || 'No se pudo enviar el ticket.', 'error');
          return;
        }

        LabApp.notify(json.message);
        await LabState.refreshAll();
        LabApp.renderAll();
      };
    }

    document.querySelectorAll('.ticket-update-form').forEach((updForm) => {
      updForm.onsubmit = async (e) => {
        e.preventDefault();
        const ticketId = Number(updForm.dataset.ticketId);
        const fd = new FormData(updForm);

        const res = await fetch('api/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'update',
            ticket_id: ticketId,
            estatus: fd.get('estatus'),
            nota: fd.get('nota').trim()
          })
        });
        const json = await res.json();

        if (!res.ok || !json.ok) {
          LabApp.notify(json.error || 'No se pudo actualizar el ticket.', 'error');
          return;
        }

        LabApp.notify(json.message);
        await LabState.refreshAll();
        LabApp.renderAll();
      };
    });
  }

  return { render, setPreselectedStation };
})();
