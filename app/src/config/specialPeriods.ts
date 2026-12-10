/**
 * Configuração de períodos especiais (férias e recessos)
 *
 * Este arquivo centraliza a configuração de períodos especiais, facilitando
 * a manutenção e atualização das datas de férias e recessos.
 */

import { getSaoPauloDayOfWeek, getSaoPauloNow, toSaoPauloDate } from '../lib/time';
import { type CalendarCoverage, fetchSpecialPeriods } from '../services/api/specialPeriodsApi';
import { tenantConfig } from '../tenants/tenantConfig';
import { CategoriaDia } from '../types/data.types';

export interface SpecialPeriod {
  startDate: Date;
  endDate: Date;
  name: string;
  tipo: 'ferias' | 'recesso' | 'feriado';
  description: string;
  isActive: boolean;
}

/**
 * Fallback estático usado até a primeira sincronização com a API responder
 * (ou se ela falhar). A fonte de verdade é o calendário escolar da UFMG,
 * sincronizado no backend pelo módulo `academic-calendar` — ver
 * initSpecialPeriodsFromApi().
 */
export const SPECIAL_PERIODS: SpecialPeriod[] = [
  {
    name: 'Férias de Verão 2025/2026',
    tipo: 'ferias',
    description: 'Período de férias e recessos',
    startDate: new Date(2025, 11, 15),
    endDate: new Date(2026, 2, 1),
    isActive: false,
  },
  {
    name: 'Recesso de Julho 2026',
    tipo: 'recesso',
    description: 'Recesso acadêmico de meio de ano',
    startDate: new Date(2026, 6, 5),
    endDate: new Date(2026, 7, 2),
    isActive: true,
  },
  {
    name: 'Férias de Verão 2026/2027',
    tipo: 'ferias',
    description: 'Período de férias e recessos',
    startDate: new Date(2026, 11, 6),
    endDate: new Date(2027, 1, 28),
    isActive: true,
  },
];

let runtimePeriods: SpecialPeriod[] | null = null;
let latestRequest = 0;
export type CalendarStatus = CalendarCoverage | 'erro';
let calendarStatus: CalendarStatus = 'desconhecida';

function currentPeriods(): SpecialPeriod[] {
  return runtimePeriods ?? (tenantConfig.slug === 'ufmg' ? SPECIAL_PERIODS : []);
}

function parseCalendarDate(value: string): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) {
    throw new Error('Data de calendário inválida');
  }
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error('Data de calendário inválida');
  }
  return date;
}

/**
 * Busca os períodos especiais (férias/recesso) e feriados sincronizados a
 * partir do calendário escolar da UFMG e substitui o fallback estático.
 * Deve ser chamada uma vez na inicialização do app. Falhas de
 * rede são silenciosas — o fallback hardcoded continua valendo.
 */
export async function initSpecialPeriodsFromApi(): Promise<CalendarStatus> {
  const request = ++latestRequest;
  try {
    const snapshot = await fetchSpecialPeriods();
    const items = snapshot.periodos;
    const periods: SpecialPeriod[] = [];

    for (const item of items) {
      if (item.tipo !== 'ferias' && item.tipo !== 'recesso' && item.tipo !== 'feriado') {
        continue;
      }

      const startDate = parseCalendarDate(item.dataInicio);
      const endDate = parseCalendarDate(item.dataFim);
      if (startDate > endDate || typeof item.nome !== 'string' || !item.nome.trim()) {
        throw new Error('Período de calendário inválido');
      }
      periods.push({
        name: item.nome,
        tipo: item.tipo,
        description: item.nome,
        startDate,
        endDate,
        isActive: true,
      });
    }

    // Uma resposta antiga não pode desfazer um snapshot mais recente, inclusive vazio.
    if (request === latestRequest) {
      runtimePeriods = periods;
      calendarStatus = ['completa', 'parcial', 'desconhecida'].includes(snapshot.cobertura ?? '')
        ? (snapshot.cobertura ?? 'desconhecida')
        : 'desconhecida';
    }
  } catch {
    // Preserva a última resposta válida ou o fallback inicial; nunca publica um snapshot inválido.
    if (request === latestRequest) calendarStatus = 'erro';
  }
  return calendarStatus;
}

/**
 * Verifica se hoje é um feriado isolado (ex: Tiradentes) sincronizado do
 * calendário escolar da UFMG. Diferente de um período de férias/recesso:
 * é um único dia em que as linhas não circulam mesmo sendo dia útil.
 */
export function isHolidayToday(): boolean {
  return getCurrentCalendarPeriod()?.tipo === 'feriado';
}

