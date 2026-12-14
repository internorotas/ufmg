import { afterEach, describe, expect, it, vi } from 'vitest';

// We mock the entire time module so we can control "now" without depending on
// the system clock or the São Paulo timezone of the test runner.
vi.mock('../lib/time', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/time')>();
  return {
    ...real,
    // getSaoPauloNow will be replaced per test via vi.mocked()
    getSaoPauloNow: vi.fn(),
  };
});

vi.mock('../services/api/specialPeriodsApi', () => ({
  fetchSpecialPeriods: vi.fn(),
}));

import * as timeMod from '../lib/time';
import { fetchSpecialPeriods, type SpecialPeriodApiItem } from '../services/api/specialPeriodsApi';
import { CategoriaDia } from '../types/data.types';
import {
  getCurrentCalendarPeriod,
  getCurrentSpecialPeriod,
  getLinhaNotRunningMessage,
  initSpecialPeriodsFromApi,
  isHolidayToday,
  isLineAvailableToday,
  isWeekday,
  obterCategoriaDiaAtual,
  shouldDisableRegularSchedules,
  shouldShowVacationSchedules,
} from './specialPeriods';

// ---------------------------------------------------------------------------
// Helper: constrói uma Date local com hora zerada (como getSaoPauloNow faz)
// ---------------------------------------------------------------------------

function makeDay(year: number, month: number, day: number, _dayOfWeek?: number): Date {
  // Meio-dia UTC preserva a mesma data civil em São Paulo e torna o teste
  // independente do fuso configurado no runner.
  return new Date(Date.UTC(year, month - 1, day, 15, 0, 0, 0));
}

// ---------------------------------------------------------------------------
// getCurrentSpecialPeriod
// ---------------------------------------------------------------------------

describe('getCurrentSpecialPeriod', () => {
  afterEach(() => vi.restoreAllMocks());

  it('retorna null quando não há período especial ativo na data', () => {
    // 2025-06-01: antes de qualquer período ativo
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2025, 6, 1));
    expect(getCurrentSpecialPeriod()).toBeNull();
  });

  it('retorna o período ativo quando a data cai dentro do intervalo', () => {
    // Recesso de Julho 2026: 2026-07-05 a 2026-08-02, isActive: true
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 15));
    const period = getCurrentSpecialPeriod();
    expect(period).not.toBeNull();
    expect(period?.name).toBe('Recesso de Julho 2026');
  });

  it('retorna null no dia exatamente antes do início do período', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 4));
    expect(getCurrentSpecialPeriod()).toBeNull();
  });

  it('retorna o período no último dia (endDate inclusivo)', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 8, 2));
    expect(getCurrentSpecialPeriod()).not.toBeNull();
  });

  it('retorna null no dia seguinte ao fim do período', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 8, 3));
    expect(getCurrentSpecialPeriod()).toBeNull();
  });

  it('ignora períodos com isActive: false (Férias de Verão 2025/2026)', () => {
    // 2026-01-10 cai dentro do período de férias, mas isActive = false
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 1, 10));
    expect(getCurrentSpecialPeriod()).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// isWeekday
// ---------------------------------------------------------------------------

describe('isWeekday', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['segunda', 1, true],
    ['terça', 2, true],
    ['quarta', 3, true],
    ['quinta', 4, true],
    ['sexta', 5, true],
    ['sábado', 6, false],
    ['domingo', 0, false],
  ])('%s (getDay=%i) → %s', (_label, dayOfWeek, expected) => {
    const d = makeDay(2026, 7, 5); // base: domingo 5 jul 2026
    // Advance to desired day
    d.setDate(5 + (dayOfWeek === 0 ? 0 : dayOfWeek));
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(d);
    expect(isWeekday()).toBe(expected);
  });
});

// ---------------------------------------------------------------------------
// shouldShowVacationSchedules & shouldDisableRegularSchedules
// ---------------------------------------------------------------------------

