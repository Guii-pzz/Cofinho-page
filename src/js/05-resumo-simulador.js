/* =========================================================
   05-resumo-simulador.js
   Cálculo de saúde financeira, resumo consolidado (renda x despesas) e o simulador de investimento (percentual a investir).
   ========================================================= */

/* =========================================================
   SAÚDE FINANCEIRA E RESUMO
   ========================================================= */
let ultimaSaudeFinanceira = null;
function mostrarToastSaude(mensagem, tipo, icone) {
  document.getElementById('healthToast')?.remove();
  const toast = document.createElement('div');
  toast.id = 'healthToast';
  toast.className = `toast health-toast ${tipo}`;
  const icon = document.createElement('i');
  icon.className = icone;
  icon.setAttribute('aria-hidden', 'true');
  const texto = document.createElement('div');
  texto.className = 'health-toast-text';
  texto.setAttribute('role', 'status');
  const titulo = document.createElement('strong');
  titulo.textContent = 'Saúde financeira';
  const detalhe = document.createElement('span');
  detalhe.textContent = mensagem;
  texto.append(titulo, detalhe);
  const fechar = document.createElement('button');
  fechar.type = 'button';
  fechar.className = 'health-toast-close';
  fechar.setAttribute('aria-label', 'Fechar aviso de saúde financeira');
  fechar.textContent = '×';
  let timer;
  const remover = () => { clearTimeout(timer); toast.remove(); };
  const iniciar = () => { clearTimeout(timer); timer = setTimeout(remover, 6000); };
  fechar.addEventListener('click', remover);
  toast.addEventListener('mouseenter', () => clearTimeout(timer));
  toast.addEventListener('mouseleave', iniciar);
  toast.addEventListener('focusin', () => clearTimeout(timer));
  toast.addEventListener('focusout', iniciar);
  toast.append(icon, texto, fechar);
  document.getElementById('toast-container').appendChild(toast);
  iniciar();
}

function atualizarBannerSaude(rendaTotal, totalDespesas, saldoRestante) {
  let tipo, icone, mensagem;

  if (rendaTotal <= 0) {
    tipo = 'neutral';
    icone = 'fa-solid fa-circle-info';
    mensagem = 'Informe seu salário e cadastre despesas para ver sua saúde financeira.';
    ultimaSaudeFinanceira = null;
    document.getElementById('healthToast')?.remove();
    return;
  }

  const comprometimento = (totalDespesas / rendaTotal) * 100;

  if (saldoRestante < 0) {
    tipo = 'negative';
    icone = 'fa-solid fa-circle-exclamation';
    mensagem = `Atenção: suas despesas ultrapassam a renda em ${formatarMoeda(Math.abs(saldoRestante))}. Revise seus gastos.`;
  } else if (comprometimento >= 90) {
    tipo = 'warning';
    icone = 'fa-solid fa-triangle-exclamation';
    mensagem = `Cuidado: ${comprometimento.toFixed(0)}% da renda já está comprometido. Sobram apenas ${formatarMoeda(saldoRestante)}.`;
  } else if (comprometimento >= 70) {
    tipo = 'warning';
    icone = 'fa-solid fa-chart-line';
    mensagem = `Situação moderada: ${comprometimento.toFixed(0)}% comprometido. Saldo restante de ${formatarMoeda(saldoRestante)}.`;
  } else {
    tipo = 'positive';
    icone = 'fa-solid fa-circle-check';
    mensagem = `Boa saúde financeira! Você comprometeu ${comprometimento.toFixed(0)}% da renda e ainda tem ${formatarMoeda(saldoRestante)} disponíveis.`;
  }
  const chave = `${tipo}:${mensagem}`;
  if (chave === ultimaSaudeFinanceira) return;
  ultimaSaudeFinanceira = chave;
  mostrarToastSaude(mensagem, tipo, icone);
}

function atualizarBarraComprometimento(rendaTotal, totalDespesas) {
  const percentEl = document.getElementById('budgetPercent');
  const fillEl = document.getElementById('budgetFill');

  if (rendaTotal <= 0) {
    percentEl.textContent = '0%';
    fillEl.style.width = '0%';
    fillEl.className = 'budget-fill';
    return;
  }

  const percentual = Math.min((totalDespesas / rendaTotal) * 100, 100);
  percentEl.textContent = `${percentual.toFixed(0)}%`;
  fillEl.style.width = `${percentual}%`;
  fillEl.className = 'budget-fill';
  if (percentual >= 90) fillEl.classList.add('danger');
  else if (percentual >= 70) fillEl.classList.add('warning');
}

function obterTotalEntradas() {
  const mes = estado.mesReferencia || new Date().toISOString().slice(0,7);
  return estado.entradas.filter(e => e.recebido === true && (e.dataRecebimento || e.data || '').slice(0,7) === mes).reduce((soma, e) => soma + e.valor, 0);
}

function obterTotalVendasMes() {
  if (!Array.isArray(estado.vendas)) return 0;
  const mes = estado.mesReferencia || new Date().toISOString().slice(0,7);
  return estado.vendas.reduce((soma, v) => soma + (v.recebimentos || []).filter(r => (r.data || '').slice(0,7) === mes).reduce((s, r) => s + (Number(r.valor)||0), 0), 0);
}

function obterRendaTotal() {
  return estado.salario + obterTotalEntradas() + obterTotalVendasMes();
}

