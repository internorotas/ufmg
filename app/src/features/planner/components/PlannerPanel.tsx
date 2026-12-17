/**
 * PlannerPanel — painel de entrada para o planejador de rotas.
 * Embutido no MenuLateral, abaixo da busca e acima das tabs de categoria.
 */

import { ArrowLeftRight, Loader2, LocateFixed, MapPin, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { tv } from 'tailwind-variants';
import { Button } from '@/components/ui/Button';
import { useRotasData } from '@/contexts/RotasDataContext';
import { useAuthStore } from '@/features/auth/store/authStore';
import { getSaoPauloNow } from '@/lib/time';
import { normalizarBusca } from '@/lib/utils';
import { resolveApiEndpoint, withTenantHeaders } from '@/services/api/apiClient';
import { getCurrentTransitToken } from '@/services/api/transitApi';
import { decryptGeoPayload } from '@/services/api/transitGeo';
import type { Parada } from '@/types/data.types';
import { usePlannerRoutes } from '../api/usePlannerRoutes';
import { type PlannerEndpoint, type PlannerStop, usePlannerStore } from '../store/plannerStore';
import type { PlannerRoutesResponse } from '../types';
import { PlannerResults } from './PlannerResults';

// ---------------------------------------------------------------------------
// Variantes
// ---------------------------------------------------------------------------

const panelVariants = tv({
  base: 'flex flex-col gap-3 border-b border-card-border bg-background-secondary p-3 lg:p-4',
});

const fieldContainerVariants = tv({
  base: 'flex flex-col gap-0.5',
});

const fieldLabelVariants = tv({
  base: 'px-1 text-xs font-semibold text-text-secondary',
});

const tokenRowVariants = tv({
  base: [
    'flex min-h-11 items-center gap-2 rounded-(--shape-sm) border border-card-border',
    'bg-card px-3 py-2',
    'text-sm font-semibold text-text-primary',
  ],
});

const suggestionsListVariants = tv({
  base: [
    'mt-1 max-h-48 overflow-y-auto rounded-(--shape-sm) border border-card-border shadow-(--elevation-1)',
    'bg-card',
  ],
});

const suggestionItemVariants = tv({
  base: [
    'flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-2',
    'text-sm text-text-primary',
    'hover:bg-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus',
  ],
});

const searchInputVariants = tv({
  base: [
    'min-h-11 w-full rounded border border-input-border bg-input px-3',
    'text-sm text-text-primary placeholder:text-text-tertiary',
    'focus:border-transparent focus:outline-none focus:ring-2 focus:ring-focus',
  ],
});

const inlineErrorVariants = tv({
  base: 'rounded bg-warning-bg px-3 py-2 text-xs font-medium text-warning-text',
});

// ---------------------------------------------------------------------------
// EndpointField
// ---------------------------------------------------------------------------

interface EndpointFieldProps {
  label: string;
  endpoint: PlannerEndpoint | null;
  searchValue: string;
  isActive: boolean;
  isLocating: boolean;
  suggestions: Parada[];
  onActivate: () => void;
  onSearch: (q: string) => void;
  onSelect: (parada: Parada) => void;
  onClear: () => void;
  onUseLocation: () => void;
  inputId: string;
}

function EndpointField({
  label,
  endpoint,
  searchValue,
  isActive,
  isLocating,
  suggestions,
  onActivate,
  onSearch,
  onSelect,
  onClear,
  onUseLocation,
  inputId,
}: EndpointFieldProps) {
  const { rotasService } = useRotasData();
  return (
    <div className={fieldContainerVariants()}>
      <label htmlFor={inputId} className={fieldLabelVariants()}>
        {label}
      </label>

      {endpoint ? (
        <fieldset className={tokenRowVariants()}>
          <legend className="sr-only">{`${label}: ${endpoint.nome}`}</legend>
          {endpoint.kind === 'current-location' ? (
            <LocateFixed
              size={15}
              className="shrink-0 text-brand-primary dark:text-brand-accent"
              aria-hidden="true"
            />
          ) : (
            <MapPin size={15} className="shrink-0 text-text-tertiary" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1 break-words">{endpoint.nome}</span>
          <button
            type="button"
            onClick={onClear}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded hover:bg-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            aria-label={`Remover ${label}`}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1">
          <input
            id={inputId}
            type="search"
            role="combobox"
            className={searchInputVariants()}
            placeholder={`Nome da parada…`}
            value={searchValue}
            onFocus={onActivate}
            onChange={(e) => onSearch(e.target.value)}
            aria-autocomplete="list"
            aria-expanded={isActive && suggestions.length > 0}
            aria-controls={isActive && suggestions.length > 0 ? `${inputId}-list` : undefined}
            autoComplete="off"
          />

          <button
            type="button"
            onClick={onUseLocation}
            disabled={isLocating}
            className="flex min-h-11 items-center gap-1.5 rounded-md px-2 py-1 text-xs text-brand-primary dark:text-brand-accent hover:bg-brand-primary/10 dark:hover:bg-brand-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLocating ? (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed size={13} aria-hidden="true" />
            )}
            {isLocating ? 'Obtendo localização…' : 'Usar a parada mais próxima'}
          </button>

          {isActive && suggestions.length > 0 && (
            <div
              id={`${inputId}-list`}
              role="listbox"
              aria-label={`Sugestões para ${label}`}
              className={suggestionsListVariants()}
            >
              {suggestions.map((parada) => (
                <button
                  key={parada.idParada}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={suggestionItemVariants()}
                  onClick={() => onSelect(parada)}
                  tabIndex={0}
                >
                  <MapPin size={14} className="shrink-0 text-text-tertiary" aria-hidden="true" />
                  <span className="flex min-w-0 flex-col items-start">
                    <span className="break-words text-left font-medium">{parada.nome}</span>
                    {parada.linhasAtendidas.length > 0 && (
                      <span className="break-words text-left text-tiny text-text-tertiary">
                        {parada.linhasAtendidas
                          .slice(0, 2)
                          .map((id) => rotasService.getLinhaById(id)?.nome ?? id)
                          .join(' · ')}
                        {parada.linhasAtendidas.length > 2 ? ' …' : ''}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PlannerPanel
// ---------------------------------------------------------------------------

export function PlannerPanel() {
  const { todasParadas } = useRotasData();
  // Selectors individuais: só re-renderiza quando origin/destination mudam. Subscrever
  // a store inteira (usePlannerStore()) re-renderizava o painel a cada mudanca de
  // plannerResults/selectedRouteId/openMenuFn — campos nao usados aqui.
  const origin = usePlannerStore((s) => s.origin);
  const destination = usePlannerStore((s) => s.destination);
  const swap = usePlannerStore((s) => s.swap);
  const setOrigin = usePlannerStore((s) => s.setOrigin);
  const setDestination = usePlannerStore((s) => s.setDestination);
  const setResults = usePlannerStore((s) => s.setResults);
  const canPlan = usePlannerStore((s) => s.canPlan);
  const isSameEndpoint = usePlannerStore((s) => s.isSameEndpoint);

  const [originSearch, setOriginSearch] = useState('');
  const [destSearch, setDestSearch] = useState('');
  const [activeField, setActiveField] = useState<'origin' | 'destination' | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [departureTime, setDepartureTime] = useState(() => {
    // Wall-clock de São Paulo — toTimeString() usaria o fuso do dispositivo.
    const now = getSaoPauloNow();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  const {
    mutate: planRoute,
    isPending,
    isError,
    data: results,
    reset: resetMutation,
  } = usePlannerRoutes();

  useEffect(() => {
    setResults(results ?? null);
  }, [results, setResults]);

  const originInputId = useId();
  const destInputId = useId();

  const originSuggestions = useMemo(() => {
    if (activeField !== 'origin' || originSearch.length < 2) return [];
    const q = normalizarBusca(originSearch);
    return todasParadas.filter((p) => normalizarBusca(p.nome).includes(q)).slice(0, 8);
  }, [activeField, originSearch, todasParadas]);

  const destSuggestions = useMemo(() => {
    if (activeField !== 'destination' || destSearch.length < 2) return [];
    const q = normalizarBusca(destSearch);
    return todasParadas.filter((p) => normalizarBusca(p.nome).includes(q)).slice(0, 8);
  }, [activeField, destSearch, todasParadas]);

  const handleSelectForField = (field: 'origin' | 'destination') => (parada: Parada) => {
    const endpoint: PlannerEndpoint = {
      kind: 'stop',
      idParada: parada.idParada,
      nome: parada.nome,
    };
    if (field === 'origin') {
      setOrigin(endpoint);
      setOriginSearch('');
    } else {
      setDestination(endpoint);
      setDestSearch('');
    }
    setActiveField(null);
  };

  const handleUseLocation = (field: 'origin' | 'destination') => () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocalização não suportada neste navegador.');
      return;
    }
    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude: lat, longitude: lng } = pos.coords;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 6000);
          const transitToken = getCurrentTransitToken();
          const accessToken = useAuthStore.getState().accessToken;
          const url = resolveApiEndpoint(`/v1/stops/nearest?lat=${lat}&lng=${lng}&limit=1`);
          const res = await fetch(url, {
            signal: controller.signal,
            headers: withTenantHeaders({
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              ...(transitToken ? { 'X-Transit-Token': transitToken } : {}),
            }),
          });
          clearTimeout(timeoutId);
          if (!res.ok) {
            setLocationError('Não foi possível encontrar paradas próximas. Tente novamente.');
            return;
          }
          const json = (await res.json()) as { p: string };
          const paradas: Parada[] = transitToken
            ? await decryptGeoPayload<Parada[]>(json.p, transitToken)
            : [];
          if (!paradas.length) {
            setLocationError('Nenhuma parada encontrada próxima à sua localização.');
            return;
          }
          const parada = paradas[0];
          const endpoint: PlannerEndpoint = {
            kind: 'stop',
            idParada: parada.idParada,
            nome: parada.nome,
          };
          if (field === 'origin') {
            setOrigin(endpoint);
            setOriginSearch('');
          } else {
            setDestination(endpoint);
            setDestSearch('');
          }
          setActiveField(null);
          setLocationError(null);
        } catch {
          setLocationError('Tempo esgotado ao buscar localização. Tente novamente.');
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1) {
          setLocationError(
            'Permissão de localização negada. Verifique as configurações do navegador.',
          );
        } else if (err.code === 3) {
          setLocationError('Tempo esgotado ao obter localização. Tente novamente.');
        } else {
          setLocationError('Não foi possível obter sua localização.');
        }
      },
      { timeout: 8000, maximumAge: 60_000 },
    );
  };

  const handleSubmit = () => {
    if (!canPlan()) return;
    const o = origin as PlannerStop;
    const d = destination as PlannerStop;
    resetMutation();
    // Data de hoje em São Paulo + horário escolhido, ancorado no offset fixo do
    // Brasil (-03:00, sem horário de verão desde 2019). Usar toISOString() com a
    // data UTC rolava para o dia seguinte à noite (SP UTC-3), gerando departureAt
    // um dia à frente; e o parse sem offset assumiria o fuso do dispositivo.
    const spNow = getSaoPauloNow();
    const todayIso = `${spNow.getFullYear()}-${String(spNow.getMonth() + 1).padStart(2, '0')}-${String(spNow.getDate()).padStart(2, '0')}`;
    const departureAt = new Date(`${todayIso}T${departureTime}:00-03:00`).toISOString();
    planRoute({ originStopId: o.idParada, destinationStopId: d.idParada, departureAt });
  };

  const sameEndpoint = isSameEndpoint();

  return (
    <section className={panelVariants()} aria-label="Planejar rota">
      <div>
        <h2 className="text-balance text-base font-semibold text-text-primary">
          Planeje sua viagem
        </h2>
      </div>

      <div className="flex flex-col gap-2">
        <EndpointField
          label="Destino"
          endpoint={destination}
          searchValue={destSearch}
          isActive={activeField === 'destination'}
          isLocating={isLocating}
          suggestions={destSuggestions}
          onActivate={() => setActiveField('destination')}
          onSearch={setDestSearch}
          onSelect={handleSelectForField('destination')}
          onClear={() => {
            setDestination(null);
            setDestSearch('');
            resetMutation();
          }}
          onUseLocation={handleUseLocation('destination')}
          inputId={destInputId}
        />

        {/* Swap */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => {
              swap();
              resetMutation();
            }}
            className="flex min-h-11 min-w-11 items-center justify-center rounded border border-card-border bg-background hover:bg-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            aria-label="Trocar origem e destino"
            title="Trocar origem e destino"
          >
            <ArrowLeftRight size={14} aria-hidden="true" />
          </button>
        </div>

        <EndpointField
          label="Origem"
          endpoint={origin}
          searchValue={originSearch}
          isActive={activeField === 'origin'}
          isLocating={isLocating}
          suggestions={originSuggestions}
          onActivate={() => setActiveField('origin')}
          onSearch={setOriginSearch}
          onSelect={handleSelectForField('origin')}
          onClear={() => {
            setOrigin(null);
            setOriginSearch('');
            resetMutation();
          }}
          onUseLocation={handleUseLocation('origin')}
          inputId={originInputId}
        />
      </div>

      <div className={fieldContainerVariants()}>
        <label htmlFor="planner-departure-time" className={fieldLabelVariants()}>
          Horário de partida
        </label>
        <input
          id="planner-departure-time"
          type="time"
          value={departureTime}
          onChange={(e) => setDepartureTime(e.target.value)}
          className={searchInputVariants()}
        />
      </div>

      {sameEndpoint && (
        <p className={inlineErrorVariants()} role="alert">
          Origem e destino são a mesma parada.
        </p>
      )}

      {locationError && (
        <p className={inlineErrorVariants()} role="alert">
          {locationError}
        </p>
      )}

      <Button
        type="button"
        variant="primary"
        fullWidth
        size="lg"
        onClick={handleSubmit}
        disabled={!canPlan() || isPending}
        loading={isPending}
        aria-label="Planejar rota"
      >
        Planejar rota
      </Button>

      {isError && (
        <p className={inlineErrorVariants()} role="alert">
          Não foi possível calcular a rota agora. Tente novamente. Se o problema continuar, escolha
          outra parada próxima ou recarregue o app.
        </p>
      )}

      {isPending && (
        <div className="flex flex-col gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-(--shape-sm) border border-card-border bg-card p-4"
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="flex flex-col gap-1.5">
                  <div className="h-7 w-14 rounded bg-background-secondary" />
                  <div className="h-3 w-24 rounded bg-background-secondary" />
                </div>
                <div className="h-5 w-16 rounded-full bg-background-secondary" />
              </div>
              <div className="mb-3 h-2 w-full rounded-full bg-background-secondary" />
              <div className="flex gap-3">
                <div className="h-3 w-16 rounded bg-background-secondary" />
                <div className="h-3 w-14 rounded bg-background-secondary" />
                <div className="h-3 w-10 rounded bg-background-secondary" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isPending && results && !isError && (
        <PlannerResults results={results as PlannerRoutesResponse} />
      )}
    </section>
  );
}
