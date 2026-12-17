import { Info, LayoutList, Star } from 'lucide-react';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/app/AppShell';
import { CalendarBanner } from '@/components/CalendarBanner';
import { CalendarCoverageBanner } from '@/components/CalendarCoverageBanner';
import { LineCard } from '@/components/LineCard';
import { LineGroupCard } from '@/components/LineGroupCard';
import { CategoryTabs } from '@/components/MenuLateral';
import { SystemBanner } from '@/components/SystemBanner';
import { EmptyState, SearchEmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/Input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  type CalendarStatus,
  getCurrentCalendarPeriod,
  initSpecialPeriodsFromApi,
} from '@/config/specialPeriods';
import { useRotasData, useRotasSelection } from '@/contexts/RotasContext';
import { numLinha } from '@/features/gps/lib/markerUtils';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useFavoritos } from '@/hooks/useFavoritos';
import { useLinhasFilter } from '@/hooks/useLinhasFilter';
import type { Linha, Parada } from '@/types/data.types';

const LinhaDetalhesModal = React.lazy(() =>
  import('@/components/LinhaDetalhesModal').then((m) => ({ default: m.LinhaDetalhesModal })),
);

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
}

interface LineGroup {
  numero: string;
  principal: Linha;
  variantes: Linha[];
}

function groupLinesByNumber(linhas: Linha[]): LineGroup[] {
  const map = new Map<string, Linha[]>();
  for (const linha of linhas) {
    const numero = numLinha(linha);
    const existing = map.get(numero) ?? [];
    map.set(numero, [...existing, linha]);
  }
  return Array.from(map.entries())
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([numero, group]) => ({
      numero,
      principal: group[0],
      variantes: group,
    }));
}

