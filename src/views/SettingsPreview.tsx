import { useMemo } from 'preact/hooks';
import { joinSpoilerText } from '../spoilers/model';
import type { Reading } from '../data/model';
import { statusOf } from '../state/progress-store';
import { useProgressRevision } from '../ui/hooks';
import { SpoilerText, useSpoilerLevel } from '../components/SpoilerText';
import { shortIssueLabel } from '../components/ReadingDetail';
import { useReadingPreferences } from '../preferences/hooks';
import { buildReadingPlan } from '../preferences/reading-plan';
import { readingDepthName } from '../preferences/reading-preferences';
import { useDesignPreferences } from '../design/hooks';
import { ProgressBarVisual } from '../design/ProgressVisuals';
import { useReadingDetails } from '../data/hooks';
import { percent } from '../components/Progress';
import { summarizeReadingPlan } from './home-model';

const SPOILER_NAMES = {
  nenhum: 'sem spoilers',
  leve: 'spoilers leves',
  tudo: 'todos os spoilers'
} as const;
const THEME_NAMES = { auto: 'tema automático', light: 'tema claro', dark: 'tema escuro' } as const;
const SCALE_NAMES = {
  compact: 'texto compacto',
  default: 'texto padrão',
  large: 'texto grande'
} as const;

const numberLabel = (item: Reading) =>
  item.historicalNumber ? `#${item.historicalNumber}` : shortIssueLabel(item) || 'Extra';

/**
 * Prévia da Hoje com os dados reais: a próxima leitura do plano escolhido, com a
 * descrição respeitando o nível de spoilers, e as seguintes como aparecem na Checklist.
 * Tema e tamanho do texto já valem para a página inteira, então a prévia os mostra também.
 */
export function SettingsPreview() {
  useProgressRevision();
  const preferences = useReadingPreferences();
  const design = useDesignPreferences();
  const spoilerLevel = useSpoilerLevel();
  const plan = useMemo(
    () => buildReadingPlan(preferences),
    [preferences.depth, preferences.focusQuery]
  );
  const summary = summarizeReadingPlan(plan, statusOf);
  const { item: detailed } = useReadingDetails(summary.next?.id, Boolean(summary.next));
  const next = detailed || summary.next;
  const nextIndex = summary.next ? plan.indexOf(summary.next) : -1;
  const upcoming =
    nextIndex < 0
      ? []
      : plan
          .slice(nextIndex + 1)
          .filter((item) => statusOf(item.id) === 'Não')
          .slice(0, 2);
  const planName = readingDepthName(preferences);
  const description = next ? joinSpoilerText([next.extraNote, next.notes]) : '';
  const settings = [
    planName,
    SPOILER_NAMES[spoilerLevel],
    THEME_NAMES[design.theme],
    SCALE_NAMES[design.fontScale],
    design.focusMode ? 'modo foco' : ''
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <aside class="settings-preview" aria-labelledby="settings-preview-title">
      <div class="settings-preview-label" id="settings-preview-title">
        Prévia · Hoje
      </div>
      <div class="settings-preview-frame">
        {!plan.length ? (
          <p class="settings-preview-empty">
            Nenhuma leitura encontrada para “{preferences.focusQuery}”. Tente outro nome de arco,
            personagem ou filme.
          </p>
        ) : !next ? (
          <p class="settings-preview-empty">
            Você leu ou pulou todas as edições do plano {planName}.
          </p>
        ) : (
          <>
            <div class="settings-preview-progress">
              <span>Próxima leitura</span>
              <span>
                {summary.read.toLocaleString('pt-BR')} de {plan.length.toLocaleString('pt-BR')}{' '}
                lidas
              </span>
            </div>
            <ProgressBarVisual
              value={percent(summary.read, plan.length)}
              label={`Progresso no plano ${planName}`}
              className="settings-preview-bar"
            />
            <article class="settings-preview-card">
              <div class="settings-preview-issue">
                <span class="settings-preview-cover" aria-hidden="true">
                  {numberLabel(next)}
                </span>
                <div class="settings-preview-copy">
                  <span class={`tag ${next.weight.startsWith('●') ? 'e' : ''}`}>{next.weight}</span>
                  <b>
                    {next.series} {next.issue}
                  </b>
                  <small>
                    {(nextIndex + 1).toLocaleString('pt-BR')}ª de{' '}
                    {plan.length.toLocaleString('pt-BR')} no plano
                  </small>
                </div>
              </div>
              {description ? (
                <p class="settings-preview-description">
                  <SpoilerText text={description} />
                </p>
              ) : null}
            </article>
            {upcoming.length ? (
              <div class="settings-preview-next">
                <span class="settings-preview-sub">
                  {design.focusMode ? 'Na Checklist, uma por vez' : 'Depois, na Checklist'}
                </span>
                {design.focusMode ? (
                  <div class="settings-preview-focus">
                    <span aria-hidden="true">‹ Anterior</span>
                    <b>{numberLabel(next)}</b>
                    <span aria-hidden="true">Próxima ›</span>
                  </div>
                ) : (
                  <ul>
                    {upcoming.map((item) => (
                      <li key={item.id}>
                        <span class="settings-preview-number">{numberLabel(item)}</span>
                        <span>
                          <span class="settings-preview-title">
                            {item.series} {item.issue}
                          </span>
                          <small>
                            {[item.weight, item.type !== 'Principal' ? item.type : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </>
        )}
      </div>
      <p class="settings-preview-summary">{settings}</p>
      <a class="settings-preview-link" href="#hoje">
        Ir para a Hoje
      </a>
    </aside>
  );
}
