import { describe, expect, it } from 'vitest';
import { buildPlannerDepartureAt, formatSaoPauloTime } from './plannerDate';

describe('planner date and time in São Paulo', () => {
  const now = new Date('2026-12-13T02:00:00.000Z');

  it('shows São Paulo wall-clock time independent of the browser timezone', () => {
    expect(formatSaoPauloTime(now)).toBe('23:00');
  });

  it('anchors the selected departure to the São Paulo civil day', () => {
    expect(buildPlannerDepartureAt(now, '23:00')).toBe('2026-12-13T02:00:00.000Z');
  });
});
