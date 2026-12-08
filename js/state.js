window.LabState = (function () {
  let data = {
    laboratorios: [],
    equipos: [],
    prestamos: [],
    tickets: []
  };

  let ui = {
    activeTab: 'map',
    filters: {
      laboratorioId: 'LAB1',
      estado: 'todos',
      software: 'todos'
    }
  };

  async function refreshAll() {
    const [eqRes, prRes, tkRes] = await Promise.all([
      fetch('api/equipos', { credentials: 'same-origin' }),
      fetch('api/prestamos', { credentials: 'same-origin' }),
      fetch('api/tickets', { credentials: 'same-origin' })
    ]);

    const [eqJson, prJson, tkJson] = await Promise.all([
      eqRes.json(),
      prRes.json(),
      tkRes.json()
    ]);

    if (eqJson.ok) {
      data.laboratorios = eqJson.laboratorios || [];
      data.equipos = eqJson.equipos || [];
      if (data.laboratorios.length > 0 && !data.laboratorios.some((l) => l.id === ui.filters.laboratorioId)) {
        ui.filters.laboratorioId = data.laboratorios[0].id;
      }
    }
    if (prJson.ok) data.prestamos = prJson.prestamos || [];
    if (tkJson.ok) data.tickets = tkJson.tickets || [];
  }

  function clearData() {
    data = { laboratorios: [], equipos: [], prestamos: [], tickets: [] };
  }

  function computeStationStatus(equipo) {
    const activeTickets = data.tickets.filter(
      (t) => t.codigo_equipo === equipo.codigo_equipo && t.estatus !== 'Resuelto'
    );

    const hasCriticalTicket = activeTickets.some(
      (t) => t.prioridad === 'Alta' || t.categoria === 'Sin conexión a red' || t.categoria === 'Falla de hardware'
    );

    if (equipo.fuera_servicio_manual || hasCriticalTicket) {
      return {
        key: 'fuera_de_servicio',
        label: 'Fuera de servicio',
        detail: equipo.fuera_servicio_manual
          ? 'Marcado fuera de servicio'
          : activeTickets[0].categoria
      };
    }

    if (activeTickets.length > 0) {
      return {
        key: 'con_observacion',
        label: 'Observación',
        detail: `Ticket: ${activeTickets[0].categoria}`
      };
    }

    const activeLoan = data.prestamos.find(
      (p) => p.codigo_equipo === equipo.codigo_equipo && p.estado_sesion === 'activo'
    );
    if (activeLoan) {
      return {
        key: 'en_uso',
        label: 'En uso',
        detail: `Mat: ${activeLoan.matricula} (${activeLoan.grupo})`,
        loan: activeLoan
      };
    }

    return {
      key: 'disponible',
      label: 'Disponible',
      detail: `${equipo.procesador.replace('Intel Core ', '')} · ${equipo.ram_gb}GB`
    };
  }

  function getEnrichedStations() {
    return data.equipos.map((eq) => ({
      ...eq,
      status: computeStationStatus(eq)
    }));
  }

  return {
    refreshAll,
    clearData,
    getData: () => data,
    getUI: () => ui,
    getEnrichedStations
  };
})();
