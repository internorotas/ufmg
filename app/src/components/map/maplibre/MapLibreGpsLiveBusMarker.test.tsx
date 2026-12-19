import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AllLiveGpsPositionsState } from '@/features/gps/hooks/useAllLiveGpsPositions';
import { useAllBusPositions } from '@/features/gps/hooks/useAllBusPositions';
import type { Linha, Parada } from '@/types/data.types';
import { MapLibreGpsLiveBusMarker } from './MapLibreGpsLiveBusMarker';

const { addTo, remove, mapRef } = vi.hoisted(() => ({
  addTo: vi.fn(),
  remove: vi.fn(),
  mapRef: { getMap: () => ({}) },
}));
vi.mock('react-map-gl/maplibre', () => ({
  useMap: () => ({ current: mapRef }),
  Popup: () => null,
}));
vi.mock('maplibre-gl', () => ({
  default: {
    Marker: class {
      el: HTMLElement;
      constructor({ element }: { element: HTMLElement }) {
        this.el = element;
      }
      addTo = addTo;
      remove = remove;
      getElement = () => this.el;
      setLngLat = vi.fn();
    },
  },
}));

const linha: Linha = {
  idRota: 'linha-2-ferias-test',
  linha: 2,
  nome: 'Linha 2',
  tipo: 'interno',
  sublinha: null,
  categoriaDia: 'feriasRecessos',
  corHex: '#336699',
  descricao: '',
  horarios: ['07:10'],
  itinerarioParadasIds: ['a', 'b'],
  trajetoDetalhado: [
    { idParada: 'a', tempoDoAnteriorMinutos: 0 },
    { idParada: 'b', tempoDoAnteriorMinutos: 4 },
  ],
  coordenadasTrajeto: [
    [-19.87, -43.96],
    [-19.86, -43.97],
  ],
};
const paradas: Parada[] = [];
const linhas = [linha];

describe('estimativa no marcador da linha selecionada', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each(['success-empty', 'expired'] as const)(
    'cria na saída e remove na chegada sem remontar, com GPS %s',
    (status) => {
      vi.setSystemTime(new Date('2026-12-21T10:09:00Z'));
      const liveGps: AllLiveGpsPositionsState = {
        status,
        positions: new Map(),
        lastUpdatedAt: null,
      };
      const aggregate = renderHook(() => useAllBusPositions(linhas, paradas));
      render(<MapLibreGpsLiveBusMarker linha={linha} todasParadas={paradas} liveGps={liveGps} />);
      expect(addTo).not.toHaveBeenCalled();
      expect(aggregate.result.current.has(linha.idRota)).toBe(false);
      act(() => {
        vi.advanceTimersByTime(3 * 60_000);
      });
      expect(aggregate.result.current.has(linha.idRota)).toBe(true);
      expect(addTo).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(3 * 60_000);
      });
      expect(aggregate.result.current.has(linha.idRota)).toBe(false);
      expect(remove).toHaveBeenCalledTimes(1);
    },
  );

  it('remove uma estimativa já visível quando a viagem termina', () => {
    vi.setSystemTime(new Date('2026-12-21T10:12:00Z'));
    const liveGps: AllLiveGpsPositionsState = {
      status: 'success-empty',
      positions: new Map(),
      lastUpdatedAt: null,
    };
    render(<MapLibreGpsLiveBusMarker linha={linha} todasParadas={paradas} liveGps={liveGps} />);
    expect(addTo).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(3 * 60_000);
    });
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
