import { toSaoPauloDate } from '@/lib/time';

export function formatSaoPauloTime(date: Date): string {
  const saoPauloDate = toSaoPauloDate(date);
  return `${String(saoPauloDate.getHours()).padStart(2, '0')}:${String(saoPauloDate.getMinutes()).padStart(2, '0')}`;
}

export function buildPlannerDepartureAt(now: Date, departureTime: string): string {
  const saoPauloDate = toSaoPauloDate(now);
  const todayIso = `${saoPauloDate.getFullYear()}-${String(saoPauloDate.getMonth() + 1).padStart(2, '0')}-${String(saoPauloDate.getDate()).padStart(2, '0')}`;
  return new Date(`${todayIso}T${departureTime}:00-03:00`).toISOString();
}
