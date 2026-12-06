/* =========================================================
   04-financas.js
   CRUD de salário, despesas e outras entradas, além da renderização da tabela/cards de despesas.
   ========================================================= */

/* =========================================================
   SALÁRIO
   ========================================================= */
function salvarSalario() {
  const input = document.getElementById('inputSalario');
  const valor = parseFloat(input.value);

  if (input.value.trim() === '' || isNaN(valor)) {
    mostrarToast('Informe um valor de salário válido.');
    return;
  }
  if (valor < 0) {
    mostrarToast('O salário não pode ser negativo.');
    return;
  }
  if (valor === 0) {
    mostrarToast('O salário deve ser maior que zero.');
    return;
  }

  estado.salario = valor;
  estado.mesReferencia = document.getElementById('inputMesReferencia').value || '';
  registrarAtividade('valor', 'Salário atualizado', valor);
  salvarDados();
  atualizarDisplayMesReferencia();
  renderizarDespesas();
  calcularResumo();
  renderizarAtividades();
  mostrarToast('Salário salvo com sucesso!', 'success');
}

/* =========================================================
   DESPESAS - CRUD
   ========================================================= */
function gerarId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
}

function obterTextoPrevisaoRecorrencia(recorrencia, totalMeses, mesAtual) {
  if (recorrencia === 'fixa_continua') {
    return 'Conta fixa contínua: será mantida automaticamente a cada mês arquivado até você remover ou alterar.';
  }
  if (recorrencia === 'fixa_prazo') {
    const restantes = Math.max(totalMeses - mesAtual, 0);
    const mesBase = document.getElementById('inputMesReferencia')?.value || estado.mesReferencia;
    let ateTexto = '';
    if (mesBase && restantes >= 0) {
      const mesFinal = somarMesesReferencia(mesBase, restantes);
      if (mesFinal) ateTexto = ` (até ${formatarMesReferencia(mesFinal)})`;
    }
    return `Conta fixa por prazo: parcela ${mesAtual} de ${totalMeses}${ateTexto}. Encerra automaticamente após o mês ${totalMeses}.`;
  }
  return '';
}

function atualizarCamposRecorrenciaDespesa() {
  const rec = document.getElementById('despesaRecorrencia').value;
  const prazoWrap = document.getElementById('despesaPrazoWrap');
  const hintWrap = document.getElementById('despesaRecorrenciaHintWrap');

  prazoWrap.classList.toggle('hidden', rec !== 'fixa_prazo');
  hintWrap.classList.toggle('hidden', rec === 'unica');
  atualizarPreviewRecorrenciaDespesa();
}

function atualizarPreviewRecorrenciaDespesa() {
  const rec = document.getElementById('despesaRecorrencia').value;
  const hintEl = document.getElementById('despesaRecorrenciaHint');
  if (!hintEl || rec === 'unica') return;

  const totalMeses = Math.max(parseInt(document.getElementById('despesaTotalMeses').value, 10) || 2, 2);
  const mesAtual = Math.min(Math.max(parseInt(document.getElementById('despesaMesAtual').value, 10) || 1, 1), totalMeses);
  hintEl.textContent = obterTextoPrevisaoRecorrencia(rec, totalMeses, mesAtual);
}

function atualizarCamposRecorrenciaEdicao() {
  const rec = document.getElementById('editRecorrencia').value;
  const prazoWrap = document.getElementById('editPrazoWrap');
  const hintWrap = document.getElementById('editRecorrenciaHintWrap');

  prazoWrap.classList.toggle('hidden', rec !== 'fixa_prazo');
  hintWrap.classList.toggle('hidden', rec === 'unica');
  atualizarPreviewRecorrenciaEdicao();
}

function atualizarPreviewRecorrenciaEdicao() {
  const rec = document.getElementById('editRecorrencia').value;
  const hintEl = document.getElementById('editRecorrenciaHint');
  if (!hintEl || rec === 'unica') return;

  const totalMeses = Math.max(parseInt(document.getElementById('editTotalMeses').value, 10) || 2, 2);
  const mesAtual = Math.min(Math.max(parseInt(document.getElementById('editMesAtual').value, 10) || 1, 1), totalMeses);
  hintEl.textContent = obterTextoPrevisaoRecorrencia(rec, totalMeses, mesAtual);
}

