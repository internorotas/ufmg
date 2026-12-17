import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getCurrentTransitToken } from '@/services/api/transitApi';
import { useTransitSession } from './useTransitSession';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('descarta o token na desmontagem e ignora a troca pendente', async () => {
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ transitToken: 'first' }))
      .mockReturnValueOnce(pending),
  );
  const { result, unmount } = renderHook(useTransitSession);
  await act(() => result.current.onTurnstileSuccess('challenge'));
  expect(getCurrentTransitToken()).toBe('first');
  const exchange = result.current.onTurnstileSuccess('next');
  unmount();
  expect(getCurrentTransitToken()).toBeNull();
  finish(Response.json({ transitToken: 'late' }));
  await exchange;
  expect(getCurrentTransitToken()).toBeNull();
});

it('renova o desafio após falha e antes do vencimento', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ transitToken: 'valid' })),
  );
  const { result, unmount } = renderHook(useTransitSession);
  await act(() => result.current.onTurnstileSuccess('initial'));
  act(() => {
    vi.advanceTimersByTime(10000);
  });
  expect(result.current.challengeVersion).toBe(1);
  await act(() => result.current.onTurnstileSuccess('retry'));
  expect(result.current.transitToken).toBe('valid');
  act(() => {
    vi.advanceTimersByTime(100000);
  });
  expect(result.current.transitToken).toBeNull();
  expect(result.current.challengeVersion).toBe(2);
  unmount();
});
