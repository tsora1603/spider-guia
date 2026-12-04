import { editorialExtras } from '../data/model';
import { linksEnabled, router } from '../runtime/controller';
import {
  linkTargetsFor,
  linkTargetsForCloneArc,
  linkTargetsForCloneStep
} from '../links/associations';
import { linkAssociations as associations } from '../links';
import { rememberReadingReturn } from '../links/return-context';
import {
  contextualLinksTarget,
  exploreTarget,
  extraAnchorKey,
  isReturnHash,
  readingLinksTarget
} from '../views/explore-navigation';
import { Icon } from './Icon';

export function hasReadingLinks(kind: 'item' | 'extra', id: number): boolean {
  return linkTargetsFor(associations, kind, id).length > 0;
}

export function ReadingLinksAction({
  kind,
  id,
  compact = false,
  label = 'Ver links desta leitura'
}: {
  kind: 'item' | 'extra';
  id: number;
  compact?: boolean;
  label?: string;
}) {
  if (!linksEnabled) return null;
  const linkIds = linkTargetsFor(associations, kind, id);
  if (!linkIds.length && !compact) return null;
  // Uma ficha de Extras volta para a própria ficha; uma edição volta para a tela em que
  // o botão foi tocado (Hoje, Checklist…), lida só no clique para nunca ficar defasada.
  const source = () => {
    if (kind === 'extra') {
      const extra = editorialExtras.find((entry: { n: number }) => entry.n === id);
      return extra ? exploreTarget('extras', 'extra', extraAnchorKey(extra)) : undefined;
    }
    const here = location.hash || '#hoje';
    return isReturnHash(here) ? here : `#checklist/hq/${id}`;
  };
  return (
    <ReadingLinksButton
      available={linkIds.length > 0}
      target={() =>
        readingLinksTarget(kind === 'extra' ? { kind, id } : { kind, ids: [id] }, source())
      }
      kind={kind}
      id={id}
      compact={compact}
      label={label}
    />
  );
}

export function CloneArcLinksAction({ arcId, label }: { arcId: string; label: string }) {
  if (!linksEnabled) return null;
  const explicit = linkTargetsForCloneArc(associations, arcId);
  if (!explicit.length) return null;
  return (
    <ReadingLinksButton
      available
      target={() => contextualLinksTarget(explicit, '#explorar/clone')}
      kind="item"
      id={0}
      compact
      remember={false}
      label={`Ver links de ${label}`}
    />
  );
}

export function CloneGuideLinksAction({
  itemIds,
  arcIds,
  checklistId,
  stepId,
  label
}: {
  itemIds: number[];
  arcIds: string[];
  checklistId?: number;
  stepId: string;
  label: string;
}) {
  if (!linksEnabled) return null;
  const linkIds = linkTargetsForCloneStep(associations, { itemIds, arcIds, checklistId });
  // No guia, um passo sem destino simplesmente não mostra o botão.
  if (!linkIds.length) return null;
  return (
    <ReadingLinksButton
      available
      target={() => contextualLinksTarget(linkIds, exploreTarget('clone', 'passo', stepId))}
      kind="item"
      id={0}
      compact
      remember={false}
      label={`Ver links de ${label}`}
    />
  );
}

function ReadingLinksButton({
  available,
  target,
  kind,
  id,
  compact,
  label,
  remember = true
}: {
  available: boolean;
  target: () => string;
  kind: 'item' | 'extra';
  id: number;
  compact: boolean;
  label: string;
  remember?: boolean;
}) {
  return (
    <div class={`reading-links-action${compact ? ' is-compact' : ''}`}>
      <button
        type="button"
        class="btn reading-links-cta"
        disabled={!available}
        aria-label={available ? label : 'Link de leitura ainda não cadastrado'}
        title={available ? label : 'Nenhum link cadastrado para estas edições'}
        onClick={(event) => {
          if (remember) rememberReadingReturn(kind, id);
          router.navigate(target(), event.currentTarget);
        }}
      >
        <Icon name="link" size={18} />
        {available ? (compact ? 'Ler' : label) : 'Sem link'}
        {!compact && available ? <Icon name="arrowRight" size={18} /> : null}
      </button>
    </div>
  );
}