function formatarBadgeRecorrenciaDespesa(despesa) {
  const rec = despesa.recorrencia || 'unica';
  if (rec === 'fixa_continua') {
    return `<span class="payment-tag" style="margin-top:4px;display:inline-flex;background:var(--primary-light);color:var(--primary-dark);font-weight:600;"><i class="fa-solid fa-repeat"></i> Fixa contínua</span>`;
  }
  if (rec === 'fixa_prazo') {
    const atual = Number(despesa.mesAtual) || 1;
    const total = Number(despesa.totalMeses) || 1;
    const restantes = Math.max(total - atual, 0);
    let ateTexto = '';
    if (estado.mesReferencia) {
      const mesFinal = somarMesesReferencia(estado.mesReferencia, restantes);
      if (mesFinal) ateTexto = ` · até ${formatarMesReferencia(mesFinal)}`;
    }
    return `<span class="payment-tag" style="margin-top:4px;display:inline-flex;background:var(--primary-light);color:var(--primary-dark);font-weight:600;"><i class="fa-solid fa-calendar-check"></i> Fixa ${atual}/${total}${escaparHTML(ateTexto)}</span>`;
  }
  return '';
}

function validarCamposDespesa(nome, valor, recorrencia, totalMeses, mesAtual) {
  if (!nome || nome.trim() === '') {
    mostrarToast('O nome da conta não pode ficar vazio.');
    return false;
  }
  if (isNaN(valor) || valor <= 0) {
    mostrarToast('Informe um valor maior que zero para a despesa.');
    return false;
  }
  if (recorrencia === 'fixa_prazo') {
    if (isNaN(totalMeses) || totalMeses < 2) {
      mostrarToast('Informe pelo menos 2 meses para uma conta fixa por prazo.');
      return false;
    }
    if (isNaN(mesAtual) || mesAtual < 1 || mesAtual > totalMeses) {
      mostrarToast('O mês atual deve estar entre 1 e o total de meses.');
      return false;
    }
  }
  return true;
}

function adicionarDespesa() {
  const nome = document.getElementById('despesaNome').value.trim();
  const valor = parseFloat(document.getElementById('despesaValor').value);
  const pagamento = document.getElementById('despesaPagamento').value;
  const vencimento = document.getElementById('despesaVencimento').value;
  const dataPagamento = document.getElementById('despesaDataPagamento').value;
  const status = document.getElementById('despesaStatus').value;
  const recorrencia = document.getElementById('despesaRecorrencia').value || 'unica';
  const totalMeses = recorrencia === 'fixa_prazo'
    ? parseInt(document.getElementById('despesaTotalMeses').value, 10)
    : 1;
  const mesAtual = recorrencia === 'fixa_prazo'
    ? parseInt(document.getElementById('despesaMesAtual').value, 10)
    : 1;

  if (!validarCamposDespesa(nome, valor, recorrencia, totalMeses, mesAtual)) return;

  estado.despesas.push({
    id: gerarId(),
    nome,
    valor,
    pagamento,
    vencimento,
    dataPagamento,
    status,
    recorrencia,
    totalMeses,
    mesAtual
  });

  const sufixoAtividade = recorrencia === 'fixa_continua'
    ? ' (fixa contínua)'
    : recorrencia === 'fixa_prazo'
      ? ` (fixa ${mesAtual}/${totalMeses})`
      : '';

  registrarAtividade('valor', `Despesa "${nome}"${sufixoAtividade} adicionada`, valor);
  salvarDados();
  renderizarDespesas();
  calcularResumo();
  renderizarAtividades();
  limparFormularioDespesa();
  mostrarToast('Despesa adicionada com sucesso!', 'success');
}

function limparFormularioDespesa() {
  document.getElementById('despesaNome').value = '';
  document.getElementById('despesaValor').value = '';
  document.getElementById('despesaPagamento').value = 'Débito';
  document.getElementById('despesaRecorrencia').value = 'unica';
  document.getElementById('despesaTotalMeses').value = '6';
  document.getElementById('despesaMesAtual').value = '1';
  document.getElementById('despesaVencimento').value = '';
  document.getElementById('despesaDataPagamento').value = '';
  document.getElementById('despesaStatus').value = 'Pendente';
  atualizarCamposRecorrenciaDespesa();
}

