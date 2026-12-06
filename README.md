# 🐷 Cofrinho — Simulador Financeiro Pessoal

Aplicação web para organização financeira pessoal: controle de renda e despesas, simulação de investimentos, metas com aportes, histórico mensal, relatórios em PDF e um assistente de IA. **100% client-side** — roda inteiramente no navegador, sem backend, sem build step, com persistência via `localStorage`.

🔗 **Deploy:** GitHub Pages
👤 **Autor:** Guilherme da Paz — [guilhermepaz183@gmail.com](mailto:guilhermepaz183@gmail.com) · [linkedin.com/in/guilhermedpaz](https://www.linkedin.com/in/guilhermedpaz/)

---

## 🗺️ Arquitetura da aplicação

```
                         COFRINHO
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
          ▼                 ▼                 ▼
      Finanças            Metas           Simulador
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │
                            ▼
                       Dashboard
                            │
              ┌─────────────┴─────────────┐
              │                           │
              ▼                           ▼
        Relatórios PDF               Assistente IA
                                          │
                              ┌───────────┴───────────┐
                              │                       │
                              ▼                       ▼
                           Gemini                   Groq
                              │                       │
                              │            ┌──────────┼──────────┐
                              │            ▼          ▼          ▼
                              │         Llama      Llama     Mixtral
                              │        3.3 70B     3.1 8B    8x7B
                              │
                              ▼
                       Processamento
                       de linguagem
```

Os módulos **Finanças**, **Metas** e **Simulador** alimentam os dados centrais do app, consolidados no **Dashboard**. A partir dele é possível gerar **Relatórios em PDF** ou conversar com o **Assistente IA**, que se conecta a um provedor externo (Gemini ou Groq) escolhido pelo usuário para processar linguagem natural sobre a própria situação financeira.

> ⚠️ **Nota:** o módulo de IA depende de chave de API própria do usuário (Gemini ou Groq) configurada na aba **Configurações**. Está em andamento a substituição desse módulo por uma alternativa 100% offline/open-source, eliminando a dependência de APIs externas.

---

## ✨ Funcionalidades

### 📊 Dashboard
- Cards de projeção de patrimônio
- Gráficos (linha e rosca) com Chart.js, com cores adaptadas ao tema (claro/escuro)
- Banner de saúde financeira e barra de comprometimento da renda

### 💰 Finanças
- Cadastro de salário, entradas extras e despesas
- Máscara de valores monetários e status de pagamento (Pago/Pendente)
- Log automático de atividades

### 🌱 Simulador de Investimento
- Slider de percentual do saldo a investir
- Projeção de juros compostos com "valor já investido"

### 🎯 Metas
- Indicadores de progresso em anel (SVG)
- Histórico de aportes por meta, edição e exclusão de movimentações
- Marcação de metas prioritárias

### 🕓 Histórico
- Arquivamento de meses (snapshot financeiro completo)
- Visão mensal e anual consolidada

### 📄 Relatórios em PDF
- Geração de relatório completo (retrato ou paisagem) com jsPDF
- Cards de resumo, banner de saúde financeira, tabelas de entradas/despesas e histórico

### 🤖 Assistente IA (Cofrinho IA)
- Suporte a Groq (Llama 3.3 70B, Llama 3.1 8B, Mixtral 8x7B) e Gemini (2.0 Flash, 1.5 Flash)
- Configuração de chave de API própria do usuário
- Painel flutuante acessível em qualquer aba

### 🌗 Modo Escuro
- Alternância no cabeçalho ou em Configurações, com persistência da preferência
- Aplicado antes da renderização para evitar "flash" de tela clara

### ⚙️ Outros
- Modo demonstração com backup e restauração dos dados reais
- Layout responsivo (mobile-first, abas em ícone abaixo de 460px)
- Tour guiado interativo pela interface
- Link direto para envio de sugestões e melhorias (Config → Dados e ações)

---

## 🛠️ Stack técnica

| Camada | Tecnologia |
|---|---|
| Estrutura | HTML5 |
| Estilo | CSS3 (variáveis nativas, sem framework, modularizado em `src/css`) |
| Lógica | JavaScript puro (vanilla, sem build step, modularizado em `src/js`) |
| Gráficos | [Chart.js](https://www.chartjs.org/) |
| PDF | [jsPDF](https://github.com/parallax/jsPDF) + jsPDF-AutoTable |
| Ícones | [Font Awesome](https://fontawesome.com/) |
| Tipografia | Plus Jakarta Sans |
| Persistência | `localStorage` (sem backend, sem banco de dados) |

## 📁 Estrutura do projeto

```
├── index.html                    # Marcação das páginas, modais e carregamento dos módulos
├── README.md
└── src/
    ├── css/
    │   ├── 01-base.css           # Variáveis de tema (:root), reset, body/.app
    │   ├── 02-layout.css         # Header, navegação por abas, rodapé
    │   ├── 03-componentes.css    # Formulários, botões, tooltips, estados de carregamento
    │   ├── 04-dashboard.css      # Indicadores, alerta de saúde, hero cards, atividade recente
    │   ├── 05-financas.css       # Salário, despesas, entradas, resumo financeiro
    │   ├── 06-simulador.css      # Slider e resultados do simulador
    │   ├── 07-metas.css          # Cards, anéis de progresso e timeline de metas
    │   ├── 08-historico.css      # Grade e cards do histórico mensal/anual
    │   ├── 09-ia.css             # Chat da IA e painel flutuante
    │   ├── 10-config.css         # Itens de configuração e seletor de cores
    │   ├── 11-modals.css         # Toast e modais genéricos
    │   ├── 12-tour.css           # Tour guiado de boas-vindas
    │   ├── 13-responsive.css     # Media queries
    │   └── 14-dark-mode.css      # Sobrescritas do modo escuro
    └── js/
        ├── 01-estado-core.js         # Estado global, toasts, modal de confirmação, localStorage
        ├── 02-modo-demo.js           # Modo demonstração
        ├── 03-historico.js           # Histórico mensal/anual e log de atividades
        ├── 04-financas.js            # CRUD de salário, despesas e entradas
        ├── 05-resumo-simulador.js    # Saúde financeira, resumo e simulador de investimento
        ├── 06-pdf-export.js          # Geração do relatório em PDF
        ├── 07-navegacao-ui.js        # Abas, máscara monetária, feedback visual
        ├── 08-metas.js               # CRUD de metas financeiras
        ├── 09-dashboard-graficos.js  # Projeção de patrimônio e gráficos (Chart.js)
        ├── 10-tour.js                # Tour guiado
        ├── 11-ia-assistente.js       # Chat com IA (Groq/Gemini) e execução de ações
        ├── 12-ia-flutuante.js        # Painel flutuante da IA
        ├── 13-tema.js                # Personalização de cores e modo escuro
        └── 14-main-init.js           # Inicialização do app (DOMContentLoaded)
```

Os arquivos são carregados diretamente pelo `index.html` via `<link>`/`<script>`, em ordem, sem necessidade de bundler, transpilador ou processo de build — basta manter a estrutura de pastas intacta.

## 🚀 Como rodar localmente

Não há dependências ou processo de build. Basta abrir o `index.html` em um navegador, ou servir a pasta com qualquer servidor estático:

```bash
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

## 🔒 Privacidade

Todos os dados financeiros ficam salvos apenas no `localStorage` do navegador do usuário. Nada é enviado a servidores próprios — a única comunicação externa ocorre, opcionalmente, com o provedor de IA escolhido (Gemini ou Groq), usando a chave de API fornecida pelo próprio usuário.

## 📄 Licença

Projeto pessoal desenvolvido por **Guilherme da Paz**.

## Atualizações de UX e recebimentos

- Vendas agora aceitam modalidades à vista e parcelada.
- Entradas avulsas e vendas podem ficar pendentes; somente valores com recebimento confirmado entram na renda do mês e no saldo disponível.
- Cada confirmação de venda parcelada registra uma parcela recebida com data e valor.
- Formulários de novas entradas e vendas ficam recolhidos até o usuário solicitar o cadastro.
- Simulador e Metas foram reunidos na aba Planejamento.
- O avanço mensal das vendas considera as parcelas efetivamente recebidas no mês arquivado.
- Registros antigos de outras entradas são preservados como recebidos; vendas antigas passam a exigir confirmação dos recebimentos.


## Liquid Edition
Camada visual experimental em `src/css/16-liquid.css`, carregada após os estilos originais. Navegação inferior flutuante no celular, superfícies translúcidas, hierarquia de patrimônio e temas claro/escuro. Nenhuma alteração nos scripts ou no armazenamento. Para voltar ao visual anterior, remova o link desse CSS e o selo Liquid Edition do HTML.

## Premium layout
Nova hierarquia visual, patrimônio em destaque e paleta verde. Na primeira abertura, preferências antigas de cor são copiadas para cofrinho_tema_anterior_premium e redefinidas; dados financeiros não são alterados.


### Migração e assistente local

- Em **Ajustes → Dados e ações**, baixe o backup JSON no computador de origem. No destino, abra **Restaurar backup** e confira a prévia. A confirmação substitui os dados financeiros locais. O backup não inclui chaves de API.
- Em **IA → Anexar arquivo**, leia PDF, PNG, JPEG ou WebP no navegador. A primeira leitura depende do download das bibliotecas e dos dados de idioma. PDF de texto usa a camada de texto. Imagens e páginas sem texto usam OCR. O texto fica em uma prévia separada e não é enviado ao provedor. Tabelas reconhecidas de entradas e despesas podem virar propostas em lote. Uma entrada sem status comprovado requer confirmação posterior. Vendas e meses arquivados são preservados no backup completo.
- No modo local, experimente `despesa Mercado R$ 87,50`, `entrada Freelance R$ 250,00 pendente` ou `entrada Bônus R$ 100,00 recebido`. A entrada fica pendente quando o status é omitido. Confirme a proposta no chat.
- Em **Ajustes**, GPT e Claude usam chaves de API da própria conta. Selecione o modelo, teste a conexão e conecte o provedor. As chaves novas ficam na sessão da aba. Provedores conectados recebem o contexto financeiro ao conversar.

#### Preparar lançamentos com Codex

Peça ao Codex para gerar o JSON abaixo a partir dos registros que você autorizou. Anexe o arquivo ao chat e revise os cartões antes de confirmar. Use até 30 itens por arquivo, valores numéricos em reais e `recebido: true` somente quando houver confirmação. Use datas YYYY-MM-DD nos campos opcionais `data` (entrada), `dataRecebimento` (entrada recebida), `vencimento` e `dataPagamento` (despesa paga).

```json
{
  "formato": "cofrinho-lancamentos",
  "versao": 1,
  "lancamentos": [
    { "tipo": "adicionar_despesa", "nome": "Mercado", "valor": 87.5, "pagamento": "PIX" },
    { "tipo": "adicionar_entrada", "nome": "Freelance", "valor": 250, "recebido": false }
  ]
}
```

### Extratos, revisão e recuperação

- Anexe **CSV** com Data, Descrição e Valor (débitos negativos), ou **OFX em BRL**, em **IA → Anexar arquivo**. Use até 100 itens do mês de referência.
- Nos cartões, **Editar lançamento** atualiza a prévia. Possíveis duplicidades exigem revisão individual. A confirmação em lote pula os itens sinalizados.
- Relatórios antigos com tabelas reconhecidas permitem revisar entradas, despesas e totais mensais. Os resumos importados ficam identificados no histórico. Meses já arquivados são preservados.
- **Desfazer restauração**, em Ajustes, recupera a cópia local anterior ao último backup restaurado. A página também mostra a data do último download e lembra de atualizar o backup após 30 dias.
- Execute `node tests/fluxos.mjs` para verificar os fluxos críticos. O teste não usa npm, rede ou dados do navegador.
