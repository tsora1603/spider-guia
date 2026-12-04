import { joinSpoilerText } from '../spoilers/model';
import { useMemo, useState } from 'preact/hooks';
import {
  editorialExtras,
  journeyPhases,
  milestones,
  projectChecklistIds,
  type Reading
} from '../data/model';
import { statusOf } from '../state/progress-store';
import { useProgressRevision, useUiRevision } from '../ui/hooks';
import { Icon } from '../components/Icon';
import { SpoilerText } from '../components/SpoilerText';
import { percent } from '../components/Progress';
import { extraState } from '../components/Editorial';
import { homeSyncCopy, requestStatus, router, setStatus } from '../runtime/controller';
import { showToast } from '../components/feedback';
import { ReadingLinksAction } from '../components/ReadingLinksAction';
import { ReadingGrid } from '../components/ReadingGrid';
import { shortIssueLabel } from '../components/ReadingDetail';
import { useReadingPreferences } from '../preferences/hooks';
import { buildReadingPlan } from '../preferences/reading-plan';
import { readingDepthName } from '../preferences/reading-preferences';
import { ScreenState } from '../components/ScreenState';
import { ProgressBarVisual } from '../design/ProgressVisuals';
import { useReadingDetails } from '../data/hooks';
import { EngagementCard } from '../engagement/EngagementCard';
import { summarizeReadingPlan } from './home-model';
import { isSyncBlocked, mayUseCloud } from '../reset/reset-guard';
import { appState } from '../state/app-state';
import { PageHeader } from '../components/PageHeader';

function HomeSyncStatus() {
  useUiRevision('session');
  useUiRevision('sync');
  return (
    <div class="home-sync sm mu">
      <span>{homeSyncCopy()}</span>
      {isSyncBlocked() || (appState.currentUser && !mayUseCloud(appState.currentUser.id)) ? (
        <button
          type="button"
          class="home-text-action"
          onClick={(event) => router.navigate('#configuracoes', event.currentTarget)}
        >
          Revisar sincronização →
        </button>
      ) : null}
    </div>
  );
}

type PlanSummary = ReturnType<typeof summarizeReadingPlan>;
type JourneyPhase = (typeof journeyPhases)[number];

