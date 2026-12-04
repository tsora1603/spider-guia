import { useMemo, useState } from 'preact/hooks';
import {
  checklistReadings,
  coveredByPanini,
  itemsById,
  journeyPhases,
  readings
} from '../data/model';
import { statusOf } from '../state/progress-store';
import { useProgressRevision } from '../ui/hooks';
import { markUpTo, requestStatus, router } from '../runtime/controller';
import { percent } from './Progress';
import { Icon } from './Icon';
import type { ProgressStatus } from '../state/types';

type Tile = { n: number; id: number; volumeId?: number };

// Uma posição por edição histórica. As HQs reunidas em volumes Panini não
// aparecem sozinhas na Checklist: o quadrado mostra e abre o volume completo.
const tiles: Tile[] = (() => {
  const byNumber = new Map<number, Tile>();
  for (const item of checklistReadings) {
    if (item.type === 'Principal' && item.historicalNumber != null)
      byNumber.set(item.historicalNumber, { n: item.historicalNumber, id: item.id });
  }
  for (const item of readings) {
    if (
      item.type !== 'Principal' ||
      item.historicalNumber == null ||
      byNumber.has(item.historicalNumber)
    )
      continue;
    const volumeId = coveredByPanini.get(item.id)?.[0];
    if (volumeId != null)
      byNumber.set(item.historicalNumber, { n: item.historicalNumber, id: item.id, volumeId });
  }
  return [...byNumber.values()].sort((a, b) => a.n - b.n);
})();
const phaseTiles = journeyPhases.map((phase) =>
  tiles.filter((tile) => tile.n >= phase.historicalStart && tile.n <= phase.historicalEnd)
);
const tileStatus = (tile: Tile): ProgressStatus => statusOf(tile.volumeId ?? tile.id);
const stateLabel = (status: ProgressStatus, next: boolean) =>
  status === 'Sim' ? 'lida' : status === 'Pulei' ? 'pulada' : next ? 'próxima leitura' : 'por ler';

/**
 * Grade de marcação da Hoje: substitui o antigo “Já li até…”. Um toque alterna
 * uma edição; “Tudo até ela” (ou Shift+clique) registra a linha principal até
 * aquele número, com prévia, confirmação e desfazer.
 */