export function LinhasPage() {
  const navigate = useNavigate();
  const { trackEvent, trackPageView } = useAnalytics();
  const { linhasData, todasParadas } = useRotasData();
  const { linhaSelecionada, selecionarLinha, selecionarParada } = useRotasSelection();
  const isDesktop = useIsDesktop();

  const [linhaDetalhesAberta, setLinhaDetalhesAberta] = useState<Linha | null>(null);
  const [filtroAtivo, setFiltroAtivo] = useState<'todas' | 'favoritas'>('todas');
  const [calendarBannerDismissed, setCalendarBannerDismissed] = useState(
    () => sessionStorage.getItem('calendar-banner-dismissed') === '1',
  );
  const [infoBannerDismissed, setInfoBannerDismissed] = useState(false);
  const [movimentoPorId, setMovimentoPorId] = useState<Record<string, 'up' | 'down'>>({});
  const previousFavoritosRef = useRef<Set<string>>(new Set());
  const [, setCalendarVersion] = useState(0);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | 'carregando'>('carregando');

  const {
    searchTerm,
    setSearchTerm,
    categoriaAtiva,
    categoriaAtual,
    linhasFiltradas,
    handleCategoriaChange,
  } = useLinhasFilter(linhasData);

  const { favoritosIds, buscarEmFavoritas, getLinhasFavoritas } = useFavoritos();

  const calendarPeriod = getCurrentCalendarPeriod();

  const categoriaDiaAtiva = categoriaAtual?.categoriaDia ?? '';
  const linhasFavoritas = searchTerm
    ? buscarEmFavoritas(linhasData, searchTerm, categoriaDiaAtiva)
    : getLinhasFavoritas(linhasData, categoriaDiaAtiva);
  const hasFavoritas = linhasFavoritas.length > 0;
  const favoritosIdsSet = useMemo(() => new Set(favoritosIds), [favoritosIds]);
  const linhasRegulares = linhasFiltradas.filter((linha) => !favoritosIdsSet.has(linha.idRota));
  const groupedRegulares = useMemo(() => groupLinesByNumber(linhasRegulares), [linhasRegulares]);
  const hasRegularResults = linhasRegulares.length > 0;

  useEffect(() => {
    trackPageView('/linhas');
  }, [trackPageView]);

  useEffect(() => {
    let active = true;
    void initSpecialPeriodsFromApi().then((status) => {
      if (active) {
        setCalendarStatus(status);
        setCalendarVersion((version) => version + 1);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const previous = previousFavoritosRef.current;
    const current = new Set(favoritosIds);
    const changedIds = new Set<string>();
    const nextMovimentos: Record<string, 'up' | 'down'> = {};

    for (const id of current) {
      if (!previous.has(id)) {
        nextMovimentos[id] = 'up';
        changedIds.add(id);
      }
    }
    for (const id of previous) {
      if (!current.has(id)) {
        nextMovimentos[id] = 'down';
        changedIds.add(id);
      }
    }

    previousFavoritosRef.current = current;

    const changedArray = Array.from(changedIds);
    if (changedArray.length === 0) return;

    setMovimentoPorId((v) => ({ ...v, ...nextMovimentos }));

    const timer = window.setTimeout(() => {
      setMovimentoPorId((v) => {
        const cleaned = { ...v };
        for (const id of changedArray) delete cleaned[id];
        return cleaned;
      });
    }, 280);

    return () => window.clearTimeout(timer);
  }, [favoritosIds]);

  const handleLinhaClick = useCallback(
    (linha: Linha) => {
      trackEvent({
        category: 'navigation',
        action: 'select_line_from_linhas_page',
        label: `${linha.nome} | categoria=${categoriaAtual?.displayName ?? 'desconhecida'}`,
      });
      selecionarLinha(linha);
      navigate('/');
    },
    [categoriaAtual?.displayName, navigate, selecionarLinha, trackEvent],
  );

  const handleFavoritaClick = useCallback(
    (linha: Linha) => {
      trackEvent({
        category: 'preferences',
        action: 'favorite_section_click',
        label: linha.idRota,
      });
      handleLinhaClick(linha);
    },
    [handleLinhaClick, trackEvent],
  );

  const handleDetailsClick = useCallback(
    (linha: Linha) => {
      trackEvent({ category: 'navigation', action: 'open_line_details', label: linha.nome });
      setLinhaDetalhesAberta(linha);
    },
    [trackEvent],
  );

  const handleParadaClick = useCallback(
    (parada: Parada) => {
      if (linhaDetalhesAberta) selecionarLinha(linhaDetalhesAberta);
      selecionarParada(parada);
      navigate('/');
    },
    [linhaDetalhesAberta, navigate, selecionarLinha, selecionarParada],
  );

  const handleCloseDetails = useCallback(() => {
    if (linhaDetalhesAberta) {
      trackEvent({
        category: 'navigation',
        action: 'close_line_details_modal',
        label: linhaDetalhesAberta.nome,
      });
    }
    setLinhaDetalhesAberta(null);
  }, [linhaDetalhesAberta, trackEvent]);

  return (
    <AppShell title="Linhas e paradas" fullBleed>
      <div className="flex min-h-0 flex-1">
        <section
          aria-label="Consulta de linhas"
          className="flex min-w-0 flex-1 flex-col lg:max-w-[28rem] lg:border-r lg:border-card-border"
        >
          <div className="max-h-[55%] shrink-0 overflow-y-auto">
            {/* Search */}
            <div className="shrink-0 border-b border-card-border bg-background-secondary p-2 lg:p-3">
              <SearchInput
                value={searchTerm}
                onValueChange={setSearchTerm}
                placeholder="Pesquisar linha..."
                aria-label="Pesquisar linha por nome, sublinha ou descrição"
              />
            </div>

            {/* Category tabs */}
            <CategoryTabs
              categories={linhasData.categoriasDias}
              activeIndex={categoriaAtiva}
              onSelect={handleCategoriaChange}
            />

            {/* Filtro Todas/Favoritas */}
            <div className="shrink-0 border-b border-card-border bg-background-secondary px-3">
              <Tabs
                value={filtroAtivo}
                onValueChange={(value) => setFiltroAtivo(value as 'todas' | 'favoritas')}
              >
                <TabsList variant="underline" fullWidth={false}>
                  <TabsTrigger aria-controls="linhas-main" value="todas" fullWidth={false}>
                    Todas
                  </TabsTrigger>
                  <TabsTrigger aria-controls="linhas-main" value="favoritas" fullWidth={false}>
                    Favoritas
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
          <section
            id="linhas-main"
            tabIndex={-1}
            className="min-h-0 flex-1 overflow-y-auto bg-background p-3"
            aria-label="Lista de linhas"
          >
            <CalendarCoverageBanner status={calendarStatus} />
            {calendarStatus !== 'carregando' && calendarPeriod && !calendarBannerDismissed ? (
              <CalendarBanner
                period={calendarPeriod}
                onDismiss={() => {
                  sessionStorage.setItem('calendar-banner-dismissed', '1');
                  setCalendarBannerDismissed(true);
                }}
              />
            ) : null}

            {calendarStatus !== 'carregando' && !calendarPeriod && !infoBannerDismissed && (
              <SystemBanner
                variant="info"
                icon={<Info aria-hidden="true" />}
                onDismiss={() => setInfoBannerDismissed(true)}
                description={
                  <Trans
                    i18nKey="info.description"
                    ns="system-banner"
                    components={{ strong: <strong /> }}
                  />
                }
              />
            )}

            {filtroAtivo === 'favoritas' ? (
              hasFavoritas ? (
                <section aria-label="Linhas favoritas">
                  {linhasFavoritas.map((linha) => (
                    <div
                      key={linha.idRota}
                      className={
                        movimentoPorId[linha.idRota] === 'up'
                          ? 'motion-safe:animate-line-favorite-up'
                          : ''
                      }
                    >
                      <LineCard
                        linha={linha}
                        onClick={handleFavoritaClick}
                        onDetailsClick={handleDetailsClick}
                        isSelected={linhaSelecionada?.idRota === linha.idRota}
                        isFavorita={true}
                      />
                    </div>
                  ))}
                </section>
              ) : (
                <EmptyState
                  tone="accent"
                  icon={<Star size={32} />}
                  title="Nenhum favorito ainda"
                  description="Toque na estrela em uma linha para salvá-la aqui e acessar rapidamente."
                />
              )
            ) : (
              <>
                {hasFavoritas && (
                  <section aria-label="Linhas favoritas">
                    <p className="mb-2 text-xs font-semibold text-text-secondary">Favoritas</p>
                    {linhasFavoritas.map((linha) => (
                      <div
                        key={linha.idRota}
                        className={
                          movimentoPorId[linha.idRota] === 'up'
                            ? 'motion-safe:animate-line-favorite-up'
                            : ''
                        }
                      >
                        <LineCard
                          linha={linha}
                          onClick={handleFavoritaClick}
                          onDetailsClick={handleDetailsClick}
                          isSelected={linhaSelecionada?.idRota === linha.idRota}
                          isFavorita={true}
                        />
                      </div>
                    ))}
                    <div className="mb-3 mt-1 border-b border-card-border" aria-hidden="true" />
                  </section>
                )}

                {hasFavoritas && hasRegularResults && (
                  <p className="mb-2 text-xs font-semibold text-text-secondary">Todas as Linhas</p>
                )}

                {hasRegularResults
                  ? groupedRegulares.map((group) => (
                      <div
                        key={group.principal.idRota}
                        className={
                          movimentoPorId[group.principal.idRota] === 'down'
                            ? 'motion-safe:animate-line-favorite-down'
                            : ''
                        }
                      >
                        <LineGroupCard
                          linhas={group.variantes}
                          linhaPrincipal={group.principal}
                          onClick={handleLinhaClick}
                          onDetailsClick={handleDetailsClick}
                          selectedId={linhaSelecionada?.idRota}
                          isFavorita={false}
                        />
                      </div>
                    ))
                  : !hasFavoritas && (
                      <SearchEmptyState searchTerm={searchTerm} onClear={() => setSearchTerm('')} />
                    )}
              </>
            )}
          </section>
        </section>

        {/* Right: inline details panel (desktop only) */}
        {isDesktop && (
          <aside className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background-secondary">
            {linhaDetalhesAberta ? (
              <Suspense fallback={null}>
                <LinhaDetalhesModal
                  inline
                  isOpen={true}
                  onClose={handleCloseDetails}
                  linha={linhaDetalhesAberta}
                  todasParadas={todasParadas}
                  onParadaClick={handleParadaClick}
                />
              </Suspense>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="flex max-w-sm flex-col items-center gap-3 px-4 py-5">
                  <div className="flex size-14 items-center justify-center rounded-(--shape-lg) bg-background-secondary text-text-tertiary">
                    <LayoutList size={24} aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-text-secondary">Consulte uma linha</p>
                    <p className="text-xs text-text-tertiary">
                      Escolha “Horários e itinerário” na lista. Toque no nome da linha para abrir o
                      mapa.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Mobile: overlay modal */}
      {!isDesktop && linhaDetalhesAberta && (
        <Suspense fallback={null}>
          <LinhaDetalhesModal
            isOpen={true}
            onClose={handleCloseDetails}
            linha={linhaDetalhesAberta}
            todasParadas={todasParadas}
            onParadaClick={handleParadaClick}
          />
        </Suspense>
      )}
    </AppShell>
  );
}
