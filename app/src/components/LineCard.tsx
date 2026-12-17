/**
 * LineCard - Card de linha de ônibus
 * Design System - Interno Rotas UFMG
 */

import { ChevronRight, Star } from 'lucide-react';
import type React from 'react';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { tv, type VariantProps } from 'tailwind-variants';
import {
  cn,
  findScheduleIndex,
  minutesToTime,
  obterHorariosLinhaNoDia,
  obterStatusLinha,
  timeToMinutes,
} from '@/lib/utils';
import type { Linha } from '@/types/data.types';
import { getLinhaNotRunningMessage, isLineAvailableToday } from '../config/specialPeriods';
import { useAnalytics } from '../hooks/useAnalytics';
import { useCurrentTime } from '../hooks/useCurrentTime';
import { useFavoritos } from '../hooks/useFavoritos';
import { usePrevisaoChegada } from '../hooks/usePrevisaoChegada';
import { getSaoPauloMinutesOfDay } from '../lib/time';
import { DataSourceBadge } from './DataSourceBadge';
import { PrevisaoBadge } from './PrevisaoBadge';
import { LineStatusBadge, type LineStatusType } from './ui/Badge';

/**
 * Variantes do card principal
 */
export const lineCardVariants = tv({
  base: [
    'relative flex flex-col border-b border-card-border bg-card border-l-4 border-l-(--line-color) transition-colors',
  ],
  variants: {
    selected: {
      true: ['bg-brand-primary/10 ring-2 ring-inset ring-focus'],
      false: [],
    },
  },
  defaultVariants: {
    selected: false,
  },
});

/**
 * Variantes do botão de detalhes
 */
export const detailsButtonVariants = tv({
  base: [
    'flex min-h-11 items-center gap-1 px-3 text-sm font-semibold text-brand-primary dark:text-brand-accent hover:underline cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-primary',
  ],
});

interface ScheduleResult {
  nextSchedule: string;
  previousSchedule: string;
}

export interface LineCardProps extends VariantProps<typeof lineCardVariants> {
  /** Dados da linha de ônibus */
  linha: Linha;
  /** Callback ao clicar no card */
  onClick: (linha: Linha) => void;
  /** Callback ao clicar em "Ver Detalhes" */
  onDetailsClick: (linha: Linha) => void;
  /** Se o card está selecionado */
  isSelected?: boolean;
  /** Parada selecionada para calculo de ETA */
  idParada?: string;
  /** Classe CSS adicional */
  className?: string;
  /** Estado de favorito da linha (opcional para compatibilidade incremental) */
  isFavorita?: boolean;
  /** Callback de alternância de favorito (opcional para compatibilidade incremental) */
  onToggleFavorita?: (idRota: string) => void;
}

/**
 * Analisa e ordena os horários em minutos.
 * Esta operação é cara (O(N log N)) e deve ser memoizada.
 */
function parseSchedules(horarios: string[]): number[] {
  if (!horarios || horarios.length === 0) return [];

  return horarios
    .filter((time) => time?.includes(':'))
    .map(timeToMinutes)
    .sort((a, b) => a - b);
}

function calculateSchedules(schedulesInMinutes: number[], currentMinutes: number): ScheduleResult {
  if (schedulesInMinutes.length === 0) {
    return {
      nextSchedule: '--:--',
      previousSchedule: '--:--',
    };
  }

  let nextSchedule = '--:--';
  let previousSchedule = '--:--';

  const nextIndex = findScheduleIndex(schedulesInMinutes, currentMinutes);

  if (nextIndex < schedulesInMinutes.length) {
    nextSchedule = minutesToTime(schedulesInMinutes[nextIndex]);
  }

  const prevIndex = nextIndex - 1;
  if (prevIndex >= 0 && prevIndex < schedulesInMinutes.length) {
    previousSchedule = minutesToTime(schedulesInMinutes[prevIndex]);
  }

  return { nextSchedule, previousSchedule };
}

function getLineDescriptionId(idRota: string): string {
  return `line-card-description-${idRota}`;
}

interface ScheduleDisplayProps {
  label: string;
  time: string;
  highlight?: boolean;
}

function ScheduleDisplay({ label, time, highlight }: ScheduleDisplayProps) {
  return (
    <div data-slot="schedule" className="flex flex-wrap items-baseline gap-x-2">
      <p className="text-xs text-text-secondary">{label}</p>
      <p
        className={cn(
          'tabular-nums',
          highlight
            ? 'text-lg font-semibold text-text-primary'
            : 'text-sm font-medium text-text-secondary',
        )}
      >
        {time}
      </p>
    </div>
  );
}

interface SuspendedNoticeProps {
  message: string;
}

function SuspendedNotice({ message }: SuspendedNoticeProps) {
  return (
    <div
      data-slot="notice"
      role="alert"
      aria-live="polite"
      className="mb-4 rounded-(--shape-sm) border border-warning-border bg-warning-bg p-3 text-center"
    >
      <p className="text-xs font-semibold text-warning-text md:text-sm">{message}</p>
    </div>
  );
}

/**
 * Card que exibe informações sobre uma linha de ônibus.
 * Otimizado com React.memo para evitar re-renderizações desnecessárias.
 *
 * @example
 * ```tsx
 * <LineCard
 *   linha={linha}
 *   onClick={handleSelect}
 *   onDetailsClick={openDetails}
 *   isSelected={selectedId === linha.idRota}
 * />
 * ```
 */
