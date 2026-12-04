import { describe, expect, it } from 'vitest';
import { itemsById, journeyPhases, milestones } from '../../src/data/model';
import {
  milestoneForItem,
  milestonesForPhase,
  placedMilestones
} from '../../src/data/milestone-model';

describe('marcos da Jornada na Checklist', () => {
  it('liga todos os marcos a uma leitura e a uma fase', () => {
    expect(placedMilestones).toHaveLength(milestones.length);
    for (const entry of placedMilestones) {
      expect(entry.itemId, String(entry.milestone.title)).not.toBeNull();
      expect(itemsById[entry.itemId!]).toBeTruthy();
      expect(entry.phaseIndex).toBeGreaterThanOrEqual(0);
      expect(entry.phaseIndex).toBeLessThan(journeyPhases.length);
    }
  });

  it('marcos sem número histórico casam com a leitura fora da linha', () => {
    const where = (id: number) => `${itemsById[id].series} ${itemsById[id].issue}`;
    const unnumbered = placedMilestones.filter((entry) => entry.milestone.historicalStart == null);
    expect(unnumbered.map((entry) => where(entry.itemId!))).toEqual([
      'Amazing Fantasy #15',
      'Marvel Super Heroes Secret Wars (Guerras Secretas) #8',
      'Peter Parker, The Spectacular Spider-Man #107–110',
      'Ultimate Spider-Man (2024) #1'
    ]);
    expect(milestoneForItem(1)?.whereToRead).toMatch(/Amazing Fantasy #15/);
  });

  it('cada fase lista os marcos na ordem editorial', () => {
    const all = journeyPhases.flatMap((_, index) =>
      milestonesForPhase(index).map((entry) => entry.index)
    );
    expect([...all].sort((a, b) => a - b)).toEqual(milestones.map((_, index) => index));
    expect(milestonesForPhase(0)[0].milestone.whereToRead).toMatch(/Amazing Fantasy/);
  });
});