function confirmarExclusao(id) {
  const despesa = estado.despesas.find(d => d.id === id);
  if (!despesa) return;

  abrirModalConfirmar(
    `Deseja remover a despesa "${despesa.nome}" (${formatarMoeda(despesa.valor)})?`,
    () => excluirDespesa(id),
    'Remover'
  );
}

function excluirDespesa(id) {
  estado.despesas = estado.despesas.filter(d => d.id !== id);
  salvarDados();
  renderizarDespesas();
  calcularResumo();
  mostrarToast('Despesa removida.', 'success');
}

function abrirModalEdicao(id) {
  const despesa = estado.despesas.find(d => d.id === id);
  if (!despesa) return;

  document.getElementById('editId').value = despesa.id;
  document.getElementById('editNome').value = despesa.nome;
  document.getElementById('editValor').value = despesa.valor;
  document.getElementById('editPagamento').value = despesa.pagamento;
  document.getElementById('editRecorrencia').value = despesa.recorrencia || 'unica';
  document.getElementById('editTotalMeses').value = Math.max(Number(despesa.totalMeses) || 6, 2);
  document.getElementById('editMesAtual').value = Math.max(Number(despesa.mesAtual) || 1, 1);
  document.getElementById('editVencimento').value = despesa.vencimento || '';
  document.getElementById('editDataPagamento').value = despesa.dataPagamento || '';
  document.getElementById('editStatus').value = despesa.status;

  atualizarCamposRecorrenciaEdicao();
  document.getElementById('modalEditar').classList.remove('hidden');
}

function fecharModalEdicao() {
  document.getElementById('modalEditar').classList.add('hidden');
}

function editarDespesa(id) {
  abrirModalEdicao(id);
}

function salvarEdicaoDespesa() {
  const id = document.getElementById('editId').value;
  const nome = document.getElementById('editNome').value.trim();
  const valor = parseFloat(document.getElementById('editValor').value);
  const pagamento = document.getElementById('editPagamento').value;
  const recorrencia = document.getElementById('editRecorrencia').value || 'unica';
  const totalMeses = recorrencia === 'fixa_prazo'
    ? parseInt(document.getElementById('editTotalMeses').value, 10)
    : 1;
  const mesAtual = recorrencia === 'fixa_prazo'
    ? parseInt(document.getElementById('editMesAtual').value, 10)
    : 1;
  const vencimento = document.getElementById('editVencimento').value;
  const dataPagamento = document.getElementById('editDataPagamento').value;
  const status = document.getElementById('editStatus').value;

  if (!validarCamposDespesa(nome, valor, recorrencia, totalMeses, mesAtual)) return;

  const despesa = estado.despesas.find(d => d.id === id);
  if (!despesa) return;

  Object.assign(despesa, {
    nome,
    valor,
    pagamento,
    recorrencia,
    totalMeses,
    mesAtual,
    vencimento,
    dataPagamento,
    status
  });

  salvarDados();
  renderizarDespesas();
  calcularResumo();
  fecharModalEdicao();
  mostrarToast('Despesa atualizada com sucesso!', 'success');
}

/* =========================================================
   OUTRAS ENTRADAS - CRUD
   ========================================================= */
function validarCamposEntrada(nome, valor) {
  if (!nome || nome.trim() === '') {
    mostrarToast('A descrição da entrada não pode ficar vazia.');
    return false;
  }
  if (isNaN(valor) || valor <= 0) {
    mostrarToast('Informe um valor maior que zero para a entrada.');
    return false;
  }
  return true;
}

function adicionarEntrada() {
  const nome = document.getElementById('entradaNome').value.trim();
  const valor = parseFloat(document.getElementById('entradaValor').value);
  const data = document.getElementById('entradaData').value;

  if (!validarCamposEntrada(nome, valor)) return;

  estado.entradas.push({
    id: gerarId(),
    nome,
    valor,
    data,
    recebido: document.getElementById('entradaRecebida').checked,
    dataRecebimento: document.getElementById('entradaRecebida').checked ? (data || new Date().toISOString().slice(0,10)) : ''
  });

  registrarAtividade('valor', `Entrada "${nome}" cadastrada${document.getElementById('entradaRecebida').checked ? ' e recebida' : ' (pendente)'}`, document.getElementById('entradaRecebida').checked ? valor : 0);
  salvarDados();
  renderizarEntradas();
  calcularResumo();
  renderizarAtividades();
  limparFormularioEntrada();
  mostrarToast('Entrada adicionada com sucesso!', 'success');
}

