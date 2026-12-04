import type { EditorialCoverage } from './types';

/**
 * Correspondência entre uma edição do catálogo e a cobertura declarada em links.json.
 *
 * Nada aqui conhece séries ou grupos específicos: os nomes são normalizados por regras
 * gerais (acentos, artigo inicial, parênteses, pontuação), a numeração vem do texto da
 * edição e o ano vem do volume. Uma cobertura nova nos dados funciona sem código novo.
 */
export interface CatalogIssue {
  series: string;
  issue: string;
  historicalNumber: number | null;
}

interface IssueIdentity {
  name: string;
  year: number | null;
  start: number | null;
  end: number | null;
  suffix: string;
}

const years = (text: string) => (text.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);

/** “The Amazing Spider-Man (1963)” e “Amazing Spider-Man” têm o mesmo nome normalizado. */
export function normalizeSeriesName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the\s+/, '');
}

/**
 * Lê série e numeração do texto do catálogo. Um rótulo antes do “#” (“Annual #1”)
 * pertence ao nome da série; “#141–150” vira um intervalo; “#16.HU” guarda o sufixo.
 */
export function issueIdentity(item: CatalogIssue): IssueIdentity {
  const text = item.issue.trim();
  const hashAt = text.indexOf('#');
  const label = hashAt > 0 ? text.slice(0, hashAt).trim() : '';
  const numbering = hashAt >= 0 ? text.slice(hashAt + 1) : text;
  const match = /^(\d+)(?:\.([a-z]+))?(?:\s*[–—-]\s*#?(\d+))?/i.exec(numbering.trim());
  // O ano do volume fica entre parênteses (“(1963)”, “(2020, one-shot)”); fora deles,
  // um número como o de “Spider-Man 2099” faz parte do nome.
  const seriesYears = years((item.series.match(/\([^)]*\)/g) || []).join(' '));
  return {
    name: normalizeSeriesName(`${item.series.replace(/\([^)]*\)/g, ' ')} ${label}`),
    year: seriesYears[0] ?? null,
    start: match ? Number(match[1]) : null,
    end: match ? Number(match[3] ?? match[1]) : null,
    suffix: (match?.[2] || '').toUpperCase()
  };
}

/** Nome igual, ou o nome da cobertura no fim (“Back in Black: Friendly Neighborhood…”). */
function sameSeries(issueName: string, coverageSeries: string): boolean {
  const name = normalizeSeriesName(coverageSeries);
  return Boolean(name) && (issueName === name || issueName.endsWith(` ${name}`));
}

/** Sem ano em um dos lados, o volume não decide; com ano nos dois, precisa caber. */
function sameVolume(year: number | null, volume: string | undefined): boolean {
  const range = years(volume || '');
  if (year == null || !range.length) return true;
  return year >= Math.min(...range) && year <= Math.max(...range);
}

export function coverageContains(entry: EditorialCoverage, item: CatalogIssue): boolean {
  if (entry.type === 'lgy') {
    const lgy = item.historicalNumber;
    return lgy != null && entry.ranges.some((range) => lgy >= range.start && lgy <= range.end);
  }
  const issue = issueIdentity(item);
  if (!sameSeries(issue.name, entry.series) || !sameVolume(issue.year, entry.volume)) return false;
  if (entry.type === 'one-shot') return true;
  if (issue.start == null || issue.end == null) return false;
  if (issue.suffix !== (entry.suffix || '').toUpperCase()) return false;
  return entry.ranges.some((range) => issue.start! <= range.end && issue.end! >= range.start);
}

/** Trechos da cobertura que contêm alguma das edições, na ordem em que foram cadastrados. */
export function coverageFor(
  coverage: readonly EditorialCoverage[],
  items: readonly CatalogIssue[]
): EditorialCoverage[] {
  return coverage.filter((entry) => items.some((item) => coverageContains(entry, item)));
}

/** Rótulo de busca de uma edição do catálogo: “The Amazing Spider-Man (1963) #1”. */
export function issueSearchLabel(item: Pick<CatalogIssue, 'series' | 'issue'>): string {
  const issue = item.issue.trim();
  if (!issue) return item.series;
  return /^\d/.test(issue) ? `${item.series} #${issue}` : `${item.series} ${issue}`;
}

/** O que a aba Links precisa saber da leitura aberta em “Onde ler”. */
export interface ReadingInLinks {
  items: ReadonlyArray<CatalogIssue & { id: number }>;
  extraId: number | null;
}

export interface DestinationLocation {
  /**
   * O destino traz a leitura. A cobertura declarada decide; só um destino sem cobertura
   * recorre à ficha de Extras que atende (a própria leitura ou uma que contém a edição).
   */
  contains: boolean;
  /** Trechos da cobertura que contêm a leitura, para dizer onde procurar dentro do destino. */
  found: EditorialCoverage[];
}

export function locateInDestination(
  destination: { coverage: readonly EditorialCoverage[]; extraId: number | null },
  reading: ReadingInLinks,
  extraItemIds: (extraId: number) => readonly number[]
): DestinationLocation {
  const found = coverageFor(destination.coverage, reading.items);
  if (destination.coverage.length) return { contains: found.length > 0, found };
  const { extraId } = destination;
  const viaExtra =
    extraId != null &&
    (extraId === reading.extraId ||
      extraItemIds(extraId).some((id) => reading.items.some((item) => item.id === id)));
  return { contains: viaExtra, found };
}
