import { memo } from 'preact/compat';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  itemsById,
  journeyPhases,
  checklistReadings as readings,
  coveredByPanini,
  resolveChecklistId,
  type Reading
} from '../data/model';
import { appState } from '../state/app-state';
import { router } from '../runtime/controller';
import { bulkProgressUi } from '../progress/bulk-ui';
import { IssueRow } from './IssueRow';
import { Icon } from './Icon';
import { ListSearch } from './ListSearch';
import { ScreenState } from './ScreenState';
import { StatusButton, percent, progressStatusLabel } from './Progress';
import { PhaseAbout } from './PhaseAbout';
import { ReadingDetail, issueLabel } from './ReadingDetail';
import { milestoneForItem } from '../data/milestone-model';
import { reconcileFocusSelection } from './focus-selection';
import { readingReturnFor } from '../links/return-context';
import { useDesignPreferences } from '../design/hooks';
import { designPreferences } from '../design/preferences';
import { useReadingPreferences } from '../preferences/hooks';
import { readingDepthName } from '../preferences/reading-preferences';
import { buildReadingPlan } from '../preferences/reading-plan';
import { summarizeReadingPlan } from '../views/home-model';
import { statusOf } from '../state/progress-store';
import { useProgressRevision, useProgressStatus } from '../ui/hooks';
import {
  assignJourneyPhases,
  matchesChecklistItem,
  type ChecklistFilterValue
} from './checklist-model';

// A Home e a Checklist compartilham o mesmo plano e a mesma ordem canônica.
// A lista é dividida pelas fases da Jornada; cada fase só monta suas linhas
// perto da área visível, e as linhas têm altura fixa para o espaço reservado
// coincidir com o conteúdo real.
const catalogPositions = new Map(readings.map((item, index) => [item.id, index]));
const FILTERS: Array<[ChecklistFilterValue, string]> = [
  ['', 'Todas'],
  ['Não', 'Por ler'],
  ['Sim', 'Lidas'],
  ['Pulei', 'Puladas'],
  ['ess', 'Essenciais']
];
type Layout = 'wide' | 'split' | 'stack';
const layoutFor = (width: number): Layout =>
  width >= 1080 ? 'wide' : width >= 720 ? 'split' : 'stack';

type Section = {
  index: number;
  phase: (typeof journeyPhases)[number];
  all: Reading[];
  items: Reading[];
};

const ChecklistRow = memo(function ChecklistRow({
  item,
  selected,
  isNext,
  onSelect
}: {
  key?: any;
  item: Reading;
  selected: boolean;
  isNext: boolean;
  onSelect(id: number, open: boolean): void;
}) {
  const status = useProgressStatus(item.id);
  const state =
    status === 'Sim' ? 'read' : status === 'Pulei' ? 'skipped' : isNext ? 'next' : 'pending';
  const label = status === 'Não' ? (isNext ? 'Próxima' : '') : progressStatusLabel(status);
  const pin = milestoneForItem(item.id);
  const meta = [
    item.type !== 'Principal' ? item.type : '',
    pin ? 'Marco da jornada' : '',
    item.weight.startsWith('●') ? '' : item.weight.replace(/^\S+\s/, '')
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <li
      id={`hq-${item.id}`}
      tabIndex={-1}
      data-keyboard-reading
      data-reading-id={item.id}
      data-progress-status={status}
      class={`ck-row is-${state}${selected ? ' is-selected' : ''}${meta ? ' has-meta' : ''}`}
      onFocus={(event) => {
        if (event.target === event.currentTarget) onSelect(item.id, false);
      }}
      onClickCapture={(event) => {
        // Shift+clique na caixa registra tudo até aqui, com prévia e desfazer.
        if (!event.shiftKey || !(event.target as Element).closest('.ck') || !item.historicalNumber)
          return;
        event.preventDefault();
        event.stopPropagation();
        bulkProgressUi.open({
          selection: { kind: 'through', itemId: item.id },
          origin: event.target as HTMLElement
        });
      }}
    >
      <StatusButton id={item.id} status={status} labelPrefix={`${item.series} ${item.issue}`} />
      <button
        type="button"
        class="ck-row-main"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect(item.id, true)}
      >
        <span class="ck-row-num">{item.historicalNumber ? `#${item.historicalNumber}` : ''}</span>
        <span class="ck-row-copy">
          <span class="ck-row-title">
            {item.series} <b>{issueLabel(item)}</b>
          </span>
          {meta ? <span class="ck-row-meta">{meta}</span> : null}
        </span>
        <span class={`ck-row-status is-${state}`}>{label}</span>
      </button>
    </li>
  );
});

