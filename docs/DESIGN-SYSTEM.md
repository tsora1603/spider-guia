# Sistema visual

`src/design-system.css` define tokens e temas; `src/styles.css`, layouts. Use Bangers só na marca, no título de cada tela (`PageHeader`) e na próxima leitura da Hoje; todos os outros títulos usam Inter/system-ui. Ícones vêm de `lucide-preact` por meio de `Icon`. Favicon: `public/icon.png`.

- **Cores de ação:** vermelho (`.btn`) só para a ação principal de cada bloco. Ações secundárias (Ler, links de destino, Mais informações, Pular, Modo Foco) usam contorno neutro com texto em `--link` ou `--text-muted`. Item selecionado (abas, chips) usa `--selection-surface` e `--selection-border`. Verde, âmbar e vermelho de perigo ficam reservados para status e ações destrutivas. Botão desativado é neutro, nunca uma cor desbotada.

- Use tokens, foco visível, alvos de toque de pelo menos 44 px e movimento reduzido. Evite estilos inline, cores literais fora dos tokens e `!important`.
- `ListSearch` e `FilterDropdown` concentram busca e filtros; preserve teclado, Escape e retorno de foco.
- `PageHeader` é o cabeçalho de todas as telas, inclusive Hoje: título, descrição curta, `meta` (como o plano) e `aside` (como a busca). Todas as telas usam a mesma largura máxima, `--page-max`.
- Introduções de seção usam `.section-intro`, texto simples sem caixa, para o conteúdo começar logo.
- `ScreenState` apresenta carregamento, vazio e erro sem apagar progresso.
- Modais precisam de título acessível, foco contido/restaurado e conteúdo acessível em telas pequenas.
- Diferencie Não, Sim e Pulei por texto. Checklist e Foco usam o mesmo plano; cada leitura tem status próprio. Ler aparece no grupo; Sem link permanece desabilitado.
- A navegação tem cinco destinos, com barra inferior no celular e lateral no desktop. Confira temas claro/escuro/automático e escalas de fonte.

`npm run design:check` verifica regras estáticas e contraste dos tokens. Dimensões reais, responsividade e teclado são conferidos nos testes de navegador.
