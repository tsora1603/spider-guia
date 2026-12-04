import { plainText as spoilerPlainText } from '../../data/spoiler-text.mjs';
/** Internal editorial anchors are positions in the versioned curated index, not inferred HQ mappings. */
export type EditorialTarget = 'marco' | 'extra' | 'link' | 'passo';

const slug = (value: unknown) =>
  spoilerPlainText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Stable across editorial reordering; historic numeric targets remain accepted by the views. */
export const milestoneAnchorKey = (milestone: { year: unknown; title: unknown }): string =>
  `${slug(milestone.year)}-${slug(milestone.title)}`;

/** Catalog item IDs are immutable, including when an extra contains several issues. */
export const extraAnchorKey = (extra: {
  itemIds?: number[];
  name: unknown;
  after?: number;
}): string =>
  extra.itemIds?.length ? extra.itemIds.join('-') : `${slug(extra.name)}-${extra.after || 0}`;

/** IDs editoriais podem ser inteiramente numéricos (ex.: "1228").
 * Eles são chaves estáveis, não índices; os links legados por índice continuam
 * aceitos somente quando não há uma chave editorial correspondente.
 */
export function resolveExtraTargetIndex(
  raw: string | null,
  extras: readonly { itemIds?: number[]; name: unknown; after?: number }[]
): number | null {
  if (raw === null) return null;
  const byKey = extras.findIndex((entry) => extraAnchorKey(entry) === raw);
  if (byKey >= 0) return byKey;
  if (!/^\d+$/.test(raw)) return null;
  const legacyIndex = Number(raw);
  return Number.isSafeInteger(legacyIndex) && legacyIndex >= 0 && legacyIndex < extras.length
    ? legacyIndex
    : null;
}

export function exploreTarget(
  section: string,
  target: EditorialTarget,
  value: number | string
): string {
  const params = new URLSearchParams();
  params.set(target, String(value));
  return `#explorar/${section}?${params.toString()}`;
}

/**
 * Hash para onde “Voltar à leitura” pode levar. Qualquer rota interna serve (o roteador
 * trata as desconhecidas como Hoje); só a própria aba Links é recusada, para não criar
 * um retorno que aponta para si mesmo.
 */
export function isReturnHash(from: string | null | undefined): from is string {
  return Boolean(from && /^#[a-z]/.test(from) && !/^#(?:explorar\/)?links(?:[/?]|$)/.test(from));
}

function withReturn(params: URLSearchParams, from?: string): string {
  if (isReturnHash(from)) params.set('from', from);
  return `#explorar/links${params.size ? `?${params.toString()}` : ''}`;
}

/** Grupos de links escolhidos diretamente (Saga do Clone, busca): `link` repetido. */
export function contextualLinksTarget(linkIds: readonly string[], from?: string): string {
  const params = new URLSearchParams();
  for (const id of new Set(linkIds.filter(Boolean))) params.append('link', id);
  return withReturn(params, from);
}

/** Leitura cuja localização a aba Links mostra: edições do catálogo ou uma ficha de Extras. */
export type ReadingRef = { kind: 'item'; ids: number[] } | { kind: 'extra'; id: number };

/**
 * “Onde ler” leva a leitura na URL, não os links já calculados: a aba Links descobre
 * os grupos e os destinos que contêm a edição a partir dos dados, e a URL continua
 * válida quando links.json muda.
 */
export function readingLinksTarget(ref: ReadingRef, from?: string): string {
  const params = new URLSearchParams();
  if (ref.kind === 'extra') params.set('extra', String(ref.id));
  else for (const id of new Set(ref.ids)) params.append('hq', String(id));
  return withReturn(params, from);
}

export function readingRefFromQuery(params: URLSearchParams): ReadingRef | null {
  const extra = Number(params.get('extra'));
  if (params.has('extra') && Number.isSafeInteger(extra)) return { kind: 'extra', id: extra };
  const ids = params
    .getAll('hq')
    .map(Number)
    .filter((id) => Number.isSafeInteger(id) && id > 0);
  return ids.length ? { kind: 'item', ids: [...new Set(ids)] } : null;
}

/** Aceita tanto os IDs estáveis quanto índices numéricos de URLs legadas. */
export function resolveLinkTargets(raw: readonly string[], linkIds: readonly string[]): string[] {
  const available = new Set(linkIds);
  const found: string[] = [];
  for (const value of raw) {
    const target = available.has(value)
      ? value
      : /^\d+$/.test(value)
        ? linkIds[Number(value)]
        : undefined;
    if (target && !found.includes(target)) found.push(target);
  }
  return found;
}

export function exploreRouteParam(param: EditorialTarget): string | null {
  const query = window.location.hash.split('?').slice(1).join('?');
  return new URLSearchParams(query).get(param);
}

/** Returning from a result restores the search terms from the previous history entry. */
export function replaceExploreSearch(query: string): void {
  const [path, raw = ''] = window.location.hash.split('?');
  if (!path.startsWith('#explorar/')) return;
  const params = new URLSearchParams(raw);
  params.delete('marco');
  params.delete('extra');
  params.delete('link');
  params.delete('passo');
  if (query.trim()) params.set('q', query);
  else params.delete('q');
  const next = params.toString();
  history.replaceState(history.state, '', `${path}${next ? `?${next}` : ''}`);
}

export function focusEditorialTarget(elementId: string): void {
  const target = document.getElementById(elementId);
  if (!target) return;
  target.scrollIntoView({ block: 'center', behavior: 'auto' });
  // Um alvo focável por si (tabindex) recebe o foco; senão, o primeiro resumo dele.
  const interactive = target.hasAttribute('tabindex')
    ? null
    : target.querySelector<HTMLElement>('summary');
  (interactive || target).focus({ preventScroll: true });
}
