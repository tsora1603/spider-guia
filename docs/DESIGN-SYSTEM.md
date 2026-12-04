# Sistema visual

Os estilos ficam em `src/styles/`, carregados por `index.css` nesta ordem: `tokens.css` (tokens e temas), `base.css`, `layout.css`, `components.css`, `dialogs.css`, um arquivo por tela (`home`, `checklist`, `explore`, `help`, `settings`) e `overrides.css`. Use Bangers só na marca, no título de cada tela (`PageHeader`) e na próxima leitura da Hoje; todos os outros títulos usam Inter/system-ui. Ícones vêm de `lucide-preact` por meio de `Icon`. Favicon: `public/icon.png`.

- **Cores de ação:** vermelho (`.btn`) só para a ação principal de cada bloco. Ações secundárias (Ler, links de destino, Mais informações, Pular, Modo Foco) usam contorno neutro com texto em `--link` ou `--text-muted`. Item selecionado (abas, chips) usa `--selection-surface` e `--selection-border`. Verde, âmbar e vermelho de perigo ficam reservados para status e ações destrutivas. Botão desativado é neutro, nunca uma cor desbotada.

- **Onde pôr cada regra:** na área a que ela pertence. Cada arquivo pode sobrepor os anteriores, então uma regra de tela vence a de componente com a mesma especificidade. `overrides.css` reúne, agrupadas pela área de origem, as regras que precisam vencer uma regra de arquivo posterior com a mesma especificidade. Trate esse arquivo como lista de pendências: ao mexer numa delas, prefira resolver a sobreposição (remover a declaração vencida ou dar à regra um seletor próprio) e levá-la para a sua área.
- Use tokens, foco visível, alvos de toque de pelo menos 44 px e movimento reduzido. Evite estilos inline, cores literais fora dos tokens e `!important`.
- `ListSearch` e `FilterDropdown` concentram busca e filtros; preserve teclado, Escape e retorno de foco.
- `PageHeader` é o cabeçalho de todas as telas, inclusive Hoje: título, descrição curta, `meta` (como o plano) e `aside` (como a busca). Todas as telas usam a mesma largura máxima, `--page-max`.
- Introduções de seção usam `.section-intro`, texto simples sem caixa, para o conteúdo começar logo.
- `ScreenState` apresenta carregamento, vazio e erro sem apagar progresso.
- Modais precisam de título acessível, foco contido/restaurado e conteúdo acessível em telas pequenas.
- Todo diálogo é um componente Preact montado em `App` (o `index.html` só tem `#root` e a região de avisos). Serviços abrem diálogos por canais em `src/ui/dialogs.ts`: `confirmAction()` devolve uma `Promise<boolean>`; `skipDialogUi` e `loginDialogUi` abrem a confirmação de pular essencial e o login.
- Diferencie Não, Sim e Pulei por texto. Checklist e Foco usam o mesmo plano; cada leitura tem status próprio. Ler aparece no grupo; Sem link permanece desabilitado.
- A navegação tem cinco destinos, com barra inferior no celular e lateral no desktop. Confira temas claro/escuro/automático e escalas de fonte.

`npm run design:check` verifica regras estáticas e contraste dos tokens. Dimensões reais, responsividade e teclado são conferidos nos testes de navegador.
