/* =========================================================
   11-ia-assistente.js
   Assistente de IA do Cofrinho: contexto financeiro, chat com Groq/Gemini e execução de ações solicitadas pelo usuário (ex.: adicionar aporte a uma meta).
   ========================================================= */

/* =========================================================
   IA DO COFRINHO (Suporte Groq e Gemini)
   ========================================================= */
let iaMensagens = [];

const modelosBaseIA = {groq:['llama-3.3-70b-versatile','llama-3.1-8b-instant'],gemini:['gemini-2.5-flash','gemini-2.5-pro']};
let iaOcupada=false;
function preencherModelosIA(modelos, selecionado) { const el=document.getElementById('configModelo'); el.replaceChildren(); for(const m of [...new Set(modelos)]) {const o=document.createElement('option');o.value=m;o.textContent=m;el.append(o);} if(modelos.includes(selecionado)) el.value=selecionado; }
function atualizarUIProvedor() { const prov=document.getElementById('configProvedor').value; const groq=prov==='groq'; document.getElementById('iaKeyLabel').textContent=groq?'Chave Groq':'Chave Gemini'; document.getElementById('iaKeyFieldLabel').textContent='Chave da API'; document.getElementById('iaKeyDesc').textContent=groq?'console.groq.com/keys — limites e custos variam.':'aistudio.google.com/app/apikey — limites e custos variam.'; const salvo=localStorage.getItem('cofrinho_provedor_ia')===prov?localStorage.getItem('cofrinho_modelo'):null; preencherModelosIA([...modelosBaseIA[prov],...(salvo?[salvo]:[])],salvo); document.getElementById('iaStatusConexao').textContent='Atualize a lista para consultar os modelos ativos na sua conta.'; }
async function requisicaoIA(url, options={}) { const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),45000);try {const r=await fetch(url,{...options,signal:controller.signal});const d=await r.json();if(!r.ok) throw Error(d.error?.message||'HTTP '+r.status);return d;}finally{clearTimeout(timer);} }
async function carregarModelosIA(){const prov=document.getElementById('configProvedor').value,key=document.getElementById('configApiKey').value.trim(),status=document.getElementById('iaStatusConexao'); if(!key){status.textContent='Informe a chave primeiro.';return;} try{let modelos=[];if(prov==='groq'){const d=await requisicaoIA('https://api.groq.com/openai/v1/models',{headers:{Authorization:'Bearer '+key}});modelos=d.data.filter(m=>m.active!==false&&!/whisper|tts|guard|embed|moderation|orpheus/i.test(m.id)).map(m=>m.id);}else{let token='';do{const d=await requisicaoIA('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''),{headers:{'x-goog-api-key':key}});modelos.push(...(d.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')&&!/image|audio|tts|robotics|embedding|veo/i.test(m.name)).map(m=>m.name.replace(/^models\//,'')));token=d.nextPageToken||'';}while(token);} if(document.getElementById('configProvedor').value!==prov)return;if(!modelos.length)throw Error('Nenhum modelo de texto encontrado');preencherModelosIA(modelos,document.getElementById('configModelo').value);status.textContent=modelos.length+' modelos encontrados. Teste o selecionado antes de salvar.';}catch(e){status.textContent='Falha ao listar: '+e.message;}}
async function testarConexaoIA(){const status=document.getElementById('iaStatusConexao');try{const resposta=await consultarModeloIA(document.getElementById('configProvedor').value,document.getElementById('configApiKey').value.trim(),document.getElementById('configModelo').value,'Responda brevemente em português.',[{role:'user',content:'Diga OK.'}]);status.textContent='Conexão funcionando: '+resposta.slice(0,100);}catch(e){status.textContent='Falha no teste: '+e.message;}}
async function consultarModeloIA(prov,key,modelo,system,mensagens){if(!key||!modelo)throw Error('Informe chave e modelo.');let d;if(prov==='groq'){d=await requisicaoIA('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model:modelo,messages:[{role:'system',content:system},...mensagens],max_completion_tokens:4096})});return d.choices?.[0]?.message?.content||(()=>{throw Error('Modelo não retornou texto');})();}d=await requisicaoIA('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(modelo)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({system_instruction:{parts:[{text:system}]},contents:mensagens.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:4096}})});const t=d.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');if(!t)throw Error('Modelo não retornou texto: '+(d.candidates?.[0]?.finishReason||'sem resposta'));return t;}

function salvarConfigIA() {
  const chave = document.getElementById('configApiKey').value.trim();
  const provedor = document.getElementById('configProvedor').value;
  const modelo = document.getElementById('configModelo').value;
  if (!chave) {
    mostrarToast('Insira uma chave de API antes de salvar.');
    return;
  }
  localStorage.setItem('cofrinho_provedor_ia', provedor);
  localStorage.setItem('cofrinho_apiKey', chave);
  localStorage.setItem('cofrinho_modelo', modelo);
  mostrarToast('Configurações da IA salvas!', 'success');
  inicializarIA();
}

function inicializarIA() {
  const chave = localStorage.getItem('cofrinho_apiKey');
  const provedor = localStorage.getItem('cofrinho_provedor_ia') || 'groq';
  const modelo = localStorage.getItem('cofrinho_modelo') || 'llama-3.3-70b-versatile';

  const keyInput = document.getElementById('configApiKey');
  const provSelect = document.getElementById('configProvedor');
  const modelSelect = document.getElementById('configModelo');

  if (provSelect) provSelect.value = provedor;
  atualizarUIProvedor(); 
  if (keyInput) keyInput.value = chave || '';
  if (modelSelect) modelSelect.value = modelo;

  const noKey = document.getElementById('iaNoKey');
  const chatContainer = document.getElementById('iaChatContainer');
  const inputRow = document.getElementById('iaInputRow');

  if (noKey && chatContainer && inputRow) {
    noKey.classList.add('hidden');
    chatContainer.style.display = '';
    inputRow.style.display = '';
    document.querySelectorAll('.intelligence-mode').forEach(el => el.textContent = chave ? 'IA conectada · dados enviados ao provedor ao conversar' : 'Inteligência local · sem API · somente consultas');
  }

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
5. Sempre escreva também uma frase curta e natural confirmando o que você vai fazer, fora da tag. As tags são processadas pelo sistema e removidas antes de exibir a mensagem, então nunca refira-se a elas ou explique o formato JSON ao usuário.
6. Nunca use a tag de ação apenas para responder perguntas ou fazer simulações — use somente quando o usuário realmente pedir para alterar/adicionar/atualizar algo.`;
}

/* =========================================================
   IA — EXECUÇÃO DE AÇÕES (ALTERAÇÃO DE DADOS PELO CHAT)
   ========================================================= */
function normalizarTextoBusca(txt) {
  return (txt || '').toString()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim();
}

function encontrarMetaPorNome(nomeBusca) {
  if (!nomeBusca) return null;
  const alvo = normalizarTextoBusca(nomeBusca);
  let meta = estado.metas.find(m => normalizarTextoBusca(m.nome) === alvo);
  if (meta) return meta;
  meta = estado.metas.find(m => {
    const n = normalizarTextoBusca(m.nome);
    return n.includes(alvo) || alvo.includes(n);
  });
  return meta || null;
}

function listaNomesMetas() {
  return estado.metas.length ? estado.metas.map(m => `"${m.nome}"`).join(', ') : '(nenhuma meta cadastrada)';
}

function executarAcaoIA(acao) {
  try {
    const tipo = (acao && acao.tipo || '').toString();

    switch (tipo) {
      case 'aportar_meta': {
        const meta = encontrarMetaPorNome(acao.meta);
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
          dataPagamento: '',
          status: acao.status === 'Pago' ? 'Pago' : 'Pendente', recorrencia:'unica', totalMeses:1, mesAtual:1
        });
        registrarAtividade('valor', `Despesa "${nome}" adicionada via IA`, valor);
        return { ok: true, mensagem: `Adicionei a despesa "${nome}" de ${formatarMoeda(valor)}.` };
      }

      case 'adicionar_entrada': {
        const nome = (acao.nome || '').toString().trim();
        const valor = Number(acao.valor);
        if (!nome || !Number.isFinite(valor) || valor <= 0) return { ok: false, mensagem: 'Dados inválidos para adicionar a entrada.' };
        estado.entradas.push({ id: gerarId(), nome, valor, data: acao.data || '', recebido: acao.recebido === true, dataRecebimento: acao.recebido === true ? new Date().toISOString().slice(0,10) : '' });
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

function processarAcoesIA(texto) {
  const regex = /\[\[ACAO\]\]([\s\S]*?)\[\[\/ACAO\]\]/g;
  const resultados = [];
  let match;
  let houveAcao = false;

  while ((match = regex.exec(texto)) !== null) {
    houveAcao = true;
    let acaoObj = null;
    try {
      acaoObj = JSON.parse(match[1].trim());
    } catch (e) {
      resultados.push({ ok: false, mensagem: 'Não consegui interpretar uma das alterações solicitadas.' });
      continue;
    }
    const lista = Array.isArray(acaoObj) ? acaoObj : [acaoObj];
    lista.forEach(a => { if(window.confirm('Autorizar alteração financeira?\n'+JSON.stringify(a,null,2))) resultados.push(executarAcaoIA(a)); else resultados.push({ok:false,mensagem:'Alteração cancelada.'}); });
  }

  const textoLimpo = texto.replace(regex, '').replace(/\n{3,}/g, '\n\n').trim();

  if (houveAcao) {
    salvarDados();
    if (typeof calcularResumo === 'function') calcularResumo();
    if (typeof renderizarMetas === 'function') renderizarMetas();
    if (typeof renderizarDespesas === 'function') renderizarDespesas();
    if (typeof renderizarEntradas === 'function') renderizarEntradas();
    if (typeof renderizarAtividades === 'function') renderizarAtividades();
    if (typeof atualizarDashboard === 'function') atualizarDashboard();

    const inputValor = document.getElementById('inputValorInvestidoAtual');
    if (inputValor) inputValor.value = estado.valorInvestidoAtual > 0 ? formatarMoeda(estado.valorInvestidoAtual) : '';
    const displayInvestido = document.getElementById('valorInvestidoAtualDisplay');
    if (displayInvestido) displayInvestido.textContent = formatarMoeda(estado.valorInvestidoAtual);
  }

  return { textoLimpo, resultados, houveAcao };
}

/* Mapa de elementos por "origem" do chat: aba normal (tab) ou widget flutuante (float) */
function elementosChatIA(origem) {
  if (origem === 'float') {
    return {
      input: document.getElementById('iaFloatInput'),
      sendBtn: document.getElementById('iaFloatSendBtn'),
      welcome: document.getElementById('iaFloatWelcome'),
      messagesEl: document.getElementById('iaFloatMessages'),
      chatContainer: document.getElementById('iaFloatChatContainer')
    };
  }
  return {
    input: document.getElementById('iaInput'),
    sendBtn: document.getElementById('iaSendBtn'),
    welcome: document.getElementById('iaWelcome'),
    messagesEl: document.getElementById('iaMessages'),
    chatContainer: document.getElementById('iaChatContainer')
  };
}

async function enviarMensagemIA(origem = 'tab') {
  const chave = localStorage.getItem('cofrinho_apiKey');
  const provedor = localStorage.getItem('cofrinho_provedor_ia') || 'groq';
  const modelo = localStorage.getItem('cofrinho_modelo') || 'llama-3.3-70b-versatile';

  const { input, sendBtn, welcome } = elementosChatIA(origem);
  if (!input) return;
  if (iaOcupada) return;
  const texto = input.value.trim();
  if (!texto) return;
  iaOcupada=true;

  if (welcome) welcome.style.display = 'none';
  const outroWelcome = elementosChatIA(origem === 'float' ? 'tab' : 'float').welcome;
  if (outroWelcome) outroWelcome.style.display = 'none';

  iaMensagens.push({ role: 'user', content: texto });
  renderizarMensagensIA();
  input.value = '';
  input.style.height = 'auto';

  mostrarDigitandoIA();
  scrollIAChat();
  document.querySelectorAll('#iaSendBtn, #iaFloatSendBtn').forEach(b => b.disabled = true);

  try {
    const systemPrompt = construirContextoFinanceiro();
    let conteudoResposta = '';

    conteudoResposta = chave ? await consultarModeloIA(provedor,chave,modelo,systemPrompt,iaMensagens) : respostaInteligenciaLocal(texto);

    // Processa possíveis ações (alteração de dados) embutidas na resposta da IA
    const { textoLimpo, resultados, houveAcao } = (chave ? processarAcoesIA(conteudoResposta) : {textoLimpo:conteudoResposta,resultados:[],houveAcao:false});
    let conteudoFinal = textoLimpo || 'Resultado da solicitação:';

    if (houveAcao && resultados.length) {
      const linhas = resultados.map(r => `${r.ok ? '✅' : '⚠️'} ${r.mensagem}`);
      conteudoFinal += `\n\n${linhas.join('\n')}`;
      mostrarToast(resultados.every(r => r.ok) ? 'Dados atualizados pela IA!' : 'A IA atualizou alguns dados — veja os detalhes na conversa.', resultados.every(r => r.ok) ? 'success' : 'error');
    }

    iaMensagens.push({ role: 'assistant', content: conteudoFinal });
    if (iaMensagens.length > 20) iaMensagens = iaMensagens.slice(iaMensagens.length - 20);

  } catch (err) {
    console.error('Erro IA:', err);
    iaMensagens.pop();
    input.value=texto;
    iaMensagens.push({ role: 'assistant', content: `❌ Erro ao conectar com a IA: ${err.message}` });
  } finally {
    iaOcupada=false;
    removerDigitandoIA();
    document.querySelectorAll('#iaSendBtn, #iaFloatSendBtn').forEach(b => b.disabled = false);
    renderizarMensagensIA();
    scrollIAChat();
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

function removerDigitandoIA() {
  document.querySelectorAll('.ia-typing-msg').forEach(t => t.remove());
}

function renderizarMensagensIA() {
  const html = iaMensagens.map(m => {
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

  document.querySelectorAll('#iaMessages, #iaFloatMessages').forEach(el => { el.innerHTML = html; });

  if (iaMensagens.length) {
    document.querySelectorAll('#iaWelcome, #iaFloatWelcome').forEach(w => { if (w) w.style.display = 'none'; });
  }
}

function scrollIAChat() {
  document.querySelectorAll('#iaChatContainer, #iaFloatChatContainer').forEach(c => {
    if (c) c.scrollTop = c.scrollHeight;
  });
}

function usarSugestao(texto, origem = 'tab') {
  const { input } = elementosChatIA(origem);
  if (input) {
    input.value = texto;
    input.focus();
    enviarMensagemIA(origem);
  }
}


function desconectarIA(){localStorage.removeItem("cofrinho_apiKey");iaMensagens=[];inicializarIA();renderizarMensagensIA();mostrarToast("Inteligência local ativada.","success");}
