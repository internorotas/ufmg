import { describe, expect, it } from 'vitest';
import { isChristmasSeason } from './christmasSeason';

describe('tema natalino de 2026', () => {
  it.each([
    ['2026-12-15T02:59:59Z', false],
    ['2026-12-15T03:00:00Z', true],
    ['2026-12-25T15:00:00Z', true],
    ['2027-01-07T02:59:59Z', true],
    ['2027-01-07T03:00:00Z', false],
    ['2027-12-25T15:00:00Z', false],
  ] as const)('respeita o dia civil de Belo Horizonte em %s', (instant, expected) => {
    expect(isChristmasSeason(new Date(instant))).toBe(expected);
  });
});