describe('shouldShowVacationSchedules', () => {
  afterEach(() => vi.restoreAllMocks());

  it('retorna true quando em período de férias E dia útil', () => {
    // 2026-07-06 é segunda-feira (dentro do Recesso de Julho)
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 6));
    expect(shouldShowVacationSchedules()).toBe(true);
  });

  it('retorna false quando em período de férias MAS sábado', () => {
    // 2026-07-11 é sábado
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 11));
    expect(shouldShowVacationSchedules()).toBe(false);
  });

  it('retorna false quando fora de período de férias em dia útil', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 1)); // setembro
    expect(shouldShowVacationSchedules()).toBe(false);
  });
});

describe('shouldDisableRegularSchedules', () => {
  afterEach(() => vi.restoreAllMocks());

  it('retorna true em qualquer dia dentro do período ativo', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 11)); // sábado
    expect(shouldDisableRegularSchedules()).toBe(true);
  });

  it('retorna false fora de qualquer período ativo', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 1));
    expect(shouldDisableRegularSchedules()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// obterCategoriaDiaAtual
// ---------------------------------------------------------------------------

describe('obterCategoriaDiaAtual', () => {
  afterEach(() => vi.restoreAllMocks());

  it('retorna FeriasERecessos em dia útil dentro do recesso', () => {
    // 2026-07-06 segunda
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 6));
    expect(obterCategoriaDiaAtual()).toBe(CategoriaDia.FeriasERecessos);
  });

  it('retorna Sabado em sábado fora do recesso', () => {
    // 2026-09-05 sábado
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 5));
    expect(obterCategoriaDiaAtual()).toBe(CategoriaDia.Sabado);
  });

  it('retorna DiasUteis em dia útil fora do recesso', () => {
    // 2026-09-07 segunda
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7));
    expect(obterCategoriaDiaAtual()).toBe(CategoriaDia.DiasUteis);
  });

  it('retorna DiasUteis em domingo (não é sábado nem recesso em dia útil)', () => {
    // 2026-09-06 domingo
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 6));
    expect(obterCategoriaDiaAtual()).toBe(CategoriaDia.DiasUteis);
  });
});

// ---------------------------------------------------------------------------
// isLineAvailableToday
// ---------------------------------------------------------------------------

describe('isLineAvailableToday', () => {
  afterEach(() => vi.restoreAllMocks());

  describe(`linha "${CategoriaDia.DiasUteis}"`, () => {
    it('disponível em dia útil fora do recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7)); // segunda
      expect(isLineAvailableToday(CategoriaDia.DiasUteis)).toBe(true);
    });

    it('indisponível em dia útil durante recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 6)); // segunda no recesso
      expect(isLineAvailableToday(CategoriaDia.DiasUteis)).toBe(false);
    });

    it('indisponível no sábado fora do recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 5)); // sábado
      expect(isLineAvailableToday(CategoriaDia.DiasUteis)).toBe(false);
    });
  });

  describe(`linha "${CategoriaDia.Sabado}"`, () => {
    it('disponível no sábado fora do recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 5)); // sábado
      expect(isLineAvailableToday(CategoriaDia.Sabado)).toBe(true);
    });

    it('indisponível no sábado durante recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 11)); // sábado no recesso
      expect(isLineAvailableToday(CategoriaDia.Sabado)).toBe(false);
    });

    it('indisponível em dia útil fora do recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7)); // segunda
      expect(isLineAvailableToday(CategoriaDia.Sabado)).toBe(false);
    });
  });

  describe(`linha "${CategoriaDia.FeriasERecessos}"`, () => {
    it('disponível em dia útil durante recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 6)); // segunda no recesso
      expect(isLineAvailableToday(CategoriaDia.FeriasERecessos)).toBe(true);
    });

    it('indisponível no sábado durante recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 11)); // sábado no recesso
      expect(isLineAvailableToday(CategoriaDia.FeriasERecessos)).toBe(false);
    });

    it('indisponível em dia útil fora do recesso', () => {
      vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7)); // segunda
      expect(isLineAvailableToday(CategoriaDia.FeriasERecessos)).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// getLinhaNotRunningMessage
// ---------------------------------------------------------------------------

