/* =========================================================
   12-ia-flutuante.js
   Painel flutuante da IA, acessível a partir de qualquer aba do app.
   ========================================================= */

/* =========================================================
   IA FLUTUANTE — SUPORTE RÁPIDO EM QUALQUER TELA
   ========================================================= */
function abrirIAFlutuante() {
  const painel = document.getElementById('iaFloatPanel');
  const btn = document.getElementById('iaFloatBtn');
  if (!painel) return;
  painel.classList.remove('hidden');
  if (btn) btn.classList.add('hidden');
  atualizarEstadoIAFlutuante();
  renderizarMensagensIA();
  scrollIAChat();
  const input = document.getElementById('iaFloatInput');
  if (input) setTimeout(() => input.focus(), 150);
}

function fecharIAFlutuante() {
  const painel = document.getElementById('iaFloatPanel');
  const btn = document.getElementById('iaFloatBtn');
  if (painel) painel.classList.add('hidden');
  if (btn) btn.classList.remove('hidden');
}

function atualizarEstadoIAFlutuante() {
  const chave = localStorage.getItem('cofrinho_apiKey');
  const noKey = document.getElementById('iaFloatNoKey');
  const chatContainer = document.getElementById('iaFloatChatContainer');
  const inputRow = document.getElementById('iaFloatInputRow');
  if (!noKey || !chatContainer || !inputRow) return;

  noKey.classList.add('hidden');
  chatContainer.style.display = '';
  inputRow.style.display = '';
}

function irParaConfigViaFlutuante() {
  fecharIAFlutuante();
  mudarAba('config');
}


const viewportChatIA = window.visualViewport;
if (viewportChatIA) {
  const ajustarViewportChatIA = () => {
    const painel = document.getElementById('iaFloatPanel');
    const inset = Math.max(0, window.innerHeight - viewportChatIA.height - viewportChatIA.offsetTop);
    painel.style.setProperty('--ia-keyboard-inset', inset + 'px');
    painel.style.setProperty('--ia-viewport-height', viewportChatIA.height + 'px');
    const campo = document.getElementById('iaInput');
    if (inset > 0 && document.activeElement === campo) campo.scrollIntoView({ block: 'nearest' });
  };
  viewportChatIA.addEventListener('resize', ajustarViewportChatIA);
  viewportChatIA.addEventListener('scroll', ajustarViewportChatIA);
}