function limparFormularioEntrada() {
  document.getElementById('entradaNome').value = '';
  document.getElementById('entradaValor').value = '';
  document.getElementById('entradaData').value = '';
  document.getElementById('entradaRecebida').checked = false;
}

function confirmarExclusaoEntrada(id) {
  const entrada = estado.entradas.find(e => e.id === id);
  if (!entrada) return;

  abrirModalConfirmar(
    `Deseja remover a entrada "${entrada.nome}" (${formatarMoeda(entrada.valor)})?`,
    () => excluirEntrada(id),
    'Remover'
  );
}

function excluirEntrada(id) {
  estado.entradas = estado.entradas.filter(e => e.id !== id);
  salvarDados();
  renderizarEntradas();
  calcularResumo();
  mostrarToast('Entrada removida.', 'success');
}

function renderizarEntradas() {
  const lista = document.getElementById('listaEntradas');
  const empty = document.getElementById('emptyEntradas');
  lista.innerHTML = '';

  const display = lista.parentElement.querySelector('.entrada-display');
  if (display) display.classList.toggle('hidden', estado.entradas.length === 0);
  empty.classList.add('hidden');
  if (estado.entradas.length === 0) return;

  estado.entradas.forEach(entrada => {
    const item = document.createElement('div');
    item.className = 'entrada-item';
    item.dataset.recebido = String(entrada.recebido === true);
    item.innerHTML = `
      <div class="info">
        <div class="nome">${escaparHTML(entrada.nome)}</div>
        <div class="meta">${entrada.data ? formatarData(entrada.data) : 'Sem data'}</div>
      </div>
      <div class="valor">${formatarMoeda(entrada.valor)}</div>
      <div class="acoes">
        ${entrada.recebido ? '<span class="status-recebido"><i class="fa-solid fa-check"></i> Recebido</span>' : `<button class="btn-receber" onclick="confirmarRecebimentoEntrada('${escaparHTML(entrada.id)}')"><i class="fa-solid fa-check"></i> Confirmar recebimento</button>`}
        <button class="btn-icon delete" data-action="delete-entrada" data-id="${escaparHTML(entrada.id)}" title="Excluir" aria-label="Excluir ${escaparHTML(entrada.nome)}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    `;
    lista.appendChild(item);
  });
}

/* =========================================================
   VENDAS PARCELADAS - CRUD
   ========================================================= */
function atualizarPreviewVenda() {
  const previewEl = document.getElementById('vendaPreviewTexto');
  if (!previewEl) return;

  const valorParcela = parseFloat(document.getElementById('vendaValorParcela').value);
  const tipo = document.getElementById('vendaTipo')?.value || 'parcelada';
  const totalParcelas = parseInt(document.getElementById('vendaTotalParcelas').value, 10);
  const parcelaAtual = 1;

  if (isNaN(valorParcela) || valorParcela <= 0 || (tipo === 'parcelada' && (isNaN(totalParcelas) || totalParcelas < 1))) {
    previewEl.textContent = 'Informe o valor e a quantidade de parcelas para ver o impacto mensal.';
    return;
  }

  if (tipo === 'vista') { previewEl.textContent = `Venda à vista de ${formatarMoeda(valorParcela)}. Confirme quando o dinheiro entrar na conta.`; return; }
  const totalVenda = valorParcela * totalParcelas;
  const restantes = Math.max(totalParcelas - parcelaAtual + 1, 1);
  previewEl.textContent = `Total da venda: ${formatarMoeda(totalVenda)} (${totalParcelas}x de ${formatarMoeda(valorParcela)}) · +${formatarMoeda(valorParcela)}/mês pelos próximos ${restantes} ${restantes === 1 ? 'mês' : 'meses'}.`;
}


