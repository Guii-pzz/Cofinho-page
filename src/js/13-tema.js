/* Preferências de aparência e modo escuro. */
const propriedadesTema = {
  primary: '--cor-escolhida',
  primaryMid: '--cor-escolhida-viva',
  primaryDark: '--cor-escolhida-forte',
  primaryLight: '--cor-escolhida-suave',
  bg: '--fundo-escolhido',
  bgAccent: '--fundo-escolhido-acento',
  cardBg: '--cartao-escolhido',
  cardSolid: '--superficie-escolhida'
};

function lerTema() {
  try {
    return JSON.parse(localStorage.getItem('cofrinho_tema') || '{}') || {};
  } catch {
    return {};
  }
}

function aplicarTema(tema) {
  const estilo = document.documentElement.style;
  for (const [campo, propriedade] of Object.entries(propriedadesTema)) {
    const cor = tema[campo];
    if (typeof cor === 'string' && CSS.supports('color', cor)) estilo.setProperty(propriedade, cor);
    else estilo.removeProperty(propriedade);
  }

  for (const [seletor, campo] of [['.color-chip', 'primary'], ['.color-chip-bg', 'bg']]) {
    const opcoes = [...document.querySelectorAll(seletor)];
    const selecionada = opcoes.find(chip => chip.dataset[campo] === tema[campo]) || opcoes[0];
    for (const chip of opcoes) {
      chip.classList.toggle('active', chip === selecionada);
      chip.setAttribute('aria-pressed', String(chip === selecionada));
    }
  }
}

function inicializarColorPicker() {
  let tema = lerTema();
  // Preferências anteriores ao modo escuro guardavam a cor escura como fundo.
  if (/0f172a|1e293b/i.test(tema.bg || '')) {
    const { bg, bgAccent, cardBg, cardSolid, ...resto } = tema;
    tema = resto;
    localStorage.setItem('cofrinho_tema', JSON.stringify(tema));
    if (localStorage.getItem('cofrinho_dark_mode') === null) localStorage.setItem('cofrinho_dark_mode', '1');
  }
  aplicarTema(tema);

  for (const chip of document.querySelectorAll('.color-chip, .color-chip-bg')) {
    chip.addEventListener('click', () => {
      const campos = chip.classList.contains('color-chip')
        ? ['primary', 'primaryMid', 'primaryDark', 'primaryLight']
        : ['bg', 'bgAccent', 'cardBg', 'cardSolid'];
      for (const campo of campos) tema[campo] = chip.dataset[campo];
      localStorage.setItem('cofrinho_tema', JSON.stringify(tema));
      aplicarTema(tema);
      if (campos[0] === 'primary') atualizarDashboardImediato();
    });
  }
}

/* =========================================================
   MODO ESCURO
   ========================================================= */
function estaModoEscuro() {
  return document.body.classList.contains('dark-mode');
}

function atualizarUIModoEscuro(ativo) {
  const switchEl = document.getElementById('darkSwitch');
  if (switchEl) switchEl.setAttribute('aria-checked', String(ativo));
  const toggleBtn = document.getElementById('btnDarkToggle');
  if (toggleBtn) toggleBtn.setAttribute('aria-pressed', String(ativo));
}

function aplicarModoEscuroSalvo() {
  const ativo = localStorage.getItem('cofrinho_dark_mode') === '1';
  document.body.classList.toggle('dark-mode', ativo);
  atualizarUIModoEscuro(ativo);
}

function alternarModoEscuro() {
  const ativo = document.body.classList.toggle('dark-mode');
  localStorage.setItem('cofrinho_dark_mode', ativo ? '1' : '0');
  atualizarUIModoEscuro(ativo);
  mostrarToast(ativo ? 'Modo escuro ativado!' : 'Modo escuro desativado!', 'success');
  // Redesenha os gráficos para que grade e legendas usem as cores corretas do tema
  if (typeof atualizarDashboardImediato === 'function') atualizarDashboardImediato();
}

