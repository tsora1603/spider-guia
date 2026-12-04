import { spoilerAccessibleText, type SpoilerTextValue } from '../spoilers/model';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { editorialExtras, itemsById, normalizeText, type Reading } from '../data/model';
import { editorialLinks, router } from '../runtime/controller';
import { Icon } from '../components/Icon';
import { SpoilerText, useSpoilerLevel } from '../components/SpoilerText';
import { ScreenState } from '../components/ScreenState';
import { ListSearch } from '../components/ListSearch';
import {
  exploreTarget,
  focusEditorialTarget,
  isReturnHash,
  readingRefFromQuery,
  resolveLinkTargets,
  type ReadingRef
} from './explore-navigation';
import {
  createEditorialLinkCards,
  destinationActionLabel,
  type EditorialLinkCard,
  type LinkCardDestination
} from './link-card-model';
import { formatCoverage, resolveExtraId } from '../../data/link-model.mjs';
import { linkGroupsForReading } from '../links';
import {
  issueSearchLabel,
  locateInDestination,
  type DestinationLocation,
  type ReadingInLinks
} from '../links/reading-context';

export function getEditorialLinkGroups() {
  return createEditorialLinkCards(
    editorialLinks,
    editorialExtras,
    { formatCoverage, resolveExtraId },
    itemsById
  );
}

type ExtraEntry = { n: number; name: SpoilerTextValue; itemIds?: number[] };
const extrasByN = new Map<number, ExtraEntry>(
  (editorialExtras as ExtraEntry[]).map((extra) => [extra.n, extra])
);
const extraItemIds = (n: number) => extrasByN.get(n)?.itemIds || [];

/** Quantas edições citar em “Procure por” antes de resumir o restante. */
const LOOK_FOR_LIMIT = 3;

interface OpenReading extends ReadingInLinks {
  title: SpoilerTextValue;
  /** “edição” ou “leitura”: como a tela chama o que o usuário quer encontrar. */
  noun: string;
  lookFor: string[];
  groupIds: readonly string[];
}

/** Resolve a leitura da URL contra o catálogo; uma referência desconhecida é ignorada. */
function openReading(ref: ReadingRef | null): OpenReading | null {
  if (!ref) return null;
  if (ref.kind === 'extra') {
    const extra = extrasByN.get(ref.id);
    if (!extra) return null;
    const items = (extra.itemIds || []).map((id) => itemsById[id]).filter(Boolean);
    return {
      title: extra.name,
      noun: 'leitura',
      items,
      extraId: extra.n,
      lookFor: items.map(issueSearchLabel),
      groupIds: linkGroupsForReading(ref)
    };
  }
  const items: Reading[] = ref.ids.map((id) => itemsById[id]).filter(Boolean);
  if (!items.length) return null;
  const labels = items.map(issueSearchLabel);
  return {
    title: labels.join(' · '),
    noun: items.length > 1 ? 'edições' : 'edição',
    items,
    extraId: null,
    lookFor: labels,
    groupIds: linkGroupsForReading({ kind: 'item', ids: items.map((item) => item.id) })
  };
}

function lookForText(labels: readonly string[]): string {
  const shown = labels.slice(0, LOOK_FOR_LIMIT).join(', ');
  const rest = labels.length - LOOK_FOR_LIMIT;
  return rest > 0 ? `${shown} e mais ${rest} ${rest === 1 ? 'edição' : 'edições'}` : shown;
}

type LocatedDestination = {
  destination: LinkCardDestination;
  location: DestinationLocation | null;
};

/** Destinos que trazem a leitura vêm primeiro; sem leitura aberta, a ordem é a dos dados. */
function locate(card: EditorialLinkCard, reading: OpenReading | null): LocatedDestination[] {
  const located = card.destinations.map((destination) => ({
    destination,
    location: reading ? locateInDestination(destination, reading, extraItemIds) : null
  }));
  return [
    ...located.filter((entry) => entry.location?.contains),
    ...located.filter((entry) => !entry.location?.contains)
  ];
}