function HomeProgress({
  summary,
  label,
  phase,
  phaseIndex,
  phaseRead,
  phaseTotal
}: {
  summary: PlanSummary;
  label: string;
  phase: JourneyPhase | null;
  phaseIndex: number;
  phaseRead: number;
  phaseTotal: number;
}) {
  const { read, skipped, pending, total } = summary;
  const value = percent(read, total);
  const phaseValue = percent(phaseRead, phaseTotal);
  return (
    <section class="home-plan" aria-labelledby="home-plan-heading">
      <div class="home-progress-head">
        <div>
          <div class="home-eyebrow">Plano ativo · {label}</div>
          <h3 id="home-plan-heading">Progresso da leitura</h3>
        </div>
        <div class="home-progress-amount" aria-label={`${value}% lido`}>
          <strong>{value}%</strong>
          <span>lido</span>
        </div>
      </div>
      <ProgressBarVisual
        value={value}
        label={`Progresso do plano ${label}: ${read} de ${total} leituras lidas`}
        className="home-plan-bar"
      />
      <div class="home-progress-caption">
        <span>
          <b>{read.toLocaleString('pt-BR')}</b> de {total.toLocaleString('pt-BR')}{' '}
          {read === 1 ? 'lida' : 'lidas'}
        </span>
        {skipped > 0 ? (
          <span>
            <b>{skipped.toLocaleString('pt-BR')}</b> {skipped === 1 ? 'pulada' : 'puladas'}
          </span>
        ) : null}
        <span>
          <b>{pending.toLocaleString('pt-BR')}</b> por ler
        </span>
      </div>
      {phase ? (
        <div class="home-phase-card">
          <div class="home-phase-card-head">
            <span class="home-eyebrow">
              Fase {phaseIndex + 1} de {journeyPhases.length} · #{phase.historicalStart}–#
              {phase.historicalEnd}
            </span>
            <b>{phase.name}</b>
            <span class="mu sm">{phase.creators}</span>
          </div>
          <div class="home-phase-progress">
            <ProgressBarVisual value={phaseValue} label={`Progresso na fase ${phase.name}`} />
            <span class="mu sm">
              {phaseRead} de {phaseTotal} · {phaseValue}% nesta fase
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function HomeNext({
  plan,
  next,
  position,
  skipped,
  label,
  focusQuery,
  phase
}: {
  plan: readonly Reading[];
  next: Reading | undefined;
  position: number;
  skipped: number;
  label: string;
  focusQuery: string;
  phase: JourneyPhase | null;
}) {
  const { item: detailedNext } = useReadingDetails(next?.id, Boolean(next));
  const displayNext = detailedNext || next;
  if (!plan.length) {
    return (
      <section class="home-next home-hero is-empty">
        <ScreenState
          kind="empty"
          title="Nenhuma leitura encontrada para este plano"
          message={`O foco “${focusQuery}” não encontrou leituras não opcionais no catálogo atual.`}
          actionLabel="Ajustar preferências"
          onAction={() => router.navigate('#configuracoes')}
        />
      </section>
    );
  }
  if (!displayNext) {
    return (
      <section class="home-next home-hero is-done" aria-labelledby="home-next-heading">
        <div class="home-hero-copy">
          <div class="home-eyebrow">
            Sua próxima leitura <span class="home-eyebrow-separator">·</span> {label}
          </div>
          <h3 class="home-issue-title" id="home-next-heading">
            {skipped ? 'Sem leituras pendentes' : 'Plano concluído!'}
          </h3>
          <p class="home-next-description mu">
            {skipped
              ? `Você leu ou pulou todas as edições deste plano. ${skipped} ${skipped === 1 ? 'edição continua marcada como pulada' : 'edições continuam marcadas como puladas'}.`
              : `Você leu todas as edições do plano ${label.toLowerCase()}.`}
          </p>
          <div class="home-hero-actions">
            <button
              class="btn g home-continue-button"
              onClick={(event) =>
                router.navigate(
                  skipped ? '#checklist?f=puladas' : '#explorar/jornada',
                  event.currentTarget
                )
              }
            >
              {skipped ? 'Revisar leituras puladas' : 'Revisitar a jornada'}
            </button>
          </div>
        </div>
      </section>
    );
  }
  const markRead = async () => {
    const id = displayNext.id;
    const title = `${displayNext.series} ${displayNext.issue}`;
    await setStatus(id, 'Sim');
    showToast(`${title} marcada como lida.`, {
      duration: 8000,
      undo: async () => {
        if (statusOf(id) === 'Sim') await setStatus(id, 'Sim');
      }
    });
  };
  const number = displayNext.historicalNumber;
  return (
    <section class="home-next home-hero" aria-labelledby="home-next-heading">
      <div class="home-cover" aria-hidden="true">
        <span class="home-cover-kicker">
          {displayNext.type === 'Principal' ? 'Edição' : displayNext.type}
        </span>
        <span class="home-cover-number">
          {number ? `#${number}` : shortIssueLabel(displayNext)}
        </span>
      </div>
      <div class="home-hero-copy">
        <div class="home-eyebrow">
          Sua próxima leitura <span class="home-eyebrow-separator">·</span>{' '}
          {position.toLocaleString('pt-BR')}ª de {plan.length.toLocaleString('pt-BR')} no plano{' '}
          {label}
        </div>
        <h3 class="home-issue-title" id="home-next-heading">
          {displayNext.series} {displayNext.issue}
        </h3>
        <div class="chips home-issue-tags">
          <span class={`tag ${displayNext.weight.startsWith('●') ? 'e' : ''}`}>
            {displayNext.weight}
          </span>
          {displayNext.type !== 'Principal' ? <span class="tag">{displayNext.type}</span> : null}
          {number ? <span class="tag">Edição histórica #{number}</span> : null}
          {phase ? <span class="tag">{phase.name}</span> : null}
        </div>
        {displayNext.extraNote || displayNext.notes ? (
          <p class="home-next-description mu sm">
            <SpoilerText text={joinSpoilerText([displayNext.extraNote, displayNext.notes])} />
          </p>
        ) : null}
        <div class="home-hero-actions">
          <button
            type="button"
            class="btn home-mark-read"
            onClick={() => {
              void markRead();
            }}
          >
            <Icon name="check" /> Marquei como lida
          </button>
          <ReadingLinksAction kind="item" id={displayNext.id} label="Onde ler" />
          <button
            type="button"
            class="btn g home-skip"
            onClick={(event) => requestStatus(displayNext.id, 'Pulei', event.currentTarget)}
          >
            Pular
          </button>
        </div>
        <button
          type="button"
          class="home-text-action home-continue-button"
          onClick={(event) =>
            router.navigate(`#checklist/hq/${displayNext.id}`, event.currentTarget)
          }
        >
          Abrir leitura na Checklist <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

function HomeUpNext({ items }: { items: readonly Reading[] }) {
  if (!items.length) return null;
  return (
    <section class="home-upnext" aria-labelledby="home-upnext-heading">
      <div class="home-section-head">
        <div>
          <div class="home-eyebrow">Depois desta</div>
          <h2 id="home-upnext-heading">Em seguida</h2>
        </div>
        <button
          type="button"
          class="home-text-action"
          onClick={(event) => router.navigate('#checklist', event.currentTarget)}
        >
          Ver a sequência <span aria-hidden="true">→</span>
        </button>
      </div>
      <ol class="home-upnext-list">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              class="home-upnext-item"
              onClick={(event) => router.navigate(`#checklist/hq/${item.id}`, event.currentTarget)}
            >
              <span class="home-upnext-number">{shortIssueLabel(item)}</span>
              <span class="home-upnext-title">{item.series}</span>
              <span class="home-upnext-meta">
                {[item.weight, item.type !== 'Principal' ? item.type : '']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function HomeView() {
  useProgressRevision();
  const preferences = useReadingPreferences();
  const [search, setSearch] = useState('');
  const plan = useMemo(
    () => buildReadingPlan(preferences),
    [preferences.depth, preferences.focusQuery]
  );
  const summary = summarizeReadingPlan(plan, statusOf);
  const planIdSet = new Set(plan.map((item) => item.id));
  const label = readingDepthName(preferences);
  const next = summary.next;
  const nextIndex = next ? plan.indexOf(next) : -1;
  const upNext =
    nextIndex < 0
      ? []
      : plan
          .slice(nextIndex + 1)
          .filter((item) => statusOf(item.id) === 'Não')
          .slice(0, 4);
  const unlocked = editorialExtras.filter((extra: any) => {
    if (extraState(extra).className !== 'go') return false;
    if (preferences.depth === 'complete') return true;
    if (preferences.depth === 'essential') return String(extra.weight).startsWith('●');
    return projectChecklistIds(extra.itemIds || []).some((id: number) => planIdSet.has(id));
  });
  // A fase vem da última edição histórica até a próxima leitura (anuais e extras herdam a fase).
  const anchorNumber =
    next?.historicalNumber ??
    (nextIndex >= 0
      ? [...plan.slice(0, nextIndex)].reverse().find((item) => item.historicalNumber)
          ?.historicalNumber
      : null) ??
    null;
  const phaseIndex = anchorNumber
    ? journeyPhases.findIndex(
        (entry: any) => anchorNumber >= entry.historicalStart && anchorNumber <= entry.historicalEnd
      )
    : next
      ? 0
      : -1;
  const phase = phaseIndex >= 0 ? journeyPhases[phaseIndex] : null;
  const phaseItems = phase
    ? plan.filter(
        (item) =>
          item.type === 'Principal' &&
          Number(item.historicalNumber) >= phase.historicalStart &&
          Number(item.historicalNumber) <= phase.historicalEnd
      )
    : [];
  const phaseRead = phaseItems.filter((item) => statusOf(item.id) === 'Sim').length;
  const milestone = anchorNumber
    ? milestones.find((item: any) => item.historicalStart && item.historicalEnd >= anchorNumber)
    : null;

  return (
    <div class="reading-home home-today">
      <PageHeader
        title="Hoje"
        description="Continue de onde parou e registre o que já leu."
        meta={
          <button
            type="button"
            class="plan-link"
            onClick={(event) => router.navigate('#configuracoes', event.currentTarget)}
          >
            Plano: <strong>{label}</strong> · Alterar nas Configurações{' '}
            <span aria-hidden="true">→</span>
          </button>
        }
        aside={
          <div class="home-search-wrap">
            <label class="sr-only" for="home-search">
              Buscar edição, série ou arco
            </label>
            <input
              id="home-search"
              class="s home-search"
              data-shortcut-search
              aria-label="Buscar edição, série ou arco"
              placeholder="Buscar edição, série ou arco (Enter)"
              value={search}
              onInput={(event) => setSearch(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && search.trim())
                  router.navigate(
                    `#checklist?q=${encodeURIComponent(search.trim())}`,
                    event.currentTarget
                  );
              }}
            />
          </div>
        }
      />

      <div class="home-workspace">
        <div class="home-workspace-actions">
          <HomeNext
            plan={plan}
            next={next}
            position={nextIndex + 1}
            skipped={summary.skipped}
            label={label}
            focusQuery={preferences.focusQuery}
            phase={phase}
          />
          <HomeUpNext items={upNext} />
        </div>
        <div class="home-workspace-progress">
          <HomeProgress
            summary={summary}
            label={label}
            phase={phase}
            phaseIndex={phaseIndex}
            phaseRead={phaseRead}
            phaseTotal={phaseItems.length}
          />
          <EngagementCard />
        </div>
      </div>

      <ReadingGrid />

      {milestone || unlocked.length > 0 ? (
        <section class="home-journey" aria-labelledby="home-journey-heading">
          <div class="home-section-head">
            <div>
              <div class="home-eyebrow">O que vem pela frente</div>
              <h2 id="home-journey-heading">Na sua jornada</h2>
            </div>
            <button
              class="home-text-action"
              onClick={(event) => router.navigate('#explorar/jornada', event.currentTarget)}
            >
              Ver jornada completa <span aria-hidden="true">→</span>
            </button>
          </div>
          <div class="home-journey-rows">
            {milestone ? (
              <div class="home-journey-row">
                <div class="home-journey-label">
                  Próximo marco <span>{milestone.year}</span>
                </div>
                <div class="home-journey-content">
                  <h3>
                    <SpoilerText text={milestone.title} />
                  </h3>
                  <p class="mu sm">
                    <SpoilerText text={milestone.description} />
                  </p>
                  <p class="home-milestone-location sm">
                    <Icon name="book" /> {milestone.whereToRead}{' '}
                    <span class={`tag ${String(milestone.weight).startsWith('●') ? 'e' : ''}`}>
                      {milestone.weight}
                    </span>
                  </p>
                </div>
              </div>
            ) : null}
            {unlocked.length > 0 ? (
              <div class="home-journey-row home-journey-row-extras">
                <div class="home-journey-label">Leituras extras</div>
                <div class="home-journey-content">
                  <details class="home-extras">
                    <summary>
                      <span>
                        <b>
                          {unlocked.length}{' '}
                          {unlocked.length === 1 ? 'extra disponível' : 'extras disponíveis'}
                        </b>
                        <small class="mu">Conteúdos liberados no seu ponto da leitura</small>
                      </span>
                      <Icon name="chevD" />
                    </summary>
                    <div class="home-extras-body">
                      {unlocked.slice(0, 3).map((extra: any) => (
                        <div class="home-extra-line" key={extra.n}>
                          <strong>
                            <SpoilerText text={extra.name} />
                          </strong>
                          <span class="mu sm">
                            {extra.after ? `Depois da #${extra.after}` : 'Antes da #1'} ·{' '}
                            {extra.weight}
                          </span>
                        </div>
                      ))}
                      <button
                        class="home-text-action"
                        onClick={(event) =>
                          router.toTab('Ler', event.currentTarget, {
                            readingMode: 'ext',
                            extraFilter: preferences.depth === 'complete' ? 'go' : 'rec'
                          })
                        }
                      >
                        Ver todas as extras <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </details>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
      <HomeSyncStatus />
    </div>
  );
}
