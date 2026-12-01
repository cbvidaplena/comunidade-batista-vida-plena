const SUPABASE_URL = 'https://raywthdcwlukneipgxgm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_89TRz6AsrKKldgqcDQa8hg_UsqLzDP1';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let estado = {
  usuario: null,
  perfil: null,
  membros: [],
  dependentes: [],
  statusList: [],
  areas: [],
  funcoes: [],
  cargos: [],
  atuacoes: [],
  interesses: [],
  historicoCargos: [],
  dadosIgreja: null
};

document.addEventListener('DOMContentLoaded', async () => {
  configurarAbas();
  configurarEventos();

  const { data: { session } } = await db.auth.getSession();
  if (session) {
    await carregarSessao(session.user);
  }
});

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-senha').value;
  const erroEl = document.getElementById('login-erro');
  const btn = document.getElementById('btn-entrar');

  erroEl.classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Autenticando...';

  const { data, error } = await db.auth.signInWithPassword({ email, password });

  btn.disabled = false;
  btn.textContent = 'Entrar no Sistema';

  if (error) {
    erroEl.textContent = 'E-mail ou senha inválidos, ou usuário sem permissão.';
    erroEl.classList.remove('hidden');
    return;
  }

  await carregarSessao(data.user);
});

document.getElementById('btn-sair').addEventListener('click', async () => {
  await db.auth.signOut();
  location.reload();
});

// -------------------------------------------------------------------------
// RECUPERAÇÃO E ALTERAÇÃO DE SENHA (SUPABASE AUTH)
// -------------------------------------------------------------------------
let emModoRecuperacao = false;

db.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    emModoRecuperacao = true;
    abrirModalAlterarSenha(true);
  }
});

window.abrirModalRecuperarSenha = () => {
  const emailDigitado = document.getElementById('login-email').value.trim();
  document.getElementById('form-recuperar-senha').reset();
  document.getElementById('rec-feedback').classList.add('hidden');
  if (emailDigitado) {
    document.getElementById('rec-email').value = emailDigitado;
  }
  abrirModal('modal-recuperar-senha');
};

document.getElementById('form-recuperar-senha').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('rec-email').value.trim();
  const feedbackEl = document.getElementById('rec-feedback');
  const btn = document.getElementById('btn-enviar-recuperacao');

  feedbackEl.classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Enviando...';

  const redirectUrl = window.location.origin + window.location.pathname;
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: redirectUrl
  });

  btn.disabled = false;
  btn.textContent = 'Enviar Link';

  if (error) {
    feedbackEl.textContent = `Não foi possível enviar o e-mail: ${error.message}`;
    feedbackEl.className = 'text-xs rounded-lg p-3 bg-red-50 text-red-700 border border-red-200';
    feedbackEl.classList.remove('hidden');
    return;
  }

  feedbackEl.textContent = 'Link enviado! Verifique a caixa de entrada (ou spam) do e-mail informado e clique no link para cadastrar a nova senha.';
  feedbackEl.className = 'text-xs rounded-lg p-3 bg-emerald-50 text-emerald-800 border border-emerald-200';
  feedbackEl.classList.remove('hidden');
});

window.abrirModalAlterarSenha = (porLinkEmail = false) => {
  document.getElementById('form-alterar-senha').reset();
  document.getElementById('senha-feedback').classList.add('hidden');

  const titulo = document.getElementById('titulo-modal-senha');
  const desc = document.getElementById('desc-modal-senha');
  const btnFechar = document.getElementById('btn-fechar-modal-senha');
  const btnCancelar = document.getElementById('btn-cancelar-modal-senha');

  if (porLinkEmail) {
    titulo.textContent = 'Cadastrar Nova Senha';
    desc.textContent = 'Link validado! Defina sua nova senha de acesso ao sistema da CBVP (mínimo 6 caracteres).';
    btnFechar.classList.add('hidden');
    btnCancelar.classList.add('hidden');
  } else {
    titulo.textContent = 'Alterar Minha Senha';
    desc.textContent = 'Digite e confirme sua nova senha de acesso (mínimo 6 caracteres).';
    btnFechar.classList.remove('hidden');
    btnCancelar.classList.remove('hidden');
  }

  abrirModal('modal-alterar-senha');
};