describe('getLinhaNotRunningMessage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('linha DiasUteis — suspensa durante férias (dia útil no recesso)', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 6));
    expect(getLinhaNotRunningMessage(CategoriaDia.DiasUteis)).toBe('Linha suspensa durante férias');
  });

  it('linha DiasUteis — não circula aos sábados', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 5)); // sábado fora recesso
    expect(getLinhaNotRunningMessage(CategoriaDia.DiasUteis)).toBe('Linha não circula aos sábados');
  });

  it('linha DiasUteis — não circula aos domingos', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 6)); // domingo
    expect(getLinhaNotRunningMessage(CategoriaDia.DiasUteis)).toBe(
      'Linha não circula aos domingos',
    );
  });

  it('linha Sabado — suspensa durante férias', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 11)); // sábado no recesso
    expect(getLinhaNotRunningMessage(CategoriaDia.Sabado)).toBe('Linha suspensa durante férias');
  });

  it('linha Sabado — circula apenas aos sábados (dia útil fora recesso)', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7)); // segunda
    expect(getLinhaNotRunningMessage(CategoriaDia.Sabado)).toBe('Linha circula apenas aos sábados');
  });

  it('linha FeriasERecessos — circula apenas durante férias (fora do recesso)', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7)); // segunda
    expect(getLinhaNotRunningMessage(CategoriaDia.FeriasERecessos)).toBe(
      'Linha circula apenas durante férias',
    );
  });

  it('linha FeriasERecessos — não circula em fins de semana (sábado no recesso)', () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 7, 11)); // sábado no recesso
    expect(getLinhaNotRunningMessage(CategoriaDia.FeriasERecessos)).toBe(
      'Linha não circula em fins de semana',
    );
  });
});

describe('Fallback de férias de verão 2026/2027', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [2026, 12, 5, false],
    [2026, 12, 6, true],
    [2026, 12, 9, true],
    [2027, 2, 28, true],
    [2027, 3, 1, false],
  ] as const)('classifica %i/%i/%i', (year, month, day, expected) => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(year, month, day));
    expect(shouldDisableRegularSchedules()).toBe(expected);
  });

  it('mantém o fallback em falha de rede', async () => {
    vi.mocked(fetchSpecialPeriods).mockRejectedValue(new Error('offline'));
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 12, 9));

    await initSpecialPeriodsFromApi();

    expect(getCurrentSpecialPeriod()?.name).toBe('Férias de Verão 2026/2027');
    expect(shouldShowVacationSchedules()).toBe(true);
    expect(isLineAvailableToday(CategoriaDia.DiasUteis)).toBe(false);
  });
});

describe('initSpecialPeriodsFromApi', () => {
  afterEach(() => vi.restoreAllMocks());

  it('preserva a data de calendário UTC e expõe o feriado atual', async () => {
    vi.mocked(fetchSpecialPeriods).mockResolvedValue({
      periodos: [
        {
          nome: 'Feriado: Independência do Brasil',
          tipo: 'feriado',
          dataInicio: '2026-09-07T00:00:00.000Z',
          dataFim: '2026-09-07T00:00:00.000Z',
        },
      ],
    });
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 9, 7));

    await initSpecialPeriodsFromApi();

    expect(getCurrentCalendarPeriod()?.name).toBe('Feriado: Independência do Brasil');
    expect(getCurrentSpecialPeriod()).toBeNull();
    expect(isHolidayToday()).toBe(true);
  });

  it('não anuncia circulação de férias em feriado dentro do período', async () => {
    vi.mocked(fetchSpecialPeriods).mockResolvedValue({
      periodos: [
        {
          nome: 'Férias de Verão 2026/2027',
          tipo: 'ferias',
          dataInicio: '2026-12-06T00:00:00.000Z',
          dataFim: '2027-02-28T23:59:59.999Z',
        },
        {
          nome: 'Feriado: Natal',
          tipo: 'feriado',
          dataInicio: '2026-12-25T00:00:00.000Z',
          dataFim: '2026-12-25T00:00:00.000Z',
        },
      ],
    });
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2026, 12, 25));

    await initSpecialPeriodsFromApi();

    expect(isHolidayToday()).toBe(true);
    expect(shouldShowVacationSchedules()).toBe(false);
    expect(isLineAvailableToday(CategoriaDia.FeriasERecessos)).toBe(false);
    expect(getLinhaNotRunningMessage(CategoriaDia.FeriasERecessos)).toBe(
      'Horário não confirmado para este feriado',
    );
    expect(getLinhaNotRunningMessage(CategoriaDia.DiasUteis)).toBe(
      'Horário não confirmado para este feriado',
    );
    expect(getLinhaNotRunningMessage(CategoriaDia.Sabado)).toBe(
      'Horário não confirmado para este feriado',
    );
  });
});

