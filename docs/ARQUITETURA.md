# Arquitetura e dados

Site estático em **Vite + TypeScript estrito + Preact**, publicado pelo GitHub Pages. O caminho dos dados é sempre o mesmo:

1. `data/src/` guarda a fonte editorial (catálogo, Extras, Saga do Clone, links, Ajuda).
2. `npm run data:build` valida as fontes e gera `data.js`, índices e chunks em `src/data/`. Os arquivos gerados não são editáveis.
3. `npm run build` produz `dist/`, que é o que vai para o ar.

## Telas e rotas

O site tem cinco destinos na navegação. As rotas usam `#`, então funcionam em qualquer subpasta.

| Tela                     | Rota                                                                | Código principal                                    |
| ------------------------ | ------------------------------------------------------------------- | --------------------------------------------------- |
| Hoje                     | `#hoje`                                                             | `src/views/HomeView.tsx`                            |
| Checklist                | `#checklist`, `#checklist/hq/:id`                                   | `src/components/Checklist.tsx`, `ReadingDetail.tsx` |
| Explorar · Extras        | `#explorar/extras` (`#explorar` abre aqui)                          | `src/views/ReadingView.tsx` (`ExtrasView`)          |
| Explorar · Saga do Clone | `#explorar/clone`                                                   | `src/views/ReadingView.tsx` (`CloneView`)           |
| Explorar · Links         | `#explorar/links`                                                   | `src/views/LinksView.tsx`                           |
| Ajuda                    | `#ajuda`, `#ajuda/glossario`, `#ajuda/fontes`, `#ajuda/metodologia` | `src/views/HelpView.tsx`, `help-content.ts`         |
| Configurações            | `#configuracoes`                                                    | `src/views/MoreView.tsx`, `SettingsPreview.tsx`     |

- **Hoje:** próxima leitura, “Em seguida”, progresso do plano com a fase atual, meta semanal, grade de marcação e “Na sua jornada”.
- **Checklist:** as leituras do plano agrupadas pelas fases da Jornada, cada fase com “Sobre esta fase” (criadores, destaques e marcos). A ficha da leitura abre num painel lateral ou numa folha inferior, conforme a largura.
- **Explorar:** a busca global (`?q=`) procura em edições, marcos, Extras, Saga do Clone e links. Cada resultado leva ao item exato e o histórico devolve à busca.
- **Ajuda:** uma busca única mistura perguntas de uso, glossário, metodologia e fontes. Os permalinks `?termo=`, `?fonte=` e `?bloco=` continuam valendo.
- **Configurações:** cada mudança vale na hora; trocar o plano mostra um aviso com Desfazer, e a prévia mostra a próxima leitura real do plano escolhido.

Endereços antigos continuam funcionando: `#inicio`, `#ler/*`, `#conta/*` e `#hq/:id` levam à rota nova sem perder parâmetros. A antiga Jornada (`#jornada`, `#explorar/jornada`) abre a Checklist; com `?marco=`, o roteador troca o endereço pela edição em que o marco começa (`src/data/milestone-model.ts`).

## Mapa do código

| Área                                       | Local                                                |
| ------------------------------------------ | ---------------------------------------------------- |
| Inicialização e fachada de compatibilidade | `src/runtime/controller.ts`                          |
| Rotas por hash                             | `src/router/router.ts`                               |
| Telas e componentes                        | `src/views/`, `src/components/`                      |
| Plano compartilhado por Hoje e Checklist   | `src/preferences/reading-plan.ts`                    |
| Estado, progresso e backup                 | `src/state/`, `src/progress/`                        |
| Login, sincronização e reset               | `src/auth/`, `src/sync/`, `src/reset/`               |
| Links e “Onde ler”                         | `src/links/`                                         |
| Validação editorial                        | `data/schema.mjs`, `data/link-model.mjs`, `scripts/` |

