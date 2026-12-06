/* =========================================================
   07-navegacao-ui.js
   Navegação entre abas, máscara de valores monetários nos inputs, pequenas animações de feedback visual e atualização do valor já investido.
   ========================================================= */

/* =========================================================
   NAVEGAÇÃO POR ABAS
   ========================================================= */
let finalizarTransicaoPaginas = null;
let animacaoNavegacao = null;

const modosMovimentoNavegacao = ['deslizar', 'sistema', 'sem-movimento'];

function movimentoNavegacaoAtivo() {
  const modo = document.documentElement.dataset.movimentoNavegacao;
  return modo !== 'sem-movimento' &&
    (modo !== 'sistema' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function inicializarMovimentoNavegacao() {
  const raiz = document.documentElement;
  const seletor = document.getElementById('configMovimentoNavegacao');
  const salvo = localStorage.getItem('cofrinho_movimento_navegacao');
  const modo = modosMovimentoNavegacao.includes(salvo) ? salvo : 'deslizar';
  raiz.dataset.movimentoNavegacao = modo;
  seletor.value = modo;
  seletor.addEventListener('change', () => {
    raiz.dataset.movimentoNavegacao = seletor.value;
    localStorage.setItem('cofrinho_movimento_navegacao', seletor.value);
    if (!movimentoNavegacaoAtivo()) {
      finalizarTransicaoPaginas?.();
      animacaoNavegacao?.cancel();
    }
  });
}

function transicionarPaginas(anterior, proxima, direcao) {
  finalizarTransicaoPaginas?.();
  animacaoNavegacao?.cancel();

  const palco = proxima.parentElement;
  const animar = anterior && proxima.animate && movimentoNavegacaoAtivo();

  anterior?.classList.remove('active');
  proxima.classList.add('active');
  if (!animar) return;

  palco.classList.add('page-stack-moving');
  anterior.classList.add('page-leaving');
  anterior.inert = true;
  const lado = direcao < 0 ? -1 : 1;
  const opcoes = { duration: 720, easing: 'cubic-bezier(.28,.75,.25,1)' };
  const saida = anterior.animate([
    { transform: 'translateX(0)' },
    { transform: `translateX(${-lado * 100}%)` }
  ], opcoes);
  const entrada = proxima.animate([
    { transform: `translateX(${lado * 100}%)` },
    { transform: 'translateX(0)' }
  ], opcoes);

  finalizarTransicaoPaginas = () => {
    entrada.onfinish = null;
    anterior.classList.remove('page-leaving');
    anterior.inert = false;
    palco.classList.remove('page-stack-moving');
    entrada.cancel();
    saida.cancel();
    finalizarTransicaoPaginas = null;
  };
  entrada.onfinish = finalizarTransicaoPaginas;
}

function animarEntradaNavegacao(painel, direcao) {
  animacaoNavegacao?.cancel();
  if (!movimentoNavegacaoAtivo() || !painel.animate) return;

  animacaoNavegacao = painel.animate([
    { opacity: 0.42, transform: `translate3d(${direcao * 24}px, 4px, 0)` },
    { opacity: 1, transform: 'translate3d(0, 0, 0)' }
  ], { duration: 520, easing: 'cubic-bezier(.2,.7,.22,1)' });
  animacaoNavegacao.onfinish = () => { animacaoNavegacao = null; };
}

function mudarAba(aba) {
  if (aba === 'metas') { abrirPlanejamento('metas'); return; }
  const pagina = document.getElementById(`page-${aba}`);
  if (!pagina) return;
  if (aba === abaAtual) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    fecharIAFlutuante();
    return;
  }

  const botoes = [...document.querySelectorAll('.tabnav button[data-tab]')];
  const paginaAnterior = document.getElementById(`page-${abaAtual}`);
  const anterior = botoes.findIndex(b => b.dataset.tab === abaAtual);
  const destino = botoes.findIndex(b => b.dataset.tab === aba);
  abaAtual = aba;
  transicionarPaginas(paginaAnterior, pagina, Math.sign(destino - anterior));
  for (const botao of botoes) {
    const ativo = botao.dataset.tab === aba;
    botao.classList.toggle('active', ativo);
    if (ativo) botao.setAttribute('aria-current', 'page');
    else botao.removeAttribute('aria-current');
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
  if (aba === 'dashboard' || aba === 'simulador') atualizarDashboard();

  const fabIA = document.getElementById('iaFloatBtn');
  if (fabIA) fabIA.classList.toggle('hidden-page-ia', aba === 'ia');
  if (typeof fecharIAFlutuante === 'function') fecharIAFlutuante();
}

/* =========================================================
   MÁSCARA MONETÁRIA
   ========================================================= */
function aplicarMascaraMoeda(input) {
  let digitos = input.value.replace(/\D/g, '');
  if (digitos === '') { input.value = ''; return; }
  digitos = digitos.replace(/^0+(?=\d)/, '');
  const numero = Number(digitos) / 100;
  input.value = numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function valorMascaraParaNumero(valorTexto) {
  if (!valorTexto) return 0;
  const limpo = valorTexto.toString().replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
  return parseFloat(limpo) || 0;
}

function inicializarMascarasMonetarias() {
  document.querySelectorAll('input[data-money]').forEach(input => {
    input.addEventListener('input', () => aplicarMascaraMoeda(input));
  });
}

/* =========================================================
   FEEDBACK VISUAL
   ========================================================= */
function pulsarElemento(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('pulse-save');
  void el.offsetWidth;
  el.classList.add('pulse-save');
}

/* =========================================================
   VALOR JÁ INVESTIDO / RENTABILIDADE
   ========================================================= */
function salvarValorInvestidoAtual() {
  const inputValor = document.getElementById('inputValorInvestidoAtual');
  const inputTaxa = document.getElementById('inputTaxaRentabilidade');

  const valor = valorMascaraParaNumero(inputValor.value);
  const taxa = parseFloat(inputTaxa.value);
  const taxaValida = !isNaN(taxa) && taxa >= 0;

  if (valor < 0) {
    mostrarToast('O valor já investido não pode ser negativo.');
    return;
  }
  if (!taxaValida) {
    mostrarToast('Informe uma rentabilidade mensal válida (ex: 0,8 para 0,8% ao mês).');
    inputTaxa.focus();
    return;
  }

  const valorAnterior = estado.valorInvestidoAtual;
  estado.valorInvestidoAtual = valor;
  estado.taxaRentabilidade = taxa;

  salvarDados();
  document.getElementById('valorInvestidoAtualDisplay').textContent = formatarMoeda(valor);
  pulsarElemento('valorInvestidoAtualDisplay');

  if (valor !== valorAnterior) {
    registrarAtividade('aporte', 'Valor já investido atualizado', valor);
    renderizarAtividades();
  }

  atualizarDashboard();
  mostrarToast('Valores de investimento salvos!', 'success');
}


function selecionarPainel(tipo, tipos, prefixo, atributo) {
  if (!tipos.includes(tipo)) return false;
  const paineis = tipos.map(nome => document.getElementById(prefixo + nome));
  const anterior = paineis.findIndex(painel => !painel.hidden);
  const destino = tipos.indexOf(tipo);
  paineis.forEach((painel, indice) => { painel.hidden = indice !== destino; });
  document.querySelectorAll('[data-' + atributo + ']').forEach(botao => {
    const ativo = botao.dataset[atributo] === tipo;
    botao.classList.toggle('active', ativo);
    botao.setAttribute('aria-pressed', String(ativo));
  });
  if (anterior !== destino) animarEntradaNavegacao(paineis[destino], Math.sign(destino - anterior));
  return true;
}

function selecionarPlanejamento(tipo) {
  if (selecionarPainel(tipo, ['metas', 'simulacao'], 'plan-', 'plan') && tipo === 'simulacao') {
    atualizarDashboard();
  }
}

function abrirPlanejamento(tipo) {
  selecionarPlanejamento(tipo);
  mudarAba('simulador');
}

function selecionarFinancas(tipo) {
  selecionarPainel(tipo, ['geral', 'entradas'], 'fin-', 'fin');
}

document.addEventListener('DOMContentLoaded', () => {
  inicializarMovimentoNavegacao();
  selecionarPlanejamento('metas');
  selecionarFinancas('geral');
});
