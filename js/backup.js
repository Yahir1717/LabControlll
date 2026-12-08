window.LabBackup = (function () {
  function exportJSON() {
    const payload = JSON.stringify(LabState.getData(), null, 2);
    downloadFile(payload, 'labcontrol_respaldo.json', 'application/json');
    LabApp.notify('Respaldo JSON exportado.');
  }

  function exportCSV() {
    const stations = LabState.getEnrichedStations();
    const headers = ['id_registro', 'codigo_equipo', 'laboratorio_id', 'numero_serie', 'procesador', 'ram_gb', 'estadoActual', 'software'];
    const rows = stations.map((s) => [
      s.id_registro,
      s.codigo_equipo,
      s.laboratorio_id,
      s.numero_serie,
      `"${s.procesador}"`,
      s.ram_gb,
      s.status.key,
      `"${(s.software || []).join(' | ')}"`
    ].join(','));

    downloadFile([headers.join(','), ...rows].join('\n'), 'labcontrol_inventario.csv', 'text/csv;charset=utf-8;');
    LabApp.notify('Inventario CSV exportado.');
  }

  function importFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        if (!file.name.endsWith('.json')) {
          LabApp.notify('Selecciona un archivo .json válido.', 'error');
          return;
        }
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.equipos)) throw new Error('JSON sin equipos');

        for (const eq of parsed.equipos) {
          await fetch('api/equipos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({
              laboratorio_id: eq.laboratorio_id,
              numero_equipo: eq.numero_equipo,
              numero_serie: eq.numero_serie,
              procesador: eq.procesador,
              ram_gb: eq.ram_gb,
              almacenamiento: eq.almacenamiento,
              software: eq.software,
              fuera_servicio_manual: eq.fuera_servicio_manual
            })
          });
        }

        await LabState.refreshAll();
        LabApp.renderAll();
        LabApp.notify('Importación procesada en MySQL.');
      } catch (err) {
        LabApp.notify('Error al importar el archivo JSON.', 'error');
      }
    };
    reader.readAsText(file);
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return { exportJSON, exportCSV, importFile };
})();
