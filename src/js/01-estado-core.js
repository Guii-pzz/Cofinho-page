/* =========================================================
   01-estado-core.js
   Estado global da aplicação, toasts, modal de confirmação genérico e persistência em localStorage (salvar/carregar/dados de demonstração).
   ========================================================= */

/* =========================================================
   ESTADO GLOBAL DA APLICAÇÃO
   ========================================================= */
let estado = {
  salario: 0,
  mesReferencia: '',
  despesas: [],
  entradas: [],
  vendas: [],
  percentualInvestimento: 0,
  historico: [],
  valorInvestidoAtual: 0,
  taxaRentabilidade: 0.8,
  periodoProjecao: 12,
  metas: [],
  atividades: []
};

let acaoConfirmacao = null;
let vistaHistorico = 'mensal';
let abaAtual = 'dashboard';
let chartPatrimonioInstancia = null;
let chartComparativoInstancia = null;
let chartProjecaoInstancia = null;
let _dashboardDebounceTimer = null;

const formatador = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
});

function formatarMoeda(valor) {
  return formatador.format(Number(valor) || 0);
}

function formatarMesReferencia(yyyyMM) {
  if (!yyyyMM) return '';
  const [ano, mes] = yyyyMM.split('-');
  const data = new Date(Number(ano), Number(mes) - 1, 1);
  const texto = data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function somarMesesReferencia(yyyyMM, mesesAdicionar) {
  if (!yyyyMM || !yyyyMM.includes('-')) return '';
  const [anoStr, mesStr] = yyyyMM.split('-');
  const ano = Number(anoStr);
  const mes = Number(mesStr);
  if (!ano || !mes) return '';
  const data = new Date(ano, mes - 1 + mesesAdicionar, 1);
  const novoAno = data.getFullYear();
  const novoMes = String(data.getMonth() + 1).padStart(2, '0');
  return `${novoAno}-${novoMes}`;
}

function avancarDataUmMes(dataISO) {
  if (!dataISO || !dataISO.includes('-')) return '';
  const [anoStr, mesStr, diaStr] = dataISO.split('-');
  const ano = Number(anoStr);
  const mes = Number(mesStr);
  const dia = Number(diaStr);
  if (!ano || !mes || !dia) return dataISO;

  const alvoAno = mes === 12 ? ano + 1 : ano;
  const alvoMes = mes === 12 ? 1 : mes + 1;
  const ultimoDia = new Date(alvoAno, alvoMes, 0).getDate();
  const diaAjustado = Math.min(dia, ultimoDia);

  return `${alvoAno}-${String(alvoMes).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`;
}

function atualizarDisplayMesReferencia() {
  const badge = document.getElementById('mesReferenciaDisplay');
  const texto = document.getElementById('mesReferenciaTexto');
  if (estado.mesReferencia) {
    texto.textContent = formatarMesReferencia(estado.mesReferencia);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function escaparHTML(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* =========================================================
   TOAST DE FEEDBACK
   ========================================================= */
function mostrarToast(mensagem, tipo = 'error') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${tipo}`;
  const icone = tipo === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
  toast.innerHTML = `<i class="fa-solid ${icone}"></i><span>${escaparHTML(mensagem)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'fadeOut .3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 2800);
}

/* =========================================================
   MODAL DE CONFIRMAÇÃO
   ========================================================= */
function abrirModalConfirmar(texto, callback, tituloBtn = 'Confirmar') {
  document.getElementById('modalConfirmarTexto').textContent = texto;
  document.getElementById('modalConfirmarBtn').textContent = tituloBtn;
  acaoConfirmacao = callback;
  document.getElementById('modalConfirmar').classList.remove('hidden');
}

function fecharModalConfirmar() {
  document.getElementById('modalConfirmar').classList.add('hidden');
  acaoConfirmacao = null;
}

function executarConfirmacao() {
  if (typeof acaoConfirmacao === 'function') acaoConfirmacao();
  fecharModalConfirmar();
}

/* =========================================================
   LOCALSTORAGE
   ========================================================= */
function salvarDados() {
  localStorage.setItem('meuDinheiro_estado', JSON.stringify(estado));
}

function carregarDados() {
  const dados = localStorage.getItem('meuDinheiro_estado');
  if (dados) {
    try {
      const parsed = JSON.parse(dados);
      estado.salario = Number(parsed.salario) || 0;
      estado.mesReferencia = parsed.mesReferencia || '';
      estado.despesas = Array.isArray(parsed.despesas)
        ? parsed.despesas.map(d => ({
            ...d,
            valor: Number(d.valor) || 0,
            vencimento: d.vencimento || '',
            dataPagamento: d.dataPagamento || '',
            recorrencia: d.recorrencia || 'unica',
            totalMeses: Math.max(Number(d.totalMeses) || 1, 1),
            mesAtual: Math.max(Number(d.mesAtual) || 1, 1)
          }))
        : [];
      estado.entradas = Array.isArray(parsed.entradas)
        ? parsed.entradas.map(e => ({
            ...e,
            valor: Number(e.valor) || 0,
            data: e.data || '',
            recebido: e.recebido !== false,
            dataRecebimento: e.dataRecebimento || (e.recebido !== false ? (e.data || new Date().toISOString().slice(0, 10)) : '')
          }))
        : [];
      estado.vendas = Array.isArray(parsed.vendas)
        ? parsed.vendas.map(v => ({
            id: v.id || gerarId(),
            nome: v.nome || 'Venda',
            valorParcela: Number(v.valorParcela) || 0,
            totalParcelas: Math.max(Number(v.totalParcelas) || 1, 1),
            parcelaAtual: Math.max(Number(v.parcelaAtual) || 1, 1),
            dataInicio: v.dataInicio || '',
            tipo: v.tipo || 'parcelada',
            recebimentos: Array.isArray(v.recebimentos) ? v.recebimentos : []
          }))
        : [];
      estado.percentualInvestimento = Number(parsed.percentualInvestimento) || 0;
      estado.historico = Array.isArray(parsed.historico)
        ? parsed.historico.map(normalizarItemHistorico).filter(Boolean)
        : [];
      estado.valorInvestidoAtual = Number(parsed.valorInvestidoAtual) || 0;
      estado.taxaRentabilidade = parsed.taxaRentabilidade !== undefined && parsed.taxaRentabilidade !== null
        ? Number(parsed.taxaRentabilidade) || 0
        : 0.8;
      estado.periodoProjecao = Number(parsed.periodoProjecao) || 12;
      estado.metas = Array.isArray(parsed.metas)
        ? parsed.metas.map(normalizarMeta).filter(Boolean)
        : [];
      estado.atividades = Array.isArray(parsed.atividades) ? parsed.atividades : [];
    } catch (e) {
      console.error('Erro ao carregar dados salvos:', e);
      mostrarToast('Não foi possível carregar os dados salvos.');
    }
  }

  document.getElementById('inputSalario').value = estado.salario > 0 ? estado.salario : '';
  document.getElementById('inputMesReferencia').value = estado.mesReferencia || '';
  document.getElementById('sliderInvestimento').value = estado.percentualInvestimento;
  document.getElementById('inputValorInvestidoAtual').value = estado.valorInvestidoAtual > 0 ? formatarMoeda(estado.valorInvestidoAtual) : '';
  document.getElementById('inputTaxaRentabilidade').value = estado.taxaRentabilidade || '';
  document.getElementById('inputPeriodoProjecao').value = estado.periodoProjecao || 12;

  atualizarDisplayMesReferencia();
  renderizarDespesas();
  renderizarEntradas();
  if (typeof renderizarVendas === 'function') renderizarVendas();
  calcularResumo();
  renderizarHistorico();
  renderizarMetas();
  renderizarAtividades();
  atualizarDashboard();
  atualizarBadgeDemo();
}

function carregarDadosDemo() {
  if (localStorage.getItem('meuDinheiro_demoAtivo') !== '1') {
    localStorage.setItem('meuDinheiro_backupReal', JSON.stringify(estado));
  }
  localStorage.setItem('meuDinheiro_demoAtivo', '1');

  const hoje = new Date();
  const fmt = (dias) => {
    const d = new Date(hoje);
    d.setDate(d.getDate() + dias);
    return d.toISOString().split('T')[0];
  };
  const fmtISO = (dias) => {
    const d = new Date(hoje);
    d.setDate(d.getDate() + dias);
    return d.toISOString();
  };

  const mesAtual = hoje.toISOString().slice(0, 7);
  const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1).toISOString().slice(0, 7);
  const mesAnteanterior = new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1).toISOString().slice(0, 7);

  estado = {
    salario: 6500,
    mesReferencia: mesAtual,
    despesas: [
      { id: gerarId(), nome: 'Aluguel', valor: 1800, pagamento: 'PIX', vencimento: fmt(5), dataPagamento: fmt(4), status: 'Pendente', recorrencia: 'fixa_continua', totalMeses: 1, mesAtual: 1 },
      { id: gerarId(), nome: 'Supermercado', valor: 850, pagamento: 'Crédito', vencimento: fmt(-2), dataPagamento: fmt(0), status: 'Pendente', recorrencia: 'unica', totalMeses: 1, mesAtual: 1 },
      { id: gerarId(), nome: 'Internet', valor: 120, pagamento: 'Débito', vencimento: fmt(10), dataPagamento: fmt(-1), status: 'Pago', recorrencia: 'fixa_continua', totalMeses: 1, mesAtual: 1 },
      { id: gerarId(), nome: 'Plano Academia', valor: 99, pagamento: 'Débito', vencimento: fmt(3), dataPagamento: '', status: 'Pendente', recorrencia: 'fixa_prazo', totalMeses: 12, mesAtual: 4 },
      { id: gerarId(), nome: 'Transporte', valor: 280, pagamento: 'PIX', vencimento: '', dataPagamento: fmt(2), status: 'Pendente', recorrencia: 'unica', totalMeses: 1, mesAtual: 1 }
    ],
    entradas: [
      { id: gerarId(), nome: 'Freelance design', valor: 1200, data: fmt(-5), recebido: true, dataRecebimento: fmt(-5) },
      { id: gerarId(), nome: 'Cashback', valor: 45, data: fmt(-2), recebido: true, dataRecebimento: fmt(-2) }
    ],
    vendas: [
      { id: gerarId(), nome: 'Celular antigo', valorParcela: 100, totalParcelas: 10, parcelaAtual: 1, dataInicio: fmt(-30), tipo: 'parcelada', recebimentos: [{ id: gerarId(), valor: 100, data: fmt(-2) }] }
    ],
    percentualInvestimento: 30,
    historico: [
      {
        id: gerarId(),
        mes: mesAnteanterior,
        salario: 6500,
        totalEntradas: 900,
        rendaTotal: 7400,
        totalDespesas: 3100,
        saldoRestante: 4300,
        percentualInvestimento: 25,
        valorInvestido: 1075,
        valorDisponivel: 3225,
        qtdDespesas: 5,
        qtdEntradas: 2,
        arquivadoEm: new Date(hoje.getFullYear(), hoje.getMonth() - 2, 28).toISOString()
      },
      {
        id: gerarId(),
        mes: mesAnterior,
        salario: 6500,
        totalEntradas: 1500,
        rendaTotal: 8000,
        totalDespesas: 3450,
        saldoRestante: 4550,
        percentualInvestimento: 30,
        valorInvestido: 1365,
        valorDisponivel: 3185,
        qtdDespesas: 6,
        qtdEntradas: 3,
        arquivadoEm: new Date(hoje.getFullYear(), hoje.getMonth() - 1, 28).toISOString()
      }
    ],
    valorInvestidoAtual: 8200,
    taxaRentabilidade: 0.8,
    periodoProjecao: 24,
    metas: [
      {
        id: gerarId(), nome: 'Comprar carro', icone: 'fa-car', prioridade: true,
        valorObjetivo: 35000, valorAtual: 12500,
        dataPrevista: new Date(hoje.getFullYear() + 1, hoje.getMonth(), 1).toISOString().split('T')[0],
        descricao: 'Entrada + parte do financiamento', criadaEm: fmtISO(-90),
        aportes: [
          { id: gerarId(), valor: 5000, data: fmtISO(-90) },
          { id: gerarId(), valor: 3500, data: fmtISO(-60) },
          { id: gerarId(), valor: 2000, data: fmtISO(-30) },
          { id: gerarId(), valor: 2000, data: fmtISO(-3) }
        ]
      },
      {
        id: gerarId(), nome: 'Comprar notebook', icone: 'fa-laptop', prioridade: false,
        valorObjetivo: 5500, valorAtual: 4015,
        dataPrevista: new Date(hoje.getFullYear(), hoje.getMonth() + 2, 1).toISOString().split('T')[0],
        descricao: 'Notebook para trabalho remoto', criadaEm: fmtISO(-45),
        aportes: [
          { id: gerarId(), valor: 2000, data: fmtISO(-45) },
          { id: gerarId(), valor: 1015, data: fmtISO(-20) },
          { id: gerarId(), valor: 1000, data: fmtISO(-1) }
        ]
      },
      {
        id: gerarId(), nome: 'Reserva de emergência', icone: 'fa-heart-pulse', prioridade: false,
        valorObjetivo: 15000, valorAtual: 15000,
        dataPrevista: fmt(-10),
        descricao: '6 meses de despesas fixas', criadaEm: fmtISO(-200),
        aportes: [
          { id: gerarId(), valor: 10000, data: fmtISO(-200) },
          { id: gerarId(), valor: 5000, data: fmtISO(-90) }
        ]
      },
      {
        id: gerarId(), nome: 'Viagem para o Nordeste', icone: 'fa-umbrella-beach', prioridade: false,
        valorObjetivo: 6000, valorAtual: 1800,
        dataPrevista: new Date(hoje.getFullYear(), hoje.getMonth() + 5, 1).toISOString().split('T')[0],
        descricao: '', criadaEm: fmtISO(-30),
        aportes: [
          { id: gerarId(), valor: 1000, data: fmtISO(-30) },
          { id: gerarId(), valor: 800, data: fmtISO(-6) }
        ]
      }
    ],
    atividades: [
      { id: gerarId(), tipo: 'aporte', descricao: 'Valor já investido atualizado', valor: 8200, data: fmt(-1) },
      { id: gerarId(), tipo: 'meta', descricao: 'Meta "Comprar carro" criada', valor: 35000, data: fmt(-90) },
      { id: gerarId(), tipo: 'aporte', descricao: 'Aporte na meta "Comprar carro"', valor: 2000, data: fmt(-3) },
      { id: gerarId(), tipo: 'meta', descricao: 'Meta "Comprar notebook" criada', valor: 5500, data: fmt(-45) },
      { id: gerarId(), tipo: 'aporte', descricao: 'Aporte na meta "Comprar notebook"', valor: 1000, data: fmt(-1) },
      { id: gerarId(), tipo: 'aporte', descricao: 'Aporte na meta "Reserva de emergência"', valor: 5000, data: fmt(-90) },
      { id: gerarId(), tipo: 'valor', descricao: 'Despesa "Aluguel" adicionada', valor: 1800, data: fmt(-20) }
    ]
  };

  document.getElementById('inputSalario').value = estado.salario;
  document.getElementById('inputMesReferencia').value = estado.mesReferencia;
  document.getElementById('sliderInvestimento').value = estado.percentualInvestimento;
  document.getElementById('inputValorInvestidoAtual').value = formatarMoeda(estado.valorInvestidoAtual);
  document.getElementById('inputTaxaRentabilidade').value = estado.taxaRentabilidade;
  document.getElementById('inputPeriodoProjecao').value = estado.periodoProjecao;
  salvarDados();
  atualizarDisplayMesReferencia();
  renderizarDespesas();
  renderizarEntradas();
  if (typeof renderizarVendas === 'function') renderizarVendas();
  calcularResumo();
  renderizarHistorico();
  renderizarMetas();
  renderizarAtividades();
  atualizarDashboard();
  atualizarBadgeDemo();
  mudarAba('dashboard');
  mostrarToast('Cenário de demonstração carregado! Explore as abas para ver tudo em ação.', 'success');
}


/* Backup portátil para migração entre navegadores e computadores. */
const listasBackupCofrinho = ['despesas', 'entradas', 'vendas', 'metas', 'historico', 'atividades'];

function atualizarBackupCofrinho() {
  const aviso = document.getElementById('situacaoBackupCofrinho');
  const desfazer = document.getElementById('desfazerBackupCofrinho');
  const ultimo = localStorage.getItem('cofrinho_ultimo_backup');
  const dias = ultimo ? Math.floor((Date.now() - Date.parse(ultimo)) / 86400000) : 0;
  if (aviso) aviso.textContent = ultimo
    ? 'Último backup baixado: ' + new Date(ultimo).toLocaleDateString('pt-BR') + (dias >= 30 ? ' · Já se passaram 30 dias. Baixe uma cópia atualizada.' : '')
    : 'Você ainda não baixou um backup neste navegador.';
  if (desfazer) desfazer.hidden = !localStorage.getItem('cofrinho_antes_restauracao');
}

function desfazerRestauracaoCofrinho() {
  const anterior = localStorage.getItem('cofrinho_antes_restauracao');
  if (!anterior || localStorage.getItem('meuDinheiro_demoAtivo') === '1') {
    mostrarToast('A cópia anterior está indisponível no modo atual.');
    return;
  }
  abrirModalConfirmar('Voltar aos dados que estavam neste navegador antes da última restauração? Alterações feitas desde então serão substituídas.', () => {
    if (localStorage.getItem('cofrinho_antes_restauracao') !== anterior ||
        localStorage.getItem('meuDinheiro_demoAtivo') === '1') return;
    try {
      localStorage.setItem('meuDinheiro_estado', anterior);
      carregarDados();
      localStorage.removeItem('cofrinho_antes_restauracao');
      novaConversaIA();
      atualizarBackupCofrinho();
      mostrarToast('Dados anteriores restaurados.', 'success');
    } catch {
      mostrarToast('Não foi possível recuperar a cópia anterior.');
    }
  }, 'Desfazer restauração');
}

function baixarBackupCofrinho() {
  try {
    const demo = localStorage.getItem('meuDinheiro_demoAtivo') === '1';
    const dados = demo ? JSON.parse(localStorage.getItem('meuDinheiro_backupReal') || 'null') : estado;
    if (!dados) throw Error('O backup dos dados reais não está disponível no modo demo.');
    const arquivo = new Blob([JSON.stringify({ formato: 'cofrinho-backup', versao: 1, dados })], { type: 'application/json' });
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cofrinho-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    localStorage.setItem('cofrinho_ultimo_backup', new Date().toISOString());
    atualizarBackupCofrinho();
    mostrarToast('Backup completo baixado. Guarde o arquivo em segurança.', 'success');
  } catch (erro) {
    mostrarToast(erro.message);
  }
}

function validarBackupCofrinho(arquivo) {
  const objeto = valor => Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
  if (!objeto(arquivo)) throw Error('O arquivo não contém um backup do Cofrinho.');
  const legado = !Object.hasOwn(arquivo, 'formato');
  if (!legado && (arquivo.formato !== 'cofrinho-backup' || arquivo.versao !== 1)) {
    throw Error('Formato ou versão de backup incompatível.');
  }
  const dados = legado ? arquivo : arquivo.dados;
  if (!objeto(dados) || !Array.isArray(dados.despesas) || !Array.isArray(dados.entradas) || !Object.hasOwn(dados, 'salario')) {
    throw Error('O backup está incompleto ou não é um estado salvo pelo Cofrinho.');
  }

  const listas = [...listasBackupCofrinho, 'recebimentos', 'aportes'];
  const texto = ['id', 'nome', 'data', 'dataRecebimento', 'dataInicio', 'dataPagamento', 'dataPrevista', 'vencimento', 'mes', 'status', 'tipo', 'pagamento', 'descricao', 'icone', 'recorrencia', 'criadaEm', 'arquivadoEm'];
  const numeros = ['valor', 'valorParcela', 'valorAtual', 'valorObjetivo', 'totalParcelas', 'parcelaAtual', 'totalMeses', 'mesAtual'];
  function validarLista(registros, nome) {
    if (!Array.isArray(registros)) throw Error('Lista inválida no backup: ' + nome + '.');
    const ids = new Set();
    for (const registro of registros) {
      if (!objeto(registro)) throw Error('Registro inválido em ' + nome + '.');
      for (const chave of texto) {
        const campo = registro[chave];
        if (campo != null && typeof campo !== 'string') throw Error('Campo inválido em ' + nome + ': ' + chave + '.');
      }
      if (!registro.id || !/^[\w-]+$/.test(registro.id) || ids.has(registro.id)) registro.id = gerarId();
      ids.add(registro.id);
      for (const chave of numeros) {
        const campo = registro[chave];
        if (campo != null && (!['number', 'string'].includes(typeof campo) || !Number.isFinite(Number(campo)))) {
          throw Error('Valor inválido em ' + nome + ': ' + chave + '.');
        }
      }
      for (const campo of ['data', 'vencimento', 'dataPagamento', 'dataRecebimento', 'dataInicio', 'dataPrevista']) {
        if (registro[campo] && !/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(registro[campo])) {
          throw Error('Data inválida em ' + nome + '.');
        }
      }
      if (nome === 'historico' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(registro.mes || '')) throw Error('Mês inválido no histórico.');
      if (registro.recebido != null && typeof registro.recebido !== 'boolean') throw Error('Status de recebimento inválido.');
      for (const sublista of listas.slice(-2)) {
        if (registro[sublista] != null) {
          if (!listasBackupCofrinho.includes(nome)) throw Error('Lista aninhada inválida.');
          validarLista(registro[sublista], sublista);
        }
      }
    }
  }

  const copia = {};
  for (const nome of listasBackupCofrinho) {
    const registros = legado ? dados[nome] ?? [] : dados[nome];
    validarLista(registros, nome);
    copia[nome] = registros;
  }
  for (const campo of ['salario', 'percentualInvestimento', 'valorInvestidoAtual', 'taxaRentabilidade', 'periodoProjecao']) {
    const valor = dados[campo];
    if (valor == null && legado) continue;
    if (!['number', 'string'].includes(typeof valor) || !Number.isFinite(Number(valor))) throw Error('Valor inválido no backup: ' + campo + '.');
    copia[campo] = Number(valor);
  }
  if (dados.mesReferencia && (typeof dados.mesReferencia !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(dados.mesReferencia))) {
    throw Error('Mês de referência inválido.');
  }
  copia.mesReferencia = dados.mesReferencia || '';
  return copia;
}

async function restaurarBackupCofrinho(input) {
  const arquivo = input.files?.[0];
  input.value = '';
  if (!arquivo) return;
  if (localStorage.getItem('meuDinheiro_demoAtivo') === '1') {
    mostrarToast('Saia do modo demo antes de restaurar um backup.');
    return;
  }
  try {
    if (arquivo.size > 4 * 1024 * 1024) throw Error('O backup excede o limite de 4 MB.');
    const dados = validarBackupCofrinho(JSON.parse(await arquivo.text()));
    const meses = dados.historico.map(item => item.mes).sort();
    const periodo = meses.length ? ` Histórico de ${formatarMesReferencia(meses[0])} a ${formatarMesReferencia(meses.at(-1))}.` : '';
    const resumo = `${dados.despesas.length} despesas, ${dados.entradas.length} entradas, ${dados.vendas.length} vendas e ${meses.length} meses arquivados.`;
    abrirModalConfirmar(`Restaurar ${resumo}${periodo} O backup substitui os dados atuais deste navegador.`, () => {
      const anterior = localStorage.getItem('meuDinheiro_estado');
      const checkpoint = localStorage.getItem('cofrinho_antes_restauracao');
      let guardouCopia = false;
      try {
        if (localStorage.getItem('meuDinheiro_demoAtivo') === '1') throw Error('Saia do modo demo antes de restaurar.');
        localStorage.setItem('cofrinho_antes_restauracao', anterior || JSON.stringify(estado));
        guardouCopia = true;
        localStorage.setItem('meuDinheiro_estado', JSON.stringify(dados));
        carregarDados();
        novaConversaIA();
        atualizarBackupCofrinho();
        mostrarToast('Backup restaurado. Você pode desfazer em Ajustes.', 'success');
      } catch (erro) {
        if (anterior !== null) localStorage.setItem('meuDinheiro_estado', anterior);
        else localStorage.removeItem('meuDinheiro_estado');
        if (guardouCopia && checkpoint) localStorage.setItem('cofrinho_antes_restauracao', checkpoint);
        else if (guardouCopia) localStorage.removeItem('cofrinho_antes_restauracao');
        mostrarToast(erro.message || 'Não foi possível restaurar o backup.');
      }
    }, 'Substituir e restaurar');
  } catch (erro) {
    mostrarToast(erro instanceof SyntaxError ? 'JSON inválido. Selecione um backup do Cofrinho.' : erro.message);
  }
}