function LineCardComponent({
  linha,
  onClick,
  onDetailsClick,
  isSelected = false,
  idParada,
  className,
  isFavorita,
  onToggleFavorita,
}: LineCardProps) {
  const { t } = useTranslation('line-card');
  const { trackEvent } = useAnalytics();
  const { isFavorito, toggleFavorito } = useFavoritos();
  const now = useCurrentTime();
  const favoritado = isFavorita ?? isFavorito(linha.idRota);
  const previsao = usePrevisaoChegada(linha, idParada ?? null);

  const shouldDisableSchedules = !isLineAvailableToday(linha.categoriaDia);
  const getSuspendedMessage = () => getLinhaNotRunningMessage(linha.categoriaDia);

  const schedulesInMinutes = useMemo(() => {
    const horariosDoDia = obterHorariosLinhaNoDia(linha, now);
    return parseSchedules(horariosDoDia);
  }, [linha, now]);

  // Passa schedulesInMinutes para obterStatusLinha para evitar recálculo O(N log N)
  const statusLinha = obterStatusLinha(linha, now, schedulesInMinutes);

  const currentMinutes = getSaoPauloMinutesOfDay(now);
  const { nextSchedule, previousSchedule } = calculateSchedules(schedulesInMinutes, currentMinutes);

  const status =
    shouldDisableSchedules || statusLinha.id === 'NAO_CIRCULA_HOJE'
      ? t('status.notRunning')
      : statusLinha.texto;

  const statusType: LineStatusType = (() => {
    if (shouldDisableSchedules || statusLinha.id === 'NAO_CIRCULA_HOJE') {
      return 'notRunning';
    }
    if (statusLinha.id === 'AGUARDANDO_PRIMEIRA_SAIDA') {
      return 'upcoming';
    }
    if (statusLinha.id === 'CIRCULANDO') {
      return 'running';
    }
    return 'closed';
  })();

  const handleCardClick = () => {
    trackEvent({
      category: 'engagement',
      action: 'click_line_card',
      label: `${linha.nome} | status=${statusLinha.id} | prox=${nextSchedule}`,
    });
    onClick(linha);
  };

  const handleDetailsClickInternal = (e: React.MouseEvent) => {
    e.stopPropagation();
    trackEvent({
      category: 'navigation',
      action: 'open_line_details',
      label: linha.nome,
    });
    onDetailsClick(linha);
  };

  const handleFavoritoClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleFavorita) {
      trackEvent({
        category: 'engagement',
        action: favoritado ? 'unfavorite_line' : 'favorite_line',
        label: linha.nome,
      });

      onToggleFavorita(linha.idRota);
      return;
    }

    toggleFavorito(linha.idRota, linha.nome);
  };

  return (
    <article
      data-slot="card"
      data-state={isSelected ? 'selected' : undefined}
      className={cn(lineCardVariants({ selected: isSelected }), 'mb-2', className)}
      style={{ '--line-color': linha.corHex } as React.CSSProperties}
    >
      <button
        type="button"
        data-slot="select-line"
        onClick={handleCardClick}
        aria-pressed={isSelected}
        aria-describedby={getLineDescriptionId(linha.idRota)}
        className="w-full min-w-0 cursor-pointer text-left hover:bg-card-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
      >
        <div data-slot="header" className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 pt-3">
          <h3 className="min-w-0 flex-auto break-words text-base font-semibold text-text-primary">
            {linha.nome}
          </h3>
          <LineStatusBadge status={statusType} label={status} size="sm" />
        </div>
        {linha.sublinha && <p className="px-3 text-sm text-text-secondary">{linha.sublinha}</p>}
        <div data-slot="body" className="px-3 pt-1">
          {shouldDisableSchedules || statusLinha.id === 'NAO_CIRCULA_HOJE' ? (
            <SuspendedNotice
              message={shouldDisableSchedules ? getSuspendedMessage() : statusLinha.texto}
            />
          ) : (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <ScheduleDisplay label={t('labels.last')} time={previousSchedule} />
              <ScheduleDisplay label={t('labels.following')} time={nextSchedule} highlight />
            </div>
          )}

          {!(shouldDisableSchedules || statusLinha.id === 'NAO_CIRCULA_HOJE') && (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
              <DataSourceBadge previsao={previsao} />
              {idParada ? <PrevisaoBadge linha={linha} idParada={idParada} /> : null}
            </div>
          )}

          <p id={getLineDescriptionId(linha.idRota)} className="sr-only">
            {t('description.sr', {
              nome: linha.nome,
              sublinha: linha.sublinha ? ` - ${linha.sublinha}` : '',
              status,
              nextSchedule,
            })}
          </p>
        </div>
      </button>

      <div
        data-slot="actions"
        className="flex items-center justify-between border-t border-card-border/60"
      >
        <button
          type="button"
          data-slot="favorite-action"
          data-state={favoritado ? 'on' : 'off'}
          onClick={handleFavoritoClick}
          aria-label={
            favoritado
              ? t('favoriteAction.remove', { nome: linha.nome })
              : t('favoriteAction.add', { nome: linha.nome })
          }
          aria-pressed={favoritado}
          className={cn(
            'flex size-11 items-center justify-center hover:bg-card-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus',
            favoritado ? 'text-brand-primary dark:text-brand-accent' : 'text-text-secondary',
          )}
        >
          <Star
            className={cn(
              'size-5 transition-transform duration-200',
              favoritado && 'motion-safe:animate-pop-in',
            )}
            aria-hidden="true"
            fill={favoritado ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={2}
          />
        </button>
        <button
          type="button"
          aria-label={t('detailsAction.label', { nome: linha.nome })}
          data-slot="action"
          onClick={handleDetailsClickInternal}
          className={detailsButtonVariants()}
        >
          {t('labels.details')} <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export const LineCard = memo(LineCardComponent);
