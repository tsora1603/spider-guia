/** Perguntas de uso da Ajuda: textos curtos que apontam para os controles reais do site. */
export interface HelpQuestion {
  id: string;
  title: string;
  body: string;
}

export const HELP_QUESTIONS: readonly HelpQuestion[] = [
  {
    id: 'marcar-varias',
    title: 'Como marco várias leituras de uma vez?',
    body: 'Na Hoje, escolha “Tudo até ela” na grade de edições e toque na última que você leu (ou use Shift+clique). Na Checklist, abra a leitura e use “Tudo até aqui”. Você confere a prévia antes de salvar.'
  },
  {
    id: 'onde-ler',
    title: 'Onde leio uma edição?',
    body: 'Na Hoje, use “Onde ler” ao lado da próxima leitura. Na Checklist, abra a leitura e toque em “Onde ler esta edição”. A aba Links mostra os destinos que têm a edição e o que procurar neles. Quando a edição não tem link cadastrado, o botão não aparece.'
  },
  {
    id: 'pular',
    title: 'Como pulo uma leitura?',
    body: 'Use “Pular” na Hoje ou no painel da leitura na Checklist. Leituras puladas não contam como lidas e podem ser revistas pelo filtro Puladas da Checklist.'
  },
  {
    id: 'outro-aparelho',
    title: 'Como levo meu progresso para outro aparelho?',
    body: 'Entre na sua conta em Configurações para sincronizar entre aparelhos, ou baixe uma cópia do progresso e restaure no outro navegador.'
  },
  {
    id: 'plano',
    title: 'Como mudo o que entra na minha leitura?',
    body: 'Em Configurações, escolha Completo, Essenciais ou um arco ou filme. A troca vale na hora e o que você já marcou continua marcado.'
  },
  {
    id: 'spoilers',
    title: 'Como escondo ou mostro spoilers?',
    body: 'Escolha o nível em Configurações: Nenhum, Leve ou Tudo. Um texto escondido pode ser revelado individualmente com um toque.'
  },
  {
    id: 'modo-foco',
    title: 'O que é o modo foco?',
    body: 'Um jeito de ler a Checklist uma edição por vez, com anterior e próxima. Ligue ou desligue em Configurações.'
  }
];

/** Termos mostrados no cartão “Termos de HQ” quando existirem no glossário. */
export const FEATURED_TERMS = ['LGY', 'Annual', 'Tie-in', 'Numeração histórica'];

/** Atalhos de busca; o rótulo é o que aparece e a consulta é o que vai para a busca. */
export const HELP_SUGGESTIONS: ReadonlyArray<[label: string, query: string]> = [
  ['Marcar várias', 'várias'],
  ['LGY', 'LGY'],
  ['Onde ler', 'Onde ler'],
  ['Outro aparelho', 'aparelho'],
  ['Spoilers', 'spoiler']
];
