# Manutenção

Edite as fontes em `data/src/` e `src/`. `data.js`, `src/data/chunks/` e `src/data/generated-*` são gerados por `npm run data:build`. Preserve IDs existentes e exporte o progresso antes de mudar o catálogo.

## Como adicionar ou modificar links

Abra `data/src/editorial/links.json` no editor ou use **Edit** no GitHub. Essa lista de grupos aparece em **Explorar → Links**.

- **Corrigir:** altere `url` ou `label` no destino existente.
- **Adicionar um destino:** acrescente `{ "label": "Nome", "url": "https://..." }` ao array `links` do grupo. `stores` e `libraries` usam o mesmo formato.
- **Criar um grupo:** acrescente um objeto como este, substituindo os valores de exemplo:

```json
{
  "id": "novo-grupo",
  "title": "Título da HQ",
  "coverage": [{ "type": "one-shot", "series": "Título da HQ", "volume": "2026" }],
  "links": [{ "label": "Destino de leitura", "url": "https://example.org/leitura" }]
}
```

Use um ID único e estável. O exemplo cria um card na aba Links (`#explorar/links`), que também recebe o “Onde ler” e a busca de Explorar. Preencha `coverage` (no grupo ou em cada destino) com série, volume e edições: é ela que diz em qual destino a edição está. Para associar botões a HQs, Extras ou arcos, acrescente `targets` conforme [Arquitetura](ARQUITETURA.md#links-editoriais-e-cobertura). Confira o endereço no navegador; os validadores não comprovam disponibilidade externa.

**Links históricos:** o validador protege IDs, ordem, títulos, rótulos e URLs originais. Para corrigir uma URL/rótulo histórico, ajuste também **somente a entrada correspondente** em `data/snapshots/editorial-links-baseline.json` e explique o motivo no pull request. Preserve a ordem dos grupos e ao menos um destino por grupo; não regenere o snapshot inteiro para contornar erros.

Valide a alteração:

```bash
npm run data:build
npm run ci
npm run preview
```

Confira **Explorar → Links** e os botões associados. `LINKS_ENABLED` em `public/config.js` precisa estar `true`. Depois de editar JSON com o servidor aberto, rode `data:build` novamente ou reinicie `npm run dev`.

Para outras fontes, consulte o [mapa no README](../README.md#o-que-editar). Cobertura e volumes seguem os contratos de [Arquitetura](ARQUITETURA.md); contas e reset, [Supabase](SUPABASE-E-SEGURANCA.md).

## Spoilers

Mortes, ressurreições, identidades reveladas, mudanças de identidade e desfechos são **fortes**, inclusive em títulos oficiais. Marque o trecho no próprio JSON: `{ "text": "Revelação da história", "spoiler": "forte" }`. Use `{ "parts": [{ "text": "Edição #10 — " }, { "text": "Revelação", "spoiler": "forte" }] }` para manter a referência visível.

“Nenhum” é o padrão; “Leve” também oculta os fortes. O leitor pode revelar um trecho ou escolher “Tudo”. Use `SpoilerText` na interface e preserve as marcações ao juntar textos. Não coloque revelações em `aria-label` ou tooltips.

`npm run spoilers:suggest` gera candidatos para revisão, sem aplicar marcações. Revise também títulos; registre revelações recorrentes em `data/review/spoiler-policy.json`. Rode `npm run data:build && npm run ci` e confira a página nos três níveis.

## Comandos úteis

| Comando                                    | Uso                                                   |
| ------------------------------------------ | ----------------------------------------------------- |
| `npm run dev`                              | Desenvolvimento local                                 |
| `npm run data:build && npm run data:check` | Alterações nos dados                                  |
| `npm run data:generated:check`             | Confere se os arquivos gerados correspondem às fontes |
| `npm run links:check`                      | Cadastro de links                                     |
| `npm run test:unit`                        | Regras de plano, Modo Foco, rotas, sync e reset       |
| `npm run ci`                               | Todas as validações acima, testes de unidade e build  |
| `npm run test:e2e`                         | Fluxos no navegador; requer Chromium                  |
| `npm run build && npm run test:pages`      | Build na subpasta do Pages                            |

`build:bundle` é uma etapa interna do CI: pressupõe dados gerados e tipos já validados. Para uso local, prefira `npm run build`.

Instale o navegador de testes com `npx playwright install chromium`. Onde fica cada tipo de teste, e como uma tela nova entra no teste de largura, está em [Arquitetura](ARQUITETURA.md#testes).

## Publicar ou reverter

Revise o diff e envie as alterações conforme [Contribuição](../CONTRIBUTING.md). Após integrar à **main**, o Actions testa, publica no Pages e compara os arquivos públicos com o build aprovado. Confira **Actions → Quality and GitHub Pages** e abra o site. Para desfazer uma alteração, envie um commit de reversão; mudanças no banco exigem tratamento separado.

## Atualizações

Revise os PRs do Dependabot e valide atualizações com `npm run ci`. Para incorporar mudanças do projeto original, configure `upstream`, faça `git fetch upstream` e integre em uma branch, preservando `public/config.js`. Guarde backups antes de trocar domínio ou catálogo.
