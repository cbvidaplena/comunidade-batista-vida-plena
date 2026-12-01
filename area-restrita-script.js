const filtroArea = document.getElementById('filtro-area-ministerio');
  const minArea = document.getElementById('min-area');
  filtroArea.innerHTML = '<option value="">Todas as áreas permitidas</option>';
  minArea.innerHTML = '<option value="">Selecione a área...</option>';

  const idsLider = obterAreasPermitidasLider();
  const areasVisiveisFiltro = estado.perfil.perfil === 'lider_area'
    ? estado.areas.filter(a => idsLider.includes(Number(a.id_area)))
    : estado.areas;

  areasVisiveisFiltro.forEach(a => {
    filtroArea.innerHTML += `<option value="${a.id_area}">${a.nome_area}</option>`;
  });

  estado.areas.forEach(a => {
    minArea.innerHTML += `<option value="${a.id_area}">${a.nome_area}</option>`;
  });

  if (estado.perfil.perfil === 'lider_area' && idsLider.length === 1) {
    filtroArea.value = String(idsLider[0]);
    filtroArea.disabled = true;
    filtroArea.classList.add('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
  } else {
    filtroArea.disabled = false;
    filtroArea.classList.remove('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
  }
