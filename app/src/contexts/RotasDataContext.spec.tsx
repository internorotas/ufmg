/* @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RotasDataProvider, useRotasData } from './RotasDataContext';

const mocks = vi.hoisted(() => ({
  session: {
    transitToken: null as string | null,
    disabled: true,
    challengeVersion: 0,
    onTurnstileSuccess: vi.fn(),
    onTurnstileError: vi.fn(),
  },
  fetchData: vi.fn(),
}));

vi.mock('@/features/transit-data/hooks/useTransitSession', () => ({
  useTransitSession: () => mocks.session,
}));
vi.mock('@/services/api/transitApi', () => ({
  fetchTransitDataBinary: mocks.fetchData,
  setCurrentTransitToken: vi.fn(),
}));
vi.mock('@/data/linhas', () => ({ default: { categoriasDias: [] } }));
vi.mock('@/data/paradas', () => ({ default: { paradas: [] } }));

function renderData() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <RotasDataProvider>{children}</RotasDataProvider>
    </QueryClientProvider>
  );
  return renderHook(() => useRotasData(), { wrapper });
}

describe('Origem dos dados de transporte', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.transitToken = null;
  });

  it('usa referências locais sem data inventada quando o desafio falha', async () => {
    const { result } = renderData();
    await waitFor(() => expect(result.current.isLoadingData).toBe(false));
    expect(result.current.dataSource).toBe('source-fallback');
    expect(result.current.dataUpdatedAt).toBe('');
    expect(result.current.isOfflineDataFallback).toBe(true);
    expect(mocks.fetchData).not.toHaveBeenCalled();
  });

  it('usa a resposta binária e registra o instante da consulta', async () => {
    mocks.session.transitToken = 'valid';
    mocks.fetchData.mockResolvedValue({ linhas: { categoriasDias: [] }, paradas: [] });
    const { result } = renderData();
    await waitFor(() => expect(result.current.dataSource).toBe('api'));
    expect(result.current.dataUpdatedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(mocks.fetchData).toHaveBeenCalledWith('valid', expect.any(AbortSignal));
  });

  it.each([401, 503])('usa referências locais quando a API responde %s', async (status) => {
    mocks.session.transitToken = 'expired';
    mocks.fetchData.mockRejectedValue(new Error(`Erro HTTP ${status}`));
    const { result } = renderData();
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isLoadingData).toBe(false));
    expect(result.current.dataSource).toBe('source-fallback');
    expect(result.current.dataUpdatedAt).toBe('');
  });
});
