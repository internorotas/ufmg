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
import type { Linha, Parada } from '@/types/data.types';

/**
 * Interface que define a referência do Mapa para centralização.
 */
export interface MapaRef {
  centralizarParada: (parada: Parada) => void;
  centralizarCoordenada: (coords: [number, number], zoom?: number) => void;
}

export interface MapViewport {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface RotasSelectionContextData {
  linhaSelecionada: Linha | null;
  paradaSelecionada: Parada | null;
  selecionarLinha: (linha: Linha) => void;
  selecionarParada: (parada: Parada) => void;
  limparSelecao: () => void;
  mapaRef: React.RefObject<MapaRef | null>;
  mapViewportRef: React.RefObject<MapViewport | null>;
}

interface RotasSelectionProviderProps {
  children: ReactNode;
  onLinhaSelect?: (linha: Linha) => void;
  onParadaSelect?: (parada: Parada) => void;
}

const RotasSelectionContext = createContext<RotasSelectionContextData | undefined>(undefined);

export function RotasSelectionProvider({
  children,
  onLinhaSelect,
  onParadaSelect,
}: RotasSelectionProviderProps) {
  const [linhaSelecionada, setLinhaSelecionada] = useState<Linha | null>(null);
  const [paradaSelecionada, setParadaSelecionada] = useState<Parada | null>(null);

  const mapaRef = useRef<MapaRef | null>(null);
  const mapViewportRef = useRef<MapViewport | null>(null);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const previousUserId = useRef(userId);
  useEffect(() => {
    if (previousUserId.current !== userId) {
      mapViewportRef.current = null;
      setLinhaSelecionada(null);
      setParadaSelecionada(null);
      previousUserId.current = userId;
    }
  }, [userId]);

  const selecionarLinha = useCallback(
    (linha: Linha) => {
      setParadaSelecionada(null);
      setLinhaSelecionada(linha);
      onLinhaSelect?.(linha);
    },
    [onLinhaSelect],
  );

  const selecionarParada = useCallback(
    (parada: Parada) => {
      setParadaSelecionada(parada);
      onParadaSelect?.(parada);
    },
    [onParadaSelect],
  );

  const limparSelecao = useCallback(() => {
    setLinhaSelecionada(null);
    setParadaSelecionada(null);
  }, []);

  const contextValue = useMemo<RotasSelectionContextData>(
    () => ({
      linhaSelecionada,
      paradaSelecionada,
      selecionarLinha,
      selecionarParada,
      limparSelecao,
      mapaRef,
      mapViewportRef,
    }),
    [linhaSelecionada, paradaSelecionada, selecionarLinha, selecionarParada, limparSelecao],
  );

  return (
    <RotasSelectionContext.Provider value={contextValue}>{children}</RotasSelectionContext.Provider>
  );
}

export function useRotasSelectionState(): RotasSelectionContextData {
  const context = useContext(RotasSelectionContext);

  if (context === undefined) {
    throw new Error('useRotasSelectionState deve ser usado dentro de um RotasSelectionProvider');
  }

  return context;
}
