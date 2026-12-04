# SPIDER·GUIA

Guia de leitura do Homem-Aranha **TOTALMENTE vibe-codado** com Checklist, Saga do Clone, links e progresso salvo no navegador. Contas cadastradas pelo administrador podem sincronizar pelo Supabase.

**[Abrir o site no GitHub Pages](https://tsora1603.github.io/spider-guia/)**

## O que tem no site

- **Hoje:** a próxima leitura, o que vem em seguida, o progresso e uma grade para marcar o que já leu.
- **Checklist:** todas as leituras do plano, divididas pelas fases da história, com a ficha de cada edição.
- **Explorar:** leituras Extras, o guia brasileiro da Saga do Clone, os links de onde ler e uma busca em todo o guia.
- **Ajuda:** perguntas de uso, glossário de termos de HQ, como o guia é feito e as fontes.
- **Configurações:** o que entra na leitura, spoilers, aparência, conta e cópia do progresso.

## Começar

Instale **Git e Node.js 24**. No terminal:

```bash
git clone https://github.com/tsora1603/spider-guia.git
cd spider-guia
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite, normalmente `http://localhost:5173`. Encerre com `Ctrl+C`. Quem usa nvm pode instalar a versão de `.nvmrc` com `nvm install`.

## O que editar

| Alteração                   | Arquivo ou pasta                                                           |
| --------------------------- | -------------------------------------------------------------------------- |
| Adicionar ou corrigir links | `data/src/editorial/links.json`                                            |
| HQs e ordem de leitura      | `data/src/catalog/`                                                        |
| Extras e Saga do Clone      | `data/src/editorial/extras.json`, `data/src/editorial/clone.json`          |
| Fases e marcos da história  | `data/src/fases.json`, `data/src/marcos.json`                              |
| Perguntas de uso da Ajuda   | `src/views/help-content.ts`                                                |
| Glossário e fontes          | `data/src/glossario.json`, `data/src/fontes.json`                          |
| Metodologia e novidades     | `data/src/editorial/metodologia.json`, `data/src/editorial/changelog.json` |
| Interface e estilos         | `src/`, `src/styles/` (tokens em `src/styles/tokens.css`)                  |
| Supabase e opções do site   | `public/config.js`                                                         |

Edite as fontes; os arquivos gerados são reconstruídos por `npm run data:build`. Para publicar uma cópia própria, revise `public/config.js` conforme o guia de hospedagem.

## Guias

- [Hospedagem](docs/HOSPEDAGEM.md): prévia de produção, Pages e servidor próprio.
- [Manutenção](docs/MANUTENCAO.md): editar links, validar e atualizar o site.
- [Contribuição](CONTRIBUTING.md): enviar alterações por pull request.
- [Arquitetura](docs/ARQUITETURA.md): telas, rotas, dados, links, volumes Panini e testes.
- [Supabase](docs/SUPABASE-E-SEGURANCA.md): contas, sincronização e reset.
- [Sistema visual](docs/DESIGN-SYSTEM.md): padrões da interface.

Pushes na **main** publicam automaticamente no Pages após os testes. Acompanhe **Actions → Quality and GitHub Pages**.