function atualizarTipoVenda() {
  const vista = document.getElementById('vendaTipo')?.value === 'vista';
  document.getElementById('camposVendaParcelada')?.classList.toggle('hidden', vista);
  document.getElementById('vendaValorLabel').textContent = vista ? 'Valor total recebido (R$)' : 'Valor de cada parcela (R$)';
  document.getElementById('vendaRecebida').parentElement.innerHTML = `<input type="checkbox" id="vendaRecebida"> ${vista ? 'Já recebi o valor' : 'Já recebi a primeira parcela'}`;
  atualizarPreviewVenda();
}

function validarCamposVenda(nome, valorParcela, totalParcelas, parcelaAtual) {
  if (!nome || nome.trim() === '') {
    mostrarToast('Informe a descrição do item vendido.');
    return false;
  }
  if (isNaN(valorParcela) || valorParcela <= 0) {
    mostrarToast('Informe um valor de parcela maior que zero.');
    return false;
  }
  if (isNaN(totalParcelas) || totalParcelas < 1 || totalParcelas > 120) {
    mostrarToast('A quantidade de parcelas deve ser entre 1 e 120 meses.');
    return false;
  }
  if (isNaN(parcelaAtual) || parcelaAtual < 1 || parcelaAtual > totalParcelas) {
    mostrarToast('A parcela atual deve estar entre 1 e o total de parcelas.');
    return false;
  }
  return true;
}

function adicionarVenda() {
  const nome = document.getElementById('vendaNome').value.trim();
  const tipo = document.getElementById('vendaTipo')?.value || 'parcelada';
  const valor = parseFloat(document.getElementById('vendaValorParcela').value);
  const totalParcelas = tipo === 'vista' ? 1 : parseInt(document.getElementById('vendaTotalParcelas').value, 10);
  const parcelaAtual = 1;
  const dataInicio = document.getElementById('vendaDataInicio').value;
  if (tipo === 'parcelada' && !validarCamposVenda(nome, valor, totalParcelas, parcelaAtual)) return;
  if (!nome || !Number.isFinite(valor) || valor <= 0) { mostrarToast('Informe o item vendido e um valor válido.'); return; }
  const recebeu = document.getElementById('vendaRecebida').checked;
  const recebimentos = recebeu ? [{ id: gerarId(), valor, data: new Date().toISOString().slice(0,10) }] : [];
  estado.vendas = estado.vendas || [];
  estado.vendas.push({ id: gerarId(), nome, tipo, valorParcela: valor, totalParcelas, parcelaAtual, dataInicio, recebimentos });
  registrarAtividade('valor', `Venda ${tipo === 'vista' ? 'à vista' : `(${totalParcelas}x)`} de "${nome}" cadastrada`, recebeu ? valor : 0);
  salvarDados(); renderizarVendas(); calcularResumo(); renderizarAtividades(); limparFormularioVenda();
  mostrarToast(recebeu ? 'Venda cadastrada e recebimento confirmado!' : 'Venda cadastrada como pendente.', 'success');
}

function limparFormularioVenda() {
  const nomeEl = document.getElementById('vendaNome');
  if (!nomeEl) return;
  nomeEl.value = '';
  document.getElementById('vendaTipo').value = 'parcelada';
  document.getElementById('vendaRecebida').checked = false;
  atualizarTipoVenda();
  document.getElementById('vendaValorParcela').value = '';
  document.getElementById('vendaTotalParcelas').value = '1';
  document.getElementById('vendaDataInicio').value = '';
  atualizarPreviewVenda();
}

function confirmarExclusaoVenda(id) {
  const venda = (estado.vendas || []).find(v => v.id === id);
  if (!venda) return;

  abrirModalConfirmar(
    `Deseja remover a venda "${venda.nome}" (${venda.parcelaAtual}/${venda.totalParcelas} de ${formatarMoeda(venda.valorParcela)})?`,
    () => excluirVenda(id),
    'Remover'
  );
}

function excluirVenda(id) {
  estado.vendas = (estado.vendas || []).filter(v => v.id !== id);
  salvarDados();
  renderizarVendas();
  calcularResumo();
  mostrarToast('Venda removida.', 'success');
}

