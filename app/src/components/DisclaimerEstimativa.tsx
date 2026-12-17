import { Info } from 'lucide-react';

export function DisclaimerEstimativa() {
  return (
    <p className="flex items-start gap-2 text-xs leading-snug text-text-secondary">
      <Info className="size-4 shrink-0" aria-hidden="true" />
      Estimativas pelo trajeto previsto, sem atualização em tempo real. O trânsito pode alterar os
      horários.
    </p>
  );
}
