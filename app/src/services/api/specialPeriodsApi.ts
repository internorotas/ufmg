import { resolveApiEndpoint, withTenantHeaders } from '@/services/api/apiClient';

export interface SpecialPeriodApiItem {
  nome: string;
  tipo: 'ferias' | 'recesso' | 'mineirao' | 'evento' | 'feriado';
  dataInicio: string;
  dataFim: string;
}

export type CalendarCoverage = 'completa' | 'parcial' | 'desconhecida';

export interface SpecialPeriodsSnapshot {
  periodos: SpecialPeriodApiItem[];
  cobertura?: CalendarCoverage;
}

export async function fetchSpecialPeriods(): Promise<SpecialPeriodsSnapshot> {
  const endpoint = resolveApiEndpoint('/v1/transit/special-periods');
  const headers = withTenantHeaders({ Accept: 'application/json' });

  const response = await fetch(endpoint, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'include',
    headers,
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status} ao buscar períodos especiais`);
  }

  return (await response.json()) as SpecialPeriodsSnapshot;
}