document.getElementById('form-alterar-senha').addEventListener('submit', async (e) => {
  e.preventDefault();
  const novaSenha = document.getElementById('nova-senha').value;
  const confirmarSenha = document.getElementById('confirmar-nova-senha').value;
  const feedbackEl = document.getElementById('senha-feedback');
  const btn = document.getElementById('btn-salvar-nova-senha');

  feedbackEl.classList.add('hidden');

  if (novaSenha !== confirmarSenha) {
    feedbackEl.textContent = 'As senhas digitadas não coincidem.';
    feedbackEl.className = 'text-xs rounded-lg p-3 bg-red-50 text-red-700 border border-red-200';
    feedbackEl.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Salvando...';

  const { data, error } = await db.auth.updateUser({ password: novaSenha });

  btn.disabled = false;
  btn.textContent = 'Salvar Nova Senha';

  if (error) {
    feedbackEl.textContent = `Erro ao atualizar senha: ${error.message}`;
    feedbackEl.className = 'text-xs rounded-lg p-3 bg-red-50 text-red-700 border border-red-200';
    feedbackEl.classList.remove('hidden');
    return;
  }

  fecharModal('modal-alterar-senha');

  if (emModoRecuperacao && data.user) {
    emModoRecuperacao = false;
    window.history.replaceState({}, document.title, window.location.pathname);
    await carregarSessao(data.user);
    mostrarAlerta('Senha redefinida com sucesso! Bem-vindo(a) ao sistema.', 'sucesso');
  } else {
    mostrarAlerta('Sua senha foi alterada com sucesso!', 'sucesso');
  }
});

// -------------------------------------------------------------------------
// SESSÃO, PERMISSÕES E CARREGAMENTO DE DADOS
// -------------------------------------------------------------------------
async function carregarSessao(user) {
  estado.usuario = user;

  const { data: perfilData, error } = await db
    .from('usuarios_sistema')
    .select('*')
    .eq('id_usuario', user.id)
    .eq('ativo', true)
    .single();

  if (error || !perfilData) {
    await db.auth.signOut();
    const erroEl = document.getElementById('login-erro');
    erroEl.textContent = 'Seu usuário não possui perfil ativo vinculado na secretaria da CBVP.';
    erroEl.classList.remove('hidden');
    return;
  }

  estado.perfil = perfilData;

  document.getElementById('tela-login').classList.add('hidden');
  document.getElementById('tela-painel').classList.remove('hidden');

  const nomePerfil = {
    secretaria: 'Secretaria (Administração)',
    diretoria: 'Diretoria (Consulta Gerencial)',
    lider_area: 'Líder de Área Ministerial'
  }[perfilData.perfil] || perfilData.perfil;

  document.getElementById('info-usuario-header').textContent =
    `${perfilData.nome_exibicao} • Perfil: ${nomePerfil}`;

  aplicarPermissoesUI();
  await carregarTodosDados();
}

function obterAreasPermitidasLider() {
  if (!estado.perfil || estado.perfil.perfil !== 'lider_area') return [];
  if (Array.isArray(estado.perfil.ids_areas_restritas) && estado.perfil.ids_areas_restritas.length > 0) {
    return estado.perfil.ids_areas_restritas.map(Number);
  }
  return estado.perfil.id_area_restrita ? [Number(estado.perfil.id_area_restrita)] : [];
}

function podeVerDependentes() {
  if (!estado.perfil) return false;
  const p = estado.perfil.perfil;
  if (p === 'secretaria' || p === 'diretoria') return true;

  if (p === 'lider_area') {
    const idsPermitidos = obterAreasPermitidasLider();
    return estado.areas.some(a =>
      idsPermitidos.includes(Number(a.id_area)) &&
      a.nome_area &&
      a.nome_area.toLowerCase().includes('infantil')
    );
  }
  return false;
}
function aplicarPermissoesUI() {
  const p = estado.perfil.perfil;

  if (p === 'secretaria') {
    document.getElementById('btn-novo-membro').classList.remove('hidden');
    document.getElementById('btn-novo-dependente').classList.remove('hidden');
    document.getElementById('acoes-secretaria-ministerio').classList.remove('hidden');
    document.getElementById('btn-novo-mandato').classList.remove('hidden');
    document.getElementById('nav-igreja').classList.remove('hidden');
  }

  if (p === 'lider_area') {
    document.getElementById('nav-resumo')?.classList.add('hidden');
    document.getElementById('tab-resumo')?.classList.add('hidden');
    document.getElementById('nav-membros')?.classList.add('hidden');
    document.getElementById('tab-membros')?.classList.add('hidden');
    document.getElementById('nav-cargos')?.classList.add('hidden');

    const btnMin = document.querySelector('[data-tab="tab-ministerios"]');
    if (btnMin) btnMin.click();
  }
}
async function carregarTodosDados() {
  const [
    resStatus,
    resAreas,
    resFuncoes,
    resCargos,
    resMembros,
    resDependentes,
    resAtuacoes,
    resInteresses,
    resHistCargos,
    resIgreja
  ] = await Promise.all([
    db.from('status_membro').select('*').order('id_status'),
    db.from('areas_servico').select('*').order('nome_area'),
    db.from('funcoes_area').select('*').order('nome_funcao'),
    db.from('cargos').select('*').order('id_cargo'),
    db.from('membros').select('*').order('nome_completo'),
    db.from('dependentes_filhos').select('*').order('nome_filho'),
    db.from('membro_area_atuacao').select('*').order('data_inicio', { ascending: false }),
    db.from('membro_area_interesse').select('*').order('data_registro', { ascending: true }),
    db.from('historico_cargos').select('*').order('data_inicio', { ascending: false }),
    db.from('dados_institucionais_igreja').select('*').limit(1)
  ]);

  estado.statusList = resStatus.data || [];
  estado.areas = resAreas.data || [];
  estado.funcoes = resFuncoes.data || [];
  estado.cargos = resCargos.data || [];
  estado.membros = resMembros.data || [];
  estado.dependentes = resDependentes.data || [];
  estado.atuacoes = resAtuacoes.data || [];
  estado.interesses = resInteresses.data || [];
  estado.historicoCargos = resHistCargos.data || [];
  estado.dadosIgreja = (resIgreja.data && resIgreja.data[0]) || null;

  const liberarDep = podeVerDependentes();
  document.getElementById('nav-dependentes').classList.toggle('hidden', !liberarDep);
  document.getElementById('card-kpi-dependentes').classList.toggle('hidden', !liberarDep);

  preencherSelects();
  renderizarResumo();
  renderizarMembros();
  renderizarDependentes();
  renderizarMinisterios();
  renderizarCargos();
  preencherFormIgreja();
}

function preencherSelects() {
  const filtroStatus = document.getElementById('filtro-status-membro');
  const modalStatus = document.getElementById('membro-status');
  filtroStatus.innerHTML = '<option value="">Todos os status</option>';
  modalStatus.innerHTML = '';
  estado.statusList.forEach(s => {
    filtroStatus.innerHTML += `<option value="${s.id_status}">${s.descricao}</option>`;
    modalStatus.innerHTML += `<option value="${s.id_status}">${s.descricao}</option>`;
  });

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

  const ativos = estado.membros.filter(m => m.id_status === 1);
  const optsMembros = '<option value="">Selecione o membro...</option>' +
    ativos.map(m => `<option value="${m.id_membro}">${m.id_membro} — ${m.nome_completo}</option>`).join('');
  document.getElementById('min-membro').innerHTML = optsMembros;
  document.getElementById('cargo-membro').innerHTML = optsMembros;

  const optsTodosMembros = '<option value="">Selecione o responsável...</option>' +
    estado.membros.map(m => `<option value="${m.id_membro}">${m.id_membro} — ${m.nome_completo}</option>`).join('');
  document.getElementById('dep-responsavel').innerHTML = optsTodosMembros;

  document.getElementById('cargo-id').innerHTML = '<option value="">Selecione o cargo...</option>' +
    estado.cargos.map(c => `<option value="${c.id_cargo}">${c.nome_cargo}</option>`).join('');
}

function preencherSelectsFamiliares(excluirIdMembro = null) {
  const candidatos = estado.membros.filter(m => m.id_membro !== excluirIdMembro);
  const opts = candidatos.map(m => `<option value="${m.id_membro}">${m.id_membro} — ${m.nome_completo}</option>`).join('');

  document.getElementById('membro-id-mae').innerHTML =
    '<option value="">Não vinculada / Não membro</option>' + opts;
  document.getElementById('membro-id-pai').innerHTML =
    '<option value="">Não vinculado / Não membro</option>' + opts;
  document.getElementById('membro-id-conjuge').innerHTML =
    '<option value="">Sem cônjuge membro</option>' + opts;
}

// -------------------------------------------------------------------------
// LINHAS DINÂMICAS DE FILHOS NÃO MEMBROS NO MODAL DE MEMBRO
// -------------------------------------------------------------------------
window.adicionarLinhaDependenteModal = () => {
  const container = document.getElementById('lista-linhas-dependentes-modal');
  const div = document.createElement('div');
  div.className = 'linha-dependente-modal grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-emerald-200';
  div.innerHTML = `
    <div class="sm:col-span-5">
      <input type="text" placeholder="Nome completo do filho(a)..." maxlength="100"
        class="inp-dep-nome w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs" />
    </div>
    <div class="sm:col-span-3">
      <input type="date" title="Data de nascimento"
        class="inp-dep-nasc w-full px-2 py-1.5 bg-white border border-slate-300 rounded-md text-xs" />
    </div>
    <div class="sm:col-span-3">
      <select class="sel-dep-sit w-full px-2 py-1.5 bg-white border border-slate-300 rounded-md text-xs">
        <option value="Criança / Menor">Criança / Menor</option>
        <option value="Adulto Não Membro">Adulto Não Membro</option>
      </select>
    </div>
    <div class="sm:col-span-1 text-right">
      <button type="button" onclick="this.closest('.linha-dependente-modal').remove()"
        class="text-red-600 hover:text-red-800 font-bold text-sm px-2 py-1 cursor-pointer" title="Remover linha">×</button>
    </div>
  `;
  container.appendChild(div);
};

function atualizarDependentesNoModal(idMembro) {
  const boxDep = document.getElementById('membro-dependentes-existentes');
  const deps = estado.dependentes.filter(d => d.id_responsavel === idMembro);

  if (deps.length) {
    let html = '<p class="font-semibold text-emerald-900 mb-1">Filhos não membros já vinculados a este responsável:</p>';
    deps.forEach(d => {
      html += `
        <div class="flex items-center justify-between py-0.5 text-slate-700">
          <span>• <strong>${d.nome_filho}</strong> (${d.situacao}${d.data_nascimento ? ` • Nasc.: ${formatarData(d.data_nascimento)}` : ''})</span>
          <button type="button" onclick="removerDependenteModal(${d.id_dependente}, '${idMembro}')"
            class="text-[11px] text-red-600 hover:underline cursor-pointer">Excluir</button>
        </div>`;
    });
    boxDep.innerHTML = html;
    boxDep.classList.remove('hidden');
  } else {
    boxDep.classList.add('hidden');
  }
}

window.removerDependenteModal = async (idDependente, idMembro) => {
  if (!confirm('Remover este registro da tabela dependentes_filhos?')) return;
  const { error } = await db.from('dependentes_filhos').delete().eq('id_dependente', idDependente);
  if (error) {
    alert(`Erro ao excluir dependente: ${error.message}`);
    return;
  }
  await carregarTodosDados();
  atualizarDependentesNoModal(idMembro);
};

// -------------------------------------------------------------------------
// LINHAS DINÂMICAS DE MÚLTIPLAS ÁREAS NO MODAL DE MEMBRO
// -------------------------------------------------------------------------
function gerarOptionsAreas(placeholder) {
  return `<option value="">${placeholder}</option>` +
    estado.areas.map(a => `<option value="${a.id_area}">${a.nome_area}</option>`).join('');
}

window.adicionarLinhaAtuacao = () => {
  const container = document.getElementById('lista-linhas-atuacao');
  const hoje = new Date().toISOString().split('T')[0];
  const div = document.createElement('div');
  div.className = 'linha-atuacao grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200';
  div.innerHTML = `
    <div class="sm:col-span-5">
      <select class="sel-at-area w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs">
        ${gerarOptionsAreas('Selecione a área em que atua...')}
      </select>
    </div>
    <div class="sm:col-span-4">
      <select class="sel-at-funcao w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs">
        <option value="">Selecione a função...</option>
      </select>
    </div>
    <div class="sm:col-span-2">
      <input type="date" value="${hoje}" title="Data de início"
        class="inp-at-inicio w-full px-2 py-1.5 bg-white border border-slate-300 rounded-md text-xs" />
    </div>
    <div class="sm:col-span-1 text-right">
      <button type="button" onclick="this.closest('.linha-atuacao').remove()"
        class="text-red-600 hover:text-red-800 font-bold text-sm px-2 py-1 cursor-pointer" title="Remover linha">×</button>
    </div>
  `;

  const selArea = div.querySelector('.sel-at-area');
  const selFunc = div.querySelector('.sel-at-funcao');
  selArea.addEventListener('change', () => {
    const areaId = parseInt(selArea.value, 10);
    const funcoesFiltradas = estado.funcoes.filter(f => f.id_area === areaId);
    selFunc.innerHTML = '<option value="">Selecione a função...</option>' +
      funcoesFiltradas.map(f => `<option value="${f.id_funcao}">${f.nome_funcao}</option>`).join('');
  });

  container.appendChild(div);
};

window.adicionarLinhaInteresse = () => {
  const container = document.getElementById('lista-linhas-interesse');
  const div = document.createElement('div');
  div.className = 'linha-interesse grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200';
  div.innerHTML = `
    <div class="sm:col-span-6">
      <select class="sel-int-area w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs">
        ${gerarOptionsAreas('Selecione a área de interesse...')}
      </select>
    </div>
    <div class="sm:col-span-5">
      <select class="sel-int-funcao w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs">
        <option value="">Selecione a função desejada...</option>
      </select>
    </div>
    <div class="sm:col-span-1 text-right">
      <button type="button" onclick="this.closest('.linha-interesse').remove()"
        class="text-red-600 hover:text-red-800 font-bold text-sm px-2 py-1 cursor-pointer" title="Remover linha">×</button>
    </div>
  `;

  const selArea = div.querySelector('.sel-int-area');
  const selFunc = div.querySelector('.sel-int-funcao');
  selArea.addEventListener('change', () => {
    const areaId = parseInt(selArea.value, 10);
    const funcoesFiltradas = estado.funcoes.filter(f => f.id_area === areaId);
    selFunc.innerHTML = '<option value="">Selecione a função desejada...</option>' +
      funcoesFiltradas.map(f => `<option value="${f.id_funcao}">${f.nome_funcao}</option>`).join('');
  });

  container.appendChild(div);
};

// -------------------------------------------------------------------------
// RENDERIZAÇÕES DAS ABAS
// -------------------------------------------------------------------------
function renderizarResumo() {
  const ativos = estado.membros.filter(m => m.id_status === 1).length;
  const atuacoesAtivas = estado.atuacoes.filter(a => !a.data_fim).length;

  document.getElementById('kpi-ativos').textContent = ativos;
  document.getElementById('kpi-total').textContent = estado.membros.length;
  document.getElementById('kpi-dependentes').textContent = estado.dependentes.length;
  document.getElementById('kpi-atuacoes').textContent = atuacoesAtivas;
  document.getElementById('kpi-interesses').textContent = estado.interesses.length;

  const boxStatus = document.getElementById('resumo-status');
  boxStatus.innerHTML = estado.statusList.map(s => {
    const qtd = estado.membros.filter(m => m.id_status === s.id_status).length;
    return `
      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center">
        <span class="font-medium text-slate-700">${s.descricao}</span>
        <span class="font-bold text-slate-900">${qtd}</span>
      </div>
    `;
  }).join('');
}

function renderizarMembros() {
  const termo = document.getElementById('busca-membro').value.toLowerCase();
  const statusId = document.getElementById('filtro-status-membro').value;
  const ehSecretaria = estado.perfil.perfil === 'secretaria';
  const liberarDep = podeVerDependentes();

  const filtrados = estado.membros.filter(m => {
    const bateTexto = m.nome_completo.toLowerCase().includes(termo) || m.id_membro.toLowerCase().includes(termo);
    const bateStatus = !statusId || String(m.id_status) === statusId;
    return bateTexto && bateStatus;
  });

  const tbody = document.getElementById('tabela-membros-body');
  if (!filtrados.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="px-4 py-6 text-center text-slate-400">Nenhum membro encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = filtrados.map(m => {
    const st = estado.statusList.find(s => s.id_status === m.id_status);
    const descStatus = st ? st.descricao : '—';
    const badgeCor = m.id_status === 1
      ? 'bg-cbvp-100 text-cbvp-800'
      : (descStatus === 'Transferido' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700');

    const famItens = [];
    if (m.id_conjuge) {
      const cj = estado.membros.find(x => x.id_membro === m.id_conjuge);
      famItens.push(`Cônjuge: ${cj ? cj.nome_completo : m.id_conjuge}`);
    }
    if (m.id_mae) {
      const mae = estado.membros.find(x => x.id_membro === m.id_mae);
      famItens.push(`Mãe: ${mae ? mae.nome_completo : m.id_mae}`);
    }
    if (m.id_pai) {
      const pai = estado.membros.find(x => x.id_membro === m.id_pai);
      famItens.push(`Pai: ${pai ? pai.nome_completo : m.id_pai}`);
    }
    if (liberarDep) {
      const filhosDep = estado.dependentes.filter(d => d.id_responsavel === m.id_membro);
      if (filhosDep.length) {
        famItens.push(`Filhos não membros: ${filhosDep.map(f => f.nome_filho).join(', ')}`);
      }
    }

    const resumoFam = famItens.length
      ? famItens.map(txt => `<div class="text-xs text-slate-600">${txt}</div>`).join('')
      : '<span class="text-xs text-slate-400">—</span>';

    const ats = estado.atuacoes
      .filter(a => a.id_membro === m.id_membro && !a.data_fim)
      .map(a => {
        const ar = estado.areas.find(x => x.id_area === a.id_area);
        const fn = estado.funcoes.find(x => x.id_funcao === a.id_funcao);
        return ar ? `${ar.nome_area}${fn ? ` (${fn.nome_funcao})` : ''}` : '';
      }).filter(Boolean);

    const ints = estado.interesses
      .filter(i => i.id_membro === m.id_membro)
      .map(i => {
        const ar = estado.areas.find(x => x.id_area === i.id_area);
        const fn = estado.funcoes.find(x => x.id_funcao === i.id_funcao);
        return ar ? `${ar.nome_area}${fn ? ` (${fn.nome_funcao})` : ''}` : '';
      }).filter(Boolean);

    let resumoMin = '';
    if (ats.length) resumoMin += `<div class="text-xs text-cbvp-800 font-medium">Atua: ${ats.join(' • ')}</div>`;
    if (ints.length) resumoMin += `<div class="text-xs text-sky-700 mt-0.5">Interesse: ${ints.join(' • ')}</div>`;
    if (!resumoMin) resumoMin = '<span class="text-xs text-slate-400">—</span>';

    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-mono font-semibold text-cbvp-800 whitespace-nowrap">${m.id_membro}</td>
        <td class="px-4 py-3 font-medium text-slate-900">${m.nome_completo}</td>
        <td class="px-4 py-3">${resumoFam}</td>
        <td class="px-4 py-3">${resumoMin}</td>
        <td class="px-4 py-3 text-slate-600 whitespace-nowrap">${m.telefone_whatsapp || '—'}</td>
        <td class="px-4 py-3 whitespace-nowrap">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeCor}">${descStatus}</span>
        </td>
        <td class="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
          <button onclick="abrirFichaMembro('${m.id_membro}')"
            class="text-xs bg-cbvp-700 hover:bg-cbvp-800 text-white px-2.5 py-1 rounded cursor-pointer font-medium">
            Ficha
          </button>
          ${descStatus === 'Transferido' ? `
            <button onclick="gerarCartaTransferencia('${m.id_membro}')"
              class="text-xs bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded cursor-pointer">
              Carta
            </button>` : ''}
          ${ehSecretaria ? `
            <button onclick="editarMembro('${m.id_membro}')"
              class="text-xs bg-slate-200 hover:bg-slate-300 text-slate-800 px-2.5 py-1 rounded cursor-pointer">
              Editar
            </button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

// -------------------------------------------------------------------------
// FICHA CADASTRAL COMPLETA DO MEMBRO (CONSULTA E IMPRESSÃO)
// -------------------------------------------------------------------------
window.abrirFichaMembro = (idMembro) => {
  const m = estado.membros.find(item => item.id_membro === idMembro);
  if (!m) return;

  const liberarDep = podeVerDependentes();

  const ig = estado.dadosIgreja || {
    nome_igreja: 'Comunidade Batista Vida Plena - CBVP',
    cnpj: '',
    endereco_completo: '',
    telefone_email: ''
  };

  const st = estado.statusList.find(s => s.id_status === m.id_status);
  const descStatus = st ? st.descricao : '—';

  const mae = m.id_mae ? estado.membros.find(x => x.id_membro === m.id_mae) : null;
  const pai = m.id_pai ? estado.membros.find(x => x.id_membro === m.id_pai) : null;
  const conjuge = m.id_conjuge ? estado.membros.find(x => x.id_membro === m.id_conjuge) : null;

  const filhosMembros = estado.membros.filter(x => x.id_mae === m.id_membro || x.id_pai === m.id_membro);
  const filhosNaoMembros = liberarDep
    ? estado.dependentes.filter(d =>
        d.id_responsavel === m.id_membro || (m.id_conjuge && d.id_responsavel === m.id_conjuge)
      )
    : [];

  const atuacoesMembro = estado.atuacoes.filter(a => a.id_membro === idMembro);
  const interessesMembro = estado.interesses.filter(i => i.id_membro === idMembro);
  const cargosMembro = estado.historicoCargos.filter(h => h.id_membro === idMembro);

  const campoHtml = (rotulo, valor) => `
    <div>
      <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">${rotulo}</p>
      <p class="text-sm font-medium text-slate-800 mt-0.5">${valor || '—'}</p>
    </div>
  `;

  document.getElementById('area-impressao-ficha').innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between border-b-2 border-cbvp-800 pb-4 gap-3">
      <div>
        <p class="text-xs font-bold uppercase tracking-wider text-cbvp-700">${ig.nome_igreja}</p>
        <h2 class="text-xl font-bold text-slate-900 mt-0.5">${m.nome_completo}</h2>
        <p class="text-xs text-slate-500 mt-0.5">
          Código Único: <strong class="font-mono text-cbvp-800">${m.id_membro}</strong> •
          Emitido em ${new Date().toLocaleDateString('pt-BR')}
        </p>
      </div>
      <div class="sm:text-right">
        <span class="inline-block px-3 py-1 rounded-full text-xs font-bold ${m.id_status === 1 ? 'bg-cbvp-100 text-cbvp-800' : 'bg-amber-100 text-amber-800'}">
          Situação: ${descStatus}
        </span>
      </div>
    </div>

    <div>
      <h4 class="text-xs font-bold uppercase tracking-wider text-cbvp-800 border-b border-slate-200 pb-1 mb-3">
        1. Dados Pessoais e Contato
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        ${campoHtml('Nome Completo', m.nome_completo)}
        ${campoHtml('Data de Nascimento', formatarData(m.data_nascimento))}
        ${campoHtml('Estado Civil', m.estado_civil)}
        ${campoHtml('WhatsApp / Telefone', m.telefone_whatsapp)}
        ${campoHtml('E-mail', m.email)}
        ${campoHtml('Profissão', m.profissao)}
        ${campoHtml('Escolaridade', m.escolaridade)}
        <div class="sm:col-span-2">
          ${campoHtml('Endereço Residencial', m.endereco)}
        </div>
      </div>
    </div>

    <div>
      <h4 class="text-xs font-bold uppercase tracking-wider text-cbvp-800 border-b border-slate-200 pb-1 mb-3">
        2. Vida Eclesiástica e Histórico Cadastral
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        ${campoHtml('Data de Conversão', formatarData(m.data_conversao))}
        ${campoHtml('Data de Batismo', formatarData(m.data_batismo))}
        ${campoHtml('Forma de Batismo', m.forma_batismo)}
        ${campoHtml('Data de Admissão na CBVP', formatarData(m.data_admissao_cbvp))}
        ${campoHtml('Forma de Admissão', m.forma_admissao)}
        ${campoHtml('Situação Cadastral', descStatus)}
        ${m.data_desligamento ? campoHtml('Data Desligamento / Transf.', formatarData(m.data_desligamento)) : ''}
        ${m.motivo_destino_desligamento ? `<div class="sm:col-span-2">${campoHtml('Motivo / Igreja de Destino', m.motivo_destino_desligamento)}</div>` : ''}
      </div>
    </div>

    <div>
      <h4 class="text-xs font-bold uppercase tracking-wider text-cbvp-800 border-b border-slate-200 pb-1 mb-3">
        3. Núcleo Familiar (Filiação, Cônjuge e Filhos)
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-3">
        ${campoHtml('Mãe (Membro CBVP)', mae ? `${mae.nome_completo} (${mae.id_membro})` : 'Não vinculada / Não membro')}
        ${campoHtml('Pai (Membro CBVP)', pai ? `${pai.nome_completo} (${pai.id_membro})` : 'Não vinculado / Não membro')}
        ${campoHtml('Cônjuge (Membro CBVP)', conjuge ? `${conjuge.nome_completo} (${conjuge.id_membro})` : 'Sem cônjuge membro')}
      </div>

      <div class="grid grid-cols-1 ${liberarDep ? 'sm:grid-cols-2' : ''} gap-4 pt-2">
        <div class="bg-slate-50 p-3 rounded-lg border border-slate-200">
          <p class="text-xs font-bold text-slate-700 mb-1.5">Filhos Membros (Tabela: membros)</p>
          ${filhosMembros.length
            ? `<ul class="space-y-1 text-xs text-slate-700">${filhosMembros.map(f => `<li>• <strong>${f.nome_completo}</strong> (${f.id_membro}) — Nasc.: ${formatarData(f.data_nascimento)}</li>`).join('')}</ul>`
            : '<p class="text-xs text-slate-400">Nenhum filho membro vinculado.</p>'}
        </div>

        ${liberarDep ? `
        <div class="bg-emerald-50/60 p-3 rounded-lg border border-emerald-200">
          <p class="text-xs font-bold text-emerald-900 mb-1.5">Filhos Não Membros (Tabela: dependentes_filhos)</p>
          ${filhosNaoMembros.length
            ? `<ul class="space-y-1 text-xs text-slate-700">${filhosNaoMembros.map(d => `<li>• <strong>${d.nome_filho}</strong> — ${d.situacao}${d.data_nascimento ? ` (Nasc.: ${formatarData(d.data_nascimento)})` : ''}</li>`).join('')}</ul>`
            : '<p class="text-xs text-slate-400">Nenhum filho não membro cadastrado.</p>'}
        </div>` : ''}
      </div>
    </div>

    <div>
      <h4 class="text-xs font-bold uppercase tracking-wider text-cbvp-800 border-b border-slate-200 pb-1 mb-3">
        4. Ministérios (Atuações e Interesses)
      </h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="bg-slate-50 p-3 rounded-lg border border-slate-200">
          <p class="text-xs font-bold text-cbvp-800 mb-1.5">Áreas de Atuação (Histórico)</p>
          ${atuacoesMembro.length
            ? `<ul class="space-y-1 text-xs text-slate-700">${atuacoesMembro.map(a => {
                const ar = estado.areas.find(x => x.id_area === a.id_area);
                const fn = estado.funcoes.find(x => x.id_funcao === a.id_funcao);
                const periodo = a.data_fim ? `${formatarData(a.data_inicio)} a ${formatarData(a.data_fim)}` : `Desde ${formatarData(a.data_inicio)} (Ativo)`;
                return `<li>• <strong>${ar ? ar.nome_area : a.id_area}</strong> (${fn ? fn.nome_funcao : ''}) — ${periodo}</li>`;
              }).join('')}</ul>`
            : '<p class="text-xs text-slate-400">Nenhuma atuação ministerial registrada.</p>'}
        </div>

        <div class="bg-slate-50 p-3 rounded-lg border border-slate-200">
          <p class="text-xs font-bold text-sky-800 mb-1.5">Áreas de Interesse (Voluntariado)</p>
          ${interessesMembro.length
            ? `<ul class="space-y-1 text-xs text-slate-700">${interessesMembro.map(i => {
                const ar = estado.areas.find(x => x.id_area === i.id_area);
                const fn = estado.funcoes.find(x => x.id_funcao === i.id_funcao);
                return `<li>• <strong>${ar ? ar.nome_area : i.id_area}</strong> (${fn ? fn.nome_funcao : ''})</li>`;
              }).join('')}</ul>`
            : '<p class="text-xs text-slate-400">Nenhum interesse registrado.</p>'}
        </div>
      </div>
    </div>

    <div>
      <h4 class="text-xs font-bold uppercase tracking-wider text-cbvp-800 border-b border-slate-200 pb-1 mb-3">
        5. Cargos de Diretoria e Mandatos
      </h4>
      ${cargosMembro.length
        ? `<ul class="space-y-1 text-xs text-slate-700">${cargosMembro.map(h => {
            const c = estado.cargos.find(cg => cg.id_cargo === h.id_cargo);
            return `<li>• <strong>${c ? c.nome_cargo : h.id_cargo}</strong> ${h.gestao ? `(Gestão ${h.gestao})` : ''} — Posse: ${formatarData(h.data_inicio)} • ${h.data_fim ? `Encerrado: ${formatarData(h.data_fim)}` : 'Mandato Vigente'} ${h.ata_nomeacao ? `• ${h.ata_nomeacao}` : ''}</li>`;
          }).join('')}</ul>`
        : '<p class="text-xs text-slate-400">Nenhum cargo de diretoria registrado para este membro.</p>'}
    </div>
  `;

  abrirModal('modal-ficha');
};

window.imprimirDocumento = (classeModo) => {
  document.body.classList.remove('imprimindo-carta', 'imprimindo-ficha');
  document.body.classList.add(classeModo);
  window.print();
  setTimeout(() => {
    document.body.classList.remove(classeModo);
  }, 500);
};

// -------------------------------------------------------------------------
// RENDERIZAÇÃO E CRUD DA ABA DEPENDENTES (dependentes_filhos)
// -------------------------------------------------------------------------
function formatarLinkWhatsApp(telefone) {
  if (!telefone) return '—';
  const digitos = telefone.replace(/\D/g, '');
  if (!digitos) return telefone;
  const numeroComDDI = digitos.length <= 11 ? `55${digitos}` : digitos;
  return `<a href="https://wa.me/${numeroComDDI}" target="_blank" rel="noopener noreferrer"
    class="text-emerald-700 hover:text-emerald-900 hover:underline font-medium whitespace-nowrap">
    ${telefone}
  </a>`;
}

function renderizarDependentes() {
  const termo = document.getElementById('busca-dependente').value.toLowerCase();
  const sitFiltro = document.getElementById('filtro-situacao-dependente').value;
  const ehSecretaria = estado.perfil.perfil === 'secretaria';

  const filtrados = estado.dependentes.filter(d => {
    const resp = estado.membros.find(m => m.id_membro === d.id_responsavel);
    const nomeResp = resp ? resp.nome_completo.toLowerCase() : '';
    const bateTexto = d.nome_filho.toLowerCase().includes(termo) ||
                      d.id_responsavel.toLowerCase().includes(termo) ||
                      nomeResp.includes(termo);
    const bateSit = !sitFiltro || d.situacao === sitFiltro;
    return bateTexto && bateSit;
  });

  const tbody = document.getElementById('tabela-dependentes-body');
  if (!filtrados.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-6 text-center text-slate-400">Nenhum filho não membro cadastrado.</td></tr>';
    return;
  }

  tbody.innerHTML = filtrados.map(d => {
    const resp = estado.membros.find(m => m.id_membro === d.id_responsavel);
    const badgeSit = d.situacao === 'Criança / Menor'
      ? 'bg-emerald-100 text-emerald-800'
      : 'bg-sky-100 text-sky-800';

    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-mono text-xs text-slate-500">#${d.id_dependente}</td>
        <td class="px-4 py-3 font-medium text-slate-900">${d.nome_filho}</td>
        <td class="px-4 py-3 text-slate-600">${formatarData(d.data_nascimento)}</td>
        <td class="px-4 py-3">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeSit}">${d.situacao}</span>
        </td>
        <td class="px-4 py-3 text-slate-700">
          <div>
            <span class="font-mono text-xs font-semibold text-cbvp-800">${d.id_responsavel}</span>
            ${resp ? ` — ${resp.nome_completo}` : ''}
          </div>
          ${resp?.telefone_whatsapp ? `<div class="text-xs mt-0.5">WhatsApp: ${formatarLinkWhatsApp(resp.telefone_whatsapp)}</div>` : ''}
        </td>
        <td class="px-4 py-3 text-right space-x-2 whitespace-nowrap">
          ${ehSecretaria ? `
            <button onclick="editarDependente(${d.id_dependente})"
              class="text-xs bg-slate-200 hover:bg-slate-300 text-slate-800 px-2.5 py-1 rounded cursor-pointer">
              Editar
            </button>
            <button onclick="excluirDependente(${d.id_dependente})"
              class="text-xs text-red-700 hover:underline px-1.5 py-1 cursor-pointer">
              Excluir
            </button>` : '—'}
        </td>
      </tr>
    `;
  }).join('');
}
document.getElementById('btn-novo-dependente').addEventListener('click', () => {
  document.getElementById('form-dependente').reset();
  document.getElementById('dep-id-edit').value = '';
  document.getElementById('modal-dep-titulo').textContent = 'Cadastrar Filho Não Membro';
  abrirModal('modal-dependente');
});

window.editarDependente = (idDependente) => {
  const d = estado.dependentes.find(item => item.id_dependente === idDependente);
  if (!d) return;
  document.getElementById('dep-id-edit').value = d.id_dependente;
  document.getElementById('modal-dep-titulo').textContent = `Editar Dependente (#${d.id_dependente})`;
  document.getElementById('dep-responsavel').value = d.id_responsavel || '';
  document.getElementById('dep-nome').value = d.nome_filho || '';
  document.getElementById('dep-nascimento').value = d.data_nascimento || '';
  document.getElementById('dep-situacao').value = d.situacao || 'Criança / Menor';
  abrirModal('modal-dependente');
};

window.excluirDependente = async (idDependente) => {
  if (!confirm('Deseja realmente excluir este registro de dependentes_filhos? (Use quando o filho se batizar e passar a ser membro).')) return;
  const { error } = await db.from('dependentes_filhos').delete().eq('id_dependente', idDependente);
  if (error) {
    mostrarAlerta(`Erro ao excluir dependente: ${error.message}`, 'erro');
    return;
  }
  mostrarAlerta('Registro de dependente removido com sucesso!', 'sucesso');
  await carregarTodosDados();
};

document.getElementById('form-dependente').addEventListener('submit', async (e) => {
  e.preventDefault();
  const idEdit = document.getElementById('dep-id-edit').value;
  const payload = {
    id_responsavel: document.getElementById('dep-responsavel').value,
    nome_filho: document.getElementById('dep-nome').value.trim(),
    data_nascimento: document.getElementById('dep-nascimento').value || null,
    situacao: document.getElementById('dep-situacao').value
  };

  const res = idEdit
    ? await db.from('dependentes_filhos').update(payload).eq('id_dependente', parseInt(idEdit, 10))
    : await db.from('dependentes_filhos').insert([payload]);

  if (res.error) {
    mostrarAlerta(`Erro ao salvar dependente: ${res.error.message}`, 'erro');
    return;
  }

  fecharModal('modal-dependente');
  mostrarAlerta('Dependente salvo com sucesso!', 'sucesso');
  await carregarTodosDados();
});

// -------------------------------------------------------------------------
// RENDERIZAÇÕES DE MINISTÉRIOS E CARGOS
// -------------------------------------------------------------------------
function renderizarMinisterios() {
  const areaFiltro = document.getElementById('filtro-area-ministerio').value;
  const ehSecretaria = estado.perfil.perfil === 'secretaria';

  const atuacoesFiltradas = estado.atuacoes.filter(a => !areaFiltro || String(a.id_area) === areaFiltro);

  const membrosAtivosUnicos = new Set(
    atuacoesFiltradas.filter(a => !a.data_fim).map(a => a.id_membro)
  ).size;
  const contadorEquipeEl = document.getElementById('contador-equipe-ministerial');
  if (contadorEquipeEl) {
    contadorEquipeEl.textContent = `${membrosAtivosUnicos} ${membrosAtivosUnicos === 1 ? 'membro alocado' : 'membros alocados'}`;
  }

  const tbodyAt = document.getElementById('tabela-atuacao-body');

  tbodyAt.innerHTML = atuacoesFiltradas.length ? atuacoesFiltradas.map(a => {
    const membro = estado.membros.find(m => m.id_membro === a.id_membro);
    const area = estado.areas.find(ar => ar.id_area === a.id_area);
    const funcao = estado.funcoes.find(f => f.id_funcao === a.id_funcao);

    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-medium">${membro ? membro.nome_completo : a.id_membro}</td>
        <td class="px-4 py-3">${formatarLinkWhatsApp(membro?.telefone_whatsapp)}</td>
        <td class="px-4 py-3">${area ? area.nome_area : a.id_area}</td>
        <td class="px-4 py-3">${funcao ? funcao.nome_funcao : a.id_funcao}</td>
        <td class="px-4 py-3">${formatarData(a.data_inicio)}</td>
        <td class="px-4 py-3">
          ${a.data_fim
            ? `<span class="text-slate-500">Encerrado em ${formatarData(a.data_fim)}</span>`
            : `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-cbvp-100 text-cbvp-800">Em exercício</span>`}
        </td>
        <td class="px-4 py-3 text-right">
          ${(ehSecretaria && !a.data_fim) ? `
            <button onclick="encerrarAtuacao(${a.id_atuacao})"
              class="text-xs text-red-700 hover:underline cursor-pointer">
              Encerrar vínculo
            </button>` : '—'}
        </td>
      </tr>
    `;
  }).join('') : '<tr><td colspan="7" class="px-4 py-5 text-center text-slate-400">Nenhum vínculo ministerial registrado.</td></tr>';

  const intFiltrados = estado.interesses.filter(i => !areaFiltro || String(i.id_area) === areaFiltro);
  const tbodyInt = document.getElementById('tabela-interesse-body');

  tbodyInt.innerHTML = intFiltrados.length ? intFiltrados.map(i => {
    const membro = estado.membros.find(m => m.id_membro === i.id_membro);
    const area = estado.areas.find(ar => ar.id_area === i.id_area);
    const funcao = estado.funcoes.find(f => f.id_funcao === i.id_funcao);

    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 text-slate-500">${formatarDataHora(i.data_registro)}</td>
        <td class="px-4 py-3 font-medium">${membro ? membro.nome_completo : i.id_membro}</td>
        <td class="px-4 py-3">${formatarLinkWhatsApp(membro?.telefone_whatsapp)}</td>
        <td class="px-4 py-3">${area ? area.nome_area : i.id_area}</td>
        <td class="px-4 py-3">${funcao ? funcao.nome_funcao : i.id_funcao}</td>
        <td class="px-4 py-3 text-right">
          ${ehSecretaria ? `
            <button onclick="removerInteresse('${i.id_membro}', ${i.id_area}, ${i.id_funcao ?? 'null'})"
              class="text-xs text-red-700 hover:underline cursor-pointer">
              Remover
            </button>` : '—'}
        </td>
      </tr>
    `;
  }).join('') : '<tr><td colspan="6" class="px-4 py-5 text-center text-slate-400">Nenhum interesse registrado.</td></tr>';
}
function renderizarCargos() {
  const ehSecretaria = estado.perfil.perfil === 'secretaria';
  const tbody = document.getElementById('tabela-cargos-body');

  tbody.innerHTML = estado.historicoCargos.length ? estado.historicoCargos.map(h => {
    const membro = estado.membros.find(m => m.id_membro === h.id_membro);
    const cargo = estado.cargos.find(c => c.id_cargo === h.id_cargo);

    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-semibold text-slate-800">${cargo ? cargo.nome_cargo : h.id_cargo}</td>
        <td class="px-4 py-3">${membro ? membro.nome_completo : h.id_membro}</td>
        <td class="px-4 py-3">${h.gestao || '—'}</td>
        <td class="px-4 py-3">${formatarData(h.data_inicio)}</td>
        <td class="px-4 py-3">
          ${h.data_fim
            ? formatarData(h.data_fim)
            : '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-cbvp-100 text-cbvp-800">Mandato Vigente</span>'}
        </td>
        <td class="px-4 py-3">${h.ata_nomeacao || '—'}</td>
        <td class="px-4 py-3 text-right">
          ${(ehSecretaria && !h.data_fim) ? `
            <button onclick="encerrarMandato(${h.id_historico})"
              class="text-xs text-red-700 hover:underline cursor-pointer">
              Encerrar mandato
            </button>` : '—'}
        </td>
      </tr>
    `;
  }).join('') : '<tr><td colspan="7" class="px-4 py-5 text-center text-slate-400">Nenhum mandato registrado.</td></tr>';
}

// -------------------------------------------------------------------------
// CADASTRO / EDIÇÃO DE MEMBRO
// -------------------------------------------------------------------------
document.getElementById('btn-novo-membro').addEventListener('click', () => {
  document.getElementById('form-membro').reset();
  document.getElementById('modal-membro-erro').classList.add('hidden');
  document.getElementById('membro-id-edit').value = '';
  document.getElementById('modal-membro-titulo').textContent = 'Cadastrar Novo Membro';
  document.getElementById('membro-status').value = '1';
  document.getElementById('membro-vinculos-existentes').classList.add('hidden');
  document.getElementById('membro-dependentes-existentes').classList.add('hidden');

  preencherSelectsFamiliares(null);

  document.getElementById('lista-linhas-dependentes-modal').innerHTML = '';
  document.getElementById('lista-linhas-atuacao').innerHTML = '';
  document.getElementById('lista-linhas-interesse').innerHTML = '';
  adicionarLinhaAtuacao();
  adicionarLinhaInteresse();

  abrirModal('modal-membro');
});

function atualizarVinculosNoModal(idMembro) {
  const boxVinc = document.getElementById('membro-vinculos-existentes');
  const ats = estado.atuacoes.filter(a => a.id_membro === idMembro && !a.data_fim);
  const ints = estado.interesses.filter(i => i.id_membro === idMembro);

  if (ats.length || ints.length) {
    let htmlVinc = '<p class="font-semibold text-slate-700 mb-1">Vínculos já cadastrados para este membro:</p>';
    ats.forEach(a => {
      const ar = estado.areas.find(x => x.id_area === a.id_area);
      const fn = estado.funcoes.find(x => x.id_funcao === a.id_funcao);
      htmlVinc += `
        <div class="flex items-center justify-between py-0.5 text-cbvp-800">
          <span>• Atua em: <strong>${ar ? ar.nome_area : ''}</strong> (${fn ? fn.nome_funcao : ''})</span>
          <button type="button" onclick="encerrarAtuacaoModal(${a.id_atuacao}, '${idMembro}')"
            class="text-[11px] text-red-600 hover:underline cursor-pointer">Encerrar</button>
        </div>`;
    });
    ints.forEach(i => {
      const ar = estado.areas.find(x => x.id_area === i.id_area);
      const fn = estado.funcoes.find(x => x.id_funcao === i.id_funcao);
      htmlVinc += `
        <div class="flex items-center justify-between py-0.5 text-sky-700">
          <span>• Interesse em: <strong>${ar ? ar.nome_area : ''}</strong> (${fn ? fn.nome_funcao : ''})</span>
          <button type="button" onclick="removerInteresseModal('${i.id_membro}', ${i.id_area}, ${i.id_funcao ?? 'null'})"
            class="text-[11px] text-red-600 hover:underline cursor-pointer">Remover</button>
        </div>`;
    });
    boxVinc.innerHTML = htmlVinc;
    boxVinc.classList.remove('hidden');
  } else {
    boxVinc.classList.add('hidden');
  }
}

window.encerrarAtuacaoModal = async (idAtuacao, idMembro) => {
  const hoje = new Date().toISOString().split('T')[0];
  const dataFim = prompt('Informe a data de encerramento (AAAA-MM-DD):', hoje);
  if (!dataFim) return;
  const { error } = await db.from('membro_area_atuacao').update({ data_fim: dataFim }).eq('id_atuacao', idAtuacao);
  if (error) {
    alert(`Erro: ${error.message}`);
    return;
  }
  await carregarTodosDados();
  atualizarVinculosNoModal(idMembro);
};

window.removerInteresseModal = async (idMembro, idArea, idFuncao) => {
  if (!confirm('Remover este interesse ministerial?')) return;
  let query = db.from('membro_area_interesse').delete()
    .eq('id_membro', idMembro)
    .eq('id_area', idArea);
  query = idFuncao !== null ? query.eq('id_funcao', idFuncao) : query.is('id_funcao', null);

  const { error } = await query;
  if (error) {
    alert(`Erro: ${error.message}`);
    return;
  }
  await carregarTodosDados();
  atualizarVinculosNoModal(idMembro);
};

window.editarMembro = (idMembro) => {
  const m = estado.membros.find(item => item.id_membro === idMembro);
  if (!m) return;

  document.getElementById('modal-membro-erro').classList.add('hidden');
  document.getElementById('membro-id-edit').value = m.id_membro;
  document.getElementById('modal-membro-titulo').textContent = `Editar Membro (${m.id_membro})`;
  document.getElementById('membro-nome').value = m.nome_completo || '';
  document.getElementById('membro-nascimento').value = m.data_nascimento || '';
  document.getElementById('membro-estado-civil').value = m.estado_civil || '';
  document.getElementById('membro-whatsapp').value = m.telefone_whatsapp || '';
  document.getElementById('membro-email').value = m.email || '';
  document.getElementById('membro-profissao').value = m.profissao || '';
  document.getElementById('membro-escolaridade').value = m.escolaridade || '';
  document.getElementById('membro-endereco').value = m.endereco || '';

  preencherSelectsFamiliares(m.id_membro);
  document.getElementById('membro-id-mae').value = m.id_mae || '';
  document.getElementById('membro-id-pai').value = m.id_pai || '';
  document.getElementById('membro-id-conjuge').value = m.id_conjuge || '';

  document.getElementById('membro-conversao').value = m.data_conversao || '';
  document.getElementById('membro-batismo').value = m.data_batismo || '';
  document.getElementById('membro-forma-batismo').value = m.forma_batismo || '';
  document.getElementById('membro-admissao').value = m.data_admissao_cbvp || '';
  document.getElementById('membro-forma-admissao').value = m.forma_admissao || '';
  document.getElementById('membro-status').value = m.id_status;
  document.getElementById('membro-desligamento').value = m.data_desligamento || '';
  document.getElementById('membro-motivo-desligamento').value = m.motivo_destino_desligamento || '';

  document.getElementById('lista-linhas-dependentes-modal').innerHTML = '';
  document.getElementById('lista-linhas-atuacao').innerHTML = '';
  document.getElementById('lista-linhas-interesse').innerHTML = '';
  adicionarLinhaAtuacao();
  adicionarLinhaInteresse();

  atualizarDependentesNoModal(idMembro);
  atualizarVinculosNoModal(idMembro);
  abrirModal('modal-membro');
};

document.getElementById('form-membro').addEventListener('submit', async (e) => {
  e.preventDefault();
  const erroModal = document.getElementById('modal-membro-erro');
  const btnSalvar = document.getElementById('btn-salvar-membro');
  erroModal.classList.add('hidden');

  const idEdit = document.getElementById('membro-id-edit').value;
  const statusId = parseInt(document.getElementById('membro-status').value, 10);
  const statusObj = estado.statusList.find(s => s.id_status === statusId);
  const dataDeslig = document.getElementById('membro-desligamento').value || null;
  const motivoDeslig = document.getElementById('membro-motivo-desligamento').value.trim() || null;

  if (statusObj && statusObj.descricao !== 'Ativo' && (!dataDeslig || !motivoDeslig)) {
    erroModal.textContent = 'Para status Transferido, Inativo ou Falecido, informe a data e o motivo/igreja de destino (RN08/RN11).';
    erroModal.classList.remove('hidden');
    return;
  }

  const idMae = document.getElementById('membro-id-mae').value || null;
  const idPai = document.getElementById('membro-id-pai').value || null;
  const idConjuge = document.getElementById('membro-id-conjuge').value || null;

  if (idMae && idPai && idMae === idPai) {
    erroModal.textContent = 'Os campos Mãe e Pai não podem apontar para o mesmo membro.';
    erroModal.classList.remove('hidden');
    return;
  }

  const novosDependentes = [];
  for (const row of document.querySelectorAll('.linha-dependente-modal')) {
    const nomeFilho = row.querySelector('.inp-dep-nome').value.trim();
    const nascFilho = row.querySelector('.inp-dep-nasc').value || null;
    const sitFilho = row.querySelector('.sel-dep-sit').value;
    if (nomeFilho) {
      novosDependentes.push({
        nome_filho: nomeFilho,
        data_nascimento: nascFilho,
        situacao: sitFilho
      });
    }
  }

  const novasAtuacoes = [];
  for (const row of document.querySelectorAll('.linha-atuacao')) {
    const area = row.querySelector('.sel-at-area').value;
    const funcao = row.querySelector('.sel-at-funcao').value;
    const inicio = row.querySelector('.inp-at-inicio').value;
    if (area) {
      if (!funcao || !inicio) {
        erroModal.textContent = 'Em "Áreas em que Atua", preencha também a Função e a Data de Início para cada área selecionada.';
        erroModal.classList.remove('hidden');
        return;
      }
      novasAtuacoes.push({
        id_area: parseInt(area, 10),
        id_funcao: parseInt(funcao, 10),
        data_inicio: inicio
      });
    }
  }

  const novosInteresses = [];
  for (const row of document.querySelectorAll('.linha-interesse')) {
    const area = row.querySelector('.sel-int-area').value;
    const funcao = row.querySelector('.sel-int-funcao').value;
    if (area) {
      if (!funcao) {
        erroModal.textContent = 'Em "Áreas de Interesse", selecione também a Função desejada para cada área escolhida.';
        erroModal.classList.remove('hidden');
        return;
      }
      novosInteresses.push({
        id_area: parseInt(area, 10),
        id_funcao: parseInt(funcao, 10)
      });
    }
  }

  const payload = {
    nome_completo: document.getElementById('membro-nome').value.trim(),
    data_nascimento: document.getElementById('membro-nascimento').value,
    estado_civil: document.getElementById('membro-estado-civil').value || null,
    telefone_whatsapp: document.getElementById('membro-whatsapp').value.trim() || null,
    email: document.getElementById('membro-email').value.trim() || null,
    profissao: document.getElementById('membro-profissao').value.trim() || null,
    escolaridade: document.getElementById('membro-escolaridade').value.trim() || null,
    endereco: document.getElementById('membro-endereco').value.trim() || null,
    id_mae: idMae,
    id_pai: idPai,
    id_conjuge: idConjuge,
    data_conversao: document.getElementById('membro-conversao').value || null,
    data_batismo: document.getElementById('membro-batismo').value || null,
    forma_batismo: document.getElementById('membro-forma-batismo').value || null,
    data_admissao_cbvp: document.getElementById('membro-admissao').value || null,
    forma_admissao: document.getElementById('membro-forma-admissao').value || null,
    id_status: statusId,
    data_desligamento: dataDeslig,
    motivo_destino_desligamento: motivoDeslig
  };

  btnSalvar.disabled = true;
  btnSalvar.textContent = 'Salvando...';

  try {
    let res;
    if (idEdit) {
      res = await db.from('membros').update(payload).eq('id_membro', idEdit).select();
    } else {
      res = await db.from('membros').insert([payload]).select();
    }

    if (res.error) {
      erroModal.textContent = `Erro ao salvar no banco: ${res.error.message} (Código: ${res.error.code || 'RLS/SQL'})`;
      erroModal.classList.remove('hidden');
      btnSalvar.disabled = false;
      btnSalvar.textContent = 'Salvar Membro';
      return;
    }

    if (!res.data || res.data.length === 0) {
      erroModal.textContent = 'O banco não retornou o registro salvo. Verifique se seu usuário está com perfil "secretaria".';
      erroModal.classList.remove('hidden');
      btnSalvar.disabled = false;
      btnSalvar.textContent = 'Salvar Membro';
      return;
    }

    const membroSalvoId = res.data[0].id_membro;

    if (idConjuge) {
      await db.from('membros').update({ id_conjuge: membroSalvoId }).eq('id_membro', idConjuge);
    }

    if (novosDependentes.length > 0) {
      const payloadDep = novosDependentes.map(item => ({ id_responsavel: membroSalvoId, ...item }));
      const resDep = await db.from('dependentes_filhos').insert(payloadDep);
      if (resDep.error) {
        erroModal.textContent = `Membro ${membroSalvoId} salvo, mas houve erro ao salvar filhos não membros: ${resDep.error.message}`;
        erroModal.classList.remove('hidden');
        btnSalvar.disabled = false;
        btnSalvar.textContent = 'Salvar Membro';
        await carregarTodosDados();
        return;
      }
    }

    if (novasAtuacoes.length > 0) {
      const payloadAt = novasAtuacoes.map(item => ({ id_membro: membroSalvoId, ...item }));
      const resAt = await db.from('membro_area_atuacao').insert(payloadAt);
      if (resAt.error) {
        erroModal.textContent = `Membro ${membroSalvoId} salvo, mas houve erro ao vincular atuações: ${resAt.error.message}`;
        erroModal.classList.remove('hidden');
        btnSalvar.disabled = false;
        btnSalvar.textContent = 'Salvar Membro';
        await carregarTodosDados();
        return;
      }
    }

    if (novosInteresses.length > 0) {
      const payloadInt = novosInteresses.map(item => ({ id_membro: membroSalvoId, ...item }));
      const resInt = await db.from('membro_area_interesse').insert(payloadInt);
      if (resInt.error) {
        erroModal.textContent = `Membro ${membroSalvoId} salvo, mas houve erro ao registrar interesses: ${resInt.error.message}`;
        erroModal.classList.remove('hidden');
        btnSalvar.disabled = false;
        btnSalvar.textContent = 'Salvar Membro';
        await carregarTodosDados();
        return;
      }
    }

    btnSalvar.disabled = false;
    btnSalvar.textContent = 'Salvar Membro';
    fecharModal('modal-membro');
    mostrarAlerta(`Membro ${membroSalvoId} salvo com sucesso!`, 'sucesso');
    await carregarTodosDados();
  } catch (err) {
    erroModal.textContent = `Falha inesperada: ${err.message}`;
    erroModal.classList.remove('hidden');
    btnSalvar.disabled = false;
    btnSalvar.textContent = 'Salvar Membro';
  }
});

// -------------------------------------------------------------------------
// MINISTÉRIOS: ALOCAÇÃO E INTERESSE (ABA 3)
// -------------------------------------------------------------------------
document.getElementById('btn-nova-atuacao').addEventListener('click', () => {
  document.getElementById('form-ministerio').reset();
  document.getElementById('min-tipo').value = 'atuacao';
  document.getElementById('modal-min-titulo').textContent = 'Alocar Membro em Ministério';
  document.getElementById('campo-min-data-inicio').classList.remove('hidden');
  document.getElementById('min-data-inicio').value = new Date().toISOString().split('T')[0];
  abrirModal('modal-ministerio');
});

document.getElementById('btn-novo-interesse').addEventListener('click', () => {
  document.getElementById('form-ministerio').reset();
  document.getElementById('min-tipo').value = 'interesse';
  document.getElementById('modal-min-titulo').textContent = 'Registrar Interesse Ministerial';
  document.getElementById('campo-min-data-inicio').classList.add('hidden');
  abrirModal('modal-ministerio');
});

document.getElementById('min-area').addEventListener('change', (e) => {
  const areaId = parseInt(e.target.value, 10);
  const funcoesFiltradas = estado.funcoes.filter(f => f.id_area === areaId);
  document.getElementById('min-funcao').innerHTML = '<option value="">Selecione a função...</option>' +
    funcoesFiltradas.map(f => `<option value="${f.id_funcao}">${f.nome_funcao}</option>`).join('');
});

document.getElementById('form-ministerio').addEventListener('submit', async (e) => {
  e.preventDefault();
  const tipo = document.getElementById('min-tipo').value;
  const id_membro = document.getElementById('min-membro').value;
  const id_area = parseInt(document.getElementById('min-area').value, 10);
  const id_funcao = parseInt(document.getElementById('min-funcao').value, 10);

  let res;
  if (tipo === 'atuacao') {
    const data_inicio = document.getElementById('min-data-inicio').value;
    res = await db.from('membro_area_atuacao').insert([{ id_membro, id_area, id_funcao, data_inicio }]);
  } else {
    res = await db.from('membro_area_interesse').insert([{ id_membro, id_area, id_funcao }]);
  }

  if (res.error) {
    mostrarAlerta(`Não foi possível salvar: ${res.error.message}`, 'erro');
    return;
  }

  fecharModal('modal-ministerio');
  mostrarAlerta('Registro ministerial salvo com sucesso!', 'sucesso');
  await carregarTodosDados();
});

window.encerrarAtuacao = async (idAtuacao) => {
  const hoje = new Date().toISOString().split('T')[0];
  const dataFim = prompt('Informe a data de encerramento (AAAA-MM-DD):', hoje);
  if (!dataFim) return;

  const { error } = await db.from('membro_area_atuacao').update({ data_fim: dataFim }).eq('id_atuacao', idAtuacao);
  if (error) {
    mostrarAlerta(`Erro ao encerrar atuação: ${error.message}`, 'erro');
    return;
  }
  mostrarAlerta('Vínculo ministerial encerrado e preservado no histórico!', 'sucesso');
  await carregarTodosDados();
};

window.removerInteresse = async (idMembro, idArea, idFuncao) => {
  if (!confirm('Remover este interesse da fila?')) return;
  let query = db.from('membro_area_interesse').delete()
    .eq('id_membro', idMembro)
    .eq('id_area', idArea);
  query = idFuncao !== null ? query.eq('id_funcao', idFuncao) : query.is('id_funcao', null);

  const { error } = await query;
  if (error) {
    mostrarAlerta(`Erro ao remover interesse: ${error.message}`, 'erro');
    return;
  }
  mostrarAlerta('Interesse removido com sucesso!', 'sucesso');
  await carregarTodosDados();
};

// -------------------------------------------------------------------------
// CARGOS E MANDATOS
// -------------------------------------------------------------------------
document.getElementById('btn-novo-mandato').addEventListener('click', () => {
  document.getElementById('form-cargo').reset();
  abrirModal('modal-cargo');
});

document.getElementById('form-cargo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    id_membro: document.getElementById('cargo-membro').value,
    id_cargo: parseInt(document.getElementById('cargo-id').value, 10),
    data_inicio: document.getElementById('cargo-inicio').value,
    gestao: document.getElementById('cargo-gestao').value.trim() || null,
    ata_nomeacao: document.getElementById('cargo-ata').value.trim() || null
  };

  const { error } = await db.from('historico_cargos').insert([payload]);
  if (error) {
    mostrarAlerta(`Erro ao registrar mandato: ${error.message}`, 'erro');
    return;
  }
  fecharModal('modal-cargo');
  mostrarAlerta('Mandato registrado com sucesso!', 'sucesso');
  await carregarTodosDados();
});

window.encerrarMandato = async (idHistorico) => {
  const hoje = new Date().toISOString().split('T')[0];
  const dataFim = prompt('Informe a data de encerramento do mandato (AAAA-MM-DD):', hoje);
  if (!dataFim) return;

  const { error } = await db.from('historico_cargos').update({ data_fim: dataFim }).eq('id_historico', idHistorico);
  if (error) {
    mostrarAlerta(`Erro ao encerrar mandato: ${error.message}`, 'erro');
    return;
  }
  mostrarAlerta('Mandato encerrado com sucesso!', 'sucesso');
  await carregarTodosDados();
};

// -------------------------------------------------------------------------
// DADOS INSTITUCIONAIS DA IGREJA E CARTA DE TRANSFERÊNCIA
// -------------------------------------------------------------------------
function preencherFormIgreja() {
  const ig = estado.dadosIgreja;
  if (!ig) return;
  document.getElementById('igreja-id').value = ig.id_igreja;
  document.getElementById('igreja-nome').value = ig.nome_igreja || '';
  document.getElementById('igreja-cnpj').value = ig.cnpj || '';
  document.getElementById('igreja-pastor').value = ig.pastor_responsavel || '';
  document.getElementById('igreja-endereco').value = ig.endereco_completo || '';
  document.getElementById('igreja-contato').value = ig.telefone_email || '';
  document.getElementById('igreja-logo').value = ig.logo_url || '';
}

document.getElementById('form-igreja').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('igreja-id').value;
  const payload = {
    nome_igreja: document.getElementById('igreja-nome').value.trim(),
    cnpj: document.getElementById('igreja-cnpj').value.trim() || null,
    pastor_responsavel: document.getElementById('igreja-pastor').value.trim(),
    endereco_completo: document.getElementById('igreja-endereco').value.trim(),
    telefone_email: document.getElementById('igreja-contato').value.trim() || null,
    logo_url: document.getElementById('igreja-logo').value.trim() || null
  };

  const res = id
    ? await db.from('dados_institucionais_igreja').update(payload).eq('id_igreja', id)
    : await db.from('dados_institucionais_igreja').insert([payload]);

  if (res.error) {
    mostrarAlerta(`Erro ao salvar dados da igreja: ${res.error.message}`, 'erro');
    return;
  }
  mostrarAlerta('Dados institucionais atualizados com sucesso!', 'sucesso');
  await carregarTodosDados();
});

window.gerarCartaTransferencia = (idMembro) => {
  const m = estado.membros.find(item => item.id_membro === idMembro);
  if (!m) return;

  const ig = estado.dadosIgreja || {
    nome_igreja: 'Comunidade Batista Vida Plena - CBVP',
    cnpj: 'Não informado',
    endereco_completo: 'Endereço não cadastrado na aba Dados da Igreja',
    telefone_email: '',
    pastor_responsavel: 'Pastor Presidente'
  };

  let tempoTexto = 'Período não informado';
  if (m.data_admissao_cbvp) {
    const inicio = new Date(m.data_admissao_cbvp);
    const fim = m.data_desligamento ? new Date(m.data_desligamento) : new Date();
    const anos = ((fim - inicio) / (1000 * 60 * 60 * 24 * 365.25)).toFixed(1);
    tempoTexto = `${anos} ano(s) (de ${formatarData(m.data_admissao_cbvp)} a ${formatarData(m.data_desligamento)})`;
  }

  const cargosMembro = estado.historicoCargos
    .filter(h => h.id_membro === idMembro)
    .map(h => {
      const c = estado.cargos.find(cg => cg.id_cargo === h.id_cargo);
      return `<li>${c ? c.nome_cargo : 'Cargo'} — ${formatarData(h.data_inicio)} a ${h.data_fim ? formatarData(h.data_fim) : 'Atual'}</li>`;
    }).join('');

  const minMembro = estado.atuacoes
    .filter(a => a.id_membro === idMembro)
    .map(a => {
      const ar = estado.areas.find(x => x.id_area === a.id_area);
      const fn = estado.funcoes.find(x => x.id_funcao === a.id_funcao);
      return `<li><strong>${ar ? ar.nome_area : ''}</strong> (${fn ? fn.nome_funcao : ''}) — ${formatarData(a.data_inicio)} a ${a.data_fim ? formatarData(a.data_fim) : 'Atual'}</li>`;
    }).join('');

  const logoHtml = ig.logo_url
    ? `<img src="${ig.logo_url}" alt="Logo ${ig.nome_igreja}" class="h-16 mx-auto mb-3 object-contain" onerror="this.style.display='none'" />`
    : '';

  document.getElementById('area-impressao-carta').innerHTML = `
    <div class="text-center border-b-2 border-slate-800 pb-4 mb-6">
      ${logoHtml}
      <h2 class="text-xl font-bold uppercase tracking-wide">${ig.nome_igreja}</h2>
      <p class="text-xs text-slate-600">CNPJ: ${ig.cnpj || '—'} • ${ig.endereco_completo}</p>
      <p class="text-xs text-slate-600">${ig.telefone_email || ''}</p>
    </div>

    <h3 class="text-center text-lg font-bold uppercase underline mb-6">Carta de Transferência de Membro</h3>

    <p class="mb-4 text-justify">
      A <strong>${ig.nome_igreja}</strong> certifica, para os devidos fins eclesiásticos, que
      <strong>${m.nome_completo}</strong>, inscrito(a) em nosso rol de membresia sob o código único
      <strong>${m.id_membro}</strong>, congregou em plena comunhão nesta comunidade pelo período de
      <strong>${tempoTexto}</strong>, tendo sido admitido(a) por <strong>${m.forma_admissao || 'forma registrada em ata'}</strong>.
    </p>

    <p class="mb-4 text-justify">
      Atendendo à sua solicitação, recomendamos o(a) referido(a) irmão(ã) à igreja de destino
      (<strong>${m.motivo_destino_desligamento || 'Igreja Evangélica de destino'}</strong>),
      cessando sua responsabilidade cadastral nesta comunidade a partir de <strong>${formatarData(m.data_desligamento)}</strong>.
    </p>

    ${cargosMembro ? `<div class="mb-4"><h4 class="font-bold text-sm uppercase mb-1">Histórico de Cargos Exercidos:</h4><ul class="list-disc pl-6 text-sm">${cargosMembro}</ul></div>` : ''}

    ${minMembro ? `<div class="mb-6"><h4 class="font-bold text-sm uppercase mb-1">Experiência e Atuação Ministerial:</h4><ul class="list-disc pl-6 text-sm">${minMembro}</ul></div>` : ''}

    <p class="text-right text-sm mt-8 mb-12">Emitido em ${new Date().toLocaleDateString('pt-BR')}.</p>

    <div class="text-center pt-6 border-t border-slate-400 max-w-xs mx-auto">
      <p class="font-bold text-sm">${ig.pastor_responsavel}</p>
      <p class="text-xs text-slate-600">Pastor Presidente • ${ig.nome_igreja}</p>
    </div>
  `;

  abrirModal('modal-carta');
};

// -------------------------------------------------------------------------
// NAVEGAÇÃO, FILTROS E UTILITÁRIOS
// -------------------------------------------------------------------------
function configurarAbas() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => {
        b.classList.remove('border-cbvp-700', 'text-cbvp-700');
        b.classList.add('border-transparent', 'text-slate-600');
      });
      btn.classList.add('border-cbvp-700', 'text-cbvp-700');
      btn.classList.remove('border-transparent', 'text-slate-600');

      document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
      document.getElementById(btn.dataset.tab).classList.remove('hidden');
    });
  });
}

function configurarEventos() {
  document.getElementById('busca-membro').addEventListener('input', renderizarMembros);
  document.getElementById('filtro-status-membro').addEventListener('change', renderizarMembros);
  document.getElementById('busca-dependente').addEventListener('input', renderizarDependentes);
  document.getElementById('filtro-situacao-dependente').addEventListener('change', renderizarDependentes);
  document.getElementById('filtro-area-ministerio').addEventListener('change', renderizarMinisterios);
}

window.abrirModal = (id) => document.getElementById(id).classList.remove('hidden');
window.fecharModal = (id) => document.getElementById(id).classList.add('hidden');

function mostrarAlerta(msg, tipo) {
  const el = document.getElementById('alerta-global');
  el.textContent = msg;
  el.className = tipo === 'sucesso'
    ? 'mb-4 p-3.5 rounded-lg text-sm font-medium bg-cbvp-100 text-cbvp-900 border border-cbvp-300'
    : 'mb-4 p-3.5 rounded-lg text-sm font-medium bg-red-100 text-red-900 border border-red-300';
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 6000);
}

function formatarData(iso) {
  if (!iso) return '—';
  const [ano, mes, dia] = iso.split('T')[0].split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
