/* @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/data/linhas', () => ({ default: { categoriasDias: [] } }));
vi.mock('@/data/paradas', () => ({ default: { paradas: [] } }));

describe('Dados locais de transporte', () => {
  it('preserva a origem sem inventar uma data de atualização', async () => {
    const { loadRotasFallbackData } = await import('./RotasService');
    const result = await loadRotasFallbackData();
    expect(result.source).toBe('source-fallback');
    expect(result.updatedAt).toBe('');
    expect(result.service.getTodasParadas()).toEqual([]);
  });
});
