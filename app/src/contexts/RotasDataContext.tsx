import { useQuery } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useTransitSession } from '@/features/transit-data/hooks/useTransitSession';
import { fetchTransitDataBinary, setCurrentTransitToken } from '@/services/api/transitApi';
import {
  type IRotasService,
  loadRotasFallbackData,
  type RotasDataSource,
  type RotasLoadResult,
  RotasService,
  RotasServiceImpl,
} from '@/services/RotasService';
import { tenantSlug } from '@/tenants/tenantConfig';
import type { CategoriaLinhas, Parada } from '@/types/data.types';

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

// ponytail: API vanilla do Turnstile — @marsidev/react-turnstile injeta <script> dinâmico
// que o Rocket Loader do Cloudflare intercepta e quebra. Usar window.turnstile direto
// evita esse problema. Se precisar de mais features (reset, remove), consultar
// https://developers.cloudflare.com/turnstile/troubleshooting/javascript-api/
interface TurnstileWindow {
  turnstile?: {
    render: (
      container: string | HTMLElement,
      options: {
        sitekey: string;
        size?: string;
        callback?: (token: string) => void;
        'error-callback'?: () => void;
        'expired-callback'?: () => void;
        action?: string;
      },
    ) => string;
    execute: (widgetId: string) => void;
    remove: (widgetId: string) => void;
  };
}

export interface RotasDataContextData {
  linhasData: CategoriaLinhas;
  todasParadas: Parada[];
  isLoadingData: boolean;
  dataError: string | null;
  dataSource: RotasDataSource;
  dataVersion: string;
  dataUpdatedAt: string;
  isOfflineDataFallback: boolean;
  rotasService: IRotasService;
}

interface RotasDataProviderProps {
  children: ReactNode;
}

const RotasDataContext = createContext<RotasDataContextData | undefined>(undefined);

export function RotasDataProvider({ children }: RotasDataProviderProps) {
  const [fallback, setFallback] = useState<RotasLoadResult | null>(null);
  const [fallbackError, setFallbackError] = useState(false);
  const turnstileWidgetRef = useRef<string | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const transitSession = useTransitSession();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const token = transitSession.transitToken;

  const transitQuery = useQuery({
    queryKey: ['transit', 'data', tenantSlug, userId],
    queryFn: () => {
      if (!token) throw new Error('Sessão de trânsito indisponível');
      return fetchTransitDataBinary(token);
    },
    enabled: Boolean(token),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    retry: 1,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    let active = true;
    void loadRotasFallbackData().then(
      (result) => {
        if (active) setFallback(result);
      },
      () => {
        if (active) setFallbackError(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (transitQuery.error?.message.includes('401')) {
      setCurrentTransitToken(null);
      transitSession.onTurnstileError();
    }
  }, [transitQuery.error, transitSession.onTurnstileError]);

  const apiService = useMemo(
    () =>
      transitQuery.data
        ? RotasServiceImpl.fromData(transitQuery.data.linhas, {
            paradas: transitQuery.data.paradas,
          })
        : null,
    [transitQuery.data],
  );
  const rotasService = apiService ?? fallback?.service ?? RotasService;
  const dataSource: RotasDataSource = apiService ? 'api' : 'source-fallback';
  const dataVersion = apiService ? 'v1' : (fallback?.dataVersion ?? 'unknown');
  const dataUpdatedAt = apiService ? new Date(transitQuery.dataUpdatedAt).toISOString() : '';
  const isLoadingData = !apiService && !fallback && !fallbackError;
  const dataError =
    fallbackError && !apiService ? 'Não foi possível carregar os dados de linhas e paradas.' : null;

  const handleTurnstileSuccess = useCallback(
    (token: string) => {
      void transitSession.onTurnstileSuccess(token);
    },
    [transitSession.onTurnstileSuccess],
  );

  // Renderiza Turnstile via API vanilla (sem depender do React wrapper que o Rocket Loader quebra)
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || transitSession.disabled) return;

    const container = turnstileContainerRef.current;
    if (!container) return;

    const tw = (window as unknown as TurnstileWindow).turnstile;
    if (!tw) return;

    const widgetId = tw.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      size: 'compact',
      callback: handleTurnstileSuccess,
      'error-callback': transitSession.onTurnstileError,
      'expired-callback': transitSession.onTurnstileError,
    });
    turnstileWidgetRef.current = widgetId;

    return () => {
      if (turnstileWidgetRef.current) {
        tw.remove(turnstileWidgetRef.current);
        turnstileWidgetRef.current = null;
      }
    };
  }, [transitSession.disabled, handleTurnstileSuccess, transitSession.onTurnstileError]);

  const linhasData = useMemo(() => rotasService.getTodasLinhas(), [rotasService]);
  const todasParadas = useMemo(() => rotasService.getTodasParadas(), [rotasService]);

  const contextValue = useMemo<RotasDataContextData>(
    () => ({
      linhasData,
      todasParadas,
      isLoadingData,
      dataError,
      dataSource,
      dataVersion,
      dataUpdatedAt,
      isOfflineDataFallback: dataSource !== 'api',
      rotasService,
    }),
    [
      linhasData,
      todasParadas,
      isLoadingData,
      dataError,
      dataSource,
      dataVersion,
      dataUpdatedAt,
      rotasService,
    ],
  );

  return (
    <RotasDataContext.Provider value={contextValue}>
      {TURNSTILE_SITE_KEY && !transitSession.disabled && (
        <div ref={turnstileContainerRef} style={{ display: 'none' }} />
      )}
      {children}
    </RotasDataContext.Provider>
  );
}

export function useRotasData(): RotasDataContextData {
  const context = useContext(RotasDataContext);

  if (context === undefined) {
    throw new Error('useRotasData deve ser usado dentro de um RotasDataProvider');
  }

  return context;
}