function calcularResumo() {
  const totalDespesas = estado.despesas.reduce((soma, d) => soma + d.valor, 0);
  const totalEntradas = obterTotalEntradas();
  const totalVendas = obterTotalVendasMes();
  const totalExtrasMaisVendas = totalEntradas + totalVendas;
  const totalAReceber = obterTotalAReceber();
  document.getElementById('resumoRecebido').textContent = formatarMoeda(totalExtrasMaisVendas);
  document.getElementById('resumoAReceber').textContent = formatarMoeda(totalAReceber);
  filtrarRecebimentosPendentes(document.getElementById('filtrarRecebimentos').checked, totalAReceber);
  const rendaTotal = obterRendaTotal();
  const saldoRestante = rendaTotal - totalDespesas;
  const qtdDespesas = estado.despesas.length;
  const qtdEntradas = estado.entradas.length;
  const qtdVendas = (estado.vendas || []).filter(v => v.parcelaAtual <= v.totalParcelas).length;

  document.getElementById('cardSalario').textContent = formatarMoeda(rendaTotal);
  const partesRenda = [];
  if (totalEntradas > 0) partesRenda.push('extras');
  if (totalVendas > 0) partesRenda.push('vendas');
  document.getElementById('cardRendaSub').textContent =
    partesRenda.length > 0
      ? `Salário + ${partesRenda.join(' + ')}`
      : 'Apenas salário';

  document.getElementById('cardEntradas').textContent = formatarMoeda(totalExtrasMaisVendas);
  if (qtdEntradas > 0 || qtdVendas > 0) {
    document.getElementById('cardEntradasSub').textContent =
      `Avulsas: ${formatarMoeda(totalEntradas)} · Vendas: ${formatarMoeda(totalVendas)}`;
  } else {
    document.getElementById('cardEntradasSub').textContent = 'Nenhuma entrada ou venda';
  }

  document.getElementById('cardDespesas').textContent = formatarMoeda(totalDespesas);
  document.getElementById('cardDespesasSub').textContent = `${qtdDespesas} conta${qtdDespesas !== 1 ? 's' : ''}`;

  document.getElementById('salarioAtualDisplay').textContent = formatarMoeda(estado.salario);
  document.getElementById('totalEntradasDisplay').textContent = formatarMoeda(totalEntradas);
  const totalVendasEl = document.getElementById('totalVendasMesDisplay');
  if (totalVendasEl) totalVendasEl.textContent = formatarMoeda(totalVendas);

  document.getElementById('resumoSalario').textContent = formatarMoeda(estado.salario);
  document.getElementById('resumoEntradas').textContent = formatarMoeda(totalEntradas);
  const resumoVendasEl = document.getElementById('resumoVendas');
  if (resumoVendasEl) resumoVendasEl.textContent = formatarMoeda(totalVendas);
  document.getElementById('resumoRendaTotal').textContent = formatarMoeda(rendaTotal);
  document.getElementById('resumoDespesas').textContent = formatarMoeda(totalDespesas);
  document.getElementById('resumoSaldo').textContent = formatarMoeda(saldoRestante);
  document.getElementById('totalDespesasFooter').textContent = formatarMoeda(totalDespesas);

  const saldoItem = document.getElementById('resumoSaldoItem');
  saldoItem.classList.toggle('negative', saldoRestante < 0);

  atualizarBannerSaude(rendaTotal, totalDespesas, saldoRestante);
  atualizarBarraComprometimento(rendaTotal, totalDespesas);
  atualizarInvestimento(saldoRestante, totalDespesas);
  atualizarDashboard();
}

/* =========================================================
   SIMULADOR DE INVESTIMENTO
   ========================================================= */
function atualizarInvestimento(saldoPreCalculado, totalDespesasPre) {
  const totalDespesas = totalDespesasPre ?? estado.despesas.reduce((s, d) => s + d.valor, 0);
  const saldoRestante = saldoPreCalculado ?? (obterRendaTotal() - totalDespesas);

  const investAtivo = document.getElementById('investAtivo');
  const investDesativado = document.getElementById('investDesativado');
  const slider = document.getElementById('sliderInvestimento');

  if (saldoRestante <= 0) {
    investAtivo.classList.add('hidden');
    investDesativado.classList.remove('hidden');

    estado.percentualInvestimento = 0;
    slider.value = 0;

    const msgEl = document.getElementById('investDesativadoTexto');
    msgEl.textContent = saldoRestante < 0
      ? `Déficit de ${formatarMoeda(Math.abs(saldoRestante))}. Reduza despesas para simular investimentos.`
      : 'Não há saldo restante disponível para simular investimento.';

    document.getElementById('cardDisponivel').textContent = formatarMoeda(saldoRestante);
    document.getElementById('cardDisponivelSub').textContent = saldoRestante < 0 ? 'Déficit' : 'Livre para gastar';

    salvarDados();
    return;
  }

  investAtivo.classList.remove('hidden');
  investDesativado.classList.add('hidden');

  let percentual = parseInt(slider.value, 10);
  if (isNaN(percentual) || percentual < 0) percentual = 0;
  if (percentual > 100) percentual = 100;

  estado.percentualInvestimento = percentual;

  const valorInvestido = saldoRestante * (percentual / 100);
  const valorDisponivel = saldoRestante - valorInvestido;

  document.getElementById('percInvestimento').textContent = `${percentual}%`;
  document.getElementById('progressFill').style.width = `${percentual}%`;
  document.getElementById('valorInvestido').textContent = formatarMoeda(valorInvestido);
  document.getElementById('valorDisponivelInvest').textContent = formatarMoeda(valorDisponivel);

  document.getElementById('cardDisponivel').textContent = formatarMoeda(valorDisponivel);
  document.getElementById('cardDisponivelSub').textContent =
    percentual > 0 ? `Após investir ${percentual}%` : 'Livre para gastar';

  salvarDados();
}