describe('Snapshots de calendário', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['2027-02-30', '2027-03-01'],
    ['2027-01-03', '2027-01-01'],
    ['invalid', '2027-01-03'],
  ])('preserva o último snapshot válido quando recebe %s a %s', async (dataInicio, dataFim) => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2027, 1, 2));
    vi.mocked(fetchSpecialPeriods).mockResolvedValue({
      periodos: [
        {
          nome: 'Recesso válido',
          tipo: 'recesso',
          dataInicio: '2026-12-30',
          dataFim: '2027-01-03',
        },
      ],
    });
    await initSpecialPeriodsFromApi();
    vi.mocked(fetchSpecialPeriods).mockResolvedValue({
      periodos: [{ nome: 'Período inválido', tipo: 'ferias', dataInicio, dataFim }],
    });
    await initSpecialPeriodsFromApi();
    expect(getCurrentSpecialPeriod()?.name).toBe('Recesso válido');
  });

  it('prioriza recesso sobre férias independentemente da ordem da resposta', async () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2027, 1, 2));
    vi.mocked(fetchSpecialPeriods).mockResolvedValue({
      periodos: [
        { nome: 'Férias', tipo: 'ferias', dataInicio: '2026-12-06', dataFim: '2027-02-28' },
        { nome: 'Recesso', tipo: 'recesso', dataInicio: '2026-12-30', dataFim: '2027-01-03' },
      ],
    });
    await initSpecialPeriodsFromApi();
    expect(getCurrentCalendarPeriod()?.name).toBe('Recesso');
    expect(getCurrentSpecialPeriod()?.name).toBe('Recesso');
  });
});

describe('Ordem dos snapshots de calendário', () => {
  it('não restaura um período removido quando uma resposta antiga chega depois', async () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2027, 1, 2));
    let resolveOld!: (items: SpecialPeriodApiItem[]) => void;
    vi.mocked(fetchSpecialPeriods).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOld = (items) => resolve({ periodos: items });
      }),
    );
    const oldRequest = initSpecialPeriodsFromApi();

    vi.mocked(fetchSpecialPeriods).mockResolvedValueOnce({ periodos: [] });
    await initSpecialPeriodsFromApi();
    resolveOld([
      { nome: 'Férias antigas', tipo: 'ferias', dataInicio: '2026-12-06', dataFim: '2027-02-28' },
    ]);
    await oldRequest;

    expect(getCurrentSpecialPeriod()).toBeNull();
  });
});

describe('Cobertura do calendário', () => {
  it.each([
    'completa',
    'parcial',
    'desconhecida',
  ] as const)('informa cobertura %s fornecida pela API', async (cobertura) => {
    vi.mocked(fetchSpecialPeriods).mockResolvedValueOnce({ periodos: [], cobertura });
    expect(await initSpecialPeriodsFromApi()).toBe(cobertura);
  });

  it('trata resposta legada sem cobertura como desconhecida', async () => {
    vi.mocked(fetchSpecialPeriods).mockResolvedValueOnce({ periodos: [] });
    expect(await initSpecialPeriodsFromApi()).toBe('desconhecida');
  });

  it('informa erro de rede sem apagar o último snapshot válido', async () => {
    vi.mocked(timeMod.getSaoPauloNow).mockReturnValue(makeDay(2027, 1, 2));
    vi.mocked(fetchSpecialPeriods).mockResolvedValueOnce({
      periodos: [
        { nome: 'Recesso', tipo: 'recesso', dataInicio: '2027-01-01', dataFim: '2027-01-03' },
      ],
      cobertura: 'parcial',
    });
    await initSpecialPeriodsFromApi();
    vi.mocked(fetchSpecialPeriods).mockRejectedValueOnce(new Error('offline'));
    expect(await initSpecialPeriodsFromApi()).toBe('erro');
    expect(getCurrentSpecialPeriod()?.name).toBe('Recesso');
  });
});
