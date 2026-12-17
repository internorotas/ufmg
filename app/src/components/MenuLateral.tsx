/**
 * MenuLateral - Menu lateral com lista de linhas
 * Design System - Interno Rotas UFMG
 */

import { ArrowLeft, ChevronRight, Route, X } from 'lucide-react';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tv, type VariantProps } from 'tailwind-variants';
import {
  type PartnerSpotlight,
  PartnerSpotlightCard,
} from '@/features/monetization/components/PartnerSpotlightCard';
import { usePlannerStore } from '@/features/planner/store/plannerStore';
import { resolveApiEndpoint, withTenantHeaders } from '@/services/api/apiClient';
import logo from '../assets/logo-horizontal-transparente.svg';
import { useRotasSelection } from '../contexts/RotasContext';
import { useAnalytics } from '../hooks/useAnalytics';
import { useFavoritos } from '../hooks/useFavoritos';
import { useLinhasFilter } from '../hooks/useLinhasFilter';
import type { CategoriaLinhas, Linha, Parada } from '../types/data.types';
import type { LegalModalType } from '../types/legal.types';
import { DisclaimerBanner } from './DisclaimerBanner';
import { LineCard } from './LineCard';
import { ThemeToggle } from './ThemeToggle';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { SearchEmptyState } from './ui/EmptyState';
import { SearchInput } from './ui/Input';
import { Skeleton } from './ui/Skeleton';
import { Tabs, TabsList, TabsTrigger } from './ui/Tabs';

const LinhaDetalhesModal = React.lazy(() =>
  import('@/components/LinhaDetalhesModal').then((m) => ({ default: m.LinhaDetalhesModal })),
);

const PlannerPanel = React.lazy(() =>
  import('@/features/planner/components/PlannerPanel').then((m) => ({ default: m.PlannerPanel })),
);

/**
 * Variantes do container sidebar
 */
export const sidebarVariants = tv({
  base: [
    'absolute inset-y-0 left-0 z-(--z-sidebar) flex flex-col',
    'h-full pt-[env(safe-area-inset-top)] md:pt-0',
    'w-screen max-w-none md:relative md:w-[38%] md:min-w-80 md:max-w-[26rem] md:shrink-0',
    'border-r border-(--card-border) text-text-primary',
    'bg-sidebar',
    'shadow-none',
    'overflow-hidden',
    'transform transition-transform duration-300',
  ],
  variants: {
    visible: {
      true: 'translate-x-0',
      false: '-translate-x-full md:translate-x-0',
    },
  },
  defaultVariants: {
    visible: false,
  },
});

/**
 * Variantes do botão de tab de categoria (usando variante pills do Tabs)
 */
export const categoryTabVariants = tv({
  base: [
    'flex-1 min-h-11 rounded px-2 py-1.5 lg:py-1.5',
    'text-[0.75rem] sm:text-xs font-medium leading-tight text-center',
    'whitespace-normal break-words overflow-visible text-clip',
    'cursor-pointer transition duration-150 ease-out',
    'active:scale-[0.97]',
    'data-[state=active]:bg-brand-primary data-[state=active]:text-white',
    'data-[state=inactive]:bg-background-secondary data-[state=inactive]:text-text-secondary',
    'data-[state=inactive]:border data-[state=inactive]:border-card-border',
    'data-[state=inactive]:hover:bg-card-hover data-[state=inactive]:hover:text-text-primary',
    'data-[state=inactive]:hover:border-card-border',
  ],
});

export interface MenuLateralProps extends VariantProps<typeof sidebarVariants> {
  linhasData: CategoriaLinhas;
  todasParadas: Parada[];
  onLinhaSelect: (linha: Linha) => void;
  onParadaClick: (parada: Parada) => void;
  onOpenLegalModal?: (modalType: LegalModalType) => void;
  linhaSelecionada: Linha | null;
  isOffline: boolean;
  authStatus: 'booting' | 'authenticated' | 'anonymous';
  isAuthenticated: boolean;
  onAuthAction: () => void;
  userScore?: number | null;
  onPlannerRouteSelected?: () => void;
  onRegisterMenuOpen?: (fn: () => void) => void;
}