function FocusChecklist({
  items,
  currentId,
  onCurrentId,
  onExit
}: {
  items: readonly Reading[];
  currentId: number | null;
  onCurrentId: (id: number) => void;
  onExit: () => void;
}) {
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === currentId)
  );
  const item = items[index] || items[0];
  const [expanded, setExpanded] = useState(true);
  if (!item) return null;
  const go = (nextIndex: number) => {
    const next = items[nextIndex];
    if (!next) return;
    setExpanded(true);
    onCurrentId(next.id);
    requestAnimationFrame(() => document.getElementById(`hq-${next.id}`)?.focus());
  };
  return (
    <section class="focus-reader" aria-label="Modo foco da Checklist">
      <header class="focus-reader-head">
        <div>
          <span class="lbl">Modo foco</span>
          <b>Sequência do plano ativo</b>
          <span class="mu sm">
            Leitura {index + 1} de {items.length} neste filtro
          </span>
        </div>
        <button class="btn g focus-exit" type="button" onClick={onExit}>
          Sair do foco
        </button>
      </header>
      <div class="focus-reader-card">
        <IssueRow
          key={item.id}
          item={item}
          open={expanded}
          onOpenChange={(_id, nextOpen) => setExpanded(nextOpen)}
        />
      </div>
      <nav class="focus-reader-nav" aria-label="Navegação do modo foco">
        <button
          class="btn g"
          data-focus-nav="previous"
          type="button"
          disabled={index <= 0}
          onClick={() => go(index - 1)}
        >
          <Icon name="arrowLeft" /> Anterior
        </button>
        <button
          class="btn"
          data-focus-nav="next"
          type="button"
          disabled={index >= items.length - 1}
          onClick={() => go(index + 1)}
        >
          Próxima <Icon name="arrowRight" />
        </button>
      </nav>
    </section>
  );
}