export function ReadingGrid() {
  useProgressRevision();
  const nextTile = tiles.find((tile) => tileStatus(tile) === 'Não');
  const [phaseIndex, setPhaseIndex] = useState(() => {
    const found = nextTile ? phaseTiles.findIndex((list) => list.includes(nextTile)) : -1;
    return found < 0 ? 0 : found;
  });
  const [mode, setMode] = useState<'one' | 'through'>('one');
  const phase = journeyPhases[phaseIndex];
  const current = phaseTiles[phaseIndex] || [];
  const phaseProgress = useMemo(
    () =>
      phaseTiles.map((list) =>
        percent(list.filter((tile) => tileStatus(tile) === 'Sim').length, list.length)
      ),
    [tiles.map(tileStatus).join('')]
  );
  const readInPhase = current.filter((tile) => tileStatus(tile) === 'Sim').length;

  const onTile = (event: MouseEvent, tile: Tile) => {
    const origin = event.currentTarget as HTMLElement;
    if (tile.volumeId != null) {
      router.navigate(`#checklist/hq/${tile.volumeId}`, origin);
      return;
    }
    if (mode === 'through' || event.shiftKey) {
      void markUpTo(tile.n).catch(() => undefined);
      return;
    }
    requestStatus(tile.id, 'Sim', origin);
  };

  return (
    <section class="home-upto home-grid" aria-labelledby="home-grid-title">
      <div class="home-grid-head">
        <div>
          <div class="home-eyebrow">Marcação rápida</div>
          <h3 id="home-grid-title">Marque o que já leu</h3>
          <p class="mu sm">
            Toque numa edição para marcar ou desmarcar. Para registrar várias de uma vez, escolha
            “Tudo até ela” ou use Shift+clique: você confere a prévia antes de salvar e pode
            desfazer.
          </p>
        </div>
        <div class="ck-segmented home-grid-mode" role="group" aria-label="Ao tocar numa edição">
          <button type="button" aria-pressed={mode === 'one'} onClick={() => setMode('one')}>
            Só esta
          </button>
          <button
            type="button"
            aria-pressed={mode === 'through'}
            onClick={() => setMode('through')}
          >
            Tudo até ela
          </button>
        </div>
      </div>

      <svg
        class="home-grid-strip"
        viewBox={`0 0 ${tiles.length} 10`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {journeyPhases.map((entry, index) => {
          const x = phaseTiles.slice(0, index).reduce((sum, list) => sum + list.length, 0);
          const width = Math.max(1, phaseTiles[index].length - 2);
          return (
            <g
              key={entry.name}
              class={index === phaseIndex ? 'is-current' : undefined}
              onClick={() => setPhaseIndex(index)}
            >
              <title>{entry.name}</title>
              <rect class="home-grid-strip-track" x={x} y={0} width={width} height={10} rx={2} />
              <rect
                class="home-grid-strip-fill"
                x={x}
                y={0}
                width={(width * phaseProgress[index]) / 100}
                height={10}
                rx={2}
              />
            </g>
          );
        })}
      </svg>

      <div class="home-grid-nav">
        <button
          type="button"
          class="home-grid-step"
          aria-label="Fase anterior"
          disabled={phaseIndex === 0}
          onClick={() => setPhaseIndex((index) => Math.max(0, index - 1))}
        >
          <Icon name="arrowLeft" />
        </button>
        <label class="home-grid-phase">
          <span class="sr-only">Fase exibida na grade</span>
          <select
            value={String(phaseIndex)}
            onChange={(event) => setPhaseIndex(Number(event.currentTarget.value))}
          >
            {journeyPhases.map((entry, index) => (
              <option key={entry.name} value={String(index)}>
                Fase {index + 1} · {entry.name} · #{entry.historicalStart}–#{entry.historicalEnd}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          class="home-grid-step"
          aria-label="Próxima fase"
          disabled={phaseIndex === journeyPhases.length - 1}
          onClick={() => setPhaseIndex((index) => Math.min(journeyPhases.length - 1, index + 1))}
        >
          <Icon name="arrowRight" />
        </button>
        <span class="home-grid-count" aria-live="polite">
          {readInPhase} de {current.length} lidas nesta fase
        </span>
      </div>

      <div
        class="home-grid-tiles"
        role="group"
        aria-label={`Edições de ${phase.name}, #${phase.historicalStart} a #${phase.historicalEnd}`}
        data-mode={mode}
      >
        {current.map((tile) => {
          const status = tileStatus(tile);
          const isNext = tile === nextTile;
          const volume = tile.volumeId != null ? itemsById[tile.volumeId] : undefined;
          const state =
            status === 'Sim'
              ? 'read'
              : status === 'Pulei'
                ? 'skipped'
                : isNext
                  ? 'next'
                  : 'pending';
          const label = volume
            ? `Edição #${tile.n}: no volume Panini ${volume.series} ${volume.issue} (${stateLabel(status, false)}). Abrir o volume na Checklist`
            : mode === 'through'
              ? `Marcar como lidas todas as edições até a #${tile.n} (agora ${stateLabel(status, isNext)})`
              : `Edição #${tile.n}: ${stateLabel(status, isNext)}`;
          return (
            <button
              key={tile.n}
              type="button"
              class={`home-tile is-${state}${volume ? ' is-panini' : ''}`}
              data-number={tile.n}
              aria-pressed={volume || mode === 'through' ? undefined : status === 'Sim'}
              aria-label={label}
              title={label}
              onClick={(event) => onTile(event, tile)}
            >
              {tile.n}
            </button>
          );
        })}
      </div>

      <ul class="home-grid-legend" aria-label="Legenda">
        <li>
          <span class="home-tile-swatch is-read" />
          Lida
        </li>
        <li>
          <span class="home-tile-swatch is-next" />
          Próxima da linha principal
        </li>
        <li>
          <span class="home-tile-swatch is-pending" />
          Por ler
        </li>
        <li>
          <span class="home-tile-swatch is-skipped" />
          Pulada
        </li>
        {current.some((tile) => tile.volumeId != null) ? (
          <li>
            <span class="home-tile-swatch is-panini" />
            Em volume Panini
          </li>
        ) : null}
      </ul>
    </section>
  );
}