function findCurrentPeriod(periods: SpecialPeriod[]): SpecialPeriod | null {
  const nowSp = toSaoPauloDate(getSaoPauloNow());
  const now = new Date(nowSp.getFullYear(), nowSp.getMonth(), nowSp.getDate(), 0, 0, 0, 0);

  for (const period of periods) {
    if (!period.isActive) continue;

    const start = new Date(period.startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(period.endDate);
    end.setHours(23, 59, 59, 999);

    if (now >= start && now <= end) {
      return period;
    }
  }

  return null;
}

export function getCurrentCalendarPeriod(): SpecialPeriod | null {
  const priority = { feriado: 0, recesso: 1, ferias: 2 } as const;
  return findCurrentPeriod(
    [...currentPeriods()].sort((a, b) => priority[a.tipo] - priority[b.tipo]),
  );
}

/**
 * Verifica se estamos atualmente em um período especial ativo
 * @returns {SpecialPeriod | null} O período especial ativo ou null se não houver nenhum
 */
export function getCurrentSpecialPeriod(): SpecialPeriod | null {
  const periods = currentPeriods().filter((period) => period.tipo !== 'feriado');
  return findCurrentPeriod(
    [...periods].sort((a, b) => Number(b.tipo === 'recesso') - Number(a.tipo === 'recesso')),
  );
}

/**
 * Verifica se é um dia útil (segunda a sexta-feira)
 * @returns {boolean} true se for dia útil, false caso contrário
 */
export function isWeekday(): boolean {
  const today = getSaoPauloDayOfWeek(getSaoPauloNow());
  return today >= 1 && today <= 5;
}

/**
 * Verifica se devemos mostrar horários especiais de férias
 * @returns {boolean} true se estiver em período de férias E for dia útil
 */
export function shouldShowVacationSchedules(): boolean {
  const specialPeriod = getCurrentSpecialPeriod();
  return specialPeriod !== null && isWeekday() && !isHolidayToday();
}

/**
 * Verifica se devemos desabilitar horários regulares
 * @returns {boolean} true se estiver em período de férias (independente do dia)
 */
export function shouldDisableRegularSchedules(): boolean {
  return getCurrentSpecialPeriod() !== null;
}

/**
 * Retorna a categoria do dia atual para filtrar linhas corretas.
 */
export function obterCategoriaDiaAtual(): CategoriaDia {
  const today = getSaoPauloDayOfWeek(getSaoPauloNow());
  const isSaturday = today === 6;
  const isWeekday = today >= 1 && today <= 5;
  const specialPeriod = getCurrentSpecialPeriod();
  if (specialPeriod && isWeekday) return CategoriaDia.FeriasERecessos;
  if (isSaturday && !specialPeriod) return CategoriaDia.Sabado;
  return CategoriaDia.DiasUteis;
}

/**
 * Verifica se uma linha está circulando hoje com base na sua categoria.
 */
export function isLineAvailableToday(categoriaDia: CategoriaDia): boolean {
  const today = getSaoPauloDayOfWeek(getSaoPauloNow());
  const isSaturday = today === 6;
  const isSunday = today === 0;
  const isWeekday = today >= 1 && today <= 5;
  const isInVacationPeriod = shouldDisableRegularSchedules();
  const isHoliday = isHolidayToday();

  return (
    (categoriaDia === CategoriaDia.DiasUteis && isWeekday && !isInVacationPeriod && !isHoliday) ||
    (categoriaDia === CategoriaDia.Sabado && isSaturday && !isInVacationPeriod && !isHoliday) ||
    (categoriaDia === CategoriaDia.FeriasERecessos &&
      isInVacationPeriod &&
      !isSaturday &&
      !isSunday &&
      !isHoliday)
  );
}

/**
 * Retorna a mensagem descritiva de por que a linha não está circulando hoje.
 */
export function getLinhaNotRunningMessage(categoriaDia: CategoriaDia): string {
  const today = getSaoPauloDayOfWeek(getSaoPauloNow());
  const isSaturday = today === 6;
  const isSunday = today === 0;
  const isInVacationPeriod = shouldDisableRegularSchedules();
  const isHoliday = isHolidayToday();

  switch (categoriaDia) {
    case CategoriaDia.DiasUteis:
      if (isHoliday) return 'Linha não circula em feriado';
      if (isInVacationPeriod) return 'Linha suspensa durante férias';
      if (isSaturday) return 'Linha não circula aos sábados';
      if (isSunday) return 'Linha não circula aos domingos';
      break;
    case CategoriaDia.Sabado:
      if (isHoliday) return 'Linha não circula em feriado';
      if (isInVacationPeriod) return 'Linha suspensa durante férias';
      return 'Linha circula apenas aos sábados';
    case CategoriaDia.FeriasERecessos:
      if (isHoliday) return 'Linha não circula em feriado';
      if (!isInVacationPeriod) return 'Linha circula apenas durante férias';
      if (isSaturday || isSunday) return 'Linha não circula em fins de semana';
      break;
  }
  return 'Linha não está circulando';
}
