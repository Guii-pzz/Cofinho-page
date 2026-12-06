/* =========================================================
   11-ia-assistente.js
   Assistente de IA do Cofrinho: contexto financeiro, chat com Groq/Gemini e execução de ações solicitadas pelo usuário (ex.: adicionar aporte a uma meta).
   ========================================================= */

/* =========================================================
   IA DO COFRINHO (Suporte Groq e Gemini)
   ========================================================= */
let iaMensagens = [];

const provedoresIA = {
  openai: { nome: 'OpenAI GPT', modelos: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6-luna'], chaves: 'https://platform.openai.com/api-keys', temporaria: true },
  claude: { nome: 'Claude', modelos: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'], chaves: 'https://platform.claude.com/settings/keys', temporaria: true },
  groq: { nome: 'Groq', modelos: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'], chaves: 'https://console.groq.com/keys' },
  gemini: { nome: 'Gemini', modelos: ['gemini-2.5-flash', 'gemini-2.5-pro'], chaves: 'https://aistudio.google.com/app/apikey' }
};
let iaPedido = null;
let iaFalha = null;

function provedorSalvoIA() {
  const salvo = localStorage.getItem('cofrinho_provedor_ia');
  if (Object.hasOwn(provedoresIA, salvo)) return salvo;
  return localStorage.getItem('cofrinho_apiKey') && !salvo ? 'groq' : 'openai';
}

function chaveConectadaIA(provedor) {
  return provedoresIA[provedor].temporaria
    ? sessionStorage.getItem('cofrinho_chave_' + provedor)
    : localStorage.getItem('cofrinho_apiKey');
}

function preencherModelosIA(modelos, selecionado) {
  const select = document.getElementById('configModelo');
  select.replaceChildren();
  for (const modelo of new Set(modelos)) {
    const option = document.createElement('option');
    option.value = modelo;
    option.textContent = modelo;
    select.append(option);
  }
  if (modelos.includes(selecionado)) select.value = selecionado;
}

function atualizarUIProvedor() {
  const provedor = document.getElementById('configProvedor').value;
  const config = provedoresIA[provedor];
  const salvo = provedorSalvoIA() === provedor;
  const chaveInput = document.getElementById('configApiKey');
  const link = document.getElementById('iaKeyLink');
  document.getElementById('iaKeyLabel').textContent = 'Chave da API · ' + config.nome;
  document.getElementById('iaKeyFieldLabel').textContent = 'Chave da API';
  link.href = config.chaves;
  link.textContent = 'Gerenciar chaves no provedor';
  document.getElementById('iaKeyPersistencia').textContent = config.temporaria
    ? 'Chave mantida nesta sessão da aba. O uso da API pode gerar cobrança.'
    : 'Chave armazenada neste navegador. O uso da API pode gerar cobrança.';
  chaveInput.value = salvo ? chaveConectadaIA(provedor) || '' : '';
  const modelo = salvo ? localStorage.getItem('cofrinho_modelo') : null;
  preencherModelosIA([...config.modelos, ...(modelo ? [modelo] : [])], modelo);
  document.getElementById('iaStatusConexao').textContent = 'Atualize a lista para consultar os modelos da sua conta.';
}

function headersClaude(chave) {
  return {
    'x-api-key': chave,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  };
}

async function requisicaoIA(url, options = {}) {
  const controller = new AbortController();
  const cancelar = () => controller.abort();
  options.signal?.addEventListener('abort', cancelar, { once: true });
  const timer = setTimeout(cancelar, 45000);
  try {
    if (options.signal?.aborted) cancelar();
    const resposta = await fetch(url, { ...options, signal: controller.signal });
    if (resposta.status === 401 || resposta.status === 403) {
      throw Error('Acesso recusado. Confira a chave e as permissões em Ajustes.');
    }
    if (resposta.status === 429) {
      throw Error('Limite do provedor atingido. Aguarde ou confira sua cota em Ajustes.');
    }
    if (!resposta.ok) throw Error('O provedor retornou HTTP ' + resposta.status + '. Confira o modelo em Ajustes.');
    return await resposta.json();
  } catch (erro) {
    if (erro.name === 'AbortError' && !options.signal?.aborted) {
      throw Error('O provedor demorou para responder. Tente novamente.');
    }
    if (erro instanceof TypeError) throw Error('Falha de rede. Confira sua conexão e tente novamente.');
    throw erro;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', cancelar);
  }
}

async function listarModelosProvedorIA(provedor, chave) {
  if (provedor === 'gemini') {
    const modelos = [];
    let token = '';
    do {
      const url = new URL('https://generativelanguage.googleapis.com/v1beta/models');
      url.searchParams.set('pageSize', '100');
      if (token) url.searchParams.set('pageToken', token);
      const pagina = await requisicaoIA(url, { headers: { 'x-goog-api-key': chave } });
      for (const modelo of pagina.models || []) {
        if (modelo.supportedGenerationMethods?.includes('generateContent') && !/image|audio|tts|robotics|embedding|veo/i.test(modelo.name)) {
          modelos.push(modelo.name.replace(/^models\//, ''));
        }
      }
      token = pagina.nextPageToken || '';
    } while (token);
    return modelos;
  }

  if (provedor === 'claude') {
    const modelos = [];
    let cursor = '';
    do {
      const url = new URL('https://api.anthropic.com/v1/models');
      if (cursor) url.searchParams.set('after_id', cursor);
      const pagina = await requisicaoIA(url, { headers: headersClaude(chave) });
      modelos.push(...(pagina.data || []).map(m => m.id));
      cursor = pagina.has_more ? pagina.last_id : '';
    } while (cursor);
    return modelos;
  }

  const base = provedor === 'openai' ? 'https://api.openai.com/v1' : 'https://api.groq.com/openai/v1';
  const lista = await requisicaoIA(base + '/models', { headers: { Authorization: 'Bearer ' + chave } });
  return (lista.data || [])
    .filter(m => m.active !== false && (provedor !== 'openai' || /^gpt-|^chat-latest$/.test(m.id)))
    .map(m => m.id)
    .filter(id => !/whisper|image|audio|realtime|tts|guard|embed|moderation|orpheus|deep-research|search-preview|transcri/i.test(id))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
}

async function carregarModelosIA() {
  const provedor = document.getElementById('configProvedor');
  const campo = document.getElementById('configApiKey');
  const status = document.getElementById('iaStatusConexao');
  const id = provedor.value;
  const chave = campo.value.trim();
  if (!chave) {
    status.textContent = 'Informe a chave primeiro.';
    return;
  }
  status.textContent = 'Consultando modelos…';
  try {
    const modelos = await listarModelosProvedorIA(id, chave);
    if (provedor.value !== id || campo.value.trim() !== chave) return;
    if (!modelos.length) throw Error('Nenhum modelo de texto encontrado.');
    preencherModelosIA(modelos, document.getElementById('configModelo').value);
    status.textContent = modelos.length + ' modelos disponíveis. Selecione e teste antes de conectar.';
  } catch (erro) {
    if (provedor.value === id && campo.value.trim() === chave) status.textContent = 'Falha ao listar: ' + erro.message;
  }
}

async function testarConexaoIA() {
  const status = document.getElementById('iaStatusConexao');
  const provedor = document.getElementById('configProvedor');
  const campo = document.getElementById('configApiKey');
  const seletor = document.getElementById('configModelo');
  const id = provedor.value;
  const chave = campo.value.trim();
  const modelo = seletor.value;
  status.textContent = 'Testando conexão…';
  let texto;
  try {
    const resposta = await consultarModeloIA(id, chave, modelo, 'Responda brevemente em português.', [{ role: 'user', content: 'Diga OK.' }]);
    texto = 'Conexão funcionando: ' + resposta.slice(0, 100);
  } catch (erro) {
    texto = 'Falha no teste: ' + erro.message;
  }
  if (provedor.value === id && campo.value.trim() === chave && seletor.value === modelo) status.textContent = texto;
}

async function consultarModeloIA(provedor, chave, modelo, system, mensagens, signal) {
  if (!chave || !modelo) throw Error('Informe chave e modelo.');
  let url;
  let headers;
  let body;
  let lerResposta;
  if (provedor === 'openai') {
    url = 'https://api.openai.com/v1/responses';
    headers = { Authorization: 'Bearer ' + chave };
    body = { model: modelo, instructions: system, input: mensagens, max_output_tokens: 4096, store: false };
    if (/^gpt-6/.test(modelo)) body.reasoning = { effort: 'low' };
    lerResposta = d => d.output?.flatMap(item => item.content || []).filter(p => p.type === 'output_text').map(p => p.text).join('');
  } else if (provedor === 'claude') {
    url = 'https://api.anthropic.com/v1/messages';
    headers = headersClaude(chave);
    body = { model: modelo, system, messages: mensagens, max_tokens: 4096 };
    lerResposta = d => d.content?.filter(p => p.type === 'text').map(p => p.text).join('');
  } else if (provedor === 'groq') {
    url = 'https://api.groq.com/openai/v1/chat/completions';
    headers = { Authorization: 'Bearer ' + chave };
    body = { model: modelo, messages: [{ role: 'system', content: system }, ...mensagens], max_completion_tokens: 4096 };
    lerResposta = d => d.choices?.[0]?.message?.content;
  } else {
    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':generateContent';
    headers = { 'x-goog-api-key': chave };
    body = {
      system_instruction: { parts: [{ text: system }] },
      contents: mensagens.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 4096 }
    };
    lerResposta = d => d.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('');
  }
  const dados = await requisicaoIA(url, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
  const resposta = lerResposta(dados)?.trim();
  if (!resposta) throw Error('O modelo não retornou texto. Confira o modelo selecionado em Ajustes.');
  return resposta;
}

function salvarConfigIA() {
  const chave = document.getElementById('configApiKey').value.trim();
  const provedor = document.getElementById('configProvedor').value;
  const modelo = document.getElementById('configModelo').value;
  if (!chave || !modelo) {
    mostrarToast('Informe a chave e selecione um modelo.');
    return;
  }
  novaConversaIA();
  for (const id of ['openai', 'claude']) sessionStorage.removeItem('cofrinho_chave_' + id);
  if (provedoresIA[provedor].temporaria) {
    sessionStorage.setItem('cofrinho_chave_' + provedor, chave);
    localStorage.removeItem('cofrinho_apiKey');
  } else {
    localStorage.setItem('cofrinho_apiKey', chave);
  }
  localStorage.setItem('cofrinho_provedor_ia', provedor);
  localStorage.setItem('cofrinho_modelo', modelo);
  inicializarIA();
  mostrarToast('Provedor conectado.', 'success');
}

function inicializarIA() {
  const provedor = provedorSalvoIA();
  const chave = chaveConectadaIA(provedor);
  document.getElementById('configProvedor').value = provedor;
  atualizarUIProvedor();
  document.getElementById('iaNoKey').classList.add('hidden');
  document.querySelectorAll('.intelligence-mode').forEach(el => {
    el.textContent = chave ? provedoresIA[provedor].nome + ' · contexto financeiro enviado ao conversar' : 'Modo local · consultas e lançamentos no dispositivo';
  });
  document.querySelectorAll('.ia-provider-suggestion').forEach(el => { el.hidden = !chave; });
  atualizarEstadoIAFlutuante();
}

function construirContextoFinanceiro() {
  const totalDespesas = estado.despesas.reduce((s, d) => s + d.valor, 0);
  const totalEntradas = obterTotalEntradas();
  const totalVendas = typeof obterTotalVendasMes === 'function' ? obterTotalVendasMes() : 0;
  const rendaTotal = obterRendaTotal();
  const saldoRestante = rendaTotal - totalDespesas;
  const aporteMensal = calcularAporteMensalAtual();
  const comprometimento = rendaTotal > 0 ? ((totalDespesas / rendaTotal) * 100).toFixed(1) : '0';

  const despesasTexto = estado.despesas.length > 0
    ? estado.despesas.map(d => {
        const rec = d.recorrencia === 'fixa_continua'
          ? ' | fixa contínua'
          : d.recorrencia === 'fixa_prazo'
            ? ` | fixa ${d.mesAtual}/${d.totalMeses}`
            : ' | avulsa';
        return `  - ${d.nome}: ${formatarMoeda(d.valor)} (${d.status}${rec})`;
      }).join('\n')
    : '  (nenhuma despesa cadastrada)';

  const vendasAtivas = (estado.vendas || []);
  const vendasTexto = vendasAtivas.length > 0
    ? vendasAtivas.map(v => {
        const total = v.tipo === 'vista' ? v.valorParcela : v.valorParcela * v.totalParcelas;
        const recebido = (v.recebimentos || []).reduce((s, r) => s + (Number(r.valor) || 0), 0);
        return `  - ${v.nome} (${v.tipo === 'vista' ? 'à vista' : `${v.totalParcelas} parcelas`}): total ${formatarMoeda(total)}, recebido ${formatarMoeda(recebido)}, pendente ${formatarMoeda(Math.max(total - recebido, 0))}`;
      }).join('\n')
    : '  (nenhuma venda cadastrada)';

  const metasTexto = estado.metas.length > 0
    ? estado.metas.map(m => {
        const perc = m.valorObjetivo > 0 ? ((m.valorAtual / m.valorObjetivo) * 100).toFixed(0) : 0;
        return `  - ${m.nome}: ${formatarMoeda(m.valorAtual)} de ${formatarMoeda(m.valorObjetivo)} (${perc}%)${m.prioridade ? ' ⭐ prioridade' : ''}`;
      }).join('\n')
    : '  (nenhuma meta cadastrada)';

  return `Você é o assistente financeiro pessoal do app Cofrinho. Responda SEMPRE em português brasileiro, seja objetivo, amigável e use emojis com moderação.

DADOS FINANCEIROS ATUAIS DO USUÁRIO:
- Salário mensal: ${formatarMoeda(estado.salario)}
- Outras entradas avulsas: ${formatarMoeda(totalEntradas)}
- Vendas recebidas no mês: ${formatarMoeda(totalVendas)}
- Renda total: ${formatarMoeda(rendaTotal)}
- Total de despesas: ${formatarMoeda(totalDespesas)} (${estado.despesas.length} conta(s))
- Comprometimento da renda: ${comprometimento}%
- Saldo livre após despesas: ${formatarMoeda(saldoRestante)}
- Percentual investido do saldo: ${estado.percentualInvestimento}%
- Aporte mensal atual: ${formatarMoeda(aporteMensal)}
- Valor já investido: ${formatarMoeda(estado.valorInvestidoAtual)}
- Rentabilidade mensal: ${estado.taxaRentabilidade}% a.m.
- Período de projeção configurado: ${estado.periodoProjecao} meses

VENDAS E RECEBIMENTOS:
${vendasTexto}

OUTRAS ENTRADAS (incluindo pendentes):
${JSON.stringify(estado.entradas)}

DESPESAS:
${despesasTexto}

METAS FINANCEIRAS:
${metasTexto}

Use esses dados para responder perguntas, calcular prazos, fazer simulações e dar conselhos financeiros personalizados. Quando calcular juros compostos, use a fórmula M = P(1+i)^n + A*[(1+i)^n - 1]/i. Seja preciso nos cálculos.

VOCÊ TAMBÉM PODE ALTERAR OS DADOS DO USUÁRIO DIRETAMENTE, quando ele pedir algo como "adicione", "coloque", "aumente", "registre", "atualize", "crie", "some mais X". Para isso, além da sua resposta normal em texto, inclua uma ou mais TAGS DE AÇÃO no seguinte formato exato, cada uma em sua própria linha:

[[ACAO]]{"tipo":"NOME_DA_ACAO", ...campos...}[[/ACAO]]

Ações disponíveis:
- aportar_meta: {"tipo":"aportar_meta","meta":"NOME_EXATO_DA_META","valor":150} — soma um valor ao valor atual de uma meta específica que já existe (use o nome exatamente como aparece em METAS FINANCEIRAS acima).
- investir: {"tipo":"investir","valor":150} — soma (ou subtrai, se negativo) um valor ao "Valor já investido" geral do usuário, quando o pedido for sobre investimentos de forma genérica, sem citar uma meta específica.
- criar_meta: {"tipo":"criar_meta","nome":"Nome","valorObjetivo":1000,"valorAtual":0,"icone":"fa-car"} — cria uma meta nova. Ícones válidos: fa-car, fa-house, fa-plane, fa-graduation-cap, fa-umbrella-beach, fa-heart-pulse, fa-laptop, fa-mobile-screen, fa-gift, fa-piggy-bank.
- adicionar_despesa: {"tipo":"adicionar_despesa","nome":"Nome","valor":100,"pagamento":"PIX"}
- adicionar_entrada: {"tipo":"adicionar_entrada","nome":"Nome","valor":100,"recebido":false} — só use recebido:true se o usuário afirmar que recebeu.
- ajustar_salario: {"tipo":"ajustar_salario","valor":5000}
- definir_percentual_investimento: {"tipo":"definir_percentual_investimento","percentual":30}

REGRAS IMPORTANTES PARA AÇÕES:
1. Se o pedido citar o nome de uma meta (ex: "meta Carro", "fundo de emergência", "viagem"), use "aportar_meta" com esse nome, buscando o mais parecido entre as METAS FINANCEIRAS existentes.
2. Se o pedido falar apenas em "investimentos" de forma genérica, sem citar meta, use "investir".
3. Nunca invente o nome de uma meta que não existe na lista de METAS FINANCEIRAS — se o usuário quiser aportar em uma meta inexistente, pergunte se ele quer criá-la (com "criar_meta") ou confirme o nome antes de agir.
4. Você pode usar mais de uma tag [[ACAO]] na mesma resposta, uma para cada alteração pedida.
5. Descreva a alteração como proposta que depende da confirmação do usuário. Nunca afirme que ela já foi aplicada. As tags são processadas pelo sistema e removidas antes de exibir a mensagem, então nunca refira-se a elas ou explique o formato JSON ao usuário.
6. Nunca use a tag de ação apenas para responder perguntas ou fazer simulações — use somente quando o usuário realmente pedir para alterar/adicionar/atualizar algo.`;
}

/* =========================================================
   IA — EXECUÇÃO DE AÇÕES (ALTERAÇÃO DE DADOS PELO CHAT)
   ========================================================= */
function listaNomesMetas() {
  return estado.metas.length ? estado.metas.map(m => `"${m.nome}"`).join(', ') : '(nenhuma meta cadastrada)';
}

function executarAcaoIA(acao) {
  try {
    const tipo = (acao && acao.tipo || '').toString();

    switch (tipo) {
      case 'aportar_meta': {
        const meta = estado.metas.find(m => m.id === acao.metaId && m.nome === acao.meta);
        const valor = Number(acao.valor);
        if (!meta) return { ok: false, mensagem: `Não encontrei a meta "${acao.meta}". Metas disponíveis: ${listaNomesMetas()}.` };
        if (!Number.isFinite(valor) || valor <= 0) return { ok: false, mensagem: `Valor inválido para o aporte na meta "${meta.nome}".` };

        const concluidaAntes = meta.valorAtual >= meta.valorObjetivo;
        meta.valorAtual += valor;
        meta.aportes = meta.aportes || [];
        meta.aportes.push({ id: gerarId(), valor, data: new Date().toISOString() });
        registrarAtividade('aporte', `Aporte via IA na meta "${meta.nome}"`, valor);

        let msg = `Adicionei ${formatarMoeda(valor)} à meta "${meta.nome}" (agora em ${formatarMoeda(meta.valorAtual)} de ${formatarMoeda(meta.valorObjetivo)}).`;
        if (!concluidaAntes && meta.valorAtual >= meta.valorObjetivo) msg += ' 🎉 Meta concluída!';
        return { ok: true, mensagem: msg };
      }

      case 'investir': {
        const valor = Number(acao.valor);
        if (!Number.isFinite(valor)) return { ok: false, mensagem: 'Valor inválido para ajuste do investimento.' };
        estado.valorInvestidoAtual = Math.max((estado.valorInvestidoAtual || 0) + valor, 0);
        registrarAtividade('aporte', 'Valor investido atualizado via IA', valor);
        return { ok: true, mensagem: `Atualizei seu valor investido em ${formatarMoeda(valor)}. Total agora: ${formatarMoeda(estado.valorInvestidoAtual)}.` };
      }

      case 'criar_meta': {
        const nome = (acao.nome || '').toString().trim();
        const valorObjetivo = Number(acao.valorObjetivo);
        const valorAtual = Number(acao.valorAtual) || 0;
        if (!nome) return { ok: false, mensagem: 'Nome da meta não informado.' };
        if (!Number.isFinite(valorObjetivo) || valorObjetivo <= 0) return { ok: false, mensagem: `Valor objetivo inválido para a meta "${nome}".` };

        const agora = new Date().toISOString();
        estado.metas.push({
          id: gerarId(),
          nome,
          icone: acao.icone || 'fa-piggy-bank',
          valorObjetivo,
          valorAtual,
          dataPrevista: acao.dataPrevista || '',
          descricao: acao.descricao || '',
          prioridade: !!acao.prioridade,
          criadaEm: agora,
          aportes: valorAtual > 0 ? [{ id: gerarId(), valor: valorAtual, data: agora }] : []
        });
        registrarAtividade('meta', `Meta "${nome}" criada via IA`, valorObjetivo);
        return { ok: true, mensagem: `Criei a meta "${nome}" com objetivo de ${formatarMoeda(valorObjetivo)}.` };
      }

      case 'adicionar_despesa': {
        const nome = (acao.nome || '').toString().trim();
        const valor = Number(acao.valor);
        if (!nome || !Number.isFinite(valor) || valor <= 0) return { ok: false, mensagem: 'Dados inválidos para adicionar a despesa.' };
        estado.despesas.push({
          id: gerarId(),
          nome,
          valor,
          pagamento: acao.pagamento || 'PIX',
          vencimento: acao.vencimento || '',
          dataPagamento: acao.dataPagamento || '',
          status: acao.status === 'Pago' ? 'Pago' : 'Pendente', recorrencia:'unica', totalMeses:1, mesAtual:1
        });
        registrarAtividade('valor', `Despesa "${nome}" adicionada via IA`, valor);
        return { ok: true, mensagem: `Adicionei a despesa "${nome}" de ${formatarMoeda(valor)}.` };
      }

      case 'adicionar_entrada': {
        const nome = (acao.nome || '').toString().trim();
        const valor = Number(acao.valor);
        if (!nome || !Number.isFinite(valor) || valor <= 0) return { ok: false, mensagem: 'Dados inválidos para adicionar a entrada.' };
        estado.entradas.push({ id: gerarId(), nome, valor, data: acao.data || '', recebido: acao.recebido === true, dataRecebimento: acao.recebido === true ? (acao.dataRecebimento || new Date().toISOString().slice(0,10)) : '' });
        registrarAtividade('valor', `Entrada "${nome}" adicionada via IA`, valor);
        return { ok: true, mensagem: `Adicionei a entrada "${nome}" de ${formatarMoeda(valor)}.` };
      }

      case 'ajustar_salario': {
        const valor = Number(acao.valor);
        if (!Number.isFinite(valor) || valor <= 0) return { ok: false, mensagem: 'Valor de salário inválido.' };
        estado.salario = valor;
        registrarAtividade('valor', 'Salário atualizado via IA', valor);
        return { ok: true, mensagem: `Atualizei seu salário para ${formatarMoeda(valor)}.` };
      }

      case 'definir_percentual_investimento': {
        let percentual = Number(acao.percentual);
        if (!Number.isFinite(percentual)) return { ok: false, mensagem: 'Percentual inválido.' };
        percentual = Math.min(Math.max(percentual, 0), 100);
        const slider = document.getElementById('sliderInvestimento');
        if (slider) slider.value = percentual;
        estado.percentualInvestimento = percentual;
        return { ok: true, mensagem: `Ajustei o percentual investido do saldo para ${percentual}%.` };
      }

      default:
        return { ok: false, mensagem: `Não reconheci a ação "${tipo}".` };
    }
  } catch (e) {
    console.error('Erro ao executar ação da IA:', e, acao);
    return { ok: false, mensagem: 'Não consegui aplicar essa alteração (dados inválidos).' };
  }
}

function dataValidaIA(data) {
  if (data === '') return true;
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const instante = new Date(data);
  return Number.isFinite(instante.getTime()) && instante.toISOString().slice(0, 10) === data;
}

function prepararAcaoIA(dados) {
  if (!dados || typeof dados !== 'object') return null;
  const { tipo } = dados;
  const valor = typeof dados.valor === 'number' ? dados.valor : NaN;
  const nome = typeof dados.nome === 'string' ? dados.nome.trim() : '';
  const positivo = Number.isFinite(valor) && valor > 0;

  switch (tipo) {
    case 'aportar_meta': {
      const metas = estado.metas.filter(m => m.nome === dados.meta);
      if (metas.length !== 1 || !positivo) return null;
      const [meta] = metas;
      return { acao: { tipo, metaId: meta.id, meta: meta.nome, valor }, descricao: `Aportar ${formatarMoeda(valor)} na meta “${meta.nome}”` };
    }
    case 'investir':
      if (!Number.isFinite(valor) || !valor) return null;
      return { acao: { tipo, valor }, descricao: valor > 0
        ? `Adicionar ${formatarMoeda(valor)} ao valor investido`
        : `Retirar até ${formatarMoeda(-valor)} do valor investido` };
    case 'criar_meta': {
      const objetivo = dados.valorObjetivo;
      const inicial = dados.valorAtual ?? 0;
      if (!nome || !Number.isFinite(objetivo) || objetivo <= 0 || !Number.isFinite(inicial) || inicial < 0) return null;
      const icones = ['fa-car', 'fa-house', 'fa-plane', 'fa-graduation-cap', 'fa-umbrella-beach', 'fa-heart-pulse', 'fa-laptop', 'fa-mobile-screen', 'fa-gift', 'fa-piggy-bank'];
      return {
        acao: { tipo, nome, valorObjetivo: objetivo, valorAtual: inicial, icone: icones.includes(dados.icone) ? dados.icone : 'fa-piggy-bank' },
        descricao: `Criar meta “${nome}” · Objetivo ${formatarMoeda(objetivo)} · Valor inicial ${formatarMoeda(inicial)}`
      };
    }
    case 'adicionar_despesa': {
      if (!nome || !positivo) return null;
      const pagamento = typeof dados.pagamento === 'string' && dados.pagamento.trim() ? dados.pagamento.trim() : 'PIX';
      const vencimento = dados.vencimento || '';
      const dataPagamento = dados.dataPagamento || '';
      const status = dados.status === 'Pago' ? 'Pago' : 'Pendente';
      if (!dataValidaIA(vencimento) || !dataValidaIA(dataPagamento) || (status === 'Pendente' && dataPagamento)) return null;
      return {
        acao: { tipo, nome, valor, pagamento, vencimento, dataPagamento, status },
        descricao: [
          `Registrar despesa “${nome}” de ${formatarMoeda(valor)}`, pagamento, status,
          vencimento ? 'Vence em ' + formatarData(vencimento) : '',
          dataPagamento ? 'Pago em ' + formatarData(dataPagamento) : ''
        ].filter(Boolean).join(' · ')
      };
    }
    case 'adicionar_entrada': {
      if (!nome || !positivo) return null;
      const recebido = dados.recebido === true;
      const data = dados.data || '';
      const dataRecebimento = dados.dataRecebimento || '';
      if (!dataValidaIA(data) || !dataValidaIA(dataRecebimento) || (!recebido && dataRecebimento)) return null;
      const datas = [data ? 'Data ' + formatarData(data) : '', dataRecebimento ? 'Recebida em ' + formatarData(dataRecebimento) : ''].filter(Boolean);
      return {
        acao: { tipo, nome, valor, recebido, data, dataRecebimento },
        descricao: [`Registrar entrada “${nome}” de ${formatarMoeda(valor)}`, recebido ? 'Recebida' : 'Pendente', ...datas].join(' · ')
      };
    }
    case 'ajustar_salario':
      if (!positivo) return null;
      return { acao: { tipo, valor }, descricao: `Definir salário como ${formatarMoeda(valor)}` };
    case 'definir_percentual_investimento': {
      const percentual = dados.percentual;
      if (!Number.isFinite(percentual) || percentual < 0 || percentual > 100) return null;
      return { acao: { tipo, percentual }, descricao: `Definir o percentual investido do saldo como ${percentual}%` };
    }
    default:
      return null;
  }
}

function processarAcoesIA(texto) {
  const propostas = [];
  let invalidas = false;
  const textoLimpo = texto.replace(/\[\[ACAO\]\]([\s\S]*?)(?:\[\[\/ACAO\]\]|$)/g, (_, json) => {
    try {
      const dados = JSON.parse(json);
      for (const item of Array.isArray(dados) ? dados : [dados]) {
        const proposta = prepararAcaoIA(item);
        if (proposta) propostas.push(proposta);
        else invalidas = true;
      }
    } catch {
      invalidas = true;
    }
    return '';
  }).trim();
  return { propostas, textoLimpo: [textoLimpo, invalidas ? 'Uma proposta veio com dados inválidos.' : ''].filter(Boolean).join('\n\n') };
}

function executarPropostaIA(proposta) {
  if (proposta.acao.tipo === 'recuperar_resumo_pdf') {
    const item = normalizarItemHistorico(proposta.acao.dados);
    if (estado.historico.some(h => h.mes === item.mes)) {
      return { ok: false, mensagem: 'Já existe um histórico de ' + formatarMesReferencia(item.mes) + '.' };
    }
    estado.historico.push(item);
    return { ok: true, mensagem: 'Totais de ' + formatarMesReferencia(item.mes) + ' recuperados.' };
  }
  const mes = estado.mesReferencia || new Date().toISOString().slice(0, 7);
  if (proposta.mesExtrato && (proposta.mesExtrato !== mes ||
      !(proposta.acao.dataRecebimento || proposta.acao.dataPagamento || proposta.acao.data || proposta.acao.vencimento || '').startsWith(mes + '-'))) {
    return { ok: false, mensagem: 'O lançamento do extrato deve pertencer ao mês de referência.' };
  }
  return executarAcaoIA(proposta.acao);
}

function decidirAcoesIA(propostas, confirmar, mensagem) {
  if (!iaMensagens.includes(mensagem)) return;
  const pendentes = propostas.filter(p => !p.resultado);
  if (!pendentes.length) return;
  const anterior = confirmar ? structuredClone(estado) : null;
  let resultados = pendentes.map(p => confirmar ? executarPropostaIA(p) : { ok: false, mensagem: 'Alteração cancelada.' });
  let houveGravacao = resultados.some(r => r.ok);
  if (houveGravacao) {
    try {
      salvarDados();
    } catch {
      Object.assign(estado, anterior);
      houveGravacao = false;
      resultados = resultados.map(r => r.ok ? { ok: false, mensagem: 'Não consegui gravar a alteração neste navegador.' } : r);
    }
  }
  pendentes.forEach((proposta, indice) => { proposta.resultado = resultados[indice]; });
  mensagem.content += '\n\n' + [...new Set(resultados.map(r => r.mensagem))].join('\n');

  if (houveGravacao) {
    calcularResumo();
    renderizarMetas();
    renderizarDespesas();
    renderizarEntradas();
    renderizarAtividades();
    renderizarHistorico();
    atualizarDashboard();
    const inputValor = document.getElementById('inputValorInvestidoAtual');
    if (inputValor) inputValor.value = estado.valorInvestidoAtual > 0 ? formatarMoeda(estado.valorInvestidoAtual) : '';
    const displayInvestido = document.getElementById('valorInvestidoAtualDisplay');
    if (displayInvestido) displayInvestido.textContent = formatarMoeda(estado.valorInvestidoAtual);
  }

  const origem = document.activeElement?.closest('#iaFloatPanel') ? 'float' : 'tab';
  const aviso = resultados.length === 1 ? resultados[0].mensagem : `${resultados.filter(r => r.ok).length} de ${resultados.length} alterações registradas. Confira o resultado no chat.`;
  atualizarConversaIA(haAcaoPendenteIA() ? 'Revise as alterações restantes.' : aviso);
  const painel = document.getElementById(origem === 'float' ? 'iaFloatChatContainer' : 'iaChatContainer');
  const proximo = painel?.querySelector('.ia-action button');
  (proximo || campoChatIA(origem))?.focus({ preventScroll: true });
}

function botaoPropostaIA(rotulo, confirmar, propostas, mensagem) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = confirmar ? 'btn btn-primary' : 'btn btn-ghost';
  btn.textContent = rotulo;
  btn.addEventListener('click', () => decidirAcoesIA(propostas, confirmar, mensagem));
  return btn;
}

function haAcaoPendenteIA() {
  return Boolean(iaMensagens.at(-1)?.propostas?.some(p => !p.resultado));
}

function sincronizarRascunhoIA(valor, origem) {
  for (const destino of ['tab', 'float']) {
    if (destino !== origem) campoChatIA(destino).value = valor;
  }
}

function tentarNovamenteIA(origem) {
  if (iaFalha && !iaPedido && !haAcaoPendenteIA()) enviarMensagemIA(origem, iaFalha);
}

function interpretarComandoLocalIA(texto) {
  const lancamento = texto.match(/^(?:(?:registrar|adicionar|lancar|lançar)\s+)?(despesa|entrada)\s*:?\s+(.+?)\s+(?:de\s+)?R\$\s*([\d.]+(?:,\d{1,2})?)(?:\s+(pendente|recebid[ao]))?\.?$/i);
  if (lancamento) {
    const [, tipo, nome, numero, situacao] = lancamento;
    const valido = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(numero);
    if (!valido) return { propostas: [], textoLimpo: 'Use o formato brasileiro, como R$ 87,50 ou R$ 1.250,00.' };
    const valor = Number(numero.replaceAll('.', '').replace(',', '.'));
    const proposta = prepararAcaoIA({
      tipo: 'adicionar_' + tipo.toLowerCase(),
      nome, valor, recebido: /^recebid/i.test(situacao || '')
    });
    if (proposta) return { propostas: [proposta], textoLimpo: 'Confira os dados antes de registrar.' };
  }

  return { propostas: [], textoLimpo: respostaInteligenciaLocal(texto) };
}

function campoChatIA(origem) {
  return document.getElementById(origem === 'float' ? 'iaFloatInput' : 'iaInput');
}

function atualizarConversaIA(status = '', rolar = true) {
  document.querySelectorAll('.ia-retry').forEach(btn => { btn.hidden = !iaFalha; });
  document.querySelectorAll('.ia-chat-status').forEach(el => { el.textContent = status; });
  document.querySelectorAll('#iaSendBtn, #iaFloatSendBtn, .ia-suggestion').forEach(btn => {
    btn.disabled = Boolean(iaPedido || leituraAnexoIA) || haAcaoPendenteIA();
  });
  document.querySelectorAll('.ia-stop').forEach(btn => { btn.hidden = !iaPedido; });
  renderizarMensagensIA();
  if (rolar) scrollIAChat();
}

function interromperRespostaIA() {
  if (!iaPedido) return;
  const { controller, texto } = iaPedido;
  controller.abort();
  iaPedido = null;
  if (!campoChatIA('tab').value) sincronizarRascunhoIA(texto);
  atualizarConversaIA('Resposta interrompida.');
}

function novaConversaIA() {
  limparAnexoIA();
  iaPedido?.controller.abort();
  iaPedido = null;
  iaMensagens = [];
  iaFalha = null;
  sincronizarRascunhoIA('');
  atualizarConversaIA();
}

async function enviarMensagemIA(origem = 'tab', reenvio = '') {
  const input = campoChatIA(origem);
  const texto = reenvio || input?.value.trim();
  if (!texto || iaPedido || haAcaoPendenteIA() || leituraAnexoIA) return;

  const provedor = provedorSalvoIA();
  const chave = chaveConectadaIA(provedor);
  const modelo = localStorage.getItem('cofrinho_modelo') || provedoresIA[provedor].modelos[0];
  const pedido = { controller: new AbortController(), texto };
  const mensagens = [...iaMensagens.slice(-18), { role: 'user', content: texto }];
  iaPedido = pedido;
  iaFalha = null;
  if (!reenvio || input.value.trim() === reenvio) sincronizarRascunhoIA('');
  atualizarConversaIA('Preparando resposta…');

  let status = '';
  try {
    const resposta = chave
      ? processarAcoesIA(await consultarModeloIA(provedor, chave, modelo, construirContextoFinanceiro(), mensagens.map(({ role, content }) => ({ role, content })), pedido.controller.signal))
      : interpretarComandoLocalIA(texto);

    if (iaPedido !== pedido) return;
    const { textoLimpo, propostas } = resposta;
    iaMensagens = [...mensagens, {
      role: 'assistant',
      content: textoLimpo || 'Revise a proposta de alteração.',
      propostas
    }];
    if (propostas.length) status = 'Confirme ou cancele cada alteração.';
  } catch (erro) {
    if (iaPedido !== pedido) return;
    iaFalha = texto;
    if (!campoChatIA('tab').value) sincronizarRascunhoIA(texto);
    status = erro.message || 'Falha ao responder. Tente novamente.';
  } finally {
    if (iaPedido === pedido) {
      iaPedido = null;
      atualizarConversaIA(status);
    }
  }
}

function mostrarDigitandoIA() {
  document.querySelectorAll('#iaMessages, #iaFloatMessages').forEach(messagesEl => {
    if (!messagesEl) return;
    const typing = document.createElement('div');
    typing.className = 'ia-message assistant ia-typing-msg';
    typing.innerHTML = `
      <div class="ia-message-avatar"><span class="intelligence-orb" aria-hidden="true"></span></div>
      <div class="ia-typing"><span></span><span></span><span></span></div>
    `;
    messagesEl.appendChild(typing);
  });
}

function editorPropostaIA(proposta) {
  const { acao } = proposta;
  const entrada = acao.tipo === 'adicionar_entrada';
  const editor = document.createElement('details');
  editor.className = 'ia-action-editor';
  const resumo = document.createElement('summary');
  resumo.textContent = 'Editar lançamento';
  const formulario = document.createElement('form');
  const campos = {};
  const camposData = entrada ? ['data', 'dataRecebimento'] : ['vencimento', 'dataPagamento'];
  const criarCampo = (nome, rotulo, tipo, valor) => {
    const label = document.createElement('label');
    label.textContent = rotulo;
    const input = document.createElement('input');
    input.type = tipo;
    input.value = valor ?? '';
    campos[nome] = input;
    label.append(input);
    formulario.append(label);
  };
  criarCampo('nome', 'Descrição', 'text', acao.nome);
  criarCampo('valor', 'Valor em R$', 'text', String(acao.valor).replace('.', ','));
  campos.valor.inputMode = 'decimal';
  criarCampo(camposData[0], entrada ? 'Data' : 'Vencimento', 'date', acao[camposData[0]]);
  criarCampo(camposData[1], entrada ? 'Recebido em' : 'Pago em', 'date', acao[camposData[1]]);
  const status = document.createElement('select');
  const label = document.createElement('label');
  label.textContent = 'Status';
  for (const [valor, texto] of [['pendente', 'Pendente'], ['confirmado', entrada ? 'Recebida' : 'Paga']]) {
    const option = document.createElement('option');
    option.value = valor;
    option.textContent = texto;
    status.append(option);
  }
  status.value = (entrada ? acao.recebido : acao.status === 'Pago') ? 'confirmado' : 'pendente';
  label.append(status);
  formulario.append(label);
  const aviso = document.createElement('p');
  aviso.setAttribute('role', 'status');
  const salvar = document.createElement('button');
  salvar.type = 'submit';
  salvar.className = 'btn btn-primary';
  salvar.textContent = 'Aplicar à prévia';
  formulario.append(aviso, salvar);
  formulario.addEventListener('submit', event => {
    event.preventDefault();
    const confirmado = status.value === 'confirmado';
    const nova = prepararAcaoIA({
      ...acao,
      nome: campos.nome.value,
      valor: numeroExtratoIA(campos.valor.value),
      [camposData[0]]: campos[camposData[0]].value,
      [camposData[1]]: confirmado ? campos[camposData[1]].value : '',
      recebido: confirmado,
      status: confirmado ? 'Pago' : 'Pendente'
    });
    if (!nova) { aviso.textContent = 'Confira descrição, valor e datas.'; return; }
    const lista = editor.closest('.ia-messages');
    const indice = [...lista.querySelectorAll('.ia-action-editor')].indexOf(editor);
    Object.assign(proposta, nova);
    atualizarConversaIA('Prévia atualizada. Confirme para gravar.', false);
    const resumoEditado = lista.querySelectorAll('.ia-action-editor summary')[indice];
    resumoEditado?.focus({ preventScroll: true });
    resumoEditado?.scrollIntoView({ block: 'nearest' });
  });
  editor.append(resumo, formulario);
  return editor;
}

function renderizarMensagensIA() {
  const mensagens = iaPedido
    ? [...iaMensagens, { role: 'user', content: iaPedido.texto }]
    : iaMensagens;
  const html = mensagens.map(m => {
    const isUser = m.role === 'user';
    const avatar = isUser ? '<i class="fa-solid fa-user"></i>' : '<span class="intelligence-orb" aria-hidden="true"></span>';
    const texto = escaparHTML(m.content)
      .replace(/\n/g, '<br>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.*?)`/g, '<code style="background:rgba(0,0,0,0.08);padding:1px 4px;border-radius:4px;font-size:12px;">$1</code>');
    return `
      <div class="ia-message ${m.role}">
        <div class="ia-message-avatar">${avatar}</div>
        <div class="ia-message-bubble">${texto}</div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('#iaMessages, #iaFloatMessages').forEach(el => {
    el.innerHTML = html;
    for (const [indice, mensagem] of mensagens.entries()) {
      const bolha = el.children[indice]?.querySelector('.ia-message-bubble');
      if (mensagem.lote) bolha?.classList.add('ia-lote-revisao');
      for (const proposta of mensagem.propostas || []) {
        if (proposta.resultado) continue;
        const cartao = document.createElement('div');
        cartao.className = 'ia-action';
        const descricao = document.createElement('strong');
        descricao.textContent = proposta.descricao;
        cartao.append(descricao);
        const duplicado = mensagem.lote && candidatoDuplicadoIA(proposta, mensagem.propostas);
        if (duplicado) {
          const aviso = document.createElement('span');
          aviso.className = 'ia-import-warning';
          aviso.textContent = 'Possível duplicidade. Confira antes de confirmar individualmente.';
          cartao.append(aviso);
        }
        if (mensagem.lote && ['adicionar_despesa', 'adicionar_entrada'].includes(proposta.acao.tipo)) {
          cartao.append(editorPropostaIA(proposta));
        }
        const rotuloConfirmar = duplicado ? 'Confirmar individualmente' : 'Confirmar';
        for (const [rotulo, confirmar] of [[rotuloConfirmar, true], ['Cancelar', false]]) {
          cartao.append(botaoPropostaIA(rotulo, confirmar, [proposta], mensagem));
        }
        bolha?.append(cartao);
      }
      const pendentes = mensagem.propostas?.filter(p => !p.resultado) || [];
      const semDuplicidade = pendentes.filter(p => !mensagem.lote || !candidatoDuplicadoIA(p, mensagem.propostas));
      if (mensagem.lote && pendentes.length > 1) {
        const acoes = document.createElement('div');
        acoes.className = 'ia-action ia-lote-acoes';
        acoes.append(
          botaoPropostaIA('Cancelar restantes', false, pendentes, mensagem)
        );
        if (semDuplicidade.length) acoes.prepend(botaoPropostaIA('Confirmar ' + semDuplicidade.length + ' sem alerta', true, semDuplicidade, mensagem));
        bolha?.append(acoes);
      }
    }
  });

  document.querySelectorAll('#iaWelcome, #iaFloatWelcome').forEach(welcome => {
    welcome.hidden = mensagens.length > 0;
  });
  if (iaPedido) mostrarDigitandoIA();
}

function scrollIAChat() {
  document.querySelectorAll('#iaChatContainer, #iaFloatChatContainer').forEach(c => {
    if (c) c.scrollTop = c.scrollHeight;
  });
}

function usarSugestao(texto, origem = 'tab') {
  if (iaPedido || haAcaoPendenteIA()) return;
  const input = campoChatIA(origem);
  if (input) {
    sincronizarRascunhoIA(texto);
    input.focus();
    enviarMensagemIA(origem);
  }
}


function desconectarIA() {
  for (const id of ['openai', 'claude']) sessionStorage.removeItem('cofrinho_chave_' + id);
  localStorage.removeItem('cofrinho_apiKey');
  novaConversaIA();
  inicializarIA();
  mostrarToast('Inteligência local ativada.', 'success');
}

/* O arquivo fica no navegador. Somente as bibliotecas são baixadas sob demanda. */
let leituraAnexoIA = null;
let propostasAnexoIA = [];
let bibliotecaOCRIA = null;

function carregarOCRIA() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!bibliotecaOCRIA) {
    bibliotecaOCRIA = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => {
        script.remove();
        bibliotecaOCRIA = null;
        reject(Error('O leitor de imagens precisa baixar seus componentes. Confira a conexão.'));
      };
      document.head.append(script);
    });
  }
  return bibliotecaOCRIA;
}

async function lerDocumentoIA(arquivo, pdf, sinal) {
  let ocr;
  let tarefaPDF;
  async function reconhecer(imagem) {
    sinal.throwIfAborted();
    if (!ocr) ocr = await (await carregarOCRIA()).createWorker('por', 1);
    sinal.throwIfAborted();
    return (await ocr.recognize(imagem)).data.text.trim();
  }
  try {
    if (!pdf) return await reconhecer(arquivo);
    const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/build/';
    const pdfjs = await import(base + 'pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.mjs';
    tarefaPDF = pdfjs.getDocument({ data: await arquivo.arrayBuffer(), isEvalSupported: false });
    const documento = await tarefaPDF.promise;
    if (documento.numPages > 60) throw Error('O PDF tem mais de 60 páginas. Separe o trecho que deseja revisar.');
    const paginas = [];
    let digitalizadas = 0;
    for (let numero = 1; numero <= documento.numPages; numero++) {
      sinal.throwIfAborted();
      const pagina = await documento.getPage(numero);
      const conteudo = await pagina.getTextContent();
      let texto = linhasTextoPDFIA(conteudo.items);
      if (!texto) {
        if (++digitalizadas > 8) throw Error('O PDF tem mais de 8 páginas digitalizadas. Separe o PDF em partes para usar OCR.');
        const escala = Math.min(2, 1800 / Math.max(pagina.view[2] - pagina.view[0], pagina.view[3] - pagina.view[1]));
        const viewport = pagina.getViewport({ scale: escala });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pagina.render({ canvas, viewport }).promise;
        texto = await reconhecer(canvas);
      }
      paginas.push('Página ' + numero + '\n' + texto);
      pagina.cleanup();
    }
    return paginas.join('\n\n');
  } finally {
    await Promise.allSettled([tarefaPDF?.destroy(), ocr?.terminate()]);
  }
}

function linhasTextoPDFIA(itens) {
  const linhas = new Map();
  for (const item of itens) {
    if (!item.str?.trim() || !item.transform) continue;
    const linha = Math.round(item.transform[5]);
    if (!linhas.has(linha)) linhas.set(linha, []);
    linhas.get(linha).push(item);
  }
  return [...linhas].sort(([a], [b]) => b - a)
    .map(([, partes]) => partes.sort((a, b) => a.transform[4] - b.transform[4]).map(item => item.str.trim()).join(' '))
    .join('\n');
}

function extrairLancamentosRelatorioIA(texto) {
  let secao = '';
  const propostas = [];
  for (const linha of texto.split('\n')) {
    if (/^(?:Outras entradas(?: \(além do salário\))?|Entradas avulsas|Receitas avulsas)$/i.test(linha)) secao = 'adicionar_entrada';
    else if (/^(?:Minhas despesas|Despesas|Despesas do mês)$/i.test(linha)) secao = 'adicionar_despesa';
    else if (/^(?:Total de extras|Total das despesas|Vendas cadastradas|Histórico mês a mês|Resumo por ano)/i.test(linha)) secao = '';
    if (!secao || /^Página \d+$/.test(linha)) continue;
    const campos = linha.match(/^(.+?)\s+R\$\s*((?:\d+|\d{1,3}(?:\.\d{3})+),\d{2})\s+(.+)$/);
    if (!campos) continue;
    const [, nome, numero, cauda] = campos;
    const valor = Number(numero.replaceAll('.', '').replace(',', '.'));
    let proposta;
    if (secao === 'adicionar_entrada') {
      const data = interpretarDataRelatorioIA(cauda);
      if (data === null) continue;
      proposta = prepararAcaoIA({ tipo: secao, nome, valor, data, recebido: false });
    } else {
      const detalhe = cauda.match(/^(PIX|Débito|Crédito|Dinheiro)\s+(\d{2}\/\d{2}\/\d{4}|-)\s+(\d{2}\/\d{2}\/\d{4}|-)\s+(Pago|Pendente)$/i);
      if (!detalhe) continue;
      const [, pagamento, venc, pag, status] = detalhe;
      const vencimento = interpretarDataRelatorioIA(venc);
      const dataPagamento = interpretarDataRelatorioIA(pag);
      if (vencimento === null || dataPagamento === null) continue;
      proposta = prepararAcaoIA({ tipo: secao, nome, valor, pagamento, vencimento, dataPagamento, status: /^pago$/i.test(status) ? 'Pago' : 'Pendente' });
    }
    if (proposta) propostas.push(proposta);
  }
  return propostas;
}

function mesRelatorioIA(texto) {
  const rotulo = normalizarRotuloIA(texto).replace(/\./g, '');
  const iso = rotulo.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (iso) return rotulo;
  const barras = rotulo.match(/^(0[1-9]|1[0-2])\/(\d{4})$/);
  if (barras) return barras[2] + '-' + barras[1];
  const nome = rotulo.match(/^([a-z]+)(?:\s+(?:de\s+)?|\/)(\d{4})$/);
  if (!nome || nome[1].length < 3) return '';
  const meses = ['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const indice = meses.findIndex(m => m.startsWith(nome[1]));
  return indice < 0 ? '' : nome[2] + '-' + String(indice + 1).padStart(2, '0');
}

function extrairResumoHistoricoIA(texto) {
  let emHistorico = false;
  const propostas = [];
  const encontrados = new Set();
  for (const linha of texto.split('\n')) {
    const rotulo = normalizarRotuloIA(linha);
    if (/^(historico mes a mes|historico mensal|historico financeiro)$/.test(rotulo)) emHistorico = true;
    else if (/^(total\b|resumo por ano|resumo do mes|minhas despesas|vendas cadastradas)/.test(rotulo)) emHistorico = false;
    if (!emHistorico) continue;
    const valores = [...linha.matchAll(/(-?)\s*R\$\s*(-?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{2})/g)];
    if (valores.length !== 4) continue;
    const mes = mesRelatorioIA(linha.slice(0, valores[0].index));
    if (!mes || encontrados.has(mes)) continue;
    const [rendaTotal, totalDespesas, saldoRestante, valorInvestido] = valores.map(m => numeroExtratoIA(m[1] + m[2]));
    if (![rendaTotal, totalDespesas, saldoRestante, valorInvestido].every(Number.isFinite) ||
        totalDespesas < 0 || Math.abs(rendaTotal - totalDespesas - saldoRestante) > .02) continue;
    encontrados.add(mes);
    const dados = { mes, rendaTotal, totalDespesas, saldoRestante, valorInvestido, origemResumo: 'relatorio' };
    propostas.push({
      acao: { tipo: 'recuperar_resumo_pdf', dados },
      descricao: `Recuperar totais de ${formatarMesReferencia(mes)} · Renda ${formatarMoeda(rendaTotal)} · Despesas ${formatarMoeda(totalDespesas)} · Saldo ${formatarMoeda(saldoRestante)} · Investido ${formatarMoeda(valorInvestido)}`
    });
  }
  return propostas;
}

function interpretarDataRelatorioIA(texto) {
  if (texto === '-') return '';
  const data = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!data) return null;
  const iso = data[3] + '-' + data[2] + '-' + data[1];
  return dataValidaIA(iso) ? iso : null;
}

function revisarLancamentosAnexoIA() {
  if (!propostasAnexoIA.length || iaPedido || haAcaoPendenteIA()) return;
  mostrarLoteIA(propostasAnexoIA, 'Revise os itens reconhecidos. Entradas sem comprovante ficam pendentes; resumos mensais vão para o Histórico.');
  limparAnexoIA();
  atualizarConversaIA('Revise as propostas antes de confirmar.');
}

function mostrarLoteIA(propostas, descricao) {
  iaMensagens = [...iaMensagens.slice(-18), { role: 'user', content: 'Revisar dados do arquivo.' }, {
    role: 'assistant', content: descricao, propostas, lote: true
  }];
}

function limparAnexoIA() {
  propostasAnexoIA = [];
  leituraAnexoIA?.abort();
  leituraAnexoIA = null;
  document.querySelectorAll('.ia-anexo').forEach(el => {
    el.hidden = true;
    el.querySelector('.ia-anexo-texto').value = '';
  });
}

function numeroExtratoIA(texto) {
  const valor = String(texto).trim().replace(/\s|R\$/gi, '');
  if (/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(valor)) {
    return Number(valor.replaceAll('.', '').replace(',', '.'));
  }
  return /^[+-]?\d+(?:\.\d{1,2})?$/.test(valor) ? Number(valor) : NaN;
}

function separarCSVIA(texto, delimitador) {
  const linhas = [];
  let linha = [], campo = '', entreAspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === '"') {
      if (entreAspas && texto[i + 1] === '"') { campo += '"'; i++; }
      else entreAspas = !entreAspas;
    } else if (!entreAspas && (c === delimitador || c === '\n' || c === '\r')) {
      linha.push(campo.trim());
      campo = '';
      if (c !== delimitador) {
        if (linha.some(Boolean)) linhas.push(linha);
        linha = [];
        if (c === '\r' && texto[i + 1] === '\n') i++;
      }
    } else campo += c;
  }
  if (entreAspas) throw Error('Há aspas sem fechamento no CSV.');
  linha.push(campo.trim());
  if (linha.some(Boolean)) linhas.push(linha);
  return linhas;
}

function normalizarRotuloIA(valor) {
  return String(valor).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function lerCSVExtratoIA(texto) {
  const limpo = texto.replace(/^\uFEFF/, '');
  const primeira = limpo.split(/\r?\n/, 1)[0];
  const delimitador = primeira.includes(';') ? ';' : primeira.includes('\t') ? '\t' : ',';
  const [cabecalho = [], ...linhas] = separarCSVIA(limpo, delimitador);
  const campos = cabecalho.map(normalizarRotuloIA);
  const data = campos.findIndex(c => ['data', 'date', 'data do lancamento', 'data do movimento'].includes(c));
  const nome = campos.findIndex(c => ['descricao', 'description', 'historico', 'lancamento', 'memo'].includes(c));
  const valor = campos.findIndex(c => ['valor', 'amount', 'valor (r$)', 'valor (brl)'].includes(c));
  if ([data, nome, valor].includes(-1)) throw Error('O CSV precisa ter as colunas Data, Descrição e Valor, com débitos negativos.');
  return linhas.map(linha => {
    if (linha.length !== campos.length) return null;
    const dia = linha[data];
    return { data: dataValidaIA(dia) ? dia : interpretarDataRelatorioIA(dia), nome: linha[nome], valor: numeroExtratoIA(linha[valor]) };
  });
}

function lerOFXExtratoIA(texto) {
  const campo = (bloco, nome) => bloco.match(new RegExp('<' + nome + '>\\s*([^<\\r\\n]+)', 'i'))?.[1].trim() || '';
  if ([...texto.matchAll(/<CURDEF>\s*([A-Z]{3})/gi)].some(m => m[1].toUpperCase() !== 'BRL')) throw Error('O extrato OFX deve estar em reais (BRL).');
  return [...texto.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map(([, bloco]) => {
    const d = campo(bloco, 'DTPOSTED').match(/^(\d{4})(\d{2})(\d{2})/);
    return {
      data: d ? d.slice(1).join('-') : null,
      nome: campo(bloco, 'MEMO') || campo(bloco, 'NAME'),
      valor: Number(campo(bloco, 'TRNAMT'))
    };
  });
}

function prepararExtratoIA(texto, ofx) {
  const linhas = ofx ? lerOFXExtratoIA(texto) : lerCSVExtratoIA(texto);
  if (!linhas.length || linhas.length > 100) throw Error('Use um extrato com 1 a 100 lançamentos por arquivo.');
  const mes = estado.mesReferencia || new Date().toISOString().slice(0, 7);
  const propostas = linhas.map((linha, indice) => {
    if (!linha?.nome || !linha.data || !dataValidaIA(linha.data) || !Number.isFinite(linha.valor) || linha.valor === 0) {
      throw Error('Confira descrição, data e valor do lançamento ' + (indice + 1) + '.');
    }
    if (!linha.data.startsWith(mes + '-')) throw Error('Use um extrato do mês de referência (' + mes + '). Arquive os períodos separadamente.');
    const { nome, data, valor } = linha;
    const proposta = prepararAcaoIA(valor > 0
      ? { tipo: 'adicionar_entrada', nome, valor, recebido: true, data, dataRecebimento: data }
      : { tipo: 'adicionar_despesa', nome, valor: -valor, pagamento: 'Extrato bancário', status: 'Pago', dataPagamento: data });
    proposta.mesExtrato = mes;
    return proposta;
  });
  return propostas;
}

function assinaturaLancamentoIA(acao) {
  return [normalizarRotuloIA(acao.nome), Math.round(acao.valor * 100)];
}

function candidatoDuplicadoIA(proposta, propostas) {
  const acao = proposta.acao;
  if (acao.tipo === 'recuperar_resumo_pdf') return estado.historico.some(h => h.mes === acao.dados.mes);
  const entrada = acao.tipo === 'adicionar_entrada';
  if (!entrada && acao.tipo !== 'adicionar_despesa') return false;
  const [nome, centavos] = assinaturaLancamentoIA(acao);
  const data = entrada ? acao.dataRecebimento || acao.data : acao.dataPagamento || acao.vencimento;
  function coincide(item) {
    const [outroNome, outroValor] = assinaturaLancamentoIA(item);
    const outraData = entrada ? item.dataRecebimento || item.data : item.dataPagamento || item.vencimento;
    return nome === outroNome && centavos === outroValor && (!data || !outraData || data === outraData);
  }
  return (entrada ? estado.entradas : estado.despesas).some(coincide) ||
    propostas.some(p => p !== proposta && !p.resultado && p.acao.tipo === acao.tipo && coincide(p.acao));
}

function prepararLoteIA(arquivo) {
  if (arquivo?.formato !== 'cofrinho-lancamentos' || arquivo.versao !== 1 ||
      !Array.isArray(arquivo.lancamentos) || !arquivo.lancamentos.length || arquivo.lancamentos.length > 30) {
    throw Error('Use um arquivo Cofrinho de lançamentos com 1 a 30 itens. Backups completos ficam em Ajustes.');
  }
  const propostas = arquivo.lancamentos.map(item => {
    if (!['adicionar_despesa', 'adicionar_entrada'].includes(item?.tipo)) return null;
    if (item.tipo === 'adicionar_entrada' && item.recebido !== undefined && typeof item.recebido !== 'boolean') return null;
    return prepararAcaoIA(item);
  });
  if (propostas.some(p => !p)) throw Error('Há lançamentos inválidos no arquivo. Nenhum item foi preparado.');
  return propostas;
}

async function anexarArquivoIA(campo) {
  const arquivo = campo.files?.[0];
  campo.value = '';
  if (!arquivo) return;
  if (iaPedido || haAcaoPendenteIA() || leituraAnexoIA) {
    mostrarToast('Conclua a operação em andamento antes de anexar outro arquivo.');
    return;
  }

  const json = /\.json$/i.test(arquivo.name);
  const pdf = /\.pdf$/i.test(arquivo.name);
  const csv = /\.csv$/i.test(arquivo.name);
  const ofx = /\.ofx$/i.test(arquivo.name);
  const imagem = /\.(png|jpe?g|webp)$/i.test(arquivo.name);
  if ((!json && !pdf && !imagem && !csv && !ofx) || !arquivo.size || arquivo.size > (json || csv || ofx ? 256 * 1024 : 20 * 1024 * 1024)) {
    mostrarToast('Use PDF ou imagem de até 20 MB, ou JSON, CSV e OFX de até 256 KB.');
    return;
  }
  limparAnexoIA();
  const controller = new AbortController();
  leituraAnexoIA = controller;
  document.querySelectorAll('.ia-chat-status').forEach(el => { el.textContent = 'Lendo arquivo neste dispositivo…'; });
  let status = '';
  try {
    if (json || csv || ofx) {
      const bytes = await arquivo.arrayBuffer();
      let texto = new TextDecoder().decode(bytes);
      if (texto.includes('\uFFFD') && !json) texto = new TextDecoder('windows-1252').decode(bytes);
      const propostas = json ? prepararLoteIA(JSON.parse(texto)) : prepararExtratoIA(texto, ofx);
      if (leituraAnexoIA !== controller) return;
      const descricao = `Lote de ${propostas.length} lançamentos. Confira cada proposta.`;
      mostrarLoteIA(propostas, descricao);
      status = 'Revise o lote antes de registrar.';
    } else {
      const texto = (await lerDocumentoIA(arquivo, pdf, controller.signal)).trim();
      if (leituraAnexoIA !== controller) return;
      if (!texto || (pdf && !texto.replace(/^Página \d+$/gm, '').trim())) throw Error('Não encontrei texto legível. Experimente uma imagem mais nítida.');
      document.querySelectorAll('.ia-anexo').forEach(el => {
        el.hidden = false;
        el.open = true;
        el.querySelector('.ia-anexo-titulo').textContent = arquivo.name;
        el.querySelector('.ia-anexo-texto').value = texto.slice(0, 100000);
      });
      const reconhecidas = pdf ? [...extrairLancamentosRelatorioIA(texto), ...extrairResumoHistoricoIA(texto)] : [];
      propostasAnexoIA = reconhecidas.length <= 30 ? reconhecidas : [];
      document.querySelectorAll('.ia-anexo-revisar').forEach(el => {
        el.hidden = !propostasAnexoIA.length;
        el.textContent = 'Revisar ' + propostasAnexoIA.length + ' itens reconhecidos';
      });
      if (reconhecidas.length > 30) status = 'Mais de 30 lançamentos reconhecidos. Separe o PDF em partes para revisar em lotes.';
      else if (texto.length > 100000) status = 'Prévia limitada aos primeiros 100 mil caracteres.';
      else status = 'Leitura concluída. Confira os valores na prévia.';
    }
  } catch (erro) {
    if (leituraAnexoIA !== controller) return;
    status = erro instanceof SyntaxError ? 'O arquivo JSON não é válido.' : 'Não consegui ler o arquivo. ' + erro.message;
  } finally {
    if (leituraAnexoIA === controller) {
      leituraAnexoIA = null;
      atualizarConversaIA(status);
    }
  }
}