function abrirModalEdicaoVenda(id) {
  const venda = (estado.vendas || []).find(v => v.id === id);
  if (!venda) return;

  document.getElementById('editVendaId').value = venda.id;
  document.getElementById('editVendaNome').value = venda.nome;
  document.getElementById('editVendaValorParcela').value = venda.valorParcela;
  document.getElementById('editVendaTotalParcelas').value = venda.totalParcelas;
  document.getElementById('editVendaParcelaAtual').value = venda.parcelaAtual;
  document.getElementById('editVendaDataInicio').value = venda.dataInicio || '';

  document.getElementById('modalEditarVenda').classList.remove('hidden');
}

function fecharModalEdicaoVenda() {
  document.getElementById('modalEditarVenda').classList.add('hidden');
}

function salvarEdicaoVenda() {
  const id = document.getElementById('editVendaId').value;
  const nome = document.getElementById('editVendaNome').value.trim();
  const valorParcela = parseFloat(document.getElementById('editVendaValorParcela').value);
  const totalParcelas = parseInt(document.getElementById('editVendaTotalParcelas').value, 10);
  const parcelaAtual = parseInt(document.getElementById('editVendaParcelaAtual').value, 10);
  const dataInicio = document.getElementById('editVendaDataInicio').value;

  if (!validarCamposVenda(nome, valorParcela, totalParcelas, parcelaAtual)) return;

  const venda = (estado.vendas || []).find(v => v.id === id);
  if (!venda) return;

  Object.assign(venda, { nome, valorParcela, totalParcelas, parcelaAtual, dataInicio });

  salvarDados();
  renderizarVendas();
  calcularResumo();
  fecharModalEdicaoVenda();
  mostrarToast('Venda atualizada com sucesso!', 'success');
}

function renderizarVendas() {
  const lista = document.getElementById('listaVendas');
  const empty = document.getElementById('emptyVendas');
  if (!lista || !empty) return;
  lista.innerHTML = '';
  const vendas = estado.vendas || [];
  empty.classList.add('hidden');
  const display = lista.parentElement.querySelector('.entrada-display');
  if (display) display.classList.toggle('hidden', vendas.length === 0);
  vendas.forEach(venda => {
    venda.recebimentos = Array.isArray(venda.recebimentos) ? venda.recebimentos : [];
    const recebido = venda.recebimentos.reduce((s, r) => s + (Number(r.valor)||0), 0);
    const total = venda.tipo === 'vista' ? venda.valorParcela : venda.valorParcela * venda.totalParcelas;
    const pendente = obterSaldoVenda(venda);
    const item = document.createElement('div'); item.className = 'entrada-item';
    item.dataset.recebido = String(pendente === 0);
    item.innerHTML = `<div class="info"><div class="nome">${escaparHTML(venda.nome)} <span class="venda-tipo">${venda.tipo === 'vista' ? 'À vista' : `${venda.totalParcelas}x`}</span></div><div class="meta">Total ${formatarMoeda(total)} · Recebido ${formatarMoeda(recebido)} · Pendente ${formatarMoeda(pendente)}</div></div><div class="valor">${recebido >= total ? 'Concluída' : 'Pendente'}</div><div class="acoes">${pendente > 0 ? `<button class="btn-receber" onclick="confirmarRecebimentoVenda('${escaparHTML(venda.id)}')"><i class="fa-solid fa-check"></i> ${venda.tipo === 'vista' ? 'Confirmar recebimento' : 'Recebi parcela'}</button>` : '<span class="status-recebido"><i class="fa-solid fa-check"></i> Recebido</span>'}<button class="btn-icon delete" onclick="confirmarExclusaoVenda('${escaparHTML(venda.id)}')" title="Excluir"><i class="fa-solid fa-trash"></i></button></div>`;
    lista.appendChild(item);
  });
}

function obterSaldoVenda(venda) {
  const total = venda.valorParcela * (venda.tipo === 'vista' ? 1 : venda.totalParcelas);
  const recebido = (venda.recebimentos || []).reduce((soma, r) => soma + (Number(r.valor) || 0), 0);
  return Math.max(0, total - recebido);
}

function obterTotalAReceber() {
  const avulsas = estado.entradas.reduce((soma, entrada) => soma + (entrada.recebido ? 0 : entrada.valor), 0);
  return (estado.vendas || []).reduce((soma, venda) => soma + obterSaldoVenda(venda), avulsas);
}

