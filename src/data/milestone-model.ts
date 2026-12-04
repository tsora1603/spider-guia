import { plainText } from '../../data/spoiler-text.mjs';
import { assignJourneyPhases } from '../components/checklist-model';
import {
  checklistReadings,
  journeyPhases,
  milestones,
  normalizeText,
  principalReadings,
  resolveChecklistId
} from './model';
import type { Milestone } from './contracts';

const withoutParentheses = (value: string) =>
  normalizeText(value.replace(/\([^)]*\)/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Leitura da Checklist em que o marco começa. Marcos numerados apontam para a
 * edição histórica (ou para o volume Panini que a reúne); os demais são
 * leituras fora da linha e casam pelo texto de “Onde ler”.
 */
function resolveMilestoneItemId(milestone: Milestone): number | null {
  if (milestone.historicalStart != null) {
    const principal = principalReadings.find(
      (item) => item.historicalNumber === milestone.historicalStart
    );
    return principal ? resolveChecklistId(principal.id) : null;
  }
  const where = withoutParentheses(plainText(milestone.whereToRead));
  const match = checklistReadings.find((item) => {
    if (item.type === 'Principal') return false;
    const label = withoutParentheses(`${item.series} ${item.issue}`);
    if (!label || !where.startsWith(label)) return false;
    return !/^\d/.test(where.slice(label.length));
  });
  return match ? match.id : null;
}

export interface PlacedMilestone {
  milestone: Milestone;
  /** Posição no índice editorial: a chave dos links antigos `?marco=N`. */
  index: number;
  itemId: number | null;
  phaseIndex: number;
}

const phaseByItemId = new Map<number, number>();
for (const section of assignJourneyPhases(checklistReadings, journeyPhases)) {
  for (const item of section.items) phaseByItemId.set(item.id, section.index);
}

export const placedMilestones: PlacedMilestone[] = milestones.map((milestone, index) => {
  const itemId = resolveMilestoneItemId(milestone);
  return {
    milestone,
    index,
    itemId,
    phaseIndex: itemId == null ? -1 : (phaseByItemId.get(itemId) ?? -1)
  };
});

/** Marcos de uma fase, na ordem editorial. */
export const milestonesForPhase = (phaseIndex: number) =>
  placedMilestones.filter((entry) => entry.phaseIndex === phaseIndex);

/** Marco que começa nesta leitura da Checklist, se houver. */
export const milestoneForItem = (itemId: number) =>
  placedMilestones.find((entry) => entry.itemId === itemId)?.milestone ?? null;
