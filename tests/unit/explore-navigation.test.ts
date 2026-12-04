import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  exploreRouteParam,
  exploreTarget,
  extraAnchorKey,
  focusEditorialTarget,
  milestoneAnchorKey,
  replaceExploreSearch,
  resolveExtraTargetIndex
} from '../../src/views/explore-navigation';

const catalog = JSON.parse(readFileSync('src/data/generated-index.json', 'utf8'));
const extras = catalog.editorial.extras;

afterEach(() => vi.unstubAllGlobals());

describe('âncoras editoriais de Explorar', () => {
  it('marcos e Extras têm chaves estáveis e distintas', () => {
    const milestoneKeys = catalog.marcos.r.map(([year, title]: [unknown, unknown]) =>
      milestoneAnchorKey({ year, title })
    );
    const extraKeys = extras.map(extraAnchorKey);
    expect(new Set(milestoneKeys).size).toBe(milestoneKeys.length);
    expect(new Set(extraKeys).size).toBe(extraKeys.length);
  });

  it('chave editorial numérica tem prioridade sobre o índice legado', () => {
    const annual = extras.findIndex((entry: { name: string }) =>
      /The Amazing Spider-Man Annual #2 \(1965\)/.test(entry.name)
    );
    expect(annual).toBeGreaterThanOrEqual(0);
    expect(resolveExtraTargetIndex(extraAnchorKey(extras[annual]), extras)).toBe(annual);
    expect(resolveExtraTargetIndex(String(extras.length - 1), extras)).not.toBeNull();
    expect(resolveExtraTargetIndex('item-inexistente', extras)).toBeNull();
  });

  it('monta alvos de Explorar com o parâmetro da seção', () => {
    expect(exploreTarget('clone', 'passo', 'leitura-11')).toBe('#explorar/clone?passo=leitura-11');
    expect(exploreTarget('extras', 'extra', 12)).toBe('#explorar/extras?extra=12');
    expect(exploreTarget('links', 'link', 'leitura-4')).toBe('#explorar/links?link=leitura-4');
  });
});

describe('busca de Explorar no histórico', () => {
  it('troca a busca sem empilhar entradas, preservando estado e parâmetros externos', () => {
    const location = { hash: '#explorar/extras?extra=7&origem=antiga' };
    const replaced: string[] = [];
    const history = {
      state: { proof: 'kept' },
      replaceState(state: { proof: string }, _title: string, hash: string) {
        expect(state.proof).toBe('kept');
        replaced.push(hash);
        location.hash = hash;
      }
    };
    vi.stubGlobal('location', location);
    vi.stubGlobal('history', history);
    vi.stubGlobal('window', { location });

    expect(exploreRouteParam('extra')).toBe('7');
    replaceExploreSearch('Jean DeWolff');
    expect(location.hash).toBe('#explorar/extras?origem=antiga&q=Jean+DeWolff');
    expect(exploreRouteParam('extra')).toBeNull();
    replaceExploreSearch('');
    expect(location.hash).toBe('#explorar/extras?origem=antiga');
    expect(replaced).toHaveLength(2);

    location.hash = '#checklist';
    replaceExploreSearch('nada');
    expect(location.hash).toBe('#checklist');
  });
});

describe('foco no alvo editorial', () => {
  it('foca o resumo do item, ou o próprio alvo quando ele é focável', () => {
    const summary = { focus: vi.fn() };
    const item = {
      scrollIntoView: vi.fn(),
      hasAttribute: () => false,
      querySelector: () => summary
    };
    const step = {
      scrollIntoView: vi.fn(),
      hasAttribute: (name: string) => name === 'tabindex',
      querySelector: () => summary,
      focus: vi.fn()
    };
    const elements: Record<string, unknown> = { 'explore-link-0': item, 'clone-step-x': step };
    vi.stubGlobal('document', { getElementById: (id: string) => elements[id] ?? null });

    focusEditorialTarget('explore-link-0');
    expect(item.scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' });
    expect(summary.focus).toHaveBeenCalledWith({ preventScroll: true });

    summary.focus.mockClear();
    focusEditorialTarget('clone-step-x');
    expect(step.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(summary.focus).not.toHaveBeenCalled();

    expect(() => focusEditorialTarget('inexistente')).not.toThrow();
  });
});
