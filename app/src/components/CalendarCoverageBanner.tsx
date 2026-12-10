import { CalendarDays } from 'lucide-react';
import type { CalendarStatus } from '@/config/specialPeriods';
import { SystemBanner } from './SystemBanner';

export function CalendarCoverageBanner({ status }: { status: CalendarStatus | 'carregando' }) {
  if (status === 'completa') return null;

  const message = {
    carregando: 'Consultando o calendário acadêmico…',
    parcial: 'A cobertura do calendário para hoje é parcial. Confirme os horários antes de viajar.',
    desconhecida:
      'A cobertura do calendário para hoje não foi informada. Confirme os horários antes de viajar.',
    erro: 'Não foi possível atualizar o calendário. Os horários exibidos podem estar desatualizados.',
  }[status];

  return (
    <SystemBanner
      variant={status === 'carregando' ? 'info' : 'warning'}
      icon={<CalendarDays aria-hidden="true" />}
      title="Calendário acadêmico"
      description={message}
    />
  );
}
