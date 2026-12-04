import { describe, expect, it } from 'vitest';
import { helpQueryParams, helpTargetIndex, withHelpSearch } from '../../src/views/help-routing';

describe('busca e alvos da Ajuda na URL', () => {
  it('pesquisa preserva a rota e parâmetros desconhecidos', () => {
    const updated = withHelpSearch('#ajuda/fontes?origem=antigo&fonte=5', 'Wikipédia');
    expect(updated).toBe('#ajuda/fontes?origem=antigo&q=Wikip%C3%A9dia');
    expect(helpQueryParams(updated).get('q')).toBe('Wikipédia');
  });

  it('limpar a pesquisa remove o alvo antigo sem perder parâmetros externos', () => {
    expect(withHelpSearch('#ajuda/glossario?origem=antigo&q=Venom&termo=12', '')).toBe(
      '#ajuda/glossario?origem=antigo'
    );
  });

  it('pesquisa nova não empilha filtros de origem', () => {
    expect(withHelpSearch('#ajuda/fontes?q=algo&fonte=0&src=interno', 'Outro')).toBe(
      '#ajuda/fontes?q=Outro&src=interno'
    );
  });

  it('índice zero é alvo válido; ausentes, negativos, não numéricos e fora da coleção não', () => {
    expect(helpTargetIndex(helpQueryParams('#ajuda/fontes?fonte=0'), 'fonte', 3)).toBe(0);
    for (const source of [
      '#ajuda/fontes',
      '#ajuda/fontes?fonte=-1',
      '#ajuda/fontes?fonte=2.5',
      '#ajuda/fontes?fonte=%5B%5D',
      '#ajuda/fontes?fonte=99',
      '#ajuda/fontes?fonte=99999999999999999999999'
    ])
      expect(helpTargetIndex(helpQueryParams(source), 'fonte', 3), source).toBeNull();
  });
});