interface CategoryTabsProps {
  categories: CategoriaLinhas['categoriasDias'];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export function CategoryTabs({ categories, activeIndex, onSelect }: CategoryTabsProps) {
  const activeValue = String(categories[activeIndex]?.id ?? '');

  const handleValueChange = (value: string) => {
    const numericId = Number(value);
    const index = categories.findIndex((cat) => cat.id === numericId);
    if (index !== -1) {
      onSelect(index);
    }
  };

  return (
    <Tabs
      value={activeValue}
      onValueChange={handleValueChange}
      className="border-b border-card-border bg-background px-3 py-2 md:border-none"
    >
      <TabsList variant="pills" className="gap-1.5 bg-transparent p-0">
        {categories.map((categoria) => (
          <TabsTrigger
            key={categoria.id}
            value={String(categoria.id)}
            className={categoryTabVariants()}
            // Filtro de categoria puro, sem TabsContent/painel associado —
            // aria-controls automático do Tabs apontaria para um id inexistente.
            aria-controls={undefined}
          >
            {categoria.displayName}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function resolvePartnerSpotlightEndpoint(): string {
  return resolveApiEndpoint('/v1/partners/active');
}

function isPartnerSpotlight(value: unknown): value is PartnerSpotlight {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.slug === 'string' &&
    typeof candidate.nome === 'string' &&
    typeof candidate.descricaoCurta === 'string' &&
    (typeof candidate.logoUrl === 'string' || candidate.logoUrl === null) &&
    typeof candidate.urlDestino === 'string' &&
    (typeof candidate.badgeSlug === 'string' || candidate.badgeSlug === null)
  );
}

async function fetchActivePartnerSpotlight(): Promise<PartnerSpotlight | null> {
  const response = await fetch(resolvePartnerSpotlightEndpoint(), {
    method: 'GET',
    cache: 'no-store',
    headers: withTenantHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Falha ao carregar parceiro ativo: HTTP ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  if (payload === null) {
    return null;
  }

  if (!isPartnerSpotlight(payload)) {
    throw new Error('Resposta de parceiro institucional inválida.');
  }

  return payload;
}

/**
 * Menu lateral que exibe lista de linhas de ônibus com busca e categorias.
 *
 * @example
 * ```tsx
 * <MenuLateral
 *   linhasData={linhasData}
 *   todasParadas={todasParadas}
 *   onLinhaSelect={handleSelect}
 *   onParadaClick={handleParadaClick}
 *   linhaSelecionada={selectedLinha}
 * />
 * ```
 */
export const MenuLateral = React.memo(function MenuLateral({
  linhasData,
  todasParadas,
  onLinhaSelect,
  onParadaClick,
  onOpenLegalModal: _onOpenLegalModal,
  linhaSelecionada,
  isOffline,
  authStatus,
  isAuthenticated,
  onAuthAction,
  userScore,
  onPlannerRouteSelected,
  onRegisterMenuOpen,
}: MenuLateralProps) {
  const { t } = useTranslation('menu');
  const analytics = useAnalytics();
  const { trackEvent } = analytics;
  const { paradaSelecionada, limparSelecao } = useRotasSelection();
  const [isMenuVisible, setMenuVisible] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  // Não inicializar a partir de linhaSelecionada: selecionar uma linha (clique no card,
  // ou vindo de outra tela via navigate) só deve destacá-la no mapa — o modal de
  // detalhes (horários/itinerário) só abre explicitamente via "Ver Detalhes".
  const [linhaDetalhesAberta, setLinhaDetalhesAberta] = useState<Linha | null>(null);

  // Fecha o painel quando a seleção for limpa externamente (ex: X no chip do mapa)
  useEffect(() => {
    if (!linhaSelecionada) {
      setLinhaDetalhesAberta(null);
    }
  }, [linhaSelecionada]);

  const [partnerSpotlight, setPartnerSpotlight] = useState<PartnerSpotlight | null>(null);
  const [disclaimerBannerDismissed, setDisclaimerBannerDismissed] = useState(false);
  const selectedRouteId = usePlannerStore((state) => state.selectedRouteId);
  const plannerMode = usePlannerStore((state) => state.mode);
  const openPlanner = usePlannerStore((state) => state.openPlanner);
  const closePlanner = usePlannerStore((state) => state.closePlanner);
  const isPlannerOpen = plannerMode === 'planning';
  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastListSummaryRef = useRef<string>('');
  const sidebarRef = useRef<HTMLElement>(null);
  const previousFavoritosRef = useRef<Set<string>>(new Set());
  const [movimentoPorId, setMovimentoPorId] = useState<Record<string, 'up' | 'down'>>({});

  const [shortcutLabel] = useState(() => {
    if (typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.userAgent)) {
      return '⌘K';
    }
    return 'Ctrl+K';
  });

  const {
    searchTerm,
    debouncedSearchTerm,
    setSearchTerm,
    categoriaAtiva,
    categoriaAtual,
    linhasFiltradas,
    handleCategoriaChange,
  } = useLinhasFilter(linhasData);
  const { favoritosIds, buscarEmFavoritas, getLinhasFavoritas } = useFavoritos();

  const categoriaDiaAtiva = categoriaAtual?.categoriaDia ?? '';
  const linhasFavoritas = searchTerm
    ? buscarEmFavoritas(linhasData, searchTerm, categoriaDiaAtiva)
    : getLinhasFavoritas(linhasData, categoriaDiaAtiva);
  const hasFavoritas = linhasFavoritas.length > 0;
  const favoritosIdsSet = useMemo(() => new Set(favoritosIds), [favoritosIds]);
  const linhasRegulares = linhasFiltradas.filter((linha) => !favoritosIdsSet.has(linha.idRota));
  const hasRegularResults = linhasRegulares.length > 0;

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
    if (changedArray.length === 0) {
      return;
    }

    setMovimentoPorId((value) => ({ ...value, ...nextMovimentos }));

    const clearAnimation = window.setTimeout(() => {
      setMovimentoPorId((value) => {
        const cleaned = { ...value };
        for (const id of changedArray) {
          delete cleaned[id];
        }
        return cleaned;
      });
    }, 280);

    return () => window.clearTimeout(clearAnimation);
  }, [favoritosIds]);

  useEffect(() => {
    const categoria = categoriaAtual?.displayName || 'desconhecida';
    const summary = `${categoria}|${debouncedSearchTerm}|${linhasFiltradas.length}`;

    if (summary === lastListSummaryRef.current) {
      return;
    }

    lastListSummaryRef.current = summary;

    trackEvent({
      category: 'engagement',
      action: 'filter_lines_summary',
      label: `categoria=${categoria};busca=${debouncedSearchTerm || 'vazio'};resultado=${linhasFiltradas.length}`,
      value: linhasFiltradas.length,
    });
  }, [categoriaAtual?.displayName, debouncedSearchTerm, linhasFiltradas.length, trackEvent]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isPlannerOpen) closePlanner();
        requestAnimationFrame(() => searchInputRef.current?.focus());

        if (window.innerWidth < 768) {
          setMenuVisible(true);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isPlannerOpen, closePlanner]);

  useEffect(() => {
    let active = true;
    void fetchActivePartnerSpotlight()
      .then((partner) => {
        if (active) setPartnerSpotlight(partner);
      })
      .catch(() => {
        if (active) setPartnerSpotlight(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const updateViewport = () => setIsMobileViewport(mediaQuery.matches);

    updateViewport();
    mediaQuery.addEventListener('change', updateViewport);

    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    onRegisterMenuOpen?.(() => setMenuVisible(true));
  }, [onRegisterMenuOpen]);

  useEffect(() => {
    if (!selectedRouteId || !isMobileViewport) {
      return;
    }

    setMenuVisible(false);
    onPlannerRouteSelected?.();
  }, [selectedRouteId, isMobileViewport, onPlannerRouteSelected]);

  // Move o foco para fora do sidebar antes de aria-hidden ser aplicado (evita aviso do browser)
  useEffect(() => {
    if (!isMenuVisible && sidebarRef.current?.contains(document.activeElement)) {
      (document.activeElement as HTMLElement).blur();
    }
  }, [isMenuVisible]);

  useEffect(() => {
    if (!isMobileViewport) {
      if (isMenuVisible) {
        setMenuVisible(false);
      }
      return;
    }

    if (!isMenuVisible) {
      return;
    }

    const trigger = document.activeElement;
    sidebarRef.current?.querySelector<HTMLButtonElement>('[data-slot="close"]')?.focus();

    const handleEscape = (e: KeyboardEvent) => {
      const sidebar = sidebarRef.current;
      if (!sidebar?.contains(document.activeElement)) return;
      if (e.key === 'Tab') {
        const controls = Array.from(
          sidebar.querySelectorAll<HTMLElement>(
            'button, a[href], input, select, textarea, [tabindex]',
          ),
        ).filter(
          (el) =>
            el.tabIndex >= 0 &&
            !el.matches(':disabled') &&
            !el.closest('[inert]') &&
            el.getClientRects().length > 0,
        );
        const first = controls[0];
        const last = controls.at(-1);
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
      if (e.key === 'Escape') {
        setMenuVisible(false);
      }
    };

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [isMenuVisible, isMobileViewport]);

  const handleCardClick = useCallback(
    (linha: Linha) => {
      trackEvent({
        category: 'navigation',
        action: 'select_line_from_menu',
        label: `${linha.nome} | categoria=${categoriaAtual?.displayName || 'desconhecida'}`,
      });
      onLinhaSelect(linha);
      if (window.innerWidth < 768) {
        setMenuVisible(false);
      }
    },
    [categoriaAtual?.displayName, onLinhaSelect, trackEvent],
  );

  const handleDetailsClick = useCallback(
    (linha: Linha) => {
      trackEvent({
        category: 'navigation',
        action: 'open_line_details',
        label: linha.nome,
      });
      setLinhaDetalhesAberta(linha);
      onLinhaSelect(linha);
    },
    [onLinhaSelect, trackEvent],
  );

  const handleFavoritaCardClick = useCallback(
    (linha: Linha) => {
      trackEvent({
        category: 'preferences',
        action: 'favorite_section_click',
        label: linha.idRota,
      });
      handleCardClick(linha);
    },
    [handleCardClick, trackEvent],
  );

  const handleParadaClickWrapper = useCallback(
    (parada: Parada) => {
      onParadaClick(parada);
      if (window.innerWidth < 768) {
        setMenuVisible(false);
      }
    },
    [onParadaClick],
  );

  return (
    <>
      {isMenuVisible && (
        <button
          type="button"
          data-slot="backdrop"
          onClick={() => {
            analytics.trackEvent({
              category: 'navigation',
              action: 'close_menu',
              label: 'backdrop',
            });
            setMenuVisible(false);
          }}
          aria-label={t('mobile.closeMenu')}
          className="absolute inset-0 z-(--z-sidebar-backdrop) animate-fade-in bg-backdrop backdrop-blur-sm cursor-pointer md:hidden"
        />
      )}

      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-modal é válido quando role="dialog" está ativo (isMobileViewport) */}
      <aside
        ref={sidebarRef}
        id="menu-lateral-sidebar"
        data-slot="sidebar"
        data-state={isMenuVisible ? 'open' : 'closed'}
        role={isMobileViewport ? 'dialog' : undefined}
        aria-label="Menu de linhas de ônibus"
        aria-modal={isMobileViewport && isMenuVisible ? true : undefined}
        aria-hidden={isMobileViewport && !isMenuVisible ? true : undefined}
        inert={isMobileViewport && !isMenuVisible ? true : undefined}
        className={sidebarVariants({ visible: isMenuVisible })}
      >
        <header
          data-slot="header"
          className="flex shrink-0 items-center justify-between gap-2 bg-brand-primary px-3 py-2 shadow-sm"
        >
          {/* Desktop: identidade + autenticacao. Mobile usa o MobileTopBar global. */}
          <div className="hidden min-w-0 items-center gap-2 md:flex">
            {authStatus === 'booting' ? (
              <Skeleton
                className="h-9 w-20 bg-white/15"
                rounded="full"
                aria-label="Carregando sessão"
              />
            ) : (
              <>
                <Button
                  type="button"
                  onClick={onAuthAction}
                  variant="ghost"
                  size="sm"
                  className="min-h-11 shrink-0 rounded-md bg-white px-3 text-xs font-semibold text-brand-primary shadow-sm hover:bg-white/90"
                >
                  {isAuthenticated ? 'Perfil' : 'Entrar'}
                </Button>
                {isAuthenticated && typeof userScore === 'number' ? (
                  <Badge
                    variant="ouro"
                    size="sm"
                    className="shrink-0 bg-white/95 text-brand-primary"
                  >
                    {userScore} pts
                  </Badge>
                ) : null}
              </>
            )}
          </div>
          <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
            <img src={logo} alt="Logo Interno Rotas" className="h-6" width="138" height="24" />
          </div>

          {/* Mobile: titulo da gaveta */}
          <p className="flex-1 text-sm font-semibold text-white md:hidden">Linhas e paradas</p>

          <div className="flex shrink-0 items-center gap-1">
            <div className="hidden md:block">
              <ThemeToggle />
            </div>
            <Button
              data-slot="close"
              onClick={() => {
                analytics.trackEvent({
                  category: 'navigation',
                  action: 'close_menu',
                  label: 'header_button',
                });
                setMenuVisible(false);
              }}
              variant="ghost"
              size="sm"
              className="size-11 rounded p-2 text-white hover:bg-white/20 md:hidden"
              aria-label={t('header.closeMenu')}
              title={t('header.closeMenu')}
            >
              <ArrowLeft size={24} aria-hidden="true" />
            </Button>
          </div>
        </header>

        <div hidden={isPlannerOpen} className="shrink-0 bg-background-secondary p-2 lg:p-3">
          <SearchInput
            ref={searchInputRef}
            value={searchTerm}
            onValueChange={setSearchTerm}
            placeholder={t('search.placeholder')}
            aria-label={t('search.aria')}
            shortcut={shortcutLabel}
          />
        </div>

        {/* Ação de planejamento de rota */}
        <div className="shrink-0 border-b border-card-border bg-background-secondary px-2 pb-2 lg:px-3 lg:pb-2.5 has-aria-expanded:pt-2">
          <button
            type="button"
            data-slot="planner-toggle"
            onClick={() => (isPlannerOpen ? closePlanner() : openPlanner())}
            className="flex min-h-11 w-full items-center gap-3 rounded-(--shape-md) bg-card border border-card-border px-3 py-1 text-left text-brand-primary dark:text-brand-accent transition-[transform,box-shadow,background-color] duration-150 hover:brightness-110 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background-secondary"
            aria-expanded={isPlannerOpen}
            aria-controls={isPlannerOpen ? 'planner-panel' : undefined}
            aria-label={isPlannerOpen ? 'Fechar planejador de rota' : 'Planejar rota'}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-(--shape-sm)">
              <Route size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {isPlannerOpen ? 'Voltar às linhas' : 'Para onde você vai?'}
              </span>
            </span>
            {isPlannerOpen ? (
              <X size={16} className="shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight size={18} className="shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {isPlannerOpen && (
          <div id="planner-panel" className="flex-1 overflow-y-auto">
            <Suspense fallback={null}>
              <PlannerPanel />
            </Suspense>
          </div>
        )}

        {!isPlannerOpen && (
          <CategoryTabs
            categories={linhasData.categoriasDias}
            activeIndex={categoriaAtiva}
            onSelect={handleCategoriaChange}
          />
        )}

        <nav
          data-slot="list"
          className={`flex-1 overflow-y-auto bg-background px-3 py-2 ${isPlannerOpen ? 'hidden' : ''}`}
          aria-label={t('list.aria')}
          hidden={isPlannerOpen}
        >
          {hasFavoritas && (
            <section aria-label="Linhas favoritas" data-slot="favorites-section">
              <p
                className="mb-2 text-xs font-semibold text-text-secondary"
                data-slot="section-label"
              >
                Favoritas
              </p>
              {linhasFavoritas.map((linha) => {
                const animationClass =
                  movimentoPorId[linha.idRota] === 'up'
                    ? 'motion-safe:animate-line-favorite-up'
                    : '';

                return (
                  <div key={linha.idRota} className={animationClass}>
                    <LineCard
                      linha={linha}
                      onClick={handleFavoritaCardClick}
                      onDetailsClick={handleDetailsClick}
                      isSelected={linhaSelecionada?.idRota === linha.idRota}
                      idParada={paradaSelecionada?.idParada}
                      isFavorita={true}
                    />
                  </div>
                );
              })}
              <div className="mb-3 mt-1 border-b border-card-border" aria-hidden="true" />
            </section>
          )}

          {hasFavoritas && hasRegularResults && (
            <p className="mb-2 text-xs font-semibold text-text-secondary" data-slot="section-label">
              Todas as Linhas
            </p>
          )}

          {hasRegularResults
            ? linhasRegulares.map((linha) => {
                const animationClass =
                  movimentoPorId[linha.idRota] === 'down'
                    ? 'motion-safe:animate-line-favorite-down'
                    : '';

                return (
                  <div key={linha.idRota} className={animationClass}>
                    <LineCard
                      linha={linha}
                      onClick={handleCardClick}
                      onDetailsClick={handleDetailsClick}
                      isSelected={linhaSelecionada?.idRota === linha.idRota}
                      idParada={paradaSelecionada?.idParada}
                      isFavorita={false}
                    />
                  </div>
                );
              })
            : !hasFavoritas && (
                <SearchEmptyState searchTerm={searchTerm} onClear={() => setSearchTerm('')} />
              )}

          {partnerSpotlight ? (
            <PartnerSpotlightCard
              partner={partnerSpotlight}
              onClick={() => {
                trackEvent({
                  category: 'navigation',
                  action: 'click_partner_spotlight',
                  label: partnerSpotlight.slug,
                });
              }}
            />
          ) : null}

          {!disclaimerBannerDismissed && (
            <DisclaimerBanner
              isOffline={isOffline}
              onDismiss={() => setDisclaimerBannerDismissed(true)}
            />
          )}
        </nav>

        <div className="shrink-0 border-t border-card-border bg-background p-2 md:hidden">
          <Button
            data-slot="back-to-map"
            onClick={() => {
              analytics.trackEvent({
                category: 'navigation',
                action: 'back_to_map',
                label: paradaSelecionada?.idParada ?? linhaSelecionada?.idRota ?? 'sem-contexto',
              });

              if (paradaSelecionada) {
                onParadaClick(paradaSelecionada);
              } else if (linhaSelecionada) {
                onLinhaSelect(linhaSelecionada);
              }

              setMenuVisible(false);
            }}
            variant="primary"
            size="lg"
            fullWidth
            className="min-h-11"
            aria-label={t('list.backToMap')}
            title={t('list.backToMap')}
          >
            {t('list.backToMap')}
          </Button>
        </div>
      </aside>

      {linhaDetalhesAberta && (
        <Suspense fallback={null}>
          <LinhaDetalhesModal
            isOpen={true}
            onClose={() => {
              trackEvent({
                category: 'navigation',
                action: 'close_line_details_modal',
                label: linhaDetalhesAberta.nome,
              });
              setLinhaDetalhesAberta(null);
              limparSelecao();
            }}
            linha={linhaDetalhesAberta}
            todasParadas={todasParadas}
            onParadaClick={handleParadaClickWrapper}
          />
        </Suspense>
      )}
    </>
  );
});
