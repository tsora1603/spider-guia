import { describe, expect, it } from 'vitest';
import { readings } from '../../src/data/model';
import { readThroughSelection } from '../../src/progress/read-through';
import { summarizeReadingPlan } from '../../src/views/home-model';

const current = new Map<number, 'Sim' | 'Pulei'>([
  [2, 'Sim'],
  [3, 'Pulei']
]);
const status = (id: number) => current.get(id) || 'Não';

describe('“tudo até aqui” pela numeração histórica', () => {
  it('a prévia separa pendentes, lidas e puladas, só na linha principal', () => {
    const preview = readThroughSelection(5, readings, status);
    expect(preview.pending).toHaveLength(3);
    expect(preview.alreadyRead).toBe(1);
    expect(preview.skipped).toBe(1);
    expect(preview.pending.every((item) => item.type === 'Principal')).toBe(true);
  });

  it('Amazing Fantasy #15, fora da linha histórica, fica intocada', () => {
    expect(readThroughSelection(5, readings, status).pending.some((item) => item.id === 1)).toBe(
      false
    );
    expect(readThroughSelection(1, readings, status).total).toBe(1);
  });

  it('números fora da faixa não selecionam nada; #1000 fica na linha principal', () => {
    expect(readThroughSelection(0, readings, status).total).toBe(0);
    expect(readThroughSelection(1001, readings, status).total).toBe(0);
    expect(
      readThroughSelection(1000, readings, status).pending.every(
        (item) => item.type === 'Principal'
      )
    ).toBe(true);
  });
});

describe('resumo do plano', () => {
  it('mantém Pulei separado de Sim e respeita readingOrder', () => {
    const summary = summarizeReadingPlan(readings.slice(0, 6), status);
    expect(summary).toMatchObject({ read: 1, skipped: 1, pending: 4 });
    expect(summary.next?.id).toBe(1);
  });

  it('plano sem pendências não tem próxima; plano vazio não inventa progresso', () => {
    expect(
      summarizeReadingPlan([readings[1], readings[2]], (id) => (id === 2 ? 'Sim' : 'Pulei')).next
    ).toBeUndefined();
    expect(summarizeReadingPlan([], status).total).toBe(0);
  });
});