function PhaseIndex({
  sections,
  active,
  onGo
}: {
  sections: readonly Section[];
  active: number;
  onGo(index: number): void;
}) {
  return (
    <nav class="ck-phases" aria-label="Fases da jornada">
      <ol>
        {sections.map((section) => {
          const read = section.all.filter((item) => statusOf(item.id) === 'Sim').length;
          const value = percent(read, section.all.length);
          return (
            <li key={section.index}>
              <button
                type="button"
                class="ck-phase-link"
                aria-current={active === section.index ? 'location' : undefined}
                disabled={!section.items.length}
                onClick={() => onGo(section.index)}
                aria-label={`${section.phase.name}, edições #${section.phase.historicalStart} a #${section.phase.historicalEnd}: ${value}% lida`}
              >
                <span class="ck-phase-link-name">{section.phase.name}</span>
                <span class="ck-phase-link-meta">
                  <span>
                    #{section.phase.historicalStart}–#{section.phase.historicalEnd}
                  </span>
                  <span>{value}%</span>
                </span>
                <progress class="ck-phase-link-bar" max={100} value={value} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Checklist() {
  const [query, setQuery] = useState(appState.checklistQuery);
  const [filter, setFilter] = useState<ChecklistFilterValue>(
    (appState.checklistFilter || '') as ChecklistFilterValue
  );
  const requestedItemId =
    appState.focusedItemId ?? readingReturnFor(history.state, location.hash, 'item');
  const focusedItemId = requestedItemId == null ? null : resolveChecklistId(requestedItemId);
  const replacementIds = requestedItemId == null ? undefined : coveredByPanini.get(requestedItemId);
  const progressRevision = useProgressRevision();
  const preferences = useReadingPreferences();
  const design = useDesignPreferences();
  const plan = useMemo(
    () => buildReadingPlan(preferences),
    [preferences.depth, preferences.focusQuery]
  );
  const planSummary = useMemo(() => summarizeReadingPlan(plan, statusOf), [plan, progressRevision]);
  const nextReading = planSummary.next;
  const planPositions = useMemo(
    () => new Map(plan.map((item, index) => [item.id, index + 1])),
    [plan]
  );

  // Um link direto continua acessível, mesmo se a HQ não fizer parte do plano.
  // Essa exceção é mostrada apenas enquanto a rota específica estiver aberta.
  const outsidePlanItem =
    focusedItemId != null && !planPositions.has(focusedItemId)
      ? itemsById[focusedItemId]
      : undefined;
  const orderedItems = useMemo(() => {
    if (!outsidePlanItem) return plan;
    return [...plan, outsidePlanItem].sort((a, b) => a.readingOrder - b.readingOrder);
  }, [plan, outsidePlanItem]);
  const phased = useMemo(() => assignJourneyPhases(orderedItems, journeyPhases), [orderedItems]);
  const sections: Section[] = useMemo(
    () =>
      phased.map((section) => ({
        index: section.index,
        phase: section.phase,
        all: section.items,
        items: section.items.filter(
          (item) =>
            (outsidePlanItem != null && item.id === focusedItemId) ||
            matchesChecklistItem(item, filter, query)
        )
      })),
    [phased, outsidePlanItem, focusedItemId, filter, query, progressRevision]
  );
  const visibleItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const sectionOf = useMemo(() => {
    const map = new Map<number, number>();
    phased.forEach((section) => section.items.forEach((item) => map.set(item.id, section.index)));
    return map;
  }, [phased]);

  const rootRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef(new Map<number, HTMLElement>());
  const sheetRef = useRef<HTMLDialogElement>(null);
  const sheetOrigin = useRef<HTMLElement | null>(null);
  const [layout, setLayout] = useState<Layout>(() =>
    layoutFor(Math.min(innerWidth, 1400) - (innerWidth >= 900 ? 292 : 32))
  );
  const [selectedId, setSelectedId] = useState<number | null>(
    () => focusedItemId ?? nextReading?.id ?? plan[0]?.id ?? null
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [rendered, setRendered] = useState<Set<number>>(() => {
    const start = selectedId == null ? 0 : (sectionOf.get(selectedId) ?? 0);
    return new Set([start]);
  });
  const [activePhase, setActivePhase] = useState(() =>
    selectedId == null ? 0 : (sectionOf.get(selectedId) ?? 0)
  );
  const [focusItemId, setFocusItemId] = useState<number | null>(
    () => focusedItemId ?? nextReading?.id ?? null
  );
  const focusWasActive = useRef(design.focusMode);
  const selectedItem = selectedId == null ? undefined : itemsById[selectedId];

  const renderSection = useCallback((index: number) => {
    setRendered((current) => (current.has(index) ? current : new Set(current).add(index)));
  }, []);

  useEffect(() => {
    setQuery(appState.checklistQuery);
    setFilter((appState.checklistFilter || '') as ChecklistFilterValue);
  }, [appState.checklistQuery, appState.checklistFilter]);

  // A disposição depende da largura disponível, não da janela: a barra lateral
  // e a escala de fonte mudam o espaço real da lista.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => setLayout(layoutFor(root.getBoundingClientRect().width));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (layout !== 'stack') setSheetOpen(false);
  }, [layout]);

  // Link direto pendente: a rolagem até a edição vem antes de montar outras fases.
  const [reveal, setReveal] = useState<number | null>(focusedItemId);

  // Monta as fases conforme se aproximam da área visível.
  useEffect(() => {
    if (reveal != null) return;
    if (design.focusMode || typeof IntersectionObserver === 'undefined') {
      if (typeof IntersectionObserver === 'undefined')
        setRendered(new Set(sections.map((section) => section.index)));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const indexes = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => Number((entry.target as HTMLElement).dataset.phaseIndex));
        if (!indexes.length) return;
        setRendered((current) => {
          if (indexes.every((index) => current.has(index))) return current;
          const next = new Set(current);
          indexes.forEach((index) => next.add(index));
          return next;
        });
      },
      { rootMargin: '1200px 0px' }
    );
    sectionRefs.current.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [design.focusMode, sections, reveal]);

  // Fase atual no índice lateral: a última cujo topo já passou do alto da tela.
  useEffect(() => {
    if (design.focusMode) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = -1;
      for (const [index, element] of sectionRefs.current) {
        if (element.getBoundingClientRect().top <= 160 && index > current) current = index;
      }
      if (current < 0) current = [...sectionRefs.current.keys()].sort((a, b) => a - b)[0] ?? 0;
      setActivePhase(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    addEventListener('scroll', schedule, { passive: true });
    schedule();
    return () => {
      removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [design.focusMode, sections]);

  // Link direto (ou saída do Modo Foco): seleciona, monta a fase, centraliza e foca a linha.
  useLayoutEffect(() => {
    if (focusedItemId == null) return;
    setSelectedId(focusedItemId);
    setReveal(focusedItemId);
  }, [focusedItemId]);
  useLayoutEffect(() => {
    if (reveal == null || design.focusMode) return;
    const index = sectionOf.get(reveal);
    if (index != null) renderSection(index);
    let attempts = 0;
    let frame = 0;
    const focusWhenReady = () => {
      const target = document.getElementById(`hq-${reveal}`);
      if (target) {
        target.scrollIntoView({ block: 'center', behavior: 'instant' });
        target.focus({ preventScroll: true });
        setReveal(null);
      } else if (++attempts < 45) frame = requestAnimationFrame(focusWhenReady);
    };
    frame = requestAnimationFrame(focusWhenReady);
    return () => cancelAnimationFrame(frame);
  }, [reveal, design.focusMode, sectionOf]);

  // Sem link direto, quem já avançou na leitura começa na fase da próxima HQ.
  useEffect(() => {
    if (focusedItemId != null || design.focusMode || query || !nextReading) return;
    const index = sectionOf.get(nextReading.id) ?? 0;
    if (index === 0) return;
    renderSection(index);
    const frame = requestAnimationFrame(() => {
      const section = sectionRefs.current.get(index);
      if (section)
        scrollTo({
          top: Math.max(0, section.getBoundingClientRect().top + scrollY - 8),
          behavior: 'instant'
        });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Só ao ATIVAR o modo foco começa na próxima leitura da Home.
  // Progresso e re-renderizações posteriores não reiniciam a posição escolhida.
  useEffect(() => {
    if (design.focusMode && !focusWasActive.current) {
      setFocusItemId(
        focusedItemId ??
          visibleItems.find((item) => statusOf(item.id) === 'Não')?.id ??
          visibleItems[0]?.id ??
          null
      );
    }
    focusWasActive.current = design.focusMode;
  }, [design.focusMode]);
  useEffect(() => {
    if (!design.focusMode) return;
    const ids = visibleItems.map((item) => item.id);
    setFocusItemId((current) =>
      reconcileFocusSelection(ids, current, catalogPositions, (id) => statusOf(id) === 'Não')
    );
  }, [design.focusMode, visibleItems]);
  useEffect(() => {
    if (design.focusMode && focusedItemId != null) setFocusItemId(focusedItemId);
  }, [design.focusMode, focusedItemId]);

  // Folha inferior no celular: <dialog> modal para prender o foco e responder a Esc.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    if (sheetOpen && !sheet.open) sheet.showModal();
    if (!sheetOpen && sheet.open) sheet.close();
  }, [sheetOpen]);
  const closeSheet = useCallback((restoreFocus = true) => {
    setSheetOpen(false);
    sheetRef.current?.close();
    const origin = sheetOrigin.current;
    sheetOrigin.current = null;
    if (restoreFocus) setTimeout(() => origin?.focus?.(), 0);
    return origin;
  }, []);

  const onSelect = useCallback((id: number, open: boolean) => {
    setSelectedId(id);
    if (!open) return;
    if (rootRef.current?.dataset.layout === 'stack') {
      sheetOrigin.current = document.activeElement as HTMLElement | null;
      setSheetOpen(true);
    }
  }, []);

  const goToPhase = (index: number) => {
    renderSection(index);
    requestAnimationFrame(() => {
      const section = sectionRefs.current.get(index);
      if (!section) return;
      scrollTo({
        top: Math.max(0, section.getBoundingClientRect().top + scrollY - 8),
        behavior: 'instant'
      });
      section.querySelector<HTMLElement>('.ck-phase-title')?.focus({ preventScroll: true });
    });
  };

  const changeFilter = (next: ChecklistFilterValue) => {
    setFilter(next);
    appState.checklistFilter = next;
    router.replaceChecklistState();
  };
  const changeQuery = (next: string) => {
    setQuery(next);
    appState.checklistQuery = next;
    window.clearTimeout(window._t);
    window._t = window.setTimeout(() => router.replaceChecklistState(), 180);
  };
  const clearSearch = () => {
    setQuery('');
    setFilter('');
    appState.checklistQuery = '';
    appState.checklistFilter = '';
    router.replaceChecklistState();
  };

  const nextId = nextReading?.id;
  const detailFor = (item: Reading, headingId: string, onClose?: (restoreFocus?: boolean) => HTMLElement | null) => {
    const sectionIndex = sectionOf.get(item.id);
    return (
      <ReadingDetail
        key={item.id}
        item={item}
        headingId={headingId}
        onClose={onClose}
        isNext={item.id === nextId}
        phaseName={sectionIndex == null ? undefined : journeyPhases[sectionIndex]?.name}
        position={planPositions.get(item.id)}
        total={plan.length}
      />
    );
  };
  const visibleSections = sections.filter((section) => section.items.length);
  // Mesma altura de --ck-row-h no CSS (2,75rem; 3,25rem no celular): o espaço
  // reservado de uma fase ainda não montada coincide com as linhas reais.
  const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const rowPx = (layout === 'stack' ? 3.25 : 2.75) * remPx;

  return (
    <div ref={rootRef} class="checklist-view" data-layout={layout}>
      {replacementIds ? (
        <div class="list-callout sm" role="status">
          Esta HQ foi substituída na Checklist pelos volumes Panini:{' '}
          {replacementIds.map((id) => `${itemsById[id].series} ${itemsById[id].issue}`).join('; ')}.
          Leia e marque o volume completo.
        </div>
      ) : null}
      {outsidePlanItem ? (
        <p class="checklist-plan-exception sm" role="status">
          Esta HQ foi aberta por link direto e não pertence ao plano ativo. As demais leituras
          seguem seu plano.
        </p>
      ) : null}

      <section
        class={`checklist-overview${design.focusMode ? ' is-focus' : ''}`}
        aria-label="Plano e Modo Foco"
      >
        <div class="checklist-sequence-heading">
          <p class="checklist-plan-line">
            <strong>Plano: {readingDepthName(preferences)}</strong>
            <span class="ck-plan-count">
              {planSummary.read.toLocaleString('pt-BR')} de{' '}
              {planSummary.total.toLocaleString('pt-BR')} lidas
            </span>
            <button
              class="plan-link"
              type="button"
              onClick={(event) => router.navigate('#configuracoes', event.currentTarget)}
            >
              Alterar plano <span aria-hidden="true">→</span>
            </button>
          </p>
          {nextReading ? (
            <p class="checklist-next-hint sm">
              <b>Próxima:</b> {nextReading.series} {nextReading.issue}
            </p>
          ) : (
            <p class="checklist-next-hint sm">
              {plan.length
                ? 'Nenhuma leitura pendente neste plano.'
                : 'O plano atual não contém leituras.'}
            </p>
          )}
        </div>
        <div class="checklist-overview-actions">
          {nextReading ? (
            <button
              class="btn"
              type="button"
              onClick={(event) =>
                router.navigate(`#checklist/hq/${nextReading.id}`, event.currentTarget)
              }
            >
              Ir à próxima
            </button>
          ) : null}
          <button
            type="button"
            class="btn g focus-mode-button"
            data-focus-toggle
            aria-pressed={design.focusMode}
            aria-describedby="focus-mode-description"
            onClick={() => designPreferences.set({ focusMode: !design.focusMode })}
          >
            <Icon name={design.focusMode ? 'check' : 'book'} />{' '}
            {design.focusMode ? 'Desativar Modo Foco' : 'Ativar Modo Foco'}
          </button>
          <span id="focus-mode-description" class="sr-only">
            Mostra uma edição por vez, na ordem do plano.
          </span>
        </div>
      </section>

      <div class="checklist-toolbar ui-toolbar ck-toolbar">
        <ListSearch
          label="Buscar na Checklist"
          placeholder="Buscar série, edição ou arco"
          value={query}
          onChange={changeQuery}
        />
        <div class="ck-segmented" role="group" aria-label="Mostrar leituras">
          {FILTERS.map(([value, label]) => (
            <button
              key={value || 'all'}
              type="button"
              aria-pressed={filter === value}
              onClick={() => changeFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {layout !== 'wide' && !design.focusMode && visibleSections.length > 1 ? (
          <label class="ck-phase-select">
            <span class="sr-only">Ir para a fase</span>
            <select
              value={String(activePhase)}
              onChange={(event) => goToPhase(Number(event.currentTarget.value))}
            >
              {visibleSections.map((section) => (
                <option key={section.index} value={String(section.index)}>
                  Fase {section.index + 1}: {section.phase.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button
          class="btn g bulk-open-button"
          type="button"
          onClick={(event) => bulkProgressUi.open({ origin: event.currentTarget })}
        >
          Ações em lote <kbd>B</kbd>
        </button>
      </div>
      <p class="mu sm ui-list-count">
        {visibleItems.length} {visibleItems.length === 1 ? 'leitura' : 'leituras'} na sequência ·{' '}
        {planSummary.pending} pendentes no plano · {planSummary.read} lidas · {planSummary.skipped}{' '}
        puladas. Anuais e outras leituras aparecem na posição em que devem ser lidas.
      </p>

      {!visibleItems.length ? (
        <ScreenState
          kind="empty"
          title="Nenhuma leitura encontrada"
          message="A busca ou o filtro atual não corresponde a nenhuma leitura do plano ativo."
          actionLabel="Limpar busca e filtros"
          onAction={clearSearch}
        />
      ) : design.focusMode ? (
        <FocusChecklist
          items={visibleItems}
          currentId={focusItemId}
          onCurrentId={setFocusItemId}
          onExit={() => {
            if (focusItemId != null) {
              setSelectedId(focusItemId);
              setReveal(focusItemId);
            }
            designPreferences.set({ focusMode: false });
          }}
        />
      ) : (
        <div class="ck-body">
          {layout === 'wide' ? (
            <PhaseIndex sections={sections} active={activePhase} onGo={goToPhase} />
          ) : null}
          <div
            class="ck-list checklist-sequence-list content-list ui-list"
            data-reading-sequence="true"
          >
            {visibleSections.map((section) => {
              const read = section.all.filter((item) => statusOf(item.id) === 'Sim').length;
              return (
                <section
                  key={section.index}
                  class="ck-phase"
                  data-phase-index={section.index}
                  aria-labelledby={`ck-phase-${section.index}`}
                  ref={(element) => {
                    if (element) sectionRefs.current.set(section.index, element);
                    else sectionRefs.current.delete(section.index);
                  }}
                >
                  <header class="ck-phase-head">
                    <h2 id={`ck-phase-${section.index}`} class="ck-phase-title" tabIndex={-1}>
                      {section.phase.name}
                    </h2>
                    <span class="ck-phase-meta">
                      #{section.phase.historicalStart}–#{section.phase.historicalEnd} · {read}/
                      {section.all.length} lidas
                    </span>
                  </header>
                  <PhaseAbout phase={section.phase} index={section.index} />
                  {rendered.has(section.index) ? (
                    <ul class="ck-rows">
                      {section.items.map((item) => (
                        <ChecklistRow
                          key={item.id}
                          item={item}
                          selected={item.id === selectedId}
                          isNext={item.id === nextId}
                          onSelect={onSelect}
                        />
                      ))}
                    </ul>
                  ) : (
                    <svg
                      class="ck-rows-placeholder"
                      width="1"
                      height={section.items.length * rowPx}
                      aria-hidden="true"
                    />
                  )}
                </section>
              );
            })}
          </div>
          {layout !== 'stack' && selectedItem ? (
            <aside class="ck-detail" aria-label="Detalhes da leitura">
              {detailFor(selectedItem, 'ck-detail-title')}
            </aside>
          ) : null}
        </div>
      )}

      <dialog
        ref={sheetRef}
        class="ck-sheet"
        aria-labelledby="ck-sheet-title"
        onCancel={(event) => {
          event.preventDefault();
          closeSheet();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeSheet();
        }}
      >
        {sheetOpen && selectedItem ? (
          <div class="ck-sheet-panel">
            <span class="ck-sheet-grip" aria-hidden="true" />
            {detailFor(selectedItem, 'ck-sheet-title', closeSheet)}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