export function LinksView() {
  const level = useSpoilerLevel();
  const hash = location.hash;
  const [query, setQuery] = useState(
    () => new URLSearchParams(hash.split('?')[1] || '').get('lq') || ''
  );
  useEffect(() => {
    setQuery(new URLSearchParams(hash.split('?')[1] || '').get('lq') || '');
  }, [hash]);
  const onLocalQueryChange = (value: string) => {
    const [path, raw = ''] = location.hash.split('?');
    const params = new URLSearchParams(raw);
    // Buscar sai do contexto de uma leitura e volta à lista completa.
    for (const key of ['link', 'hq', 'extra', 'from']) params.delete(key);
    if (value.trim()) params.set('lq', value);
    else params.delete('lq');
    const qs = params.toString();
    history.replaceState(history.state, '', `${path}${qs ? `?${qs}` : ''}`);
    setQuery(value);
  };
  const all = useMemo(getEditorialLinkGroups, []);
  const params = new URLSearchParams(hash.split('?')[1] || '');
  const reading = useMemo(() => openReading(readingRefFromQuery(params)), [hash]);
  const targets = reading
    ? [...reading.groupIds]
    : resolveLinkTargets(
        params.getAll('link'),
        all.map((group) => group.key)
      );
  const targetKey = targets.join('|');
  const targeted = new Set(targets);
  const targetIndex = targets.length ? all.findIndex((group) => targeted.has(group.key)) : -1;
  const from = params.get('from');
  const safeReturn = isReturnHash(from) ? from : null;
  useEffect(() => {
    if (targetIndex < 0) return;
    setQuery('');
    const frame = requestAnimationFrame(() => focusEditorialTarget(`explore-link-${targetIndex}`));
    return () => cancelAnimationFrame(frame);
  }, [targetKey, targetIndex]);
  // Uma leitura aberta, ou vários grupos escolhidos, mostram só o que importa; um único
  // grupo vindo da busca é destacado dentro da lista completa.
  const focused = Boolean(reading) || targets.length > 1;
  const needle = targets.length ? '' : normalizeText(query);
  const filtered = focused
    ? all.filter((group) => targeted.has(group.key))
    : !needle
      ? all
      : all.filter((group) => group.searchText.includes(needle));
  const cards = filtered.map((group) => ({ group, destinations: locate(group, reading) }));
  const containing = cards.reduce(
    (total, card) => total + card.destinations.filter((entry) => entry.location?.contains).length,
    0
  );

  const showAll = (event: MouseEvent) =>
    router.navigate('#explorar/links', event.currentTarget as HTMLElement);
  const backButton = safeReturn ? (
    <button
      type="button"
      class="btn g links-back-reading"
      onClick={(event) => router.navigate(safeReturn, event.currentTarget)}
    >
      <Icon name="arrowLeft" size={18} /> Voltar à leitura
    </button>
  ) : null;

  return (
    <>
      <div class="links-toolbar ui-toolbar">
        <ListSearch
          label="Buscar links"
          placeholder="Buscar arco, série, edição ou destino"
          value={query}
          onChange={onLocalQueryChange}
        />
      </div>
      {reading ? (
        <section class="links-reading" aria-labelledby="links-reading-title">
          <p class="links-reading-eyebrow">Onde ler</p>
          <h2 id="links-reading-title" class="links-reading-title">
            <SpoilerText text={reading.title} />
          </h2>
          <p class="links-reading-hint">
            {containing
              ? `${containing} ${containing === 1 ? 'destino tem' : 'destinos têm'} esta ${reading.noun}. `
              : ''}
            {reading.lookFor.length ? (
              <>
                Procure por <b>{lookForText(reading.lookFor)}</b>.
              </>
            ) : null}
          </p>
          <div class="links-reading-actions">
            {backButton}
            <button type="button" class="btn g" onClick={showAll}>
              Ver todos os links
            </button>
          </div>
        </section>
      ) : targets.length ? (
        <div class="links-context-toolbar">
          {backButton}
          {targets.length > 1 ? (
            <>
              <span class="sm mu">Links associados a esta leitura</span>
              <button type="button" class="btn g" onClick={showAll}>
                Ver todos os links
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      {cards.length ? (
        <div class="content-list ui-list links-list" aria-label="Links editoriais">
          {cards.map(({ group, destinations }) => {
            const hasMatch = destinations.some((entry) => entry.location?.contains);
            return (
              <article
                class={`ui-list-item link-row link-card editorial-anchor${targeted.has(group.key) ? ' is-targeted' : ''}`}
                key={group.key}
                id={`explore-link-${all.indexOf(group)}`}
                data-explore-target={targeted.has(group.key) ? 'link' : undefined}
                tabIndex={-1}
                aria-label={spoilerAccessibleText(group.name, level)}
              >
                <h3 class="link-card-title">
                  <SpoilerText text={group.name} />
                </h3>
                {/* Com a leitura encontrada, o destino já diz o trecho; o resumo do grupo sobraria. */}
                {group.coverageLabel && !hasMatch ? (
                  <p class="link-coverage">{group.coverageLabel}</p>
                ) : null}
                <div class="link-destinations">
                  {destinations.map(({ destination, location: where }, index) => (
                    <LinkDestination
                      key={`${destination.url}-${index}`}
                      destination={destination}
                      location={where}
                      noun={reading?.noun || 'leitura'}
                      otherLead={Boolean(
                        hasMatch && !where?.contains && destinations[index - 1]?.location?.contains
                      )}
                    />
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      ) : reading ? (
        <ScreenState
          kind="empty"
          title={`Ainda não há link para esta ${reading.noun}`}
          message="Os links são cadastrados aos poucos. Veja a lista completa ou volte à leitura."
          actionLabel="Ver todos os links"
          onAction={() => router.navigate('#explorar/links')}
        />
      ) : (
        <ScreenState
          kind="empty"
          title="Nenhum link encontrado"
          message="Tente outro arco, série, edição ou destino."
        />
      )}
    </>
  );
}

function LinkDestination({
  destination,
  location: where,
  noun,
  otherLead
}: {
  destination: LinkCardDestination;
  location: DestinationLocation | null;
  noun: string;
  /** Primeiro destino que não traz a leitura, logo depois dos que trazem. */
  otherLead: boolean;
}) {
  const found = where?.found.length ? formatCoverage(where.found) : '';
  return (
    <>
      {otherLead ? <p class="link-others-label">Outros destinos deste conjunto</p> : null}
      <div
        class={`link-destination${where?.contains ? ' is-match' : ''}${where && !where.contains ? ' is-other' : ''}`}
      >
        {where?.contains ? (
          <p class="link-found">
            <Icon name="check" size={16} />
            <span>
              Tem esta {noun}
              {found ? <span class="link-found-where"> · {found}</span> : null}
            </span>
          </p>
        ) : destination.coverageLabel ? (
          <p class="link-coverage">{destination.coverageLabel}</p>
        ) : null}
        <div class="link-actions">
          <a
            class="lk link-external"
            href={destination.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="externalLink" size={18} />
            <span>{destinationActionLabel(destination.label)}</span>
            <span class="sr-only"> (abre em nova aba)</span>
          </a>
          {destination.extraTarget ? (
            <button
              type="button"
              class="btn g link-extra"
              onClick={(event) =>
                router.navigate(
                  exploreTarget('extras', 'extra', destination.extraTarget!),
                  event.currentTarget
                )
              }
            >
              <Icon name="book" size={18} /> Ver na ficha de Leituras Extras
            </button>
          ) : null}
        </div>
      </div>
    </>
  );
}
