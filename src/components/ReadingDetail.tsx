import type { ComponentChildren } from 'preact';
import {
  extraDetailsById,
  extraEditorialByItemId,
  itemsById,
  milestones,
  type Reading
} from '../data/model';
import { useReadingDetails } from '../data/hooks';
import { useProgressStatus } from '../ui/hooks';
import { requestStatus, router } from '../runtime/controller';
import { bulkProgressUi } from '../progress/bulk-ui';
import { extraAnchorKey, exploreTarget } from '../views/explore-navigation';
import { SpoilerText } from './SpoilerText';
import { ReadingLinksAction } from './ReadingLinksAction';
import { progressStatusLabel } from './Progress';
import { noteFor } from './IssueRow';
import { Icon } from './Icon';

/** “#12” para edições numeradas; textos como “Annual #1” ou “ver instruções” ficam como estão. */
export const issueLabel = (item: Pick<Reading, 'issue'>) =>
  /^\d/.test(item.issue) ? `#${item.issue}` : item.issue;
/** Rótulo curto para capas e cartões: só números (ou “Extra”). */
export const shortIssueLabel = (item: Pick<Reading, 'issue' | 'type'>) => {
  const match = item.issue.match(/#?\d[\d.–-]*\w?$/);
  if (match) return match[0].startsWith('#') ? match[0] : `#${match[0]}`;
  return item.type === 'Principal' ? '' : 'Extra';
};

/** Marco da Jornada que começa nesta edição histórica, se houver. */
export function milestoneStartingAt(number: number | null | undefined) {
  if (number == null) return null;
  return (milestones as any[]).find((milestone) => milestone.historicalStart === number) || null;
}

/**
 * Ficha completa de uma leitura da Checklist: o painel lateral no desktop e
 * o conteúdo da folha inferior no celular. As ações ficam sempre visíveis.
 */
export function ReadingDetail({
  item,
  phaseName,
  position,
  total,
  headingId,
  isNext,
  onClose
}: {
  item: Reading;
  phaseName?: string;
  position?: number;
  total?: number;
  headingId: string;
  isNext?: boolean;
  /** Só na folha inferior. Devolve o elemento que reabriu a folha, para outros diálogos retomarem dele. */
  onClose?: (restoreFocus?: boolean) => HTMLElement | null;
}) {
  const status = useProgressStatus(item.id);
  const editorialExtra =
    item.type === 'Leitura fora da linha' ? extraEditorialByItemId[item.id] : null;
  const { item: detailed, loading, error } = useReadingDetails(item.id, !editorialExtra);
  const resolved = detailed || item;
  // A ficha editorial completa de um Extra mora em Explorar > Extras: aqui só o atalho.
  const note = editorialExtra ? '' : noteFor(resolved);
  const detail = editorialExtra ? undefined : extraDetailsById[item.id];
  const milestone = milestoneStartingAt(item.historicalNumber);
  const sources = item.sourceItemIds?.map((id) => itemsById[id]).filter(Boolean) || [];
  const statusClass =
    status === 'Sim' ? 'read' : status === 'Pulei' ? 'skipped' : isNext ? 'next' : 'pending';
  const eyebrow: ComponentChildren[] = [];
  if (phaseName) eyebrow.push(phaseName);
  if (position && total)
    eyebrow.push(
      `${position.toLocaleString('pt-BR')}ª de ${total.toLocaleString('pt-BR')} no plano`
    );
  return (
    <div class="ck-detail-body" data-detail-id={item.id}>
      <div class="ck-detail-head">
        <div class="ck-detail-copy">
          {eyebrow.length ? <div class="ck-detail-eyebrow">{eyebrow.join(' · ')}</div> : null}
          <h2 id={headingId} class="ck-detail-title">
            {item.series} {issueLabel(item)}
          </h2>
        </div>
        {onClose ? (
          <button
            type="button"
            class="ck-detail-close"
            aria-label="Fechar detalhes"
            onClick={() => onClose()}
          >
            ×
          </button>
        ) : null}
      </div>
      <div class="chips ck-detail-chips">
        <span class={`tag ${item.weight.startsWith('●') ? 'e' : ''}`}>{item.weight}</span>
        {item.type !== 'Principal' ? <span class="tag">{item.type}</span> : null}
        {item.historicalNumber ? (
          <span class="tag">Edição histórica #{item.historicalNumber}</span>
        ) : null}
        <span class={`ck-status-pill is-${statusClass}`}>
          {isNext && status === 'Não' ? 'Próxima' : progressStatusLabel(status)}
        </span>
      </div>
      {milestone ? (
        <div class="ck-detail-milestone">
          <div class="ck-detail-label">
            <Icon name="trophy" size={16} /> Marco da jornada · {milestone.year}
          </div>
          <b>
            <SpoilerText text={milestone.title} />
          </b>
          <p class="sm">
            <SpoilerText text={milestone.description} />
          </p>
        </div>
      ) : null}
      {sources.length ? (
        <p class="sm mu ck-detail-sources">
          Reúne {sources.map((source) => `${source.series} ${source.issue}`).join('; ')}.
        </p>
      ) : null}
      {loading ? (
        <p class="sm mu" role="status">
          Carregando detalhes desta fase…
        </p>
      ) : null}
      {error ? (
        <p class="sm" role="alert">
          Não foi possível carregar os detalhes desta fase. Tente novamente em instantes.
        </p>
      ) : null}
      {note ? (
        <div class="ck-detail-note">
          <SpoilerText text={note} inline={false} />
        </div>
      ) : null}
      {detail ? (
        <div class="ck-detail-note">
          {detail.porque ? (
            <p>
              <b>Por que ler:</b> <SpoilerText text={detail.porque} />
            </p>
          ) : null}
          {detail.quanto || detail.conf ? (
            <p>
              {detail.quanto ? (
                <>
                  <b>Quanto ler:</b> {detail.quanto}
                </>
              ) : null}
              {detail.quanto && detail.conf ? ' · ' : ''}
              {detail.conf ? (
                <>
                  <b>Confirmação:</b> {detail.conf}
                </>
              ) : null}
            </p>
          ) : null}
          {detail.confirmationDetail ? (
            <div class="sm mu">
              <SpoilerText text={detail.confirmationDetail} inline={false} />
            </div>
          ) : null}
        </div>
      ) : null}
      <div class="ck-detail-links">
        <ReadingLinksAction kind="item" id={item.id} label="Onde ler esta edição" />
        {item.guideStepId ? (
          <button
            class="btn g"
            type="button"
            onClick={(event) =>
              router.navigate(
                exploreTarget('clone', 'passo', item.guideStepId!),
                event.currentTarget
              )
            }
          >
            Ver este volume no guia
          </button>
        ) : null}
        {editorialExtra ? (
          <a
            class="extra-more-info-link"
            href={exploreTarget('extras', 'extra', extraAnchorKey(editorialExtra))}
            aria-label={`Mais informações sobre ${item.series} ${item.issue} em Explorar, Extras`}
          >
            <Icon name="info" size={18} /> Mais informações <Icon name="arrowRight" size={18} />
          </a>
        ) : null}
      </div>
      <div class="ck-detail-actions">
        <button
          type="button"
          class={`btn ck-detail-primary${status === 'Sim' ? ' g' : ''}`}
          data-detail-action="read"
          onClick={(event) => requestStatus(item.id, 'Sim', event.currentTarget)}
        >
          <Icon name={status === 'Sim' ? 'minus' : 'check'} />{' '}
          {status === 'Sim' ? 'Desmarcar leitura' : 'Marcar como lida'}
        </button>
        <button
          type="button"
          class="btn g reading-skip"
          data-detail-action="skip"
          onClick={(event) => requestStatus(item.id, 'Pulei', event.currentTarget)}
        >
          {status === 'Pulei' ? 'Desfazer pulo' : 'Pular'}
        </button>
        {item.historicalNumber ? (
          <button
            type="button"
            class="btn g bulk-inline-action"
            onClick={(event) => {
              // A folha inferior é modal: fechá-la antes mantém o “Desfazer” do lote alcançável.
              const origin = onClose ? onClose(false) : event.currentTarget;
              bulkProgressUi.open({ selection: { kind: 'through', itemId: item.id }, origin });
            }}
          >
            Tudo até aqui
          </button>
        ) : null}
      </div>
    </div>
  );
}