O controlador só inicializa o aplicativo. As operações ficam em `auth/auth-session.ts`, `progress/*actions.ts`, `reset/device-actions.ts` e `runtime/sync-service.ts`, e esses serviços não importam o controlador. `npm run architecture:check` verifica dependências e ciclos.

`sync/progress-pages.ts` centraliza a consulta paginada por conta, usada pela sincronização e pela reconexão; resultados incompletos ou inválidos interrompem a operação.

Os tipos editoriais derivam de `data/schema.mjs`. O índice carregado no início tem IDs e associações; `loadEditorialDetails()` baixa os textos de Extras, Saga do Clone e Ajuda só quando a tela é aberta. O SDK do Supabase também é carregado sob demanda.

## Catálogo e IDs

Os arquivos do catálogo são listados em `data/src/manifest.json`. **IDs e `readingOrder` devem permanecer estáveis**: o progresso das pessoas é guardado por ID, então mudar um deles exige migração de progresso e revisão dos snapshots em `data/snapshots/`.

A cobertura #1–#1000 é um contrato editorial validado no build. Os limites usados pela interface derivam do índice em `src/data/historical-range.mjs`.

## Links editoriais e cobertura

`data/src/editorial/links.json` é a fonte dos destinos. Cada grupo tem `id`, `title` e `links: [{ label, url }]`; `stores` e `libraries` são opcionais e usam o mesmo formato. Três campos fazem coisas diferentes:

- **`coverage` diz o que cada destino contém.** Aceita `lgy` (intervalos da numeração histórica), `series` (nome, volume, intervalos e `suffix` opcional) ou `one-shot` (nome e volume). Intervalos usam `{ "start": 1, "end": 3 }`. Um destino pode declarar cobertura própria, que substitui a do grupo.
- **`targets` cria os botões “Onde ler”.** Sem `targets`, o grupo aparece só na aba Links e na busca.
- **`extraTarget`** em um destino troca a ficha de Extras associada; `null` a suprime.

| Tipo de `targets` | Exemplo                                                           | Identificador                               |
| ----------------- | ----------------------------------------------------------------- | ------------------------------------------- |
| HQ ou volume      | `{ "kind": "items", "ids": [1302] }`                              | `id` do catálogo ou `checklistId` do volume |
| Linha principal   | `{ "kind": "historical", "ranges": [{ "start": 1, "end": 10 }] }` | LGY; seleciona apenas itens `Principal`     |
| Extra             | `{ "kind": "extra", "id": 30 }`                                   | `n` de `extras.json`                        |
| Arco do Clone     | `{ "kind": "cloneArc", "id": "saga-do-clone-original-1975" }`     | `arcId` de `clone.json`                     |

Números de edição não são IDs: confirme a correspondência antes de usar os exemplos. Títulos e coberturas nunca criam botões sozinhos.

Volumes Panini exigem um alvo `items` com o `checklistId` do volume exato. Links das HQs americanas ou dos arcos não ativam o botão do encadernado; sem destino próprio, ele mostra **Sem link**.

### Como funciona o “Onde ler”

- O botão leva a leitura na URL, não os links: `#explorar/links?hq=<id>` para uma edição ou `?extra=<n>` para uma ficha de Extras.
- A aba Links consulta o mesmo índice de `targets` dos botões (`src/links/index.ts`), mostra só os grupos da leitura e põe primeiro os destinos que a contêm, com o trecho da cobertura onde procurar.
- A correspondência (`src/links/reading-context.ts`) usa só regras gerais: LGY pela numeração histórica; séries por nome normalizado, ano do volume, intervalo e sufixo. Um destino sem cobertura vale pela ficha de Extras que atende. Por isso uma cobertura nova em `links.json` funciona sem código novo.
- `?link=<id>` (repetível) abre grupos escolhidos, como na Saga do Clone e na busca.
- `from` guarda a tela de origem para **Voltar à leitura**; vale qualquer rota interna, menos a própria aba Links.