function filtrarRecebimentosPendentes(ativo, total = obterTotalAReceber()) {
  document.getElementById('fin-entradas').classList.toggle('somente-pendentes', ativo);
  document.getElementById('semRecebimentosPendentes').hidden = !ativo || total > 0;
}

function abrirRecebimentosPendentes() {
  selecionarFinancas('entradas');
  const filtro = document.getElementById('filtrarRecebimentos');
  filtro.checked = true;
  filtrarRecebimentosPendentes(true);
  filtro.focus();
}

function confirmarRecebimentoEntrada(id) {
  const entrada = estado.entradas.find(e => e.id === id); if (!entrada || entrada.recebido) return;
  abrirModalConfirmar(`Confirma que recebeu ${formatarMoeda(entrada.valor)} de "${entrada.nome}"?`, () => {
    entrada.recebido = true; entrada.dataRecebimento = new Date().toISOString().slice(0,10);
    registrarAtividade('valor', `Recebimento confirmado: ${entrada.nome}`, entrada.valor);
    salvarDados(); renderizarEntradas(); calcularResumo(); renderizarAtividades(); mostrarToast('Recebimento confirmado!', 'success');
  }, 'Confirmar recebimento');
}

function confirmarRecebimentoVenda(id) {
  const venda = (estado.vendas || []).find(v => v.id === id); if (!venda) return;
  venda.recebimentos = Array.isArray(venda.recebimentos) ? venda.recebimentos : [];
  const total = venda.tipo === 'vista' ? venda.valorParcela : venda.valorParcela * venda.totalParcelas;
  const recebido = venda.recebimentos.reduce((s,r) => s + (Number(r.valor)||0),0);
  const valor = venda.tipo === 'vista' ? Math.max(total-recebido,0) : Math.min(venda.valorParcela, Math.max(total-recebido,0));
  if (valor <= 0) return;
  abrirModalConfirmar(`Confirma que recebeu ${formatarMoeda(valor)} referente a "${venda.nome}"?`, () => {
    venda.recebimentos.push({ id: gerarId(), valor, data: new Date().toISOString().slice(0,10) });
    registrarAtividade('valor', `Recebimento confirmado: ${venda.nome}`, valor);
    salvarDados(); renderizarVendas(); calcularResumo(); renderizarAtividades(); mostrarToast('Recebimento da venda confirmado!', 'success');
  }, 'Confirmar recebimento');
}

/* =========================================================
   RENDERIZAÇÃO DA TABELA
   ========================================================= */
