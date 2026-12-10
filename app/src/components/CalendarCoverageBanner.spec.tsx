// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarCoverageBanner } from './CalendarCoverageBanner';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('CalendarCoverageBanner', () => {
  it('shows no warning when coverage is complete', () => {
    const { container } = render(<CalendarCoverageBanner status="completa" />);
    expect(container.textContent).toBe('');
  });

  it.each([
    ['parcial', 'cobertura do calendário para hoje é parcial'],
    ['desconhecida', 'cobertura do calendário para hoje não foi informada'],
    ['erro', 'Não foi possível atualizar o calendário'],
  ] as const)('shows the %s warning', (status, text) => {
    render(<CalendarCoverageBanner status={status} />);
    expect(screen.getByText(new RegExp(text))).toBeTruthy();
  });
});