Fontes de pesquisa ficam em `data/src/fontes.json`. Evidências de publicação brasileira ficam em `data/src/editorial/publication-evidence.json`, fora do build. Para editar destinos, siga [Manutenção](MANUTENCAO.md#como-adicionar-ou-modificar-links).

## Extras e confirmação

Uma leitura Extra só aparece como **Confirmado** quando passa nos dois critérios: posição com 100% de evidência de fontes, e peso com pelo menos 60% de fontes e no máximo 40% de dedução lógica. Se só um passar, ela fica como **Parcial**. Os critérios estão em `data/src/editorial/meta.json` e as evidências em `data/review/`. `itemIds` liga a ficha às HQs da Checklist, e o botão **Mais informações** da Checklist abre essa ficha.

## Guia brasileiro da Saga do Clone

Edite `guide` em `data/src/editorial/clone.json`. A base é **A Saga do Clone 1–18**, seguida de **Ben Reilly 1**, todos inteiros e em sequência. As leituras restantes começam em Cyberwar; HQs já cobertas, como New Warriors #66, não voltam ao roteiro.

Passos têm IDs estáveis, `itemIds` para cobertura e `arcIds` para links. `entries` preserva referências anteriores. Ao corrigir uma edição, documente contos ausentes e dúvidas de cobertura, preserve IDs e gere os dados novamente. O schema valida ordem, unicidade e referências.

## Checklist com volumes Panini

`src/data/checklist-catalog.ts` troca 84 HQs pelos 19 volumes Panini. Os IDs **1302–1320** são reservados aos `checklistId` dos volumes, que declaram `publication: { series, issue }` em `clone.json`. Para mudar o que um volume cobre, altere os `itemIds` do passo em `clone.json`.

| Coleção do modelo   | Conteúdo                                                          |
| ------------------- | ----------------------------------------------------------------- |
| `catalogReadings`   | 1.301 HQs históricas                                              |
| `readings`          | 1.320 registros para backup e sincronização, incluindo os volumes |
| `checklistReadings` | 1.236 leituras visíveis, usadas por Hoje, Checklist, Foco e busca |

- Volumes têm marcação própria; marcar as HQs antigas não conclui o volume.
- Backups antigos, com as 1.301 HQs, continuam aceitos e preservam as marcações atuais dos volumes.
- Links para HQs substituídas abrem o volume correspondente.
- Na grade da Hoje, o quadrado de uma HQ reunida em volume abre o volume na Checklist, e “Tudo até ela” marca só HQs principais, nunca volumes.

## Compatibilidades ainda em uso

- `src/router/router.ts` e `views/explore-navigation.ts` aceitam URLs antigas e alvos numéricos.
- `state/storage-migrations.ts` lê versões anteriores do progresso; `progress/backup.ts` aceita backups anteriores aos volumes Panini. As chaves `aranha-*` do `localStorage` continuam em uso.
- `setup.sql` continua como etapa inicial do banco, seguida da migração de `supabase/migrations/`. O cliente exige as RPCs do protocolo protegido, sem escrita direta como alternativa. Veja [Supabase](SUPABASE-E-SEGURANCA.md).
- `data.js`, `generated-data.json`, `public/validator.js` e os baselines editoriais servem à validação. O catálogo completo não entra no bundle inicial; o validador é carregado pelo HTML e usado com `?debug=1`.
- `data/src/pular.json` segue no contrato gerado e no validador, embora não tenha tela própria.
- O controlador mantém os exports antigos como fachada para módulos que ainda os usam.

## Testes

| Pasta            | O que cobre                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `tests/unit/`    | Regras de dados, plano, rotas, links, progresso, sincronização e reset (vitest, roda no `ci`) |
| `tests/e2e/`     | Fluxos no navegador; `layout.spec.ts` confere todas as rotas em 320, 899, 900 e 1440 px       |
| `tests/hosting/` | O build servido numa subpasta, como no GitHub Pages                                           |

Ao criar uma tela ou rota, acrescente-a à lista `ROUTES` de `tests/e2e/layout.spec.ts`: o teste de largura passa a valer para ela sem código novo.