function formatarData(dataISO) {
  if (!dataISO) return '-';
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

function classificarVencimento(dataISO, status) {
  if (!dataISO || status === 'Pago') return { classe: '', rowClass: '', label: '' };

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const venc = new Date(dataISO + 'T00:00:00');
  const diff = Math.ceil((venc - hoje) / (1000 * 60 * 60 * 24));

  if (diff < 0) return { classe: 'overdue', rowClass: 'overdue', label: 'Vencida' };
  if (diff <= 3) return { classe: 'soon', rowClass: '', label: 'Vence em breve' };
  return { classe: '', rowClass: '', label: '' };
}

function classificarDataPagamento(dataISO, status) {
  if (!dataISO || status === 'Pago') return { classe: '', label: '' };

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const pag = new Date(dataISO + 'T00:00:00');
  const diff = Math.ceil((pag - hoje) / (1000 * 60 * 60 * 24));

  if (diff < 0) return { classe: 'overdue', label: 'Pagamento atrasado' };
  if (diff === 0) return { classe: 'soon', label: 'Pagamento hoje' };
  if (diff <= 3) return { classe: 'soon', label: 'Pagamento em breve' };
  return { classe: '', label: '' };
}

function renderizarDespesas() {
  const tbody = document.getElementById('tabelaDespesas');
  const listaMobile = document.getElementById('listaDespesasMobile');
  const emptyState = document.getElementById('emptyState');

  tbody.innerHTML = '';
  listaMobile.innerHTML = '';

  if (estado.despesas.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  const iconesPagamento = {
    'Débito': 'fa-credit-card',
    'Crédito': 'fa-credit-card',
    'PIX': 'fa-bolt',
    'Dinheiro': 'fa-money-bill'
  };

  estado.despesas.forEach(despesa => {
    const statusClass = despesa.status === 'Pago' ? 'pago' : 'pendente';
    const statusIcon = despesa.status === 'Pago' ? 'fa-circle-check' : 'fa-clock';
    const vencInfo = classificarVencimento(despesa.vencimento, despesa.status);
    const pagInfo = classificarDataPagamento(despesa.dataPagamento, despesa.status);
    const iconePag = iconesPagamento[despesa.pagamento] || 'fa-wallet';
    const badgeRecorrencia = formatarBadgeRecorrenciaDespesa(despesa);

    const tr = document.createElement('tr');
    if (vencInfo.rowClass) tr.classList.add(vencInfo.rowClass);

    tr.innerHTML = `
      <td>
        <div style="font-weight:600;">${escaparHTML(despesa.nome)}</div>
        ${badgeRecorrencia}
      </td>
      <td>${formatarMoeda(despesa.valor)}</td>
      <td><span class="payment-tag"><i class="fa-solid ${iconePag}"></i> ${escaparHTML(despesa.pagamento)}</span></td>
      <td class="date-cell ${vencInfo.classe}" title="${escaparHTML(vencInfo.label)}">${formatarData(despesa.vencimento)}</td>
      <td class="date-cell ${pagInfo.classe}" title="${escaparHTML(pagInfo.label)}">${formatarData(despesa.dataPagamento)}</td>
      <td><span class="badge ${statusClass}"><i class="fa-solid ${statusIcon}"></i> ${escaparHTML(despesa.status)}</span></td>
      <td style="text-align:center;">
        <button class="btn-icon edit" data-action="edit" data-id="${escaparHTML(despesa.id)}" title="Editar" aria-label="Editar ${escaparHTML(despesa.nome)}">
          <i class="fa-solid fa-pen"></i>
        </button>
        <button class="btn-icon delete" data-action="delete" data-id="${escaparHTML(despesa.id)}" title="Excluir" aria-label="Excluir ${escaparHTML(despesa.nome)}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);

    const card = document.createElement('article');
    card.className = `despesa-card${vencInfo.rowClass ? ' overdue' : ''}`;

    card.innerHTML = `
      <div class="despesa-card-header">
        <div>
          <div class="despesa-card-nome">${escaparHTML(despesa.nome)}</div>
          ${badgeRecorrencia}
        </div>
        <div class="despesa-card-valor">${formatarMoeda(despesa.valor)}</div>
      </div>
      <div class="despesa-card-grid">
        <div class="meta-item">
          <span class="meta-lbl">Pagamento</span>
          <span class="meta-val"><i class="fa-solid ${iconePag}"></i> ${escaparHTML(despesa.pagamento)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-lbl">Status</span>
          <span class="meta-val"><span class="badge ${statusClass}"><i class="fa-solid ${statusIcon}"></i> ${escaparHTML(despesa.status)}</span></span>
        </div>
        <div class="meta-item">
          <span class="meta-lbl">Vencimento</span>
          <span class="meta-val ${vencInfo.classe}">${formatarData(despesa.vencimento)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-lbl">Dia pagamento</span>
          <span class="meta-val ${pagInfo.classe}">${formatarData(despesa.dataPagamento)}</span>
        </div>
      </div>
      <div class="despesa-card-footer">
        ${vencInfo.label || pagInfo.label
          ? `<span class="payment-tag" style="color:var(--danger);font-weight:600;font-size:12px;"><i class="fa-solid fa-triangle-exclamation"></i> ${escaparHTML(vencInfo.label || pagInfo.label)}</span>`
          : '<span></span>'}
        <div class="despesa-card-actions">
          <button class="btn-icon edit" data-action="edit" data-id="${escaparHTML(despesa.id)}" title="Editar" aria-label="Editar ${escaparHTML(despesa.nome)}">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="btn-icon delete" data-action="delete" data-id="${escaparHTML(despesa.id)}" title="Excluir" aria-label="Excluir ${escaparHTML(despesa.nome)}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
    `;
    listaMobile.appendChild(card);
  });
}

