import { describe, expect, it } from 'vitest';
import {
  coverageContains,
  issueIdentity,
  issueSearchLabel,
  locateInDestination,
  normalizeSeriesName
} from '../../src/links/reading-context';
import {
  contextualLinksTarget,
  isReturnHash,
  readingLinksTarget,
  readingRefFromQuery
} from '../../src/views/explore-navigation';

const issue = (series: string, value: string, historicalNumber: number | null = null) => ({
  series,
  issue: value,
  historicalNumber
});

describe('“Onde ler” — leitura na URL', () => {
  it('leva a leitura, não os links calculados, e preserva o retorno', () => {
    expect(readingLinksTarget({ kind: 'item', ids: [2] }, '#hoje')).toBe(
      '#explorar/links?hq=2&from=%23hoje'
    );
    expect(readingLinksTarget({ kind: 'extra', id: 30 })).toBe('#explorar/links?extra=30');
    expect(readingRefFromQuery(new URLSearchParams('hq=2&hq=2&hq=x'))).toEqual({
      kind: 'item',
      ids: [2]
    });
    expect(readingRefFromQuery(new URLSearchParams('extra=30'))).toEqual({ kind: 'extra', id: 30 });
    expect(readingRefFromQuery(new URLSearchParams('link=leitura-5'))).toBeNull();
  });

  it('aceita qualquer rota interna como retorno, menos a própria aba Links', () => {
    for (const hash of ['#hoje', '#checklist/hq/2', '#explorar/extras?extra=1', '#configuracoes'])
      expect(isReturnHash(hash)).toBe(true);
    for (const hash of ['#explorar/links?hq=2', '#links', 'https://other.example/', '', null])
      expect(isReturnHash(hash)).toBe(false);
    expect(contextualLinksTarget(['a'], '#explorar/links')).toBe('#explorar/links?link=a');
  });
});

describe('“Onde ler” — cobertura derivada dos dados', () => {
  it('normaliza nomes por regras gerais', () => {
    expect(normalizeSeriesName('The Amazing Spider-Man (1963)')).toBe('amazing spider man');
    expect(normalizeSeriesName('Civil War (Guerra Civil)')).toBe('civil war');
    expect(
      issueIdentity(issue('Back in Black: Friendly Neighborhood Spider-Man', 'Annual #1'))
    ).toMatchObject({
      name: 'back in black friendly neighborhood spider man annual',
      start: 1,
      end: 1
    });
    expect(issueIdentity(issue('Prelúdio: Spider-Man 2099 (2014)', '#5')).year).toBe(2014);
    expect(issueIdentity(issue('Amazing Spider-Man (2018)', '#16.HU'))).toMatchObject({
      start: 16,
      suffix: 'HU'
    });
  });

  it('LGY usa a numeração histórica; séries usam nome, volume, intervalo e sufixo', () => {
    const lgy = { type: 'lgy' as const, ranges: [{ start: 1, end: 441 }] };
    expect(coverageContains(lgy, issue('The Amazing Spider-Man (1963)', '1', 1))).toBe(true);
    expect(coverageContains(lgy, issue('The Amazing Spider-Man (2003)', '533', 533))).toBe(false);

    const mtu = {
      type: 'series' as const,
      series: 'Marvel Team-Up',
      ranges: [{ start: 141, end: 150 }]
    };
    expect(coverageContains(mtu, issue('Marvel Team-Up', '#141–150'))).toBe(true);
    expect(coverageContains(mtu, issue('Marvel Team-Up Annual', '#7'))).toBe(false);

    const civilWar = {
      type: 'series' as const,
      series: 'Civil War',
      volume: '2006–2007',
      ranges: [{ start: 3, end: 7 }]
    };
    expect(coverageContains(civilWar, issue('Civil War', '#3–7'))).toBe(true);
    expect(coverageContains(civilWar, issue('Civil War (2015)', '#3'))).toBe(false);

    const hunted = {
      type: 'series' as const,
      series: 'The Amazing Spider-Man',
      volume: '2018',
      suffix: 'HU',
      ranges: [{ start: 16, end: 20 }]
    };
    expect(coverageContains(hunted, issue('Amazing Spider-Man (2018)', '#18.HU'))).toBe(true);
    expect(coverageContains(hunted, issue('Amazing Spider-Man (2018)', '#18'))).toBe(false);

    const oneShot = {
      type: 'one-shot' as const,
      series: 'Amazing Spider-Man: Sins Rising Prelude',
      volume: '2020'
    };
    expect(
      coverageContains(
        oneShot,
        issue('Amazing Spider-Man: Sins Rising Prelude (2020, one-shot)', 'ver instruções')
      )
    ).toBe(true);
  });

  it('a cobertura do destino decide; sem cobertura, vale a ficha de Extras', () => {
    const items = [{ id: 256, ...issue('Marvel Team-Up', '#141–150') }];
    const extraItemIds = (n: number) => (n === 30 ? [256, 257] : []);
    const covered = {
      coverage: [
        { type: 'series' as const, series: 'Marvel Team-Up', ranges: [{ start: 141, end: 150 }] }
      ],
      extraId: 30
    };
    expect(locateInDestination(covered, { items, extraId: null }, extraItemIds)).toMatchObject({
      contains: true,
      found: covered.coverage
    });
    const elsewhere = {
      coverage: [
        { type: 'series' as const, series: 'Web of Spider-Man', ranges: [{ start: 1, end: 1 }] }
      ],
      extraId: 30
    };
    expect(locateInDestination(elsewhere, { items, extraId: 30 }, extraItemIds).contains).toBe(
      false
    );
    expect(
      locateInDestination({ coverage: [], extraId: 30 }, { items, extraId: null }, extraItemIds)
        .contains
    ).toBe(true);
    expect(
      locateInDestination({ coverage: [], extraId: null }, { items, extraId: null }, extraItemIds)
        .contains
    ).toBe(false);
  });

  it('rotula a edição como o catálogo a mostra', () => {
    expect(issueSearchLabel(issue('The Amazing Spider-Man (1963)', '1'))).toBe(
      'The Amazing Spider-Man (1963) #1'
    );
    expect(issueSearchLabel(issue('Marvel Team-Up', '#141–150'))).toBe('Marvel Team-Up #141–150');
  });
});
