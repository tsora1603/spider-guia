import { useState } from 'preact/hooks';
import type { journeyPhases } from '../data/model';
import { milestonesForPhase } from '../data/milestone-model';
import { router } from '../runtime/controller';
import { SpoilerText } from './SpoilerText';
import { Icon } from './Icon';

/** Edições originais da Saga do Clone; o guia brasileiro cobre esse trecho. */
const CLONE_SAGA = { start: 394, end: 418 };

/**
 * Contexto editorial de uma fase da Checklist: criadores, destaques e os marcos
 * da Jornada. Fica recolhido para não empurrar a lista.
 */
export function PhaseAbout({
  phase,
  index
}: {
  phase: (typeof journeyPhases)[number];
  index: number;
}) {
  const [open, setOpen] = useState(false);
  const entries = milestonesForPhase(index);
  const hasClone =
    phase.historicalStart <= CLONE_SAGA.end && phase.historicalEnd >= CLONE_SAGA.start;
  return (
    <div class="ck-phase-about">
      {hasClone ? (
        <p class="ck-phase-callout">
          <Icon name="book" size={16} />
          <span>
            As edições #{CLONE_SAGA.start}–#{CLONE_SAGA.end} têm um guia próprio com as edições
            brasileiras.
          </span>
          <a href="#explorar/clone">Guia da Saga do Clone</a>
        </p>
      ) : null}
      <details
        class="ck-phase-details"
        onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}
      >
        <summary>
          Sobre esta fase
          {entries.length ? (
            <span class="ck-phase-details-count">
              {' '}
              · {entries.length} {entries.length === 1 ? 'marco' : 'marcos'}
            </span>
          ) : null}
        </summary>
        {open ? (
          <div class="ck-phase-details-body">
            {phase.creators ? <p class="sm mu">{phase.creators}</p> : null}
            {phase.highlights ? (
              <div class="sm">
                <SpoilerText text={phase.highlights} inline={false} />
              </div>
            ) : null}
            {phase.notes ? (
              <div class="sm mu">
                <SpoilerText text={phase.notes} inline={false} />
              </div>
            ) : null}
            {entries.length ? (
              <ol class="ck-milestones" aria-label={`Marcos da fase ${phase.name}`}>
                {entries.map(({ milestone, index: key, itemId }) => (
                  <li key={key} class="ck-milestone">
                    <div class="ck-detail-label">
                      <Icon name="trophy" size={16} /> {milestone.year}
                      {milestone.historicalStart
                        ? ` · #${milestone.historicalStart}${
                            milestone.historicalEnd &&
                            milestone.historicalEnd !== milestone.historicalStart
                              ? `–${milestone.historicalEnd}`
                              : ''
                          }`
                        : ''}
                    </div>
                    <b>
                      <SpoilerText text={milestone.title} />
                    </b>
                    <div class="sm mu">
                      <SpoilerText text={milestone.description} inline={false} />
                    </div>
                    <div class="ck-milestone-foot">
                      <span class="sm">
                        <SpoilerText text={milestone.whereToRead} />
                      </span>
                      <span class={`tag ${String(milestone.weight).startsWith('●') ? 'e' : ''}`}>
                        {milestone.weight}
                      </span>
                      {itemId != null ? (
                        <button
                          type="button"
                          class="btn g ck-milestone-go"
                          onClick={(event) =>
                            router.navigate(`#checklist/hq/${itemId}`, event.currentTarget)
                          }
                        >
                          Ir à edição
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        ) : null}
      </details>
    </div>
  );
}
