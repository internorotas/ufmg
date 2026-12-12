import { describe, expect, it, vi } from 'vitest';
import { isLineAvailableToday } from '../config/specialPeriods';
import { CategoriaDia, type CategoriaLinhas, type Linha } from '../types/data.types';
import { getActiveCategoryLinhas } from './useLinhasFilter';

vi.mock('../config/specialPeriods', () => ({
  getCurrentSpecialPeriod: () => null,
  isLineAvailableToday: vi.fn(),
}));
vi.mock('../lib/time', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/time')>()),
  getSaoPauloDayOfWeek: () => 1,
}));

const linha = { idRota: '1', categoriaDia: CategoriaDia.DiasUteis } as Linha;
const dados: CategoriaLinhas = {
  categoriasDias: [
    { id: 1, categoriaDia: CategoriaDia.DiasUteis, displayName: 'Dias úteis', linhas: [linha] },
  ],
};

describe('getActiveCategoryLinhas', () => {
  it('exclui linhas indisponíveis no feriado', () => {
    vi.mocked(isLineAvailableToday).mockReturnValue(false);
    expect(getActiveCategoryLinhas(dados)).toEqual([]);
  });

  it('mantém linhas disponíveis na categoria atual', () => {
    vi.mocked(isLineAvailableToday).mockReturnValue(true);
    expect(getActiveCategoryLinhas(dados)).toEqual([linha]);
  });
});
