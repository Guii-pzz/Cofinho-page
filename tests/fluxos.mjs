import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

export async function executarTestes() {
  const dados = new Map();
  const elementos = new Map();
  const elemento = () => ({
    value: '', hidden: false, dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {}, append() {}, replaceChildren() {}, focus() {}, querySelector() { return null; }
  });
  const porId = id => {
    if (!elementos.has(id)) elementos.set(id, elemento());
    return elementos.get(id);
  };
  const storage = {
    getItem: chave => dados.get(chave) ?? null,
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: chave => dados.delete(chave)
  };
  const ambiente = vm.createContext({
    document: { getElementById: porId, querySelectorAll: () => [], createElement: elemento },
    window: { addEventListener() {} },
    localStorage: storage, sessionStorage: storage, structuredClone,
    AbortController, TextDecoder, setTimeout, clearTimeout, console
  });
  for (const arquivo of [
    '01-estado-core', '02-modo-demo', '03-historico', '04-financas', '05-resumo-simulador',
    '06-pdf-export', '11-ia-assistente', '15-liquid-pro'
  ]) {
    const codigo = await readFile(new URL('../src/js/' + arquivo + '.js', import.meta.url), 'utf8');
    new vm.Script(codigo, { filename: arquivo + '.js' }).runInContext(ambiente);
  }
  const executar = codigo => vm.runInContext(codigo, ambiente);
  executar(`
    escaparHTML = String;
    var confirmarTeste;
    abrirModalConfirmar = (_, confirmar) => { confirmarTeste = confirmar; };
    mostrarToast = calcularResumo = renderizarDespesas = renderizarEntradas = renderizarVendas =
      renderizarHistorico = renderizarAtividades = renderizarMetas = atualizarDashboard =
      atualizarBadgeDemo = () => {};
    estado.salario = 4200;
    estado.mesReferencia = new Date().toISOString().slice(0, 7);
  `);

  porId('iaInput').value = 'entrada Projeto R$ 125,50 pendente';
  await executar('enviarMensagemIA()');
  assert.equal(executar('estado.entradas.length'), 0);
  executar('var mensagemTeste = iaMensagens.at(-1); decidirAcoesIA(mensagemTeste.propostas, true, mensagemTeste);');
  assert.equal(executar('obterTotalAReceber()'), 125.5);
  assert.equal(executar('obterTotalEntradas()'), 0);
  executar('confirmarRecebimentoEntrada(estado.entradas[0].id); confirmarTeste(); carregarDados();');
  assert.equal(executar('obterTotalEntradas()'), 125.5);
  assert.equal(executar('obterTotalAReceber()'), 0);

  const mes = executar('estado.mesReferencia');
  ambiente.csv = 'Data;Descrição;Valor\n' + mes + '-05;"Mercado; bairro";-87,50\n' + mes + '-07;Cliente;250,00';
  await executar(`
    var propostasCSV = prepararExtratoIA(csv, false);
    mostrarLoteIA(propostasCSV, 'Extrato de teste');
  `);
  assert.equal(executar('propostasCSV[0].acao.nome'), 'Mercado; bairro');
  assert.equal(executar('propostasCSV[0].acao.status'), 'Pago');
  assert.equal(executar('propostasCSV[1].acao.recebido'), true);
  assert.equal(executar('estado.despesas.length'), 0);
  executar("propostasCSV[0].acao.valor = 90; decidirAcoesIA(propostasCSV, true, iaMensagens.at(-1));");
  assert.equal(executar('estado.despesas[0].valor'), 90);
  assert.equal(executar('candidatoDuplicadoIA(propostasCSV[1], [])'), true);
  assert.throws(() => executar("prepararExtratoIA(csv.replaceAll(estado.mesReferencia, '1999-01'), false)"), /mês de referência/);
  ambiente.ofx = '<CURDEF>BRL<STMTTRN><DTPOSTED>' + mes.replace('-', '') + '05120000\n<TRNAMT>-42.75\n<MEMO>Ônibus\n</STMTTRN>';
  assert.equal(executar('prepararExtratoIA(ofx, true)[0].acao.valor'), 42.75);
  assert.throws(() => executar("prepararExtratoIA(ofx.replace('BRL','USD'), true)"), /BRL/);

  ambiente.relatorio = 'Histórico mensal\nAgo/2025 R$ 100,00 R$ 30,00 R$ 70,00 R$ 20,00\nTotal R$ 100,00 R$ 30,00 R$ 70,00 R$ 20,00';
  executar("var historicoPDF = extrairResumoHistoricoIA(relatorio); mostrarLoteIA(historicoPDF, 'Histórico'); decidirAcoesIA(historicoPDF, true, iaMensagens.at(-1));");
  assert.equal(executar("estado.historico.find(x => x.mes === '2025-08').origemResumo"), 'relatorio');
  assert.equal(executar('estado.entradas.length'), 2);
  assert.equal(executar('executarPropostaIA(historicoPDF[0]).ok'), false);

  const backup = executar('JSON.stringify({ formato: "cofrinho-backup", versao: 1, dados: estado })');
  executar('estado.salario = 1234; salvarDados();');
  ambiente.arquivoTeste = { value: '', files: [{ size: backup.length, text: async () => backup }] };
  await executar('restaurarBackupCofrinho(arquivoTeste)');
  assert.equal(executar('estado.salario'), 1234);
  executar('confirmarTeste();');
  assert.equal(executar('estado.salario'), 4200);
  executar('desfazerRestauracaoCofrinho(); confirmarTeste(); carregarDados();');
  assert.equal(executar('estado.salario'), 1234);
  assert.equal(dados.has('cofrinho_antes_restauracao'), false);
  executar(`
    estado.vendas = [{ id: 'v1', nome: 'Venda', tipo: 'parcelada', valorParcela: 50, totalParcelas: 3,
      parcelaAtual: 1, recebimentos: [{ id: 'r1', valor: 50, data: estado.mesReferencia + '-05' }] }];
    arquivarMesAtual();
    confirmarTeste();
    carregarDados();
  `);
  assert.equal(executar('estado.historico.at(-1).totalVendas'), 50);
  assert.equal(executar('estado.historico.at(-1).totalEntradas'), 375.5);
  assert.equal(executar('estado.vendas[0].parcelaAtual'), 2);
  assert.equal(executar('obterTotalVendasMes()'), 0);
}

await executarTestes();
console.log('Fluxos críticos do Cofrinho aprovados.');
