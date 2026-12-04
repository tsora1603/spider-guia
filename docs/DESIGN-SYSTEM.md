# Sistema visual

Regras para a interface ficar consistente entre telas, nos temas claro e escuro e em qualquer largura. `npm run design:check` confere as regras estáticas e o contraste dos tokens; dimensões, responsividade e teclado são conferidos nos testes de navegador.

## Regras gerais

- Use tokens de `src/styles/tokens.css`. Evite estilos inline, cores literais fora dos tokens e `!important`.
- Todo alvo de toque tem pelo menos 44 px; todo foco é visível; animações respeitam “menos movimento”.
- Confira cada mudança nos temas claro, escuro e automático e na fonte grande.
- Diferencie **Não**, **Sim** e **Pulei** por texto, nunca só por cor.

## Tipografia e ícones

- **Bangers** só na marca, no título de cada tela (`PageHeader`) e nos números da Hoje (capa da próxima leitura, “Em seguida” e quadrados da grade). Todos os outros títulos usam Inter/system-ui.
- Ícones vêm de `lucide-preact`, sempre pelo componente `Icon`. Favicon: `public/icon.png`.

## Cores

- **Vermelho (`.btn`)** só para a ação principal de cada bloco.
- **Ações secundárias** (Ler, Onde ler, links de destino, Mais informações, Pular, Modo Foco) usam contorno neutro com texto em `--link` ou `--text-muted`.
- **Item selecionado** (abas, botões segmentados) usa `--selection-surface` e `--selection-border`.
- **Verde, âmbar e vermelho de perigo** ficam reservados para status e ações destrutivas. Exemplo: o destino que contém a edição no “Onde ler” usa o verde de status.
- **Botão desativado** é neutro, nunca uma cor desbotada.

## Organização do CSS

Os estilos ficam em `src/styles/` e são carregados por `index.css` nesta ordem:

1. `tokens.css` (tokens e temas), `base.css`, `layout.css`, `components.css`, `dialogs.css`;
2. um arquivo por tela: `home.css`, `checklist.css`, `explore.css`, `help.css`, `settings.css`;
3. `overrides.css`;
4. `checklist-list.css` (lista da Checklist, painel e folha inferior) e `home-today.css` (herói, “Em seguida” e grade da Hoje).

Cada arquivo pode sobrepor os anteriores, então ponha cada regra no arquivo da área a que ela pertence. `overrides.css` reúne, agrupadas pela área de origem, as regras que precisam vencer um arquivo posterior com a mesma especificidade. Trate esse arquivo como lista de pendências: ao mexer numa delas, prefira resolver a sobreposição e levar a regra para a sua área.

## Componentes compartilhados

- **`PageHeader`** é o cabeçalho de todas as telas, inclusive a Hoje: título, descrição curta, `meta` (como o plano) e `aside` (como a busca). Todas as telas usam a mesma largura máxima, `--page-max`.
- **`.section-intro`** abre uma seção com texto simples, sem caixa, para o conteúdo começar logo.
- **`ListSearch`** e **`FilterDropdown`** concentram busca e filtros; preserve teclado, Escape e retorno de foco. `FilterDropdown` é usado nos Extras; a Checklist usa um grupo segmentado de botões com `aria-pressed` (Todas, Por ler, Lidas, Puladas, Essenciais).
- **`ScreenState`** mostra carregamento, vazio e erro sem apagar progresso.
- **`SpoilerText`** exibe qualquer texto que possa ter spoiler; veja [Manutenção](MANUTENCAO.md#spoilers).

## Diálogos

- Todo diálogo é um componente Preact montado em `App` (o `index.html` só tem `#root` e a região de avisos).
- Serviços abrem diálogos por canais em `src/ui/dialogs.ts`: `confirmAction()` devolve uma `Promise<boolean>`; `skipDialogUi` e `loginDialogUi` abrem a confirmação de pular uma leitura essencial e o login.
- Todo modal tem título acessível, prende e devolve o foco e cabe em telas pequenas.

## Padrões por tela

- **Navegação:** cinco destinos, com barra inferior no celular e lateral no desktop (a troca acontece em 900 px).
- **Checklist:** a lista mede a própria largura e expõe `data-layout`: `wide` (≥ 1080 px, com índice de fases), `split` (≥ 720 px) ou `stack`. Nos dois primeiros a ficha (`ReadingDetail`) fica num painel lateral; no `stack` ela abre numa folha inferior (`dialog.ck-sheet`), que fecha com Escape ou toque no fundo e devolve o foco à linha. Ações que abrem outro diálogo fecham a folha antes.
- **Fases da Checklist:** cada fase tem “Sobre esta fase” recolhido logo abaixo do cabeçalho fixo; a fase da Saga do Clone mostra um aviso que leva ao guia brasileiro.
- **Checklist e Modo Foco** usam o mesmo plano; cada leitura tem status próprio. “Onde ler” aparece na ficha da leitura; “Sem link” fica desabilitado.
- **Guia da Saga do Clone:** os passos ficam sempre abertos; só as HQs e os originais americanos são recolhíveis. Um passo sem destino não mostra o botão de links.
- **Onde ler (aba Links):** um cabeçalho diz qual leitura está aberta e o que procurar; os destinos que a contêm vêm primeiro, e os demais ficam em “Outros destinos deste conjunto”.
